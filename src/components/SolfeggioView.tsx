import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Hand,
  Lock,
  Maximize2,
  Mic,
  Minimize2,
  Music,
  Piano,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SEAL_LABELS } from '../shared/learningEngine';
import {
  computeSolfeggioProgression,
  evaluateSolfeggioPerformance,
  generateSolfeggioExercise,
  getDefaultModuleForCourse,
  getModulesByCourse,
  midiToItalianLabel,
} from '../shared/solfeggioEngine';
import type {
  CapturedPerformanceEvent,
  MelodicAnchorInterval,
  SolfeggioCourseType,
  SolfeggioEvaluationResult,
  SolfeggioInputMode,
  SolfeggioModuleId,
} from '../shared/solfeggioTypes';
import type { MasterySeal } from '../shared/types';
import {
  attachMidiNoteListener,
  playMelodicReferenceCue,
  SolfeggioMicMonitor,
  startCalibrationClickTrack,
  startSolfeggioExerciseClock,
  type CalibrationClickTrack,
  type MicTelemetrySnapshot,
  type MidiListenerHandle,
  type ScheduledExerciseClock,
} from '../engine/solfeggioAudioEngine';
import {
  recordCompletedSolfeggioSession,
  saveSolfeggioStore,
  type RecordedSolfeggioOutcome,
  type SolfeggioStoreState,
} from '../lib/solfeggioStorage';
import type { LocalStoreSnapshot } from '../lib/storage';
import { acquireExerciseBusyLock } from '../lib/pwaUpdater';
import { AlphaTabScore } from './AlphaTabScore';
import { MiniPianoKeyboard } from './MiniPianoKeyboard';

interface SolfeggioViewProps {
  mainStore: LocalStoreSnapshot;
  solfeggioStore: SolfeggioStoreState;
  onUpdateStores: (nextMain: LocalStoreSnapshot, nextSolfeggio: SolfeggioStoreState) => void;
}

type RunPhase = 'idle' | 'intro' | 'count-in' | 'performing' | 'results';

const INPUT_OPTIONS: {
  id: SolfeggioInputMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'mic', label: 'Microfono', icon: Mic },
  { id: 'tap', label: 'Tap / Spazio', icon: Hand },
  { id: 'keyboard', label: 'Tastiera', icon: Piano },
  { id: 'midi', label: 'MIDI', icon: Radio },
];

const SEAL_TEXT_COLOR: Record<MasterySeal, string> = {
  none: 'text-[#7D85A2]',
  bronze: 'text-[#9A5B25]',
  silver: 'text-[#4E5D78]',
  gold: 'text-[#B57B0A]',
};

export const SolfeggioView: React.FC<SolfeggioViewProps> = ({
  mainStore,
  solfeggioStore,
  onUpdateStores,
}) => {
  const [courseType, setCourseType] = useState<SolfeggioCourseType>('rhythmic');
  const [selectedModuleId, setSelectedModuleId] = useState<SolfeggioModuleId>('ritmico-1');
  const [inputMode, setInputMode] = useState<SolfeggioInputMode>(solfeggioStore.preferredInputMode);
  const [seed, setSeed] = useState<number>(() => Math.floor(Math.random() * 90000) + 100);
  const [bpm, setBpm] = useState<number>(72);
  const [metronomeEnabled, setMetronomeEnabled] = useState<boolean>(true);
  const [guideEnabled, setGuideEnabled] = useState<boolean>(false);
  const [referenceIntroEnabled, setReferenceIntroEnabled] = useState<boolean>(true);
  const [anchorEveryBars, setAnchorEveryBars] = useState<MelodicAnchorInterval>(0);
  const [allowOctaveEquivalent, setAllowOctaveEquivalent] = useState<boolean>(
    solfeggioStore.allowOctaveEquivalent,
  );
  const [latencyOffsetMs, setLatencyOffsetMs] = useState<number>(solfeggioStore.micLatencyOffsetMs);
  const [audioOutputLatencyMs, setAudioOutputLatencyMs] = useState<number>(
    solfeggioStore.audioOutputLatencyMs,
  );
  const [micSensitivity, setMicSensitivity] = useState<number>(solfeggioStore.micSensitivity);
  const [noiseFloorRms, setNoiseFloorRms] = useState<number>(solfeggioStore.noiseFloorRms);

  const [phase, setPhase] = useState<RunPhase>('idle');
  const [preCountNumber, setPreCountNumber] = useState<number>(0);
  const [progressMs, setProgressMs] = useState<number>(0);
  const [capturedCount, setCapturedCount] = useState<number>(0);
  const [lastLiveEventText, setLastLiveEventText] = useState<string>('');
  const [telemetry, setTelemetry] = useState<MicTelemetrySnapshot>({
    rms: 0,
    dbFs: -96,
    pitch: null,
  });
  const [evaluation, setEvaluation] = useState<SolfeggioEvaluationResult | null>(null);
  const [outcome, setOutcome] = useState<RecordedSolfeggioOutcome | null>(null);
  const [recalibrationApplied, setRecalibrationApplied] = useState<boolean>(false);
  const [micError, setMicError] = useState<string>('');
  const [tapFlash, setTapFlash] = useState<boolean>(false);

  // Preview & standalone reference cue audio state
  const [isPreviewing, setIsPreviewing] = useState<boolean>(false);
  const [isPlayingRefCue, setIsPlayingRefCue] = useState<boolean>(false);

  // Calibration state (supports both Mic and Tap/Keyboard/MIDI output sync)
  const [showCalibration, setShowCalibration] = useState<boolean>(false);
  const [calibrating, setCalibrating] = useState<boolean>(false);
  const [calibrationBeat, setCalibrationBeat] = useState<number>(0);
  const [calibrationMessage, setCalibrationMessage] = useState<string>('');

  // MIDI state
  const [midiDevices, setMidiDevices] = useState<string[]>([]);
  const [midiError, setMidiError] = useState<string>('');

  // Focused Leggio (full-viewport / landscape stand) state
  const [standMode, setStandMode] = useState<boolean>(false);

  // Runtime mutable refs for zero-latency event capture
  const capturedEventsRef = useRef<CapturedPerformanceEvent[]>([]);
  const lastCapturedEventsRef = useRef<CapturedPerformanceEvent[]>([]);
  const clockRef = useRef<ScheduledExerciseClock | null>(null);
  const previewClockRef = useRef<ScheduledExerciseClock | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const previewEpochRef = useRef<number>(0);
  const refCueStopRef = useRef<(() => void) | null>(null);
  const refCueTimerRef = useRef<number | null>(null);
  const runEpochRef = useRef<number>(0);
  const micMonitorRef = useRef<SolfeggioMicMonitor | null>(null);
  const calMonitorRef = useRef<SolfeggioMicMonitor | null>(null);
  const calTrackRef = useRef<CalibrationClickTrack | null>(null);
  const calRafRef = useRef<number | null>(null);
  const tapCalDeltasRef = useRef<number[]>([]);
  const midiHandleRef = useRef<MidiListenerHandle | null>(null);
  const rafLoopRef = useRef<number | null>(null);
  const calTimersRef = useRef<number[]>([]);
  const mainStoreRef = useRef(mainStore);
  mainStoreRef.current = mainStore;
  const solfeggioStoreRef = useRef(solfeggioStore);
  solfeggioStoreRef.current = solfeggioStore;

  const progression = useMemo(
    () => computeSolfeggioProgression(solfeggioStore.masteryMap),
    [solfeggioStore.masteryMap],
  );

  const courseModules = useMemo(() => getModulesByCourse(courseType), [courseType]);
  const activeProg = progression[selectedModuleId];
  const activeModule = activeProg.module;

  const exercise = useMemo(
    () =>
      generateSolfeggioExercise({
        moduleId: selectedModuleId,
        seed,
        bpm,
      }),
    [selectedModuleId, seed, bpm],
  );

  const stopPreview = useCallback(() => {
    previewEpochRef.current += 1;
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    if (previewClockRef.current) {
      previewClockRef.current.stop();
      previewClockRef.current = null;
    }
    if (refCueTimerRef.current !== null) {
      window.clearTimeout(refCueTimerRef.current);
      refCueTimerRef.current = null;
    }
    if (refCueStopRef.current) {
      refCueStopRef.current();
      refCueStopRef.current = null;
    }
    setIsPlayingRefCue(false);
    setIsPreviewing(false);
  }, []);

  const stopActiveRun = useCallback(() => {
    runEpochRef.current += 1;
    if (rafLoopRef.current !== null) {
      window.cancelAnimationFrame(rafLoopRef.current);
      rafLoopRef.current = null;
    }
    if (clockRef.current) {
      clockRef.current.stop();
      clockRef.current = null;
    }
    if (micMonitorRef.current) {
      micMonitorRef.current.stop();
      micMonitorRef.current = null;
    }
  }, []);

  const stopCalibration = useCallback(() => {
    for (const t of calTimersRef.current) {
      window.clearTimeout(t);
    }
    calTimersRef.current = [];
    if (calRafRef.current !== null) {
      window.cancelAnimationFrame(calRafRef.current);
      calRafRef.current = null;
    }
    if (calTrackRef.current) {
      calTrackRef.current.stop();
      calTrackRef.current = null;
    }
    if (calMonitorRef.current) {
      calMonitorRef.current.stop();
      calMonitorRef.current = null;
    }
    tapCalDeltasRef.current = [];
    setCalibrating(false);
    setCalibrationBeat(0);
  }, []);

  // Global cleanup on unmount
  useEffect(() => {
    return () => {
      stopActiveRun();
      stopPreview();
      stopCalibration();
      midiHandleRef.current?.disconnect();
      try {
        (screen.orientation as { unlock?: () => void } | undefined)?.unlock?.();
        if (document.fullscreenElement) {
          void document.exitFullscreen?.();
        }
      } catch {
        // Ignore browser restrictions
      }
    };
  }, [stopActiveRun, stopPreview, stopCalibration]);

  // Prevent PWA auto-reload while an exercise run is in progress
  useEffect(() => {
    if (phase !== 'intro' && phase !== 'count-in' && phase !== 'performing') return;
    return acquireExerciseBusyLock();
  }, [phase]);

  // Exit Leggio mode cleanly on Escape
  useEffect(() => {
    if (!standMode) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStandMode(false);
        try {
          (screen.orientation as { unlock?: () => void } | undefined)?.unlock?.();
          if (document.fullscreenElement) void document.exitFullscreen?.();
        } catch {
          // Ignore
        }
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [standMode]);

  const toggleStandMode = useCallback(async () => {
    const next = !standMode;
    setStandMode(next);
    if (next) {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Fullscreen unsupported on iOS Safari; CSS focused stand overlay still activates cleanly
      }
      try {
        const orientationApi = screen.orientation as { lock?: (mode: string) => Promise<void> } | undefined;
        await orientationApi?.lock?.('landscape');
      } catch {
        // WebKit/desktop browsers throw NotSupportedError for orientation.lock()
      }
    } else {
      try {
        (screen.orientation as { unlock?: () => void } | undefined)?.unlock?.();
      } catch {
        // Ignore
      }
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen?.();
        }
      } catch {
        // Ignore
      }
    }
  }, [standMode]);

  // Persist preference changes cleanly
  const updatePrefsInStore = useCallback(
    (patch: Partial<SolfeggioStoreState>) => {
      const next: SolfeggioStoreState = { ...solfeggioStoreRef.current, ...patch };
      saveSolfeggioStore(next);
      onUpdateStores(mainStoreRef.current, next);
    },
    [onUpdateStores],
  );

  const handleSelectCourse = (nextCourse: SolfeggioCourseType) => {
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    stopPreview();
    setCourseType(nextCourse);
    const defaultId = getDefaultModuleForCourse(nextCourse);
    const modDef = progression[defaultId].module;
    setSelectedModuleId(defaultId);
    setBpm(modDef.defaultBpm);
    setAnchorEveryBars(modDef.defaultAnchorBars);
    setEvaluation(null);
    setOutcome(null);
    setPhase('idle');
    setSeed((s) => s + 17);
  };

  const handleSelectModule = (modId: SolfeggioModuleId) => {
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    const prog = progression[modId];
    if (!prog.unlocked) return;
    stopPreview();
    setSelectedModuleId(modId);
    setBpm(prog.module.defaultBpm);
    setAnchorEveryBars(prog.module.defaultAnchorBars);
    setEvaluation(null);
    setOutcome(null);
    setPhase('idle');
    setSeed((s) => s + 29);
  };

  const handleSelectInputMode = async (mode: SolfeggioInputMode) => {
    setMicError('');
    setMidiError('');
    setInputMode(mode);
    updatePrefsInStore({ preferredInputMode: mode });

    if (mode !== 'midi' && midiHandleRef.current) {
      midiHandleRef.current.disconnect();
      midiHandleRef.current = null;
      setMidiDevices([]);
    }

    if (mode === 'midi') {
      try {
        midiHandleRef.current?.disconnect();
        const handle = await attachMidiNoteListener((midi, perfMs) => {
          const calTrack = calTrackRef.current;
          if (calTrack) {
            const calMs = calTrack.getMsFromPerf(perfMs);
            if (calMs >= 500) {
              let bestDelta = 9999;
              for (const target of calTrack.expectedOffsetsMs) {
                const d = calMs - target;
                if (Math.abs(d) < Math.abs(bestDelta)) bestDelta = d;
              }
              if (Math.abs(bestDelta) <= 320) {
                tapCalDeltasRef.current.push(bestDelta);
              }
            }
            return;
          }

          const clock = clockRef.current;
          if (!clock) {
            setLastLiveEventText(`MIDI rilevato · ${midiToItalianLabel(midi)}`);
            return;
          }
          const relMs = clock.getExerciseMsFromPerf(perfMs);
          if (relMs < -300) return;
          const ev: CapturedPerformanceEvent = {
            id: `midi_${capturedEventsRef.current.length + 1}`,
            timestampMs: relMs,
            source: 'midi',
            detectedMidi: midi,
            centsOff: 0,
            clarity: 1,
          };
          capturedEventsRef.current.push(ev);
          setCapturedCount(capturedEventsRef.current.length);
          setLastLiveEventText(`MIDI · ${midiToItalianLabel(midi)}`);
        });
        midiHandleRef.current = handle;
        setMidiDevices(handle.connectedDevices);
        if (handle.connectedDevices.length === 0) {
          setMidiError(
            'Nessun controller MIDI rilevato. Collega una tastiera USB o usa Microfono / Tap / Tastiera.',
          );
        }
      } catch (err) {
        setMidiError(
          err instanceof Error
            ? err.message
            : 'Impossibile accedere ai dispositivi MIDI in questo browser.',
        );
      }
    }
  };

  const recordManualEvent = useCallback(
    (source: 'tap' | 'keyboard', midi: number | null) => {
      const nowPerf = performance.now();

      // If 4-beat output latency calibration is running in non-mic mode, sample against click track
      const calTrack = calTrackRef.current;
      if (calTrack && calibrating) {
        const calMs = calTrack.getMsFromPerf(nowPerf);
        if (calMs >= 450) {
          let bestDelta = 9999;
          for (const target of calTrack.expectedOffsetsMs) {
            const d = calMs - target;
            if (Math.abs(d) < Math.abs(bestDelta)) bestDelta = d;
          }
          if (Math.abs(bestDelta) <= 320) {
            tapCalDeltasRef.current.push(bestDelta);
            setCalibrationMessage(
              `Colpo ${tapCalDeltasRef.current.length}/4 registrato (${bestDelta >= 0 ? `+${Math.round(bestDelta)}` : Math.round(bestDelta)}ms).`,
            );
          }
        }
        if (source === 'tap') {
          setTapFlash(true);
          window.setTimeout(() => setTapFlash(false), 110);
        }
        return;
      }

      const clock = clockRef.current;
      if (!clock) return;
      const relMs = clock.getExerciseMsFromPerf(nowPerf);
      // Discard stray hits during early pre-count beats while keeping slight anticipation on beat 1
      if (relMs < -300) return;

      capturedEventsRef.current.push({
        id: `${source}_${capturedEventsRef.current.length + 1}`,
        timestampMs: relMs,
        source,
        detectedMidi: midi,
        centsOff: midi !== null ? 0 : null,
        clarity: 1,
      });
      setCapturedCount(capturedEventsRef.current.length);
      setLastLiveEventText(
        midi !== null ? `${midiToItalianLabel(midi)}` : `Tap #${capturedEventsRef.current.length}`,
      );
      if (source === 'tap') {
        setTapFlash(true);
        window.setTimeout(() => setTapFlash(false), 110);
      }
    },
    [calibrating],
  );

  // Spacebar / J / F listener for zero-latency tap mode (and non-mic calibration)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeForTap =
        inputMode === 'tap' && (phase === 'count-in' || phase === 'performing');
      const activeForCal = calibrating && inputMode !== 'mic';
      if (!activeForTap && !activeForCal) return;

      if ((e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyF') && !e.repeat) {
        e.preventDefault();
        recordManualEvent('tap', null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inputMode, phase, calibrating, recordManualEvent]);

  // Standalone reference pitch + tonic triad cue for melodic ear centering
  const handlePlayReferenceCue = async () => {
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    if (exercise.tonicMidi === null) return;
    if (isPlayingRefCue) {
      stopPreview();
      return;
    }
    stopPreview();
    const handle = await playMelodicReferenceCue(
      exercise.tonicMidi,
      exercise.firstNoteMidi ?? exercise.tonicMidi,
    );
    refCueStopRef.current = handle.stop;
    setIsPlayingRefCue(true);
    refCueTimerRef.current = window.setTimeout(() => {
      refCueStopRef.current = null;
      setIsPlayingRefCue(false);
    }, handle.durationMs);
  };

  // Listen to preview completion
  const handleTogglePreview = async () => {
    if (isPreviewing) {
      stopPreview();
      return;
    }
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    stopPreview();
    const myEpoch = ++previewEpochRef.current;
    const clock = await startSolfeggioExerciseClock(exercise, {
      metronomeEnabled: true,
      guideEnabled: true,
      referenceIntroEnabled: false,
      anchorEveryBars: 0,
    });
    if (previewEpochRef.current !== myEpoch) {
      clock.stop();
      return;
    }
    previewClockRef.current = clock;
    setIsPreviewing(true);

    const totalMs =
      exercise.preCountBeats * exercise.preCountBeatMs + exercise.totalDurationMs + 320;
    previewTimerRef.current = window.setTimeout(() => {
      if (previewClockRef.current === clock) {
        stopPreview();
      }
    }, totalMs);
  };

  const handleStartExercise = async () => {
    // Prevent Spacebar from accidentally activating the previously clicked button
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    stopPreview();
    stopCalibration();
    stopActiveRun();
    const myEpoch = ++runEpochRef.current;

    setMicError('');
    setEvaluation(null);
    setOutcome(null);
    setRecalibrationApplied(false);
    capturedEventsRef.current = [];
    lastCapturedEventsRef.current = [];
    setCapturedCount(0);
    setLastLiveEventText('');
    setProgressMs(0);
    setPreCountNumber(1);

    let sharedCtx: AudioContext | null = null;
    if (inputMode === 'mic') {
      const monitor = new SolfeggioMicMonitor({
        courseType: exercise.courseType,
        sensitivity: micSensitivity,
        noiseFloorRms,
        onTelemetry: (snap) => setTelemetry(snap),
        onDetectedEvent: (ev) => {
          const clock = clockRef.current;
          if (!clock) return;
          if (ev.timestampMs < -240) return;
          capturedEventsRef.current.push({
            id: `mic_${capturedEventsRef.current.length + 1}`,
            timestampMs: ev.timestampMs,
            source: 'mic',
            detectedMidi: ev.detectedMidi,
            detectedFrequencyHz: ev.detectedFrequencyHz,
            centsOff: ev.centsOff,
            clarity: ev.clarity,
          });
          setCapturedCount(capturedEventsRef.current.length);
          setLastLiveEventText(
            ev.detectedMidi !== null
              ? `${midiToItalianLabel(ev.detectedMidi)} (${ev.detectedFrequencyHz ?? 0} Hz)`
              : `Attacco #${capturedEventsRef.current.length}`,
          );
        },
      });
      try {
        sharedCtx = await monitor.start();
        if (runEpochRef.current !== myEpoch) {
          monitor.stop();
          return;
        }
        micMonitorRef.current = monitor;
      } catch (err) {
        setMicError(
          err instanceof Error
            ? `${err.message} Puoi passare subito a Tap / Tastiera qui sopra.`
            : 'Accesso al microfono negato o non disponibile. Usa Tap / Tastiera come alternativa.',
        );
        return;
      }
    }

    const clock = await startSolfeggioExerciseClock(exercise, {
      ctx: sharedCtx,
      metronomeEnabled,
      guideEnabled,
      referenceIntroEnabled: exercise.courseType === 'melodic' ? referenceIntroEnabled : false,
      anchorEveryBars: exercise.courseType === 'melodic' ? anchorEveryBars : 0,
    });
    if (runEpochRef.current !== myEpoch) {
      clock.stop();
      micMonitorRef.current?.stop();
      micMonitorRef.current = null;
      return;
    }
    clockRef.current = clock;

    if (micMonitorRef.current) {
      micMonitorRef.current.updateOptions({
        getExerciseMs: (ctxTimeSec) => (ctxTimeSec - clock.exerciseStartCtxSec) * 1000,
      });
    }

    setPhase(clock.introDurationMs > 0 ? 'intro' : 'count-in');

    const finishExercise = async () => {
      const recordedEvents = [...capturedEventsRef.current];
      lastCapturedEventsRef.current = recordedEvents;
      stopActiveRun();
      const effectiveLatency = inputMode === 'mic' ? latencyOffsetMs : audioOutputLatencyMs;
      const evalResult = evaluateSolfeggioPerformance(exercise, recordedEvents, {
        inputMode,
        allowOctaveEquivalent,
        latencyOffsetMs: effectiveLatency,
      });
      setEvaluation(evalResult);
      setPhase('results');
      const saved = await recordCompletedSolfeggioSession(
        mainStoreRef.current,
        solfeggioStoreRef.current,
        evalResult,
      );
      onUpdateStores(saved.nextMainStore, saved.nextSolfeggioStore);
      setOutcome(saved);
    };

    const tick = () => {
      if (clockRef.current !== clock) return;
      const outputMs = clock.getCurrentOutputExerciseMs();
      const preCountTotalMs = exercise.preCountBeats * exercise.preCountBeatMs;

      if (outputMs < -preCountTotalMs) {
        setPhase('intro');
        setProgressMs(0);
        setPreCountNumber(0);
        rafLoopRef.current = window.requestAnimationFrame(tick);
        return;
      }

      if (outputMs < 0) {
        const elapsedPreMs = Math.max(0, preCountTotalMs + outputMs);
        const beatNum = Math.min(
          exercise.preCountBeats,
          Math.max(1, Math.floor(elapsedPreMs / exercise.preCountBeatMs) + 1),
        );
        setPreCountNumber(beatNum);
        setProgressMs(0);
        setPhase('count-in');
        rafLoopRef.current = window.requestAnimationFrame(tick);
        return;
      }

      if (outputMs <= exercise.totalDurationMs + 260) {
        setPhase('performing');
        setProgressMs(Math.min(exercise.totalDurationMs, Math.max(0, outputMs)));
        rafLoopRef.current = window.requestAnimationFrame(tick);
        return;
      }

      void finishExercise();
    };

    rafLoopRef.current = window.requestAnimationFrame(tick);
  };

  const handleAbortExercise = () => {
    stopActiveRun();
    setPhase('idle');
    setProgressMs(0);
    setPreCountNumber(0);
  };

  // Universal 4-Beat Calibration Wizard (Mic latency+noise OR Speaker/Bluetooth tap sync)
  const handleRunCalibration = async () => {
    if (calibrating) {
      stopCalibration();
      return;
    }
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMicError('');
    setCalibrating(true);
    setCalibrationBeat(0);
    tapCalDeltasRef.current = [];

    const micDeltas: number[] = [];
    const quietRmsSamples: number[] = [];
    let sharedCtx: AudioContext | null = null;
    let baseCtxSec = 0;

    if (inputMode === 'mic') {
      setCalibrationMessage('Ascolto rumore ambientale... Batti 4 colpi regolari sui click.');
      const calMonitor = new SolfeggioMicMonitor({
        courseType: 'rhythmic',
        sensitivity: micSensitivity,
        noiseFloorRms: 0.01,
        getExerciseMs: (t) => (t - baseCtxSec) * 1000,
        onTelemetry: (snap) => {
          setTelemetry(snap);
          if (sharedCtx && sharedCtx.currentTime - baseCtxSec < 0.7) {
            quietRmsSamples.push(snap.rms);
          }
        },
        onDetectedEvent: (ev) => {
          if (ev.timestampMs < 500) return;
          let bestDelta = 9999;
          for (const target of [800, 1600, 2400, 3200]) {
            const d = ev.timestampMs - target;
            if (Math.abs(d) < Math.abs(bestDelta)) bestDelta = d;
          }
          if (Math.abs(bestDelta) <= 280) {
            micDeltas.push(bestDelta);
          }
        },
      });

      try {
        sharedCtx = await calMonitor.start();
        calMonitorRef.current = calMonitor;
      } catch (err) {
        stopCalibration();
        setCalibrationMessage(
          err instanceof Error ? err.message : 'Microfono non accessibile per la calibrazione.',
        );
        return;
      }
    } else {
      setCalibrationMessage('Premi Spazio o batti sul pad esattamente sui 4 click audio.');
    }

    const track = await startCalibrationClickTrack(sharedCtx);
    calTrackRef.current = track;
    baseCtxSec = track.baseCtxSec;
    sharedCtx = track.ctx;

    const watchCalBeats = () => {
      if (calTrackRef.current !== track) return;
      const ms = track.getCurrentOutputMs();
      if (ms >= 800) {
        const beat = Math.min(4, Math.floor((ms - 800) / 800) + 1);
        setCalibrationBeat(beat);
      }
      if (ms <= 3900) {
        calRafRef.current = window.requestAnimationFrame(watchCalBeats);
      }
    };
    calRafRef.current = window.requestAnimationFrame(watchCalBeats);

    const endTimer = window.setTimeout(() => {
      const collectedTapDeltas = [...tapCalDeltasRef.current];
      stopCalibration();

      if (inputMode === 'mic') {
        const sortedQuiet = [...quietRmsSamples].sort((a, b) => a - b);
        const measuredFloor =
          sortedQuiet.length > 4
            ? Math.max(0.006, Math.min(0.08, sortedQuiet[Math.floor(sortedQuiet.length * 0.5)] * 1.15))
            : noiseFloorRms;

        let nextLatency = latencyOffsetMs;
        if (micDeltas.length >= 2) {
          const avgDelta = Math.round(micDeltas.reduce((a, b) => a + b, 0) / micDeltas.length);
          nextLatency = Math.max(-150, Math.min(280, avgDelta));
          setLatencyOffsetMs(nextLatency);
          setCalibrationMessage(
            `Calibrazione microfono completata (${micDeltas.length}/4 colpi): compensazione ${nextLatency >= 0 ? `+${nextLatency}` : nextLatency}ms.`,
          );
        } else {
          setCalibrationMessage(
            'Troppi pochi colpi rilevati. Avvicinati al microfono o aumenta leggermente la sensibilità.',
          );
        }

        setNoiseFloorRms(measuredFloor);
        updatePrefsInStore({
          micLatencyOffsetMs: nextLatency,
          noiseFloorRms: measuredFloor,
        });
      } else if (collectedTapDeltas.length >= 2) {
        const avgDelta = Math.round(
          collectedTapDeltas.reduce((a, b) => a + b, 0) / collectedTapDeltas.length,
        );
        const clamped = Math.max(-150, Math.min(280, avgDelta));
        setAudioOutputLatencyMs(clamped);
        updatePrefsInStore({ audioOutputLatencyMs: clamped });
        setCalibrationMessage(
          `Sincronia casse/cuffie salvata (${collectedTapDeltas.length}/4 colpi): compensazione ${clamped >= 0 ? `+${clamped}` : clamped}ms.`,
        );
      } else {
        setCalibrationMessage(
          'Premi Spazio o tocca il pad almeno 2 volte sui click per misurare la latenza delle cuffie.',
        );
      }
    }, 4050);
    calTimersRef.current.push(endTimer);
  };

  const nextCourseModule = useMemo(() => {
    const idx = courseModules.findIndex((m) => m.id === selectedModuleId);
    if (idx < 0 || idx >= courseModules.length - 1) return null;
    const candidate = courseModules[idx + 1];
    return progression[candidate.id].unlocked ? candidate : null;
  }, [courseModules, selectedModuleId, progression]);

  const isBusy = phase === 'intro' || phase === 'count-in' || phase === 'performing';
  const accentHex = courseType === 'melodic' ? '#9E4F7E' : '#5562C8';

  return (
    <div className="space-y-6 min-w-0">
      {/* Header & Course Path Selector */}
      <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-7 min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#555C78]">
              <span className="font-semibold text-[#171A2B]">Corso di Solfeggio</span>
              <span aria-hidden="true">·</span>
              <span>Spartiti alphaTab</span>
              <span aria-hidden="true">·</span>
              <span>Valutazione deterministica live</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171A2B]">
              {courseType === 'rhythmic'
                ? '01. Solfeggio Ritmico Progressivo'
                : '02. Solfeggio Melodico Cantato & Suonato'}
            </h1>
            <p className="text-sm text-[#4A506B] max-w-2xl">
              {courseType === 'rhythmic'
                ? 'Allena la tenuta del tempo, le pause e le suddivisioni battendo le mani al microfono, con Tap o Spazio.'
                : 'Leggi in chiave di violino e intona con voce, strumento reale, tastiera o controller MIDI con rilevatore YIN.'}
            </p>
          </div>

          {/* Two-Course Segmented Switch */}
          <div
            role="tablist"
            aria-label="Percorso di Solfeggio"
            className="w-full sm:w-auto grid sm:inline-grid grid-cols-2 p-1 rounded-2xl bg-[#F3F5FC] border border-[#DCE0F2] shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={courseType === 'rhythmic'}
              disabled={isBusy}
              onClick={() => handleSelectCourse('rhythmic')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                courseType === 'rhythmic'
                  ? 'bg-white text-[#5562C8] shadow-xs border border-[#DCE0F2]'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              01. Ritmico
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={courseType === 'melodic'}
              disabled={isBusy}
              onClick={() => handleSelectCourse('melodic')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                courseType === 'melodic'
                  ? 'bg-white text-[#9E4F7E] shadow-xs border border-[#EADCE5]'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              02. Melodico
            </button>
          </div>
        </div>

        {/* 4 Progressive Modules Grid */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {courseModules.map((mod) => {
            const prog = progression[mod.id];
            const m = prog.mastery;
            const selected = mod.id === selectedModuleId;
            return (
              <button
                key={mod.id}
                type="button"
                disabled={!prog.unlocked || isBusy}
                onClick={() => handleSelectModule(mod.id)}
                className={`text-left rounded-2xl border p-4 transition-all flex flex-col justify-between gap-2.5 min-h-[120px] ${
                  !prog.unlocked
                    ? 'border-[#E8EBF5] bg-[#FAFBFD] opacity-75 cursor-not-allowed'
                    : selected
                      ? courseType === 'melodic'
                        ? 'border-[#9E4F7E] bg-[#FDF8FB]'
                        : 'border-[#5562C8] bg-[#F7F8FE]'
                      : 'border-[#DCE0F2] bg-white hover:border-[#B8C0E6]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    <span className="font-semibold text-[#171A2B]">{mod.code}</span>
                    {!prog.unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-[#8C93AE]" />
                    ) : m && m.seal !== 'none' ? (
                      <span className={`font-sans font-semibold ${SEAL_TEXT_COLOR[m.seal]}`}>
                        {SEAL_LABELS[m.seal]}
                      </span>
                    ) : (
                      <span className="font-sans text-[#6A7291]">Attivo</span>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#171A2B] leading-snug">
                    {mod.title}
                  </div>
                  <p className="text-xs text-[#555C78] leading-snug">{mod.focusSummary}</p>
                </div>

                {prog.unlocked ? (
                  <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#4A506B]">
                    <span>{m ? `${m.bestAccuracyPct}%` : '—'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{m ? `±${m.bestMeanAbsDeltaMs}ms` : `${mod.defaultBpm} BPM`}</span>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#7D85A2] leading-snug">{prog.lockReason}</p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Live Stage: Score + Compact Single-Row Controls + Telemetry */}
      <section
        className={
          standMode
            ? 'fixed inset-0 z-50 bg-[#F8F9FD] p-3 sm:p-5 overflow-y-auto flex flex-col gap-3'
            : 'rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-7 space-y-5 min-w-0'
        }
      >
        {/* Compact Control Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E8EBF5] ${
            standMode ? 'bg-white rounded-2xl border p-2.5 sm:px-4' : 'pb-4'
          }`}
        >
          {/* Input Mode Switcher */}
          <div className="flex flex-wrap items-center gap-1.5">
            {INPUT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = inputMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleSelectInputMode(opt.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#171A2B] bg-[#171A2B] text-white'
                      : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Tempo, Metronome, Guide, Leggio & Calibration */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] px-3 py-1.5 min-h-[44px]">
              <button
                type="button"
                disabled={isBusy || bpm <= activeModule.minBpm}
                onClick={() => setBpm((b) => Math.max(activeModule.minBpm, b - 4))}
                className="w-7 h-7 rounded-lg hover:bg-white text-sm font-semibold text-[#171A2B] disabled:opacity-40"
                aria-label="Riduci BPM"
              >
                -
              </button>
              <span className="font-mono tabular-nums text-xs font-semibold text-[#171A2B] w-16 text-center">
                {bpm} BPM
              </span>
              <button
                type="button"
                disabled={isBusy || bpm >= activeModule.maxBpm}
                onClick={() => setBpm((b) => Math.min(activeModule.maxBpm, b + 4))}
                className="w-7 h-7 rounded-lg hover:bg-white text-sm font-semibold text-[#171A2B] disabled:opacity-40"
                aria-label="Aumenta BPM"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setMetronomeEnabled((v) => !v)}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                metronomeEnabled
                  ? 'border-[#5562C8] bg-[#F7F8FE] text-[#3945A8]'
                  : 'border-[#DCE0F2] bg-white text-[#6A7291]'
              }`}
            >
              {metronomeEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Metronomo
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setGuideEnabled((v) => !v)}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                guideEnabled
                  ? 'border-[#9E4F7E] bg-[#FDF8FB] text-[#9E4F7E]'
                  : 'border-[#DCE0F2] bg-white text-[#6A7291]'
              }`}
            >
              Guida {guideEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setShowCalibration((v) => !v)}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                showCalibration
                  ? 'border-[#171A2B] bg-[#F3F5FC] text-[#171A2B]'
                  : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {inputMode === 'mic' ? 'Calibra Mic' : 'Sincronizza Audio'}
            </button>

            <button
              type="button"
              onClick={() => void toggleStandMode()}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                standMode
                  ? 'border-[#171A2B] bg-[#171A2B] text-white'
                  : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
              }`}
              title="Vista Leggio a schermo intero (consigliata in orizzontale su smartphone)"
            >
              {standMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{standMode ? 'Esci da Leggio' : 'Leggio'}</span>
            </button>
          </div>
        </div>

        {standMode && (
          <p className="md:hidden portrait:block hidden text-[11px] text-[#555C78] px-1">
            Suggerimento: ruota il telefono in orizzontale per leggere fino a 4 battute per riga senza scorrere.
          </p>
        )}

        {/* Melodic Ear Centering & Progressive Measure Anchors Controls */}
        {courseType === 'melodic' && (
          <div className="rounded-2xl border border-[#EADCE5] bg-[#FDF8FB] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setReferenceIntroEnabled((v) => !v)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  referenceIntroEnabled
                    ? 'border-[#9E4F7E] bg-white text-[#9E4F7E]'
                    : 'border-[#E5D7E0] bg-white/60 text-[#6A7291]'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                Intonazione iniziale {referenceIntroEnabled ? 'ON' : 'OFF'}
              </button>

              <span className="text-xs text-[#6A5A65] hidden sm:inline">
                Riferimento {midiToItalianLabel(exercise.tonicMidi)} →{' '}
                {midiToItalianLabel(exercise.firstNoteMidi)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6A5A65] mr-1">
                Appoggio 1ª nota:
              </span>
              {(
                [
                  { value: 1, label: 'Ogni misura' },
                  { value: 2, label: 'Ogni 2' },
                  { value: 4, label: 'Ogni 4' },
                  { value: 0, label: 'Solo inizio' },
                ] as { value: MelodicAnchorInterval; label: string }[]
              ).map((opt) => {
                const selected = !guideEnabled && anchorEveryBars === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isBusy || guideEnabled}
                    onClick={() => setAnchorEveryBars(opt.value)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
                      selected
                        ? 'border-[#9E4F7E] bg-[#9E4F7E] text-white'
                        : 'border-[#E5D7E0] bg-white text-[#4A506B] hover:border-[#9E4F7E]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Universal Calibration Drawer (Mic OR Bluetooth/Speaker Output Sync) */}
        {showCalibration && (
          <div className="rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#171A2B]">
                  {inputMode === 'mic'
                    ? 'Calibrazione Latenza & Sensibilità Microfono'
                    : 'Sincronizzazione Casse / Cuffie Bluetooth'}
                </h2>
                <p className="text-xs text-[#555C78]">
                  {inputMode === 'mic'
                    ? 'Compensa il ritardo hardware di microfono/altoparlanti e misura il rumore ambientale.'
                    : 'Compensa eventuali ritardi di cuffie Bluetooth o driver audio rispetto a Spazio / Tap / MIDI.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRunCalibration()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4653B8] transition-colors shrink-0"
              >
                {calibrating
                  ? `Battito ${calibrationBeat || '…'}/4 · Ferma`
                  : 'Avvia sync 4 battiti'}
              </button>
            </div>

            {calibrationMessage && (
              <p className="text-xs font-medium text-[#171A2B]">{calibrationMessage}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {inputMode === 'mic' ? (
                <>
                  <label className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#4A506B]">
                      <span>Compensazione latenza mic</span>
                      <span className="font-mono tabular-nums font-semibold text-[#171A2B]">
                        {latencyOffsetMs >= 0 ? `+${latencyOffsetMs}ms` : `${latencyOffsetMs}ms`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-150}
                      max={280}
                      step={5}
                      value={latencyOffsetMs}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setLatencyOffsetMs(val);
                        updatePrefsInStore({ micLatencyOffsetMs: val });
                      }}
                      className="w-full accent-[#5562C8]"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#4A506B]">
                      <span>Sensibilità attacco</span>
                      <span className="font-mono tabular-nums font-semibold text-[#171A2B]">
                        {micSensitivity.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.1}
                      value={micSensitivity}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setMicSensitivity(val);
                        updatePrefsInStore({ micSensitivity: val });
                      }}
                      className="w-full accent-[#5562C8]"
                    />
                  </label>
                </>
              ) : (
                <label className="space-y-1.5 sm:col-span-2">
                  <div className="flex items-center justify-between text-xs text-[#4A506B]">
                    <span>Ritardo uscita audio (casse / Bluetooth)</span>
                    <span className="font-mono tabular-nums font-semibold text-[#171A2B]">
                      {audioOutputLatencyMs >= 0
                        ? `+${audioOutputLatencyMs}ms`
                        : `${audioOutputLatencyMs}ms`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-150}
                    max={280}
                    step={5}
                    value={audioOutputLatencyMs}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAudioOutputLatencyMs(val);
                      updatePrefsInStore({ audioOutputLatencyMs: val });
                    }}
                    className="w-full accent-[#5562C8]"
                  />
                </label>
              )}

              {courseType === 'melodic' && (
                <div className="flex items-center justify-between rounded-xl border border-[#DCE0F2] bg-white px-3 py-2">
                  <span className="text-xs font-medium text-[#4A506B]">
                    Accetta ottave equivalenti
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !allowOctaveEquivalent;
                      setAllowOctaveEquivalent(next);
                      updatePrefsInStore({ allowOctaveEquivalent: next });
                    }}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                      allowOctaveEquivalent
                        ? 'bg-[#9E4F7E] text-white'
                        : 'bg-[#F3F5FC] text-[#4A506B]'
                    }`}
                  >
                    {allowOctaveEquivalent ? 'Sì' : 'Esatta'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Inline Error Banners (Mic or MIDI) */}
        {(micError || midiError) && (
          <div className="rounded-2xl border border-[#EADCE5] bg-[#FDF9FB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#9E4F7E]">
            <span>{micError || midiError}</span>
            <button
              type="button"
              onClick={() => void handleSelectInputMode(courseType === 'melodic' ? 'keyboard' : 'tap')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#171A2B] text-white font-semibold shrink-0"
            >
              Passa a {courseType === 'melodic' ? 'Tastiera' : 'Tap / Spazio'}
            </button>
          </div>
        )}

        {/* Exercise Stage Metadata + Live Pre-Count Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[#555C78]">
            <span className="font-semibold text-[#171A2B]">
              {activeModule.code} · {activeModule.title}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {exercise.timeSignature.numerator}/{exercise.timeSignature.denominator}
            </span>
            <span aria-hidden="true">·</span>
            <span>{exercise.barsCount} battute</span>
            <span aria-hidden="true">·</span>
            <span>{exercise.soundedEventsCount} eventi attesi</span>
          </div>

          {phase === 'intro' && (
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#9E4F7E]">
              <Music className="w-4 h-4 animate-pulse" />
              <span>
                Ascolta riferimento tonale ({midiToItalianLabel(exercise.tonicMidi)} – triade →{' '}
                {midiToItalianLabel(exercise.firstNoteMidi)})…
              </span>
            </div>
          )}

          {phase === 'count-in' && (
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="text-xs uppercase tracking-wider text-[#555C78]">Preparati</span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: exercise.preCountBeats }, (_, idx) => {
                  const beat = idx + 1;
                  const active = beat === preCountNumber;
                  const passed = beat < preCountNumber;
                  return (
                    <span
                      key={beat}
                      className={`w-7 h-7 rounded-lg font-mono tabular-nums text-xs font-bold flex items-center justify-center border transition-all ${
                        active
                          ? 'text-white border-transparent scale-105'
                          : passed
                            ? 'bg-[#EEF0FC] text-[#5562C8] border-[#DCE0F2]'
                            : 'bg-[#FAFBFD] text-[#8C93AE] border-[#E6E9F5]'
                      }`}
                      style={active ? { backgroundColor: accentHex } : undefined}
                    >
                      {beat}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {phase === 'performing' && (
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#171A2B]">
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: accentHex }} />
              <span>
                In corso · {capturedCount} rilevati
                {lastLiveEventText ? ` · ${lastLiveEventText}` : ''}
              </span>
            </div>
          )}
        </div>

        {/* alphaTab Dynamic Sheet Music Canvas */}
        <AlphaTabScore
          exercise={exercise}
          courseType={exercise.courseType}
          isCountingIn={phase === 'intro' || phase === 'count-in'}
          isPerforming={phase === 'performing'}
          progressMs={progressMs}
          beatResults={evaluation?.beatResults ?? null}
          focusedStandMode={standMode}
        />

        {/* Action Transport Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {isBusy ? (
              <button
                type="button"
                onClick={handleAbortExercise}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#C6384B] text-white text-sm font-semibold flex items-center gap-2 hover:bg-[#AE2E3F] transition-colors"
              >
                <Square className="w-4 h-4 fill-current" />
                Ferma esercizio
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStartExercise()}
                className="min-h-[48px] px-6 py-2.5 rounded-xl text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-xs"
                style={{ backgroundColor: accentHex }}
              >
                <Play className="w-4 h-4 fill-current" />
                {phase === 'results' ? 'Ripeti questo spartito' : 'Avvia Esercizio'}
              </button>
            )}

            {courseType === 'melodic' && exercise.tonicMidi !== null && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handlePlayReferenceCue()}
                className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-40 ${
                  isPlayingRefCue
                    ? 'border-[#9E4F7E] bg-[#FDF8FB] text-[#9E4F7E]'
                    : 'border-[#EADCE5] bg-[#FDF8FB] text-[#7B3B61] hover:bg-[#F8EDF4]'
                }`}
              >
                <Music className="w-4 h-4" />
                {isPlayingRefCue
                  ? 'Stop nota rif.'
                  : `Nota rif. (${midiToItalianLabel(exercise.firstNoteMidi)})`}
              </button>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleTogglePreview()}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE0F2] bg-white text-sm font-semibold text-[#171A2B] flex items-center gap-2 hover:bg-[#F7F8FC] disabled:opacity-40"
            >
              <Volume2 className="w-4 h-4" />
              {isPreviewing ? 'Ferma ascolto' : 'Ascolta esempio'}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                stopPreview();
                setEvaluation(null);
                setOutcome(null);
                setPhase('idle');
                setSeed((s) => s + 13);
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE0F2] bg-white text-sm font-medium text-[#4A506B] flex items-center gap-2 hover:bg-[#F7F8FC] disabled:opacity-40"
            >
              <RefreshCw className="w-4 h-4" />
              Nuovo spartito
            </button>
          </div>

          {/* Live Mic Telemetry Readout */}
          {inputMode === 'mic' && (
            <div className="w-full sm:w-auto flex items-center gap-3 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] px-3.5 py-2 min-h-[48px] min-w-0">
              <Activity className="w-4 h-4 text-[#5562C8] shrink-0" />
              <div className="w-20 sm:w-24 h-2 rounded-full bg-[#E6E9F6] overflow-hidden shrink-0">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${Math.min(100, Math.round(telemetry.rms * 420))}%`,
                    backgroundColor: accentHex,
                  }}
                />
              </div>
              <span className="font-mono tabular-nums text-xs text-[#171A2B] truncate">
                {courseType === 'melodic' && telemetry.pitch
                  ? `${telemetry.pitch.noteLabel} · ${telemetry.pitch.frequencyHz} Hz (${telemetry.pitch.centsOff >= 0 ? `+${telemetry.pitch.centsOff}` : telemetry.pitch.centsOff}c)`
                  : `Livello ${telemetry.dbFs} dB`}
              </span>
            </div>
          )}

          {inputMode === 'midi' && (
            <div className="text-xs text-[#4A506B] font-mono tabular-nums">
              {midiDevices.length > 0
                ? `MIDI attivo: ${midiDevices.join(', ')}`
                : 'In attesa di dispositivo MIDI'}
            </div>
          )}
        </div>

        {/* Interactive Fallback Controls (Thumb-Friendly Touch Pad or Piano Keyboard) */}
        {inputMode === 'tap' && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              recordManualEvent('tap', null);
            }}
            className={`w-full min-h-[88px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-all touch-manipulation select-none ${
              tapFlash
                ? 'border-[#5562C8] bg-[#EEF0FC] text-[#3945A8] scale-[0.995]'
                : 'border-[#C6CCE8] bg-[#FAFBFD] text-[#171A2B] hover:border-[#5562C8]'
            }`}
          >
            <span className="text-base font-semibold">
              Batti qui o premi Spazio a tempo
            </span>
            <span className="text-xs text-[#555C78] font-mono tabular-nums">
              {isBusy ? `Eventi registrati: ${capturedCount}` : 'Pronto al tocco a bassa latenza'}
            </span>
          </button>
        )}

        {inputMode === 'keyboard' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#555C78]">
              <span>
                Suona le note direttamente sulla tastiera ({courseType === 'melodic' ? 'Do4 – Mi5' : 'qualsiasi tasto per il ritmo'})
              </span>
              <span className="font-mono tabular-nums">Eventi: {capturedCount}</span>
            </div>
            <MiniPianoKeyboard
              startMidi={60}
              endMidi={76}
              interactive
              showLabels
              onToggleMidi={(midi) => recordManualEvent('keyboard', midi)}
            />
          </div>
        )}
      </section>

      {/* Post-Performance Deterministic Summary & Note-by-Note Breakdown */}
      {phase === 'results' && evaluation && (
        <section className="rounded-3xl border border-[#DCE0F2] bg-white p-5 sm:p-7 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E8EBF5]">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#555C78]">
                <CheckCircle2 className="w-4 h-4 text-[#0F7B55]" />
                <span>Valutazione completata</span>
                <span aria-hidden="true">·</span>
                <span className={SEAL_TEXT_COLOR[evaluation.earnedSeal]}>
                  Sigillo {SEAL_LABELS[evaluation.earnedSeal]}
                </span>
                {outcome && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums font-semibold text-[#5562C8]">
                      +{outcome.totalXpEarned} XP
                      {outcome.consistencyBonusXp > 0
                        ? ` (+${outcome.consistencyBonusXp} costanza)`
                        : ''}
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#171A2B]">
                Precisione complessiva {evaluation.overallAccuracyPct}%
              </h2>
              <p className="text-xs text-[#555C78]">
                {outcome?.qualifiesForStreak
                  ? 'Sessione valida per la serie giornaliera (≥ 5 note con ≥ 70%).'
                  : 'Per sbloccare il modulo successivo serve almeno il 75% con tempo controllato.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {evaluation.overallAccuracyPct < 75 && bpm > activeModule.minBpm && (
                <button
                  type="button"
                  onClick={() => {
                    setBpm((b) => Math.max(activeModule.minBpm, b - 10));
                    setEvaluation(null);
                    setOutcome(null);
                    setPhase('idle');
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] text-xs font-semibold text-[#171A2B] flex items-center gap-1.5 hover:bg-[#F1F4FC]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Riprova a {Math.max(activeModule.minBpm, bpm - 10)} BPM
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setEvaluation(null);
                  setOutcome(null);
                  setPhase('idle');
                  setSeed((s) => s + 31);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE0F2] bg-white text-xs font-semibold text-[#171A2B] hover:bg-[#F7F8FC]"
              >
                Nuova partitura
              </button>

              {nextCourseModule && (
                <button
                  type="button"
                  onClick={() => handleSelectModule(nextCourseModule.id)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F7B55] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#0C6847]"
                >
                  <Award className="w-3.5 h-3.5" />
                  Passa a {nextCourseModule.code}
                </button>
              )}
            </div>
          </div>

          {/* Smart Systematic Hardware Bias Compensation Banner (Bluetooth / Driver Latency) */}
          {(() => {
            if (recalibrationApplied) {
              return (
                <div className="rounded-2xl border border-[#DCEAE4] bg-[#F6FBF9] p-3.5 text-xs text-[#0F7B55] font-medium">
                  Compensazione salvata ({inputMode === 'mic' ? `${latencyOffsetMs >= 0 ? `+${latencyOffsetMs}` : latencyOffsetMs}ms` : `${audioOutputLatencyMs >= 0 ? `+${audioOutputLatencyMs}` : audioOutputLatencyMs}ms`}). Premi &ldquo;Ripeti questo spartito&rdquo; per convalidare punteggio, XP e sigillo con il nuovo allineamento.
                </div>
              );
            }

            const matchedCount = evaluation.beatResults.filter(
              (b) => b.deltaMs !== null && b.status !== 'extra-on-rest',
            ).length;
            const hasSystematicOffset =
              matchedCount >= 2 &&
              Math.abs(evaluation.meanSignedDeltaMs) >= 60 &&
              evaluation.deltaStdDevMs <= 65;

            const currentOffset = inputMode === 'mic' ? latencyOffsetMs : audioOutputLatencyMs;

            if (hasSystematicOffset) {
              const proposedOffset = Math.max(
                -150,
                Math.min(280, Math.round(currentOffset + evaluation.meanSignedDeltaMs)),
              );

              return (
                <div className="rounded-2xl border border-[#D4DBF7] bg-[#F5F7FE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#3945A8]">
                      Rilevato scarto costante hardware (media{' '}
                      {evaluation.meanSignedDeltaMs >= 0
                        ? `+${evaluation.meanSignedDeltaMs}`
                        : evaluation.meanSignedDeltaMs}
                      ms · stabilità ±{evaluation.deltaStdDevMs}ms)
                    </div>
                    <p className="text-xs text-[#4A506B]">
                      Il tuo tempo è regolare ma spostato rispetto al click (frequente con cuffie Bluetooth o driver audio). Applica la compensazione per allineare le prossime esecuzioni.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (inputMode === 'mic') {
                        setLatencyOffsetMs(proposedOffset);
                        updatePrefsInStore({ micLatencyOffsetMs: proposedOffset });
                      } else {
                        setAudioOutputLatencyMs(proposedOffset);
                        updatePrefsInStore({ audioOutputLatencyMs: proposedOffset });
                      }
                      const recomputed = evaluateSolfeggioPerformance(
                        exercise,
                        lastCapturedEventsRef.current,
                        {
                          inputMode,
                          allowOctaveEquivalent,
                          latencyOffsetMs: proposedOffset,
                        },
                      );
                      setEvaluation(recomputed);
                      setRecalibrationApplied(true);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4653B8] transition-colors shrink-0"
                  >
                    Compensa {proposedOffset >= 0 ? `+${proposedOffset}` : proposedOffset}ms e ricalcola
                  </button>
                </div>
              );
            }

            const highInputsManyMisses =
              evaluation.missedCount >= 3 &&
              lastCapturedEventsRef.current.length >= Math.max(3, Math.floor(exercise.soundedEventsCount * 0.5));
            if (highInputsManyMisses) {
              return (
                <div className="rounded-2xl border border-[#D4DBF7] bg-[#F5F7FE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#3945A8]">
                      Molti colpi rilevati ma fuori finestra ({lastCapturedEventsRef.current.length} input registrati)
                    </div>
                    <p className="text-xs text-[#4A506B]">
                      Se stai usando cuffie Bluetooth o schede audio esterne, esegui la sincronizzazione guidata in 4 battiti.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCalibration(true);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4653B8] transition-colors shrink-0"
                  >
                    Apri Sync Audio 4 battiti
                  </button>
                </div>
              );
            }

            return null;
          })()}

          {/* 4 Key Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-4">
              <div className="text-xs text-[#555C78]">Precisione Ritmica</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#171A2B]">
                {evaluation.timingAccuracyPct}%
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-[#6A7291]">
                {evaluation.perfectCount} perfette · {evaluation.goodCount} a tempo
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-4">
              <div className="text-xs text-[#555C78]">
                {evaluation.courseType === 'melodic' ? 'Intonazione' : 'Scarto Medio'}
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#171A2B]">
                {evaluation.courseType === 'melodic'
                  ? `${evaluation.pitchAccuracyPct}%`
                  : `±${evaluation.meanAbsDeltaMs}ms`}
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-[#6A7291]">
                {evaluation.courseType === 'melodic'
                  ? `Scarto ±${evaluation.meanAbsDeltaMs}ms`
                  : `${evaluation.earlyCount} ant · ${evaluation.lateCount} rit`}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-4">
              <div className="text-xs text-[#555C78]">Note Mancate</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#171A2B]">
                {evaluation.missedCount}
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-[#6A7291]">
                su {evaluation.soundedCount} attese
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-4">
              <div className="text-xs text-[#555C78]">Errori su Pause / Altezza</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#171A2B]">
                {evaluation.extraOnRestCount + evaluation.wrongPitchCount}
              </div>
              <div className="mt-1 text-[11px] font-mono tabular-nums text-[#6A7291]">
                {evaluation.extraOnRestCount} su pause · {evaluation.wrongPitchCount} altezza
              </div>
            </div>
          </div>

          {/* Note-by-Note Deterministic Timeline */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#555C78]">
              Analisi Nota per Nota
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {evaluation.beatResults.map((b) => {
                let statusColor = 'text-[#0F7B55]';
                let borderStyle = 'border-[#DCEAE4] bg-[#F6FBF9]';
                if (b.status === 'early' || b.status === 'late') {
                  statusColor = 'text-[#B57B0A]';
                  borderStyle = 'border-[#EFE2C6] bg-[#FDFBF4]';
                } else if (
                  b.status === 'missed' ||
                  b.status === 'wrong-pitch' ||
                  b.status === 'extra-on-rest'
                ) {
                  statusColor = 'text-[#C6384B]';
                  borderStyle = 'border-[#F0D6DA] bg-[#FDF7F8]';
                } else if (b.status === 'rest-ok' || b.status === 'tie-hold') {
                  statusColor = 'text-[#555C78]';
                  borderStyle = 'border-[#E6E9F5] bg-[#FAFBFD]';
                }

                return (
                  <div
                    key={b.expectedIndex}
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${borderStyle}`}
                  >
                    <div className="min-w-0">
                      <span className="font-mono tabular-nums text-[#6A7291]">
                        B{b.barIndex + 1} ·{' '}
                      </span>
                      <span className="font-semibold text-[#171A2B]">{b.expectedLabel}</span>
                    </div>
                    <span className={`font-medium truncate font-mono tabular-nums ${statusColor}`}>
                      {b.feedbackLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
