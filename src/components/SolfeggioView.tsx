import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SEAL_LABELS } from '../shared/learningEngine';
import {
  computeAutoLatencyCompensation,
  computeMelodicSectionProgression,
  computeRhythmicSectionProgression,
  computeSolfeggioProgression,
  evaluateSolfeggioPerformance,
  findBestVocalLatencyEvaluation,
  generateSolfeggioExercise,
  getDefaultModuleForCourse,
  getModulesByCourse,
  getModulesBySection,
  getSectionsForCourse,
  inferVocalOctaveShift,
  MELODIC_SECTION_MAP,
  midiToItalianLabel,
  midiToItalianNoteNameOnly,
  RHYTHMIC_SECTION_MAP,
} from '../shared/solfeggioEngine';
import type {
  CapturedPerformanceEvent,
  CapturedPitchFrame,
  MelodicAnchorInterval,
  MelodicGuideTimbre,
  MelodicVoiceOctaveShift,
  SolfeggioCourseType,
  SolfeggioEvaluationResult,
  SolfeggioInputMode,
  SolfeggioModuleId,
  SolfeggioSectionId,
} from '../shared/solfeggioTypes';
import type { MasterySeal } from '../shared/types';
import {
  attachMidiNoteListener,
  playMelodicReferenceCue,
  playSingleMelodicGuideSample,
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
  recordSectionSkipExamSession,
  saveSolfeggioStore,
  type RecordedSectionSkipOutcome,
  type RecordedSolfeggioOutcome,
  type SolfeggioStoreState,
} from '../lib/solfeggioStorage';
import type { LocalStoreSnapshot } from '../lib/storage';
import { acquireExerciseBusyLock } from '../lib/pwaUpdater';
import { AlphaTabScore } from './AlphaTabScore';
import { MiniPianoKeyboard } from './MiniPianoKeyboard';
import { SolfeggioFundamentalsView } from './SolfeggioFundamentalsView';
import { computeFundamentalsProgress } from '../shared/fundamentalsEngine';

interface SolfeggioViewProps {
  mainStore: LocalStoreSnapshot;
  solfeggioStore: SolfeggioStoreState;
  onUpdateStores: (nextMain: LocalStoreSnapshot, nextSolfeggio: SolfeggioStoreState) => void;
  onExerciseFocusChange?: (focused: boolean) => void;
}

type RunPhase = 'idle' | 'intro' | 'count-in' | 'performing' | 'results';

const INPUT_OPTIONS: {
  id: SolfeggioInputMode;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'mic', label: 'Microfono', mobileLabel: 'Mic', icon: Mic },
  { id: 'tap', label: 'Tap / Spazio', mobileLabel: 'Batti', icon: Hand },
  { id: 'keyboard', label: 'Tastiera', mobileLabel: 'Tastiera', icon: Piano },
  { id: 'midi', label: 'MIDI', mobileLabel: 'MIDI', icon: Radio },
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
  onExerciseFocusChange,
}) => {
  const [activeSection, setActiveSection] = useState<'fundamentals' | SolfeggioCourseType>(() => {
    const hasPracticeHistory = Object.keys(solfeggioStore.masteryMap).length > 0;
    const fundDone = computeFundamentalsProgress(solfeggioStore.fundamentalsMastery).completed;
    return !hasPracticeHistory && !fundDone ? 'fundamentals' : 'rhythmic';
  });
  const [courseType, setCourseType] = useState<SolfeggioCourseType>('rhythmic');
  const [selectedRhythmicSection, setSelectedRhythmicSection] = useState<SolfeggioSectionId>('A');
  const [selectedMelodicSection, setSelectedMelodicSection] = useState<SolfeggioSectionId>('A');
  const [selectedModuleId, setSelectedModuleId] = useState<SolfeggioModuleId>('ritmico-1');
  const [activeSkipTarget, setActiveSkipTarget] = useState<{
    courseType: SolfeggioCourseType;
    sectionId: SolfeggioSectionId;
  } | null>(null);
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
  const [melodicReferenceOctaveShift, setMelodicReferenceOctaveShift] =
    useState<MelodicVoiceOctaveShift>(solfeggioStore.melodicReferenceOctaveShift);
  const [melodicGuideTimbre, setMelodicGuideTimbre] = useState<MelodicGuideTimbre>(
    solfeggioStore.melodicGuideTimbre,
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
  const [skipOutcome, setSkipOutcome] = useState<RecordedSectionSkipOutcome | null>(null);
  const [lastVocalFramesCount, setLastVocalFramesCount] = useState<number>(0);
  const [micError, setMicError] = useState<string>('');
  const [micTesting, setMicTesting] = useState<boolean>(false);
  const [tapFlash, setTapFlash] = useState<boolean>(false);

  // Preview & standalone reference cue audio state
  const [isPreviewing, setIsPreviewing] = useState<boolean>(false);
  const [previewStage, setPreviewStage] = useState<'idle' | 'count-in' | 'performing'>('idle');
  const [previewCountBeat, setPreviewCountBeat] = useState<number>(0);
  const [previewProgressMs, setPreviewProgressMs] = useState<number>(0);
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
  // Mobile collapsible drawers for clean child-friendly viewport
  const [mobileModulesOpen, setMobileModulesOpen] = useState<boolean>(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState<boolean>(false);

  // Runtime mutable refs for zero-latency event & vocal pitch-contour capture
  const capturedEventsRef = useRef<CapturedPerformanceEvent[]>([]);
  const lastCapturedEventsRef = useRef<CapturedPerformanceEvent[]>([]);
  const pitchFramesRef = useRef<CapturedPitchFrame[]>([]);
  const lastPitchFramesRef = useRef<CapturedPitchFrame[]>([]);
  const clockRef = useRef<ScheduledExerciseClock | null>(null);
  const previewClockRef = useRef<ScheduledExerciseClock | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const previewEpochRef = useRef<number>(0);
  const refCueStopRef = useRef<(() => void) | null>(null);
  const refCueTimerRef = useRef<number | null>(null);
  const runEpochRef = useRef<number>(0);
  const micMonitorRef = useRef<SolfeggioMicMonitor | null>(null);
  const testMonitorRef = useRef<SolfeggioMicMonitor | null>(null);
  const calMonitorRef = useRef<SolfeggioMicMonitor | null>(null);
  const calTrackRef = useRef<CalibrationClickTrack | null>(null);
  const calRafRef = useRef<number | null>(null);
  const tapCalDeltasRef = useRef<number[]>([]);
  const midiHandleRef = useRef<MidiListenerHandle | null>(null);
  const rafLoopRef = useRef<number | null>(null);
  const lastTelemetryUiMsRef = useRef<number>(0);
  const lastProgressUiMsRef = useRef<number>(0);
  const calTimersRef = useRef<number[]>([]);
  const mainStoreRef = useRef(mainStore);
  mainStoreRef.current = mainStore;
  const solfeggioStoreRef = useRef(solfeggioStore);
  solfeggioStoreRef.current = solfeggioStore;
  const activeSkipTargetRef = useRef(activeSkipTarget);
  activeSkipTargetRef.current = activeSkipTarget;

  const progression = useMemo(
    () =>
      computeSolfeggioProgression(
        solfeggioStore.masteryMap,
        solfeggioStore.unlockedMelodicSections,
        solfeggioStore.unlockedRhythmicSections,
      ),
    [
      solfeggioStore.masteryMap,
      solfeggioStore.unlockedMelodicSections,
      solfeggioStore.unlockedRhythmicSections,
    ],
  );

  const rhythmicSectionProg = useMemo(
    () =>
      computeRhythmicSectionProgression(
        solfeggioStore.masteryMap,
        solfeggioStore.unlockedRhythmicSections,
      ),
    [solfeggioStore.masteryMap, solfeggioStore.unlockedRhythmicSections],
  );

  const melodicSectionProg = useMemo(
    () =>
      computeMelodicSectionProgression(
        solfeggioStore.masteryMap,
        solfeggioStore.unlockedMelodicSections,
      ),
    [solfeggioStore.masteryMap, solfeggioStore.unlockedMelodicSections],
  );

  const activeCourseSection =
    courseType === 'melodic' ? selectedMelodicSection : selectedRhythmicSection;
  const courseSections = useMemo(() => getSectionsForCourse(courseType), [courseType]);
  const courseModules = useMemo(() => getModulesByCourse(courseType), [courseType]);
  const visibleModules = useMemo(
    () => getModulesBySection(courseType, activeCourseSection),
    [courseType, activeCourseSection],
  );
  const activeCourseSectionMap =
    courseType === 'melodic' ? MELODIC_SECTION_MAP : RHYTHMIC_SECTION_MAP;
  const activeCourseSectionProg =
    courseType === 'melodic' ? melodicSectionProg : rhythmicSectionProg;
  const activeCourseSectionDef = activeCourseSectionMap[activeCourseSection];
  const activeCourseSectionState = activeCourseSectionProg[activeCourseSection];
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
    if (previewRafRef.current !== null) {
      window.cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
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
    setPreviewStage('idle');
    setPreviewCountBeat(0);
    setPreviewProgressMs(0);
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

  const stopMicTest = useCallback(() => {
    if (testMonitorRef.current) {
      testMonitorRef.current.stop();
      testMonitorRef.current = null;
    }
    setMicTesting(false);
    setTelemetry({ rms: 0, dbFs: -96, pitch: null });
  }, []);

  const toggleMicTest = useCallback(async () => {
    if (testMonitorRef.current) {
      stopMicTest();
      return;
    }
    setMicError('');
    const monitor = new SolfeggioMicMonitor({
      courseType: exercise.courseType,
      sensitivity: micSensitivity,
      noiseFloorRms,
      allowOctaveEquivalent,
      onTelemetry: (snap) => {
        const now = performance.now();
        if (now - lastTelemetryUiMsRef.current >= 80) {
          lastTelemetryUiMsRef.current = now;
          setTelemetry(snap);
        }
      },
    });
    try {
      await monitor.start();
      testMonitorRef.current = monitor;
      setMicTesting(true);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? `${err.message} Puoi passare subito a Tap / Tastiera qui sopra.`
          : 'Accesso al microfono negato o non disponibile.',
      );
    }
  }, [exercise.courseType, micSensitivity, noiseFloorRms, allowOctaveEquivalent, stopMicTest]);

  // Global cleanup on unmount
  useEffect(() => {
    return () => {
      stopActiveRun();
      stopPreview();
      stopCalibration();
      stopMicTest();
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
  }, [stopActiveRun, stopPreview, stopCalibration, stopMicTest]);

  // Prevent PWA auto-reload and hide mobile bottom nav while an exercise run is in progress
  useEffect(() => {
    const active = phase === 'intro' || phase === 'count-in' || phase === 'performing';
    onExerciseFocusChange?.(active);
    if (!active) return;
    const releaseBusy = acquireExerciseBusyLock();
    return () => {
      releaseBusy();
      onExerciseFocusChange?.(false);
    };
  }, [phase, onExerciseFocusChange]);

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

  const handleSelectSection = (nextSection: 'fundamentals' | SolfeggioCourseType) => {
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    stopPreview();
    stopMicTest();
    setActiveSkipTarget(null);
    setSkipOutcome(null);
    setActiveSection(nextSection);
    if (nextSection === 'fundamentals') {
      setEvaluation(null);
      setOutcome(null);
      setPhase('idle');
      return;
    }
    setCourseType(nextSection);
    if (nextSection === 'melodic' && inputMode === 'tap') {
      setInputMode('mic');
      updatePrefsInStore({ preferredInputMode: 'mic' });
    }
    if (nextSection === 'melodic') {
      setSelectedMelodicSection('A');
    } else {
      setSelectedRhythmicSection('A');
    }
    const defaultId = getDefaultModuleForCourse(nextSection);
    const modDef = progression[defaultId].module;
    setSelectedModuleId(defaultId);
    setBpm(modDef.defaultBpm);
    setAnchorEveryBars(modDef.defaultAnchorBars);
    setEvaluation(null);
    setOutcome(null);
    setPhase('idle');
    setSeed((s) => s + 17);
  };

  const handleSelectCourseSection = (secId: SolfeggioSectionId) => {
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    stopPreview();
    setActiveSkipTarget(null);
    setSkipOutcome(null);
    if (courseType === 'melodic') {
      setSelectedMelodicSection(secId);
    } else {
      setSelectedRhythmicSection(secId);
    }

    const sectionModules = getModulesBySection(courseType, secId);
    const firstUnlockedPending = sectionModules.find(
      (m) => progression[m.id].unlocked && !progression[m.id].consolidated,
    );
    const firstUnlocked = firstUnlockedPending ?? sectionModules.find((m) => progression[m.id].unlocked);
    if (firstUnlocked) {
      setSelectedModuleId(firstUnlocked.id);
      setBpm(firstUnlocked.defaultBpm);
      setAnchorEveryBars(firstUnlocked.defaultAnchorBars);
      setEvaluation(null);
      setOutcome(null);
      setPhase('idle');
      setSeed((s) => s + 23);
    }
  };

  const handleSelectModule = (modId: SolfeggioModuleId) => {
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    const prog = progression[modId];
    if (!prog.unlocked) return;
    stopPreview();
    setActiveSkipTarget(null);
    setSkipOutcome(null);
    if (prog.module.sectionId) {
      if (prog.module.courseType === 'melodic') {
        setSelectedMelodicSection(prog.module.sectionId);
      } else {
        setSelectedRhythmicSection(prog.module.sectionId);
      }
    }
    setSelectedModuleId(modId);
    setBpm(prog.module.defaultBpm);
    setAnchorEveryBars(prog.module.defaultAnchorBars);
    setEvaluation(null);
    setOutcome(null);
    setPhase('idle');
    setMobileModulesOpen(false);
    setSeed((s) => s + 29);
  };

  const handleStartSectionSkipExam = (
    targetSectionId: SolfeggioSectionId,
    targetCourseType: SolfeggioCourseType = courseType,
  ) => {
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    const secMap = targetCourseType === 'melodic' ? MELODIC_SECTION_MAP : RHYTHMIC_SECTION_MAP;
    const sec = secMap[targetSectionId];
    if (!sec.skipExamModuleId) return;
    stopPreview();
    const examMod = progression[sec.skipExamModuleId].module;
    if (targetCourseType === 'melodic') {
      setSelectedMelodicSection(targetSectionId);
    } else {
      setSelectedRhythmicSection(targetSectionId);
    }
    setActiveSkipTarget({ courseType: targetCourseType, sectionId: targetSectionId });
    setSelectedModuleId(examMod.id);
    setGuideEnabled(false);
    setAnchorEveryBars(0);
    setBpm(examMod.defaultBpm);
    setEvaluation(null);
    setOutcome(null);
    setSkipOutcome(null);
    setPhase('idle');
    setMobileModulesOpen(false);
    setSeed((s) => s + 37);
  };

  const handleCancelSkipExam = () => {
    if (phase === 'intro' || phase === 'count-in' || phase === 'performing') return;
    stopPreview();
    const fallbackCourse = activeSkipTarget?.courseType ?? courseType;
    setActiveSkipTarget(null);
    setSkipOutcome(null);
    const courseMods = getModulesByCourse(fallbackCourse);
    const fallbackMod =
      [...courseMods].reverse().find((m) => progression[m.id].unlocked) ?? courseMods[0];
    if (fallbackMod.sectionId) {
      if (fallbackCourse === 'melodic') {
        setSelectedMelodicSection(fallbackMod.sectionId);
      } else {
        setSelectedRhythmicSection(fallbackMod.sectionId);
      }
    }
    setSelectedModuleId(fallbackMod.id);
    setBpm(fallbackMod.defaultBpm);
    setAnchorEveryBars(fallbackMod.defaultAnchorBars);
    setEvaluation(null);
    setOutcome(null);
    setPhase('idle');
  };

  const handleSelectInputMode = async (mode: SolfeggioInputMode) => {
    setMicError('');
    setMidiError('');
    stopMicTest();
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

  const firstSoundedEvent = useMemo(
    () => exercise.events.find((ev) => ev.requiresOnset && ev.expectedMidi !== null) ?? null,
    [exercise],
  );

  const handleSelectGuideTimbre = (next: MelodicGuideTimbre) => {
    if (next === melodicGuideTimbre) return;
    stopPreview();
    setMelodicGuideTimbre(next);
    updatePrefsInStore({ melodicGuideTimbre: next });
    if (phase === 'idle' || phase === 'results') {
      const sampleMidi =
        (firstSoundedEvent?.expectedMidi ?? exercise.firstNoteMidi ?? exercise.tonicMidi ?? 60) +
        melodicReferenceOctaveShift;
      void playSingleMelodicGuideSample(
        sampleMidi,
        firstSoundedEvent?.noteLabel ?? null,
        null,
        next,
      );
    }
  };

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
      null,
      melodicReferenceOctaveShift,
      melodicGuideTimbre,
      firstSoundedEvent?.noteLabel ?? null,
      exercise.tonicMode ?? 'major',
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
      referenceOctaveShift: melodicReferenceOctaveShift,
      guideTimbre: melodicGuideTimbre,
    });
    if (previewEpochRef.current !== myEpoch) {
      clock.stop();
      return;
    }
    previewClockRef.current = clock;
    setIsPreviewing(true);
    setPreviewStage('count-in');
    setPreviewCountBeat(1);
    setPreviewProgressMs(0);

    let lastUiUpdatePerf = 0;
    const preCountTotalMs = exercise.preCountBeats * exercise.preCountBeatMs;
    const tickPreview = () => {
      if (previewClockRef.current !== clock || previewEpochRef.current !== myEpoch) return;
      const outMs = clock.getCurrentOutputExerciseMs();
      if (outMs < 0) {
        const elapsedPre = Math.max(0, preCountTotalMs + outMs);
        const beatNum = Math.min(
          exercise.preCountBeats,
          Math.max(1, Math.floor(elapsedPre / exercise.preCountBeatMs) + 1),
        );
        setPreviewStage('count-in');
        setPreviewCountBeat(beatNum);
        setPreviewProgressMs(0);
        previewRafRef.current = window.requestAnimationFrame(tickPreview);
        return;
      }
      if (outMs <= exercise.totalDurationMs + 180) {
        setPreviewStage('performing');
        const now = performance.now();
        if (now - lastUiUpdatePerf >= 28) {
          lastUiUpdatePerf = now;
          setPreviewProgressMs(Math.min(exercise.totalDurationMs, Math.max(0, outMs)));
        }
        previewRafRef.current = window.requestAnimationFrame(tickPreview);
        return;
      }
      stopPreview();
    };
    previewRafRef.current = window.requestAnimationFrame(tickPreview);

    const totalMs = preCountTotalMs + exercise.totalDurationMs + 340;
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
    stopMicTest();
    stopActiveRun();
    const myEpoch = ++runEpochRef.current;

    setMicError('');
    setEvaluation(null);
    setOutcome(null);
    setSkipOutcome(null);
    setMobileDetailsOpen(false);
    setMobileModulesOpen(false);
    capturedEventsRef.current = [];
    lastCapturedEventsRef.current = [];
    pitchFramesRef.current = [];
    lastPitchFramesRef.current = [];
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
        allowOctaveEquivalent,
        onTelemetry: (snap) => {
          const now = performance.now();
          if (now - lastTelemetryUiMsRef.current >= 85) {
            lastTelemetryUiMsRef.current = now;
            setTelemetry(snap);
          }
        },
        onPitchFrame: (frame) => {
          const clock = clockRef.current;
          if (!clock) return;
          if (frame.timestampMs < -280) return;
          pitchFramesRef.current.push(frame);
        },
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
              ? midiToItalianNoteNameOnly(ev.detectedMidi)
              : `Colpo #${capturedEventsRef.current.length}`,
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
      referenceOctaveShift: melodicReferenceOctaveShift,
      guideTimbre: melodicGuideTimbre,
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
        // Share the exact same output-timestamp clock used by the visual cursor & speaker audio
        getExerciseMs: () => clock.getCurrentOutputExerciseMs(),
      });
    }

    setPhase(clock.introDurationMs > 0 ? 'intro' : 'count-in');

    const finishExercise = async () => {
      const recordedEvents = [...capturedEventsRef.current];
      const recordedPitchFrames = [...pitchFramesRef.current];
      lastCapturedEventsRef.current = recordedEvents;
      lastPitchFramesRef.current = recordedPitchFrames;
      setLastVocalFramesCount(recordedPitchFrames.length);
      stopActiveRun();

      const effectiveLatency = inputMode === 'mic' ? latencyOffsetMs : audioOutputLatencyMs;
      const storePatch: Partial<SolfeggioStoreState> = {};
      let evalResult: SolfeggioEvaluationResult;

      if (exercise.courseType === 'melodic' && inputMode === 'mic' && recordedPitchFrames.length >= 6) {
        const aligned = findBestVocalLatencyEvaluation(
          exercise,
          recordedEvents,
          recordedPitchFrames,
          {
            inputMode,
            allowOctaveEquivalent,
            currentOffsetMs: effectiveLatency,
          },
        );
        evalResult = aligned.evaluation;
        if (aligned.adoptedOffsetMs !== null) {
          setLatencyOffsetMs(aligned.adoptedOffsetMs);
          storePatch.micLatencyOffsetMs = aligned.adoptedOffsetMs;
        }
      } else {
        evalResult = evaluateSolfeggioPerformance(exercise, recordedEvents, {
          inputMode,
          allowOctaveEquivalent,
          latencyOffsetMs: effectiveLatency,
          pitchFrames: recordedPitchFrames,
        });

        // Automatic silent hardware/Bluetooth latency compensation when steady bias is detected
        const autoOffset = computeAutoLatencyCompensation(evalResult, effectiveLatency);
        if (autoOffset !== null) {
          const compensatedEval = evaluateSolfeggioPerformance(exercise, recordedEvents, {
            inputMode,
            allowOctaveEquivalent,
            latencyOffsetMs: autoOffset,
            pitchFrames: recordedPitchFrames,
          });
          if (compensatedEval.overallAccuracyPct >= evalResult.overallAccuracyPct) {
            evalResult = compensatedEval;
            if (inputMode === 'mic') {
              setLatencyOffsetMs(autoOffset);
              storePatch.micLatencyOffsetMs = autoOffset;
            } else {
              setAudioOutputLatencyMs(autoOffset);
              storePatch.audioOutputLatencyMs = autoOffset;
            }
          }
        }
      }

      // Automatic silent vocal register adaptation (child/female Do4 vs male Do3) for future cues
      if (exercise.courseType === 'melodic' && inputMode === 'mic') {
        const inferredShift = inferVocalOctaveShift(recordedPitchFrames, exercise);
        if (inferredShift !== null && inferredShift !== melodicReferenceOctaveShift) {
          setMelodicReferenceOctaveShift(inferredShift);
          storePatch.melodicReferenceOctaveShift = inferredShift;
        }
      }

      const baseSolfeggioStore =
        Object.keys(storePatch).length > 0
          ? { ...solfeggioStoreRef.current, ...storePatch }
          : solfeggioStoreRef.current;

      setEvaluation(evalResult);
      setPhase('results');
      const skipTarget = activeSkipTargetRef.current;
      if (skipTarget) {
        const savedSkip = await recordSectionSkipExamSession(
          mainStoreRef.current,
          baseSolfeggioStore,
          skipTarget.sectionId,
          evalResult,
          { guideEnabled, courseType: skipTarget.courseType },
        );
        onUpdateStores(savedSkip.nextMainStore, savedSkip.nextSolfeggioStore);
        setOutcome(null);
        setSkipOutcome(savedSkip);
      } else {
        const saved = await recordCompletedSolfeggioSession(
          mainStoreRef.current,
          baseSolfeggioStore,
          evalResult,
          { guideEnabled },
        );
        onUpdateStores(saved.nextMainStore, saved.nextSolfeggioStore);
        setSkipOutcome(null);
        setOutcome(saved);
      }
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
        const now = performance.now();
        if (now - lastProgressUiMsRef.current >= 30) {
          lastProgressUiMsRef.current = now;
          setProgressMs(Math.min(exercise.totalDurationMs, Math.max(0, outputMs)));
        }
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
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Header & Course Path Selector (Compact 1-tap level picker on mobile so score fits above the fold) */}
      <section className="rounded-3xl border border-[#DCE0F2] bg-white p-3 sm:p-7 min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-5">
          <div className="hidden md:block space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#555C78]">
              <span className="font-semibold text-[#171A2B]">Corso di Solfeggio</span>
              <span aria-hidden="true">·</span>
              <span>Ascolto automatico</span>
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#171A2B]">
              {activeSection === 'fundamentals'
                ? '00. Fondamenti: Ritmo, Chiavi, Alterazioni & Scrittura'
                : courseType === 'rhythmic'
                  ? '01. Solfeggio Ritmico Progressivo'
                  : '02. Solfeggio Melodico Cantato & Suonato'}
            </h1>
            <p className="text-sm text-[#4A506B] max-w-2xl leading-relaxed">
              {activeSection === 'fundamentals'
                ? 'Impara figure, pause, tempi semplici e 6/8, chiave di violino e di basso, alterazioni (♯ ♭ ♮) e calligrafia sul pentagramma con 7 moduli interattivi.'
                : courseType === 'rhythmic'
                  ? 'Batti le mani a tempo al microfono, oppure usa Tap o la barra Spazio: supera 5 spartiti diversi senza guida per consolidare il livello.'
                  : 'Premi Avvia, ascolta le note di riferimento e canta nella tua voce naturale: supera 5 spartiti diversi senza guida per consolidare il livello.'}
            </p>
          </div>

          {/* Three-Step Conservatory Path Switch (00. Fondamenti · 01. Ritmico · 02. Melodico) */}
          <div
            role="tablist"
            aria-label="Percorso di Solfeggio"
            className="w-full sm:w-auto grid sm:inline-grid grid-cols-3 p-1 rounded-2xl bg-[#F3F5FC] border border-[#DCE0F2] shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'fundamentals'}
              disabled={isBusy}
              onClick={() => handleSelectSection('fundamentals')}
              className={`min-h-[44px] px-2.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeSection === 'fundamentals'
                  ? 'bg-white text-[#171A2B] shadow-xs border border-[#DCE0F2]'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              <span className="sm:hidden">Basi</span>
              <span className="hidden sm:inline">00. Fondamenti</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'rhythmic'}
              disabled={isBusy}
              onClick={() => handleSelectSection('rhythmic')}
              className={`min-h-[44px] px-2.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeSection === 'rhythmic'
                  ? 'bg-white text-[#5562C8] shadow-xs border border-[#DCE0F2]'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              <span className="sm:hidden">Ritmico</span>
              <span className="hidden sm:inline">01. Ritmico</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'melodic'}
              disabled={isBusy}
              onClick={() => handleSelectSection('melodic')}
              className={`min-h-[44px] px-2.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeSection === 'melodic'
                  ? 'bg-white text-[#9E4F7E] shadow-xs border border-[#EADCE5]'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              <span className="sm:hidden">Melodico</span>
              <span className="hidden sm:inline">02. Melodico</span>
            </button>
          </div>

          {/* Mobile Single-Row Compact Level Picker Trigger */}
          {activeSection !== 'fundamentals' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setMobileModulesOpen((v) => !v)}
              className="md:hidden w-full min-h-[46px] px-3.5 py-2 rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] flex items-center justify-between gap-2 text-left active:bg-[#F1F4FC]"
              aria-expanded={mobileModulesOpen}
            >
              <div className="min-w-0 flex items-center gap-2">
                <span
                  className="px-2 py-0.5 rounded-lg text-xs font-mono font-semibold text-white shrink-0"
                  style={{ backgroundColor: accentHex }}
                >
                  {activeModule.code}
                </span>
                <span className="text-xs font-semibold text-[#171A2B] truncate">
                  {activeModule.title}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5562C8] shrink-0 whitespace-nowrap">
                <span>{mobileModulesOpen ? 'Chiudi' : 'Livelli'}</span>
                {mobileModulesOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>
          )}
        </div>

        {/* 5-Section Conservatory Selector + Scoped Level Cards (Both Rhythmic & Melodic) */}
        {activeSection !== 'fundamentals' && (
          <div className={`${mobileModulesOpen ? 'block' : 'hidden md:block'} mt-3 md:mt-6 space-y-3 sm:space-y-4`}>
            <div className="space-y-2.5">
              <div
                role="tablist"
                aria-label={
                  courseType === 'melodic'
                    ? 'Sezioni del percorso melodico'
                    : 'Sezioni del percorso ritmico'
                }
                className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-2"
              >
                {courseSections.map((sec) => {
                  const secState = activeCourseSectionProg[sec.id];
                  const isSelected = sec.id === activeCourseSection;
                  const activeCardStyle =
                    courseType === 'melodic'
                      ? 'border-[#9E4F7E] bg-[#FDF8FB]'
                      : 'border-[#5562C8] bg-[#F7F8FE]';
                  const sectionCodeColor =
                    courseType === 'melodic' ? 'text-[#9E4F7E]' : 'text-[#5562C8]';
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      disabled={isBusy}
                      onClick={() => handleSelectCourseSection(sec.id)}
                      className={`text-left rounded-xl border px-3 py-2.5 min-h-[54px] transition-all flex flex-col justify-between gap-1 ${
                        isSelected
                          ? activeCardStyle
                          : secState.unlocked
                            ? 'border-[#DCE0F2] bg-white hover:border-[#B8C0E6]'
                            : 'border-[#E8EBF5] bg-[#FAFBFD] hover:border-[#D4D8EB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 text-[11px] font-mono tabular-nums">
                        <span className={`font-semibold ${sectionCodeColor}`}>Sez. {sec.id}</span>
                        {!secState.unlocked ? (
                          <span className="inline-flex items-center gap-0.5 font-sans text-[#7D85A2]">
                            <Lock className="w-3 h-3" />
                            <span>Bloccata</span>
                          </span>
                        ) : secState.completed ? (
                          <span className="font-sans font-semibold text-[#0F7B55]">
                            {secState.consolidatedCount}/{secState.totalCount}
                          </span>
                        ) : (
                          <span className="text-[#555C78]">
                            {secState.consolidatedCount}/{secState.totalCount}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#171A2B] truncate">
                        {sec.shortTitle}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Section Objective Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-[#EAEBF6] bg-[#FAFBFD] px-3.5 py-2.5 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#171A2B]">
                    <span
                      className={`font-mono ${
                        courseType === 'melodic' ? 'text-[#9E4F7E]' : 'text-[#5562C8]'
                      }`}
                    >
                      Sezione {activeCourseSectionDef.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeCourseSectionDef.title}</span>
                  </div>
                  <p className="text-[#555C78] leading-snug">
                    {activeCourseSectionDef.objectiveSummary}
                  </p>
                </div>
                <div className="font-mono tabular-nums text-[11px] font-semibold text-[#555C78] shrink-0">
                  {activeCourseSectionState.consolidatedCount}/{activeCourseSectionState.totalCount} livelli consolidati
                </div>
              </div>

              {/* Fast Diagnostic Section Skip Exam Callout when viewing a locked section */}
              {!activeCourseSectionState.unlocked && activeCourseSectionDef.skipExamModuleId && (
                <div
                  className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    courseType === 'melodic'
                      ? 'border-[#EADCE5] bg-[#FDF8FB]'
                      : 'border-[#DCE0F2] bg-[#F7F8FE]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div
                      className={`flex items-center gap-1.5 text-xs font-semibold ${
                        courseType === 'melodic' ? 'text-[#7B3B61]' : 'text-[#3945A8]'
                      }`}
                    >
                      <ShieldCheck
                        className={`w-4 h-4 shrink-0 ${
                          courseType === 'melodic' ? 'text-[#9E4F7E]' : 'text-[#5562C8]'
                        }`}
                      />
                      <span>Test Rapido di Salto Sezione → Sezione {activeCourseSectionDef.id}</span>
                    </div>
                    <p className="text-xs text-[#555C78] leading-relaxed">
                      Dimostra subito la padronanza del livello{' '}
                      {progression[activeCourseSectionDef.skipExamModuleId].module.code} (
                      {progression[activeCourseSectionDef.skipExamModuleId].module.title}) con 1 prova a
                      prima vista senza guida (
                      {courseType === 'melodic'
                        ? '≥85% precisione e intonazione, ≤130ms'
                        : '≥85% precisione ritmica, ≤115ms'}
                      ) per sbloccare {activeCourseSectionDef.title}.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStartSectionSkipExam(activeCourseSectionDef.id, courseType)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shrink-0 whitespace-nowrap ${
                      courseType === 'melodic'
                        ? 'bg-[#9E4F7E] hover:bg-[#87406B]'
                        : 'bg-[#5562C8] hover:bg-[#4653B8]'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {activeSkipTarget?.courseType === courseType &&
                      activeSkipTarget?.sectionId === activeCourseSectionDef.id
                        ? 'Test caricato sotto'
                        : 'Avvia Test di Salto'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <div
              className={`grid gap-2 sm:gap-3 ${
                visibleModules.length === 1
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                  : visibleModules.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : visibleModules.length === 3
                      ? 'grid-cols-1 sm:grid-cols-3'
                      : 'grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {visibleModules.map((mod) => {
                const prog = progression[mod.id];
                const m = prog.mastery;
                const selected = mod.id === selectedModuleId && activeSkipTarget === null;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    disabled={!prog.unlocked || isBusy}
                    onClick={() => handleSelectModule(mod.id)}
                    className={`text-left rounded-2xl border p-2.5 sm:p-4 transition-all flex flex-col justify-between gap-1.5 sm:gap-2.5 min-h-[88px] sm:min-h-[120px] min-w-0 ${
                      !prog.unlocked
                        ? 'border-[#E8EBF5] bg-[#FAFBFD] opacity-75 cursor-not-allowed'
                        : selected
                          ? courseType === 'melodic'
                            ? 'border-[#9E4F7E] bg-[#FDF8FB]'
                            : 'border-[#5562C8] bg-[#F7F8FE]'
                          : 'border-[#DCE0F2] bg-white hover:border-[#B8C0E6]'
                    }`}
                  >
                    <div className="space-y-0.5 sm:space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs font-mono tabular-nums">
                        <span className="font-semibold text-[#171A2B] truncate">{mod.code}</span>
                        {!prog.unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-[#8C93AE] shrink-0" />
                        ) : m && m.seal !== 'none' ? (
                          <span className={`font-sans font-semibold truncate ${SEAL_TEXT_COLOR[m.seal]}`}>
                            {SEAL_LABELS[m.seal]}
                          </span>
                        ) : prog.unlockedBySkip ? (
                          <span
                            className={`font-sans font-semibold shrink-0 ${
                              courseType === 'melodic' ? 'text-[#9E4F7E]' : 'text-[#5562C8]'
                            }`}
                          >
                            Salto
                          </span>
                        ) : (
                          <span className="font-sans text-[#6A7291] shrink-0">Attivo</span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-[#171A2B] leading-snug line-clamp-2 sm:line-clamp-none">
                        {mod.title}
                      </div>
                      <p className="text-[11px] sm:text-xs text-[#555C78] leading-snug line-clamp-2">
                        {mod.focusSummary}
                      </p>
                    </div>

                    {prog.unlocked ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs font-mono tabular-nums text-[#4A506B]">
                          <span>{m ? `${m.bestAccuracyPct}%` : '—'}</span>
                          <span
                            className={`font-sans font-semibold ${
                              prog.consolidated ? 'text-[#0F7B55]' : 'text-[#555C78]'
                            }`}
                          >
                            {prog.consolidated
                              ? `Consolidato (${prog.qualifiedPasses}/${prog.requiredPasses})`
                              : `Prove ${Math.min(prog.qualifiedPasses, prog.requiredPasses)}/${prog.requiredPasses}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1" aria-hidden="true">
                          {Array.from({ length: Math.max(1, prog.requiredPasses) }, (_, idx) => {
                            const filled = idx < prog.qualifiedPasses;
                            return (
                              <span
                                key={idx}
                                className={`h-1.5 flex-1 rounded-full transition-colors ${
                                  filled
                                    ? prog.consolidated
                                      ? 'bg-[#0F7B55]'
                                      : courseType === 'melodic'
                                        ? 'bg-[#9E4F7E]'
                                        : 'bg-[#5562C8]'
                                    : 'bg-[#E6E9F5]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] sm:text-[11px] text-[#7D85A2] leading-snug line-clamp-3">
                        {prog.lockReason}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {activeSection === 'fundamentals' ? (
        <SolfeggioFundamentalsView
          mainStore={mainStore}
          solfeggioStore={solfeggioStore}
          onUpdateStores={onUpdateStores}
          onNavigateCourse={(target) => handleSelectSection(target)}
        />
      ) : (
      <>
      {/* Main Live Stage: Score + Compact Single-Row Controls + Telemetry */}
      <section
        className={
          standMode
            ? 'fixed inset-0 z-50 bg-[#F8F9FD] p-3 sm:p-5 overflow-y-auto flex flex-col gap-3'
            : 'rounded-3xl border border-[#DCE0F2] bg-white p-3.5 sm:p-7 space-y-3.5 sm:space-y-5 min-w-0'
        }
      >
        {/* Compact Control Bar */}
        <div
          className={`flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-2.5 border-b border-[#E8EBF5] ${
            standMode ? 'bg-white rounded-2xl border p-2.5 sm:px-4' : 'pb-3 sm:pb-4'
          }`}
        >
          {/* Input Mode Switcher — hide pitchless Tap in Melodic mode so singers go straight to Voce/Tastiera */}
          <div
            className={`grid ${
              courseType === 'melodic' ? 'grid-cols-2' : 'grid-cols-3'
            } sm:flex sm:flex-wrap items-center gap-1.5 w-full lg:w-auto`}
          >
            {INPUT_OPTIONS.filter((opt) => !(courseType === 'melodic' && opt.id === 'tap')).map((opt) => {
              const Icon = opt.icon;
              const active = inputMode === opt.id;
              const desktopLabel =
                opt.id === 'mic' && courseType === 'melodic' ? 'Voce / Mic' : opt.label;
              const mobileLabel =
                opt.id === 'mic' && courseType === 'melodic' ? 'Voce' : opt.mobileLabel;
              const hideOnMobile = opt.id === 'midi';
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleSelectInputMode(opt.id)}
                  className={`${hideOnMobile ? 'hidden sm:flex' : 'flex'} min-h-[44px] px-2 sm:px-3 py-2 rounded-xl border text-xs font-semibold items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#171A2B] bg-[#171A2B] text-white'
                      : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">{mobileLabel}</span>
                  <span className="hidden sm:inline">{desktopLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Minimal Essential Controls: Tempo, Fullscreen & Collapsible Opzioni */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1 sm:gap-2 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] px-2 sm:px-3 py-1 min-h-[44px]">
              <button
                type="button"
                disabled={isBusy || bpm <= activeModule.minBpm}
                onClick={() => setBpm((b) => Math.max(activeModule.minBpm, b - 4))}
                className="w-8 h-8 rounded-lg hover:bg-white text-sm font-semibold text-[#171A2B] disabled:opacity-40"
                aria-label="Riduci velocità BPM"
              >
                -
              </button>
              <span className="font-mono tabular-nums text-xs font-semibold text-[#171A2B] w-14 sm:w-16 text-center">
                {bpm} BPM
              </span>
              <button
                type="button"
                disabled={isBusy || bpm >= activeModule.maxBpm}
                onClick={() => setBpm((b) => Math.min(activeModule.maxBpm, b + 4))}
                className="w-8 h-8 rounded-lg hover:bg-white text-sm font-semibold text-[#171A2B] disabled:opacity-40"
                aria-label="Aumenta velocità BPM"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() => void toggleStandMode()}
              className={`min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                standMode
                  ? 'border-[#171A2B] bg-[#171A2B] text-white'
                  : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
              }`}
              title="Schermo intero (vista Leggio)"
            >
              {standMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="sm:hidden">{standMode ? 'Esci' : 'Intero'}</span>
              <span className="hidden sm:inline">{standMode ? 'Esci' : 'Leggio'}</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setShowCalibration((v) => !v)}
              className={`min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                showCalibration
                  ? 'border-[#171A2B] bg-[#F3F5FC] text-[#171A2B]'
                  : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
              }`}
              title="Impostazioni audio e didattiche per insegnanti o avanzati"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Opzioni</span>
            </button>
          </div>
        </div>

        {standMode && (
          <p className="md:hidden portrait:block hidden text-[11px] text-[#555C78] px-1">
            Suggerimento: ruota il telefono in orizzontale per leggere fino a 4 battute per riga senza scorrere.
          </p>
        )}

        {/* Collapsible Teacher / Advanced Options Drawer (Everything works automatically by default) */}
        {showCalibration && (
          <div className="rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6E9F5]">
              <div>
                <h2 className="text-sm font-semibold text-[#171A2B]">
                  Opzioni audio & didattiche (automatiche di default)
                </h2>
                <p className="text-xs text-[#555C78]">
                  Non serve toccare nulla per iniziare: ottave, registro voce, appoggi per livello e latenza si regolano automaticamente.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleSelectInputMode(inputMode === 'midi' ? 'mic' : 'midi')}
                  className={`sm:hidden min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                    inputMode === 'midi'
                      ? 'border-[#171A2B] bg-[#171A2B] text-white'
                      : 'border-[#DCE0F2] bg-white text-[#4A506B]'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>{inputMode === 'midi' ? 'MIDI attivo' : 'Usa tastiera MIDI'}</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setMetronomeEnabled((v) => !v)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                    metronomeEnabled
                      ? 'border-[#5562C8] bg-[#F7F8FE] text-[#3945A8]'
                      : 'border-[#DCE0F2] bg-white text-[#6A7291]'
                  }`}
                >
                  {metronomeEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>Metronomo {metronomeEnabled ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy || activeSkipTarget !== null}
                  onClick={() => setGuideEnabled((v) => !v)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap disabled:opacity-50 ${
                    guideEnabled
                      ? 'border-[#9E4F7E] bg-[#FDF8FB] text-[#9E4F7E]'
                      : 'border-[#DCE0F2] bg-white text-[#6A7291]'
                  }`}
                >
                  Guida continua {guideEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {courseType === 'melodic' && (
              <div className="space-y-3 pb-3 border-b border-[#E6E9F5]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setReferenceIntroEnabled((v) => !v)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                        referenceIntroEnabled
                          ? 'border-[#9E4F7E] bg-white text-[#9E4F7E]'
                          : 'border-[#DCE0F2] bg-white/60 text-[#6A7291]'
                      }`}
                    >
                      <Music className="w-3.5 h-3.5 shrink-0" />
                      <span>Intro tonale {referenceIntroEnabled ? 'ON' : 'OFF'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        const next = !allowOctaveEquivalent;
                        setAllowOctaveEquivalent(next);
                        updatePrefsInStore({ allowOctaveEquivalent: next });
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                        allowOctaveEquivalent
                          ? 'border-[#9E4F7E] bg-[#9E4F7E] text-white'
                          : 'border-[#DCE0F2] bg-white text-[#4A506B]'
                      }`}
                    >
                      {allowOctaveEquivalent ? 'Ottava: Automatica (Voce)' : 'Ottava: Esatta (Strumento)'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        const next: MelodicVoiceOctaveShift =
                          melodicReferenceOctaveShift === 0 ? -12 : 0;
                        setMelodicReferenceOctaveShift(next);
                        updatePrefsInStore({ melodicReferenceOctaveShift: next });
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                        melodicReferenceOctaveShift === -12
                          ? 'border-[#5562C8] bg-[#EEF0FC] text-[#3945A8]'
                          : 'border-[#DCE0F2] bg-white text-[#4A506B]'
                      }`}
                    >
                      {melodicReferenceOctaveShift === -12
                        ? `Registro rif.: Voce grave (${midiToItalianLabel((exercise.firstNoteMidi ?? 60) - 12)})`
                        : `Registro rif.: Standard (${midiToItalianLabel(exercise.firstNoteMidi ?? 60)})`}
                    </button>

                    <div className="inline-flex rounded-xl border border-[#DCE0F2] bg-white p-0.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSelectGuideTimbre('voice')}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          melodicGuideTimbre === 'voice'
                            ? 'bg-[#9E4F7E] text-white'
                            : 'text-[#4A506B] hover:text-[#171A2B]'
                        }`}
                      >
                        Guida: Voce (Do-Re-Mi)
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSelectGuideTimbre('piano')}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          melodicGuideTimbre === 'piano'
                            ? 'bg-[#5562C8] text-white'
                            : 'text-[#4A506B] hover:text-[#171A2B]'
                        }`}
                      >
                        Guida: Piano
                      </button>
                    </div>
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
                          className={`min-h-[38px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
                            selected
                              ? 'border-[#9E4F7E] bg-[#9E4F7E] text-white'
                              : 'border-[#DCE0F2] bg-white text-[#4A506B]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold text-[#171A2B]">
                  {inputMode === 'mic'
                    ? 'Calibrazione manuale microfono (opzionale)'
                    : 'Sincronizzazione manuale cuffie Bluetooth (opzionale)'}
                </h3>
                <p className="text-xs text-[#555C78]">
                  La compensazione si adatta già da sola dopo ogni esecuzione; usa questo test solo se vuoi forzarla manualmente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRunCalibration()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4653B8] transition-colors shrink-0"
              >
                {calibrating
                  ? `Battito ${calibrationBeat || '…'}/4 · Ferma`
                  : 'Sync 4 battiti'}
              </button>
            </div>

            {calibrationMessage && (
              <p className="text-xs font-medium text-[#171A2B]">{calibrationMessage}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                      <span>Sensibilità microfono</span>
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

        {/* Active Section Skip Exam Mode Banner */}
        {activeSkipTarget !== null && (() => {
          const skipIsMelodic = activeSkipTarget.courseType === 'melodic';
          const skipDef = (skipIsMelodic ? MELODIC_SECTION_MAP : RHYTHMIC_SECTION_MAP)[
            activeSkipTarget.sectionId
          ];
          return (
            <div
              className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                skipIsMelodic
                  ? 'border-[#9E4F7E] bg-[#FDF8FB]'
                  : 'border-[#5562C8] bg-[#F7F8FE]'
              }`}
            >
              <div className="space-y-0.5 text-xs">
                <div
                  className={`flex items-center gap-1.5 font-semibold ${
                    skipIsMelodic ? 'text-[#7B3B61]' : 'text-[#3945A8]'
                  }`}
                >
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 ${
                      skipIsMelodic ? 'text-[#9E4F7E]' : 'text-[#5562C8]'
                    }`}
                  />
                  <span>
                    Test di Salto Sezione → Sezione {skipDef.id} · {skipDef.title}
                  </span>
                </div>
                <p className="text-[#555C78]">
                  Prova unica a prima vista senza guida continua: ottieni{' '}
                  {skipIsMelodic
                    ? '≥85% precisione e intonazione, scarto ≤130ms'
                    : '≥85% precisione ritmica, scarto ≤115ms'}{' '}
                  e BPM ≥ {activeModule.defaultBpm}.
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleCancelSkipExam}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border bg-white text-xs font-semibold transition-colors shrink-0 whitespace-nowrap disabled:opacity-40 ${
                  skipIsMelodic
                    ? 'border-[#EADCE5] text-[#7B3B61] hover:bg-[#F8EDF4]'
                    : 'border-[#DCE0F2] text-[#3945A8] hover:bg-[#EEF0FC]'
                }`}
              >
                Annulla test
              </button>
            </div>
          );
        })()}

        {/* Exercise Stage Metadata + Live Pre-Count Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[#555C78]">
              <span className="font-semibold text-[#171A2B]">
                {activeSkipTarget !== null
                  ? `Test Salto Sez. ${activeSkipTarget.sectionId}`
                  : `${activeModule.code} · ${activeModule.title}`}
              </span>
              {courseType === 'melodic' && exercise.keyLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans font-semibold text-[#9E4F7E]">
                    {exercise.keyLabel}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className={exercise.meterGroupingLabel ? 'font-semibold text-[#3945A8]' : undefined}>
                {exercise.meterGroupingLabel ??
                  `${exercise.timeSignature.numerator}/${exercise.timeSignature.denominator}`}
              </span>
              <span aria-hidden="true">·</span>
              <span>{exercise.barsCount} battute</span>
              {activeSkipTarget === null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-sans font-semibold ${
                      activeProg.consolidated ? 'text-[#0F7B55]' : 'text-[#5562C8]'
                    }`}
                  >
                    {activeProg.consolidated
                      ? `Consolidato (${activeProg.qualifiedPasses}/${activeProg.requiredPasses})`
                      : `Prove ${Math.min(activeProg.qualifiedPasses, activeProg.requiredPasses)}/${activeProg.requiredPasses}`}
                  </span>
                </>
              )}
              {guideEnabled && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans font-medium text-[#8C5A08]">
                    Pratica guidata (non convalida)
                  </span>
                </>
              )}
            </div>
            {!standMode && activeModule.didacticGoal && activeSkipTarget === null && (
              <p className="text-xs text-[#555C78] leading-snug">
                Obiettivo: {activeModule.didacticGoal}
              </p>
            )}
          </div>

          {phase === 'intro' && (
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#9E4F7E]">
              <Music className="w-4 h-4 animate-pulse" />
              <span>
                Ascolta la nota di partenza ({midiToItalianNoteNameOnly(exercise.firstNoteMidi ?? exercise.tonicMidi)})…
              </span>
            </div>
          )}

          {((phase === 'count-in') || (isPreviewing && previewStage === 'count-in')) && (
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="text-xs uppercase tracking-wider text-[#555C78]">
                {isPreviewing ? 'Ascolto · Preparati' : 'Preparati'}
              </span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: exercise.preCountBeats }, (_, idx) => {
                  const beat = idx + 1;
                  const currentBeat = isPreviewing ? previewCountBeat : preCountNumber;
                  const active = beat === currentBeat;
                  const passed = beat < currentBeat;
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
                {courseType === 'melodic' && inputMode === 'mic'
                  ? telemetry.pitch
                    ? `Voce rilevata: ${midiToItalianLabel(telemetry.pitch.midi)}`
                    : 'In ascolto della voce…'
                  : `In corso · ${capturedCount} rilevati${lastLiveEventText ? ` · ${lastLiveEventText}` : ''}`}
              </span>
            </div>
          )}

          {isPreviewing && previewStage === 'performing' && (
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#5562C8]">
              <Volume2 className="w-3.5 h-3.5 animate-pulse" />
              <span>
                {courseType === 'rhythmic'
                  ? 'Riproduzione ritmo (battito + metronomo)…'
                  : 'Riproduzione esempio guidato…'}
              </span>
            </div>
          )}
        </div>

        {/* alphaTab Dynamic Sheet Music Canvas */}
        <AlphaTabScore
          exercise={exercise}
          courseType={exercise.courseType}
          isCountingIn={phase === 'intro' || phase === 'count-in' || (isPreviewing && previewStage === 'count-in')}
          isPerforming={phase === 'performing' || (isPreviewing && previewStage === 'performing')}
          progressMs={isPreviewing ? previewProgressMs : progressMs}
          beatResults={evaluation?.beatResults ?? null}
          focusedStandMode={standMode}
        />

        {/* Action Transport Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 sm:gap-2.5">
            {isBusy ? (
              <button
                type="button"
                onClick={handleAbortExercise}
                className="w-full sm:w-auto min-h-[46px] sm:min-h-[48px] px-5 py-2.5 rounded-xl bg-[#C6384B] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#AE2E3F] transition-colors"
              >
                <Square className="w-4 h-4 fill-current" />
                Ferma esercizio
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStartExercise()}
                className="w-full sm:w-auto min-h-[46px] sm:min-h-[48px] px-5 sm:px-6 py-2.5 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs"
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
                className={`min-h-[44px] sm:min-h-[48px] px-3 sm:px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 sm:gap-2 transition-colors disabled:opacity-40 whitespace-nowrap ${
                  isPlayingRefCue
                    ? 'border-[#9E4F7E] bg-[#FDF8FB] text-[#9E4F7E]'
                    : 'border-[#EADCE5] bg-[#FDF8FB] text-[#7B3B61] hover:bg-[#F8EDF4]'
                }`}
              >
                <Music className="w-4 h-4 shrink-0" />
                {isPlayingRefCue
                  ? 'Ferma nota'
                  : `Ascolta ${midiToItalianNoteNameOnly(exercise.firstNoteMidi ?? exercise.tonicMidi)}`}
              </button>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleTogglePreview()}
              className="min-h-[44px] sm:min-h-[48px] px-3 sm:px-4 py-2 rounded-xl border border-[#DCE0F2] bg-white text-xs sm:text-sm font-semibold text-[#171A2B] flex items-center gap-1.5 sm:gap-2 hover:bg-[#F7F8FC] disabled:opacity-40 whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              {isPreviewing
                ? 'Ferma ascolto'
                : courseType === 'melodic'
                  ? melodicGuideTimbre === 'voice'
                    ? 'Ascolta voce'
                    : 'Ascolta piano'
                  : 'Ascolta esempio'}
            </button>

            {courseType === 'melodic' && (
              <div
                className="inline-flex rounded-xl border border-[#EADCE5] bg-[#FDF8FB] p-0.5 min-h-[44px] sm:min-h-[48px] items-center"
                role="group"
                aria-label="Timbro esempio cantato"
              >
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSelectGuideTimbre('voice')}
                  className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 whitespace-nowrap ${
                    melodicGuideTimbre === 'voice'
                      ? 'bg-[#9E4F7E] text-white'
                      : 'text-[#7B3B61] hover:bg-[#F8EDF4]'
                  }`}
                >
                  Voce
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSelectGuideTimbre('piano')}
                  className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 whitespace-nowrap ${
                    melodicGuideTimbre === 'piano'
                      ? 'bg-[#5562C8] text-white'
                      : 'text-[#555C78] hover:bg-white'
                  }`}
                >
                  Piano
                </button>
              </div>
            )}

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
              className="min-h-[44px] sm:min-h-[48px] px-3 sm:px-4 py-2 rounded-xl border border-[#DCE0F2] bg-white text-xs sm:text-sm font-medium text-[#4A506B] flex items-center gap-1.5 sm:gap-2 hover:bg-[#F7F8FC] disabled:opacity-40 whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              Nuovo spartito
            </button>
          </div>

          {/* Simple Child-Friendly Live Voice/Mic Indicator */}
          {inputMode === 'mic' && (
            <div className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2.5 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] px-3 py-1.5 min-h-[44px] sm:min-h-[48px] min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Activity
                  className={`w-4 h-4 shrink-0 ${micTesting || isBusy ? 'text-[#0F7B55]' : 'text-[#5562C8]'}`}
                />
                <div className="w-16 sm:w-20 h-2 rounded-full bg-[#E6E9F6] overflow-hidden shrink-0">
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${Math.min(100, Math.round(telemetry.rms * 420))}%`,
                      backgroundColor: accentHex,
                    }}
                  />
                </div>
                <span className="text-xs font-semibold text-[#171A2B] truncate">
                  {courseType === 'melodic' && telemetry.pitch
                    ? `Nota: ${midiToItalianNoteNameOnly(telemetry.pitch.midi)}`
                    : micTesting || isBusy
                      ? 'In ascolto…'
                      : 'Microfono pronto'}
                </span>
              </div>
              {!isBusy && (
                <button
                  type="button"
                  onClick={() => void toggleMicTest()}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    micTesting
                      ? 'border-[#0F7B55] bg-[#EAF7F1] text-[#0F7B55]'
                      : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:text-[#171A2B]'
                  }`}
                >
                  {micTesting ? 'Stop' : courseType === 'melodic' ? 'Prova voce' : 'Prova mic'}
                </button>
              )}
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
            className={`w-full min-h-[76px] sm:min-h-[88px] px-3 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-all touch-manipulation select-none ${
              tapFlash
                ? 'border-[#5562C8] bg-[#EEF0FC] text-[#3945A8] scale-[0.995]'
                : 'border-[#C6CCE8] bg-[#FAFBFD] text-[#171A2B] hover:border-[#5562C8]'
            }`}
          >
            <span className="text-sm sm:text-base font-semibold">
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

      {/* Post-Performance Encouraging Summary + Collapsible Mobile Technical Details */}
      {phase === 'results' && evaluation && (() => {
        const isSkipMode = skipOutcome !== null;
        const skipResult = skipOutcome?.skipResult ?? null;
        const skipCourseType = skipResult?.courseType ?? courseType;
        const skipTargetDef = skipResult
          ? (skipCourseType === 'melodic' ? MELODIC_SECTION_MAP : RHYTHMIC_SECTION_MAP)[
              skipResult.targetSectionId
            ]
          : null;
        const skipEntryMod = skipTargetDef ? progression[skipTargetDef.entryModuleId].module : null;

        const qual = outcome?.qualification ?? null;
        const passesAfter = outcome?.qualifiedPassesAfter ?? activeProg.qualifiedPasses;
        const reqPasses = outcome?.requiredPasses ?? activeProg.requiredPasses;
        const remainingPasses = Math.max(0, reqPasses - passesAfter);
        const justUnlocked = Boolean(outcome?.justUnlockedNextModuleId);
        const passedThisRun = Boolean(qual?.qualified);
        const isAlreadyConsolidated = passesAfter >= reqPasses;
        const isGoodPractice = !passedThisRun && evaluation.overallAccuracyPct >= 75;

        let friendlyHeadline = 'Buon tentativo! Riprova con calma';
        let friendlySubtitle = 'Prova a rallentare un po’ la velocità o ascolta prima l’esempio.';
        let toneCard = 'border-[#EFE2C6] bg-[#FDFBF4]';
        let toneTitle = 'text-[#8C5A08]';

        if (isSkipMode && skipResult && skipTargetDef) {
          if (skipResult.passed) {
            friendlyHeadline = `Sezione ${skipTargetDef.id} sbloccata!`;
            friendlySubtitle = `Hai superato il Test di Salto Sezione a prima vista: ora puoi accedere direttamente a ${skipTargetDef.title}.`;
            toneCard = 'border-[#B6E4CF] bg-[#F2FBF7]';
            toneTitle = 'text-[#0B5B3F]';
          } else {
            friendlyHeadline = `Test di Salto Sezione ${skipTargetDef.id} non ancora superato`;
            friendlySubtitle =
              skipResult.reasons[0] ??
              (skipCourseType === 'melodic'
                ? 'Serve ≥85% precisione e intonazione con scarto ≤130ms senza guida continua.'
                : 'Serve ≥85% precisione ritmica con scarto ≤115ms senza guida continua.');
            toneCard = 'border-[#EFE2C6] bg-[#FDFBF4]';
            toneTitle = 'text-[#8C5A08]';
          }
        } else if (justUnlocked && nextCourseModule) {
          friendlyHeadline = `Livello consolidato! Sbloccato ${nextCourseModule.code}`;
          friendlySubtitle = `Hai superato ${passesAfter}/${reqPasses} spartiti diversi con sicurezza: ora sei pronto per ${nextCourseModule.code} · ${nextCourseModule.title}.`;
          toneCard = 'border-[#B6E4CF] bg-[#F2FBF7]';
          toneTitle = 'text-[#0B5B3F]';
        } else if (passedThisRun && !isAlreadyConsolidated) {
          friendlyHeadline = `Prova ${passesAfter}/${reqPasses} convalidata!`;
          friendlySubtitle = `Ottima esecuzione! Completa ancora ${remainingPasses} ${
            remainingPasses === 1 ? 'spartito diverso' : 'spartiti diversi'
          } per consolidare il livello.`;
          toneCard = 'border-[#B6E4CF] bg-[#F2FBF7]';
          toneTitle = 'text-[#0B5B3F]';
        } else if (passedThisRun && isAlreadyConsolidated) {
          friendlyHeadline = 'Bravissimo! Competenza consolidata';
          friendlySubtitle = 'Tempo e lettura solidi su uno spartito nuovo: continua a tenerti in allenamento o passa al livello successivo.';
          toneCard = 'border-[#B6E4CF] bg-[#F2FBF7]';
          toneTitle = 'text-[#0B5B3F]';
        } else if (isGoodPractice && qual && qual.reasons.length > 0) {
          friendlyHeadline = 'Buona pratica! Prova non ancora convalidata';
          friendlySubtitle = qual.reasons[0];
          toneCard = 'border-[#DCE0F2] bg-[#F7F8FE]';
          toneTitle = 'text-[#3945A8]';
        } else if (qual && qual.reasons.length > 0) {
          friendlySubtitle = qual.reasons[0];
        }

        const extraReasons = isSkipMode
          ? (skipResult && !skipResult.passed ? skipResult.reasons.slice(1) : [])
          : (qual && !qual.qualified ? qual.reasons.slice(1) : []);

        const needsGuideOff = Boolean(!isSkipMode && qual && !qual.qualified && guideEnabled);
        const needsFasterBpm = Boolean(
          !isSkipMode && qual && !qual.qualified && evaluation.bpm < qual.requiredMinBpm,
        );

        return (
          <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-7 space-y-4 sm:space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 pb-4 sm:pb-5 border-b border-[#E8EBF5]">
              <div className={`rounded-2xl border p-3.5 sm:p-4 flex-1 ${toneCard}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#555C78]">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${toneTitle}`} />
                      {isSkipMode && skipTargetDef ? (
                        <span
                          className={`font-semibold ${
                            skipCourseType === 'melodic' ? 'text-[#9E4F7E]' : 'text-[#5562C8]'
                          }`}
                        >
                          Test di Salto Sez. {skipTargetDef.id}
                        </span>
                      ) : (
                        <>
                          <span className={`font-semibold ${SEAL_TEXT_COLOR[evaluation.earnedSeal]}`}>
                            Sigillo {SEAL_LABELS[evaluation.earnedSeal]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums font-semibold text-[#171A2B]">
                            Consolidamento {Math.min(passesAfter, reqPasses)}/{reqPasses}
                          </span>
                        </>
                      )}
                      {(outcome || skipOutcome) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums font-semibold text-[#5562C8]">
                            +{skipOutcome ? skipOutcome.xpEarned : outcome?.totalXpEarned} XP
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className={`font-display text-lg sm:text-2xl font-semibold ${toneTitle}`}>
                      {friendlyHeadline}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#4A506B]">{friendlySubtitle}</p>
                    {extraReasons.length > 0 && (
                      <ul className="pt-1 space-y-0.5 text-[11px] sm:text-xs text-[#555C78] list-disc list-inside">
                        {extraReasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="text-right shrink-0 pl-2">
                    <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-[#171A2B]">
                      {evaluation.overallAccuracyPct}%
                    </div>
                    <div className="text-[11px] text-[#555C78]">punteggio</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isSkipMode && skipResult && skipTargetDef ? (
                  <>
                    {skipResult.passed && skipEntryMod ? (
                      <button
                        type="button"
                        onClick={() => handleSelectModule(skipEntryMod.id)}
                        className="w-full sm:w-auto min-h-[46px] px-4 py-2 rounded-xl bg-[#0F7B55] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#0C6847]"
                      >
                        <Award className="w-4 h-4" />
                        Vai a {skipEntryMod.code} · {skipEntryMod.title}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleStartSectionSkipExam(skipTargetDef.id, skipCourseType)
                          }
                          className={`flex-1 sm:flex-none min-h-[46px] px-4 py-2 rounded-xl text-white text-xs font-semibold ${
                            skipCourseType === 'melodic'
                              ? 'bg-[#9E4F7E] hover:bg-[#87406B]'
                              : 'bg-[#5562C8] hover:bg-[#4653B8]'
                          }`}
                        >
                          Riprova Test di Salto
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelSkipExam}
                          className="flex-1 sm:flex-none min-h-[46px] px-4 py-2 rounded-xl border border-[#DCE0F2] bg-white text-xs font-semibold text-[#171A2B] hover:bg-[#F7F8FC]"
                        >
                          Torna ai livelli attivi
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {needsGuideOff && (
                      <button
                        type="button"
                        onClick={() => {
                          setGuideEnabled(false);
                          setEvaluation(null);
                          setOutcome(null);
                          setPhase('idle');
                          setSeed((s) => s + 31);
                        }}
                        className="flex-1 sm:flex-none min-h-[46px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4653B8]"
                      >
                        Spegni Guida e riprova
                      </button>
                    )}

                    {!needsGuideOff && needsFasterBpm && qual && (
                      <button
                        type="button"
                        onClick={() => {
                          setBpm(qual.requiredMinBpm);
                          setEvaluation(null);
                          setOutcome(null);
                          setPhase('idle');
                          setSeed((s) => s + 31);
                        }}
                        className="flex-1 sm:flex-none min-h-[46px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4653B8]"
                      >
                        Imposta {qual.requiredMinBpm} BPM
                      </button>
                    )}

                    {evaluation.overallAccuracyPct < 75 && bpm > activeModule.minBpm && (
                      <button
                        type="button"
                        onClick={() => {
                          setBpm((b) => Math.max(activeModule.minBpm, b - 10));
                          setEvaluation(null);
                          setOutcome(null);
                          setPhase('idle');
                        }}
                        className="flex-1 sm:flex-none min-h-[46px] px-3.5 sm:px-4 py-2 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] text-xs font-semibold text-[#171A2B] flex items-center justify-center gap-1.5 hover:bg-[#F1F4FC]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Riprova più lento ({Math.max(activeModule.minBpm, bpm - 10)})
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
                      className={`flex-1 sm:flex-none min-h-[46px] px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        passedThisRun && !isAlreadyConsolidated
                          ? 'bg-[#5562C8] text-white hover:bg-[#4653B8]'
                          : 'border border-[#DCE0F2] bg-white text-[#171A2B] hover:bg-[#F7F8FC]'
                      }`}
                    >
                      {passedThisRun && !isAlreadyConsolidated
                        ? `Prossimo spartito (${Math.min(reqPasses, passesAfter + 1)}/${reqPasses})`
                        : 'Nuovo spartito'}
                    </button>

                    {nextCourseModule && (
                      <button
                        type="button"
                        onClick={() => handleSelectModule(nextCourseModule.id)}
                        className="w-full sm:w-auto min-h-[46px] px-4 py-2 rounded-xl bg-[#0F7B55] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#0C6847]"
                      >
                        <Award className="w-4 h-4" />
                        Passa a {nextCourseModule.code}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Clear diagnostic notice if microphone captured zero/near-zero voice frames */}
            {evaluation.courseType === 'melodic' &&
              evaluation.inputMode === 'mic' &&
              lastVocalFramesCount < 4 && (
                <div className="rounded-2xl border border-[#EFE2C6] bg-[#FDFBF4] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#8C5A08]">
                      Segnale vocale non rilevato dal microfono
                    </div>
                    <p className="text-xs text-[#555C78]">
                      Il browser non ha ricevuto audio vocale sufficiente. Controlla che il microfono di sistema non sia muto (o bloccato) e usa «Prova voce» sopra per verificare che la nota appaia mentre canti.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleMicTest()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#8C5A08] text-white text-xs font-semibold hover:bg-[#734A06] transition-colors shrink-0"
                  >
                    {micTesting ? 'Ferma prova' : 'Prova voce ora'}
                  </button>
                </div>
              )}

            {/* Only shown if an advanced user manually turned OFF automatic octave matching */}
            {evaluation.courseType === 'melodic' &&
              evaluation.octaveMismatchCount > 0 &&
              !evaluation.allowOctaveEquivalent && (
                <div className="rounded-2xl border border-[#EADCE5] bg-[#FDF8FB] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#9E4F7E]">
                      {evaluation.octaveMismatchCount}{' '}
                      {evaluation.octaveMismatchCount === 1
                        ? 'nota intonata in un’altra ottava'
                        : 'note intonate in un’altra ottava'}
                    </div>
                    <p className="text-xs text-[#555C78]">
                      Hai cantato l’altezza giusta in un registro diverso dal pentagramma. Riattiva l’ottava automatica per valutare qualsiasi voce.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAllowOctaveEquivalent(true);
                      updatePrefsInStore({ allowOctaveEquivalent: true });
                      const effectiveLatency = inputMode === 'mic' ? latencyOffsetMs : audioOutputLatencyMs;
                      const recomputed = evaluateSolfeggioPerformance(
                        exercise,
                        lastCapturedEventsRef.current,
                        {
                          inputMode,
                          allowOctaveEquivalent: true,
                          latencyOffsetMs: effectiveLatency,
                          pitchFrames: lastPitchFramesRef.current,
                        },
                      );
                      setEvaluation(recomputed);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#9E4F7E] text-white text-xs font-semibold hover:bg-[#87406B] transition-colors shrink-0"
                  >
                    Riattiva Ottava Automatica
                  </button>
                </div>
              )}

            {/* Mobile Toggle for Technical Metrics & Note-by-Note Details */}
            <button
              type="button"
              onClick={() => setMobileDetailsOpen((v) => !v)}
              className="sm:hidden w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] text-xs font-semibold text-[#4A506B] flex items-center justify-between"
              aria-expanded={mobileDetailsOpen}
            >
              <span>{mobileDetailsOpen ? 'Nascondi dettagli tecnici' : 'Vedi dettagli nota per nota'}</span>
              {mobileDetailsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            <div className={`${mobileDetailsOpen ? 'space-y-4' : 'hidden sm:block sm:space-y-6'}`}>
              {/* 4 Key Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-3 sm:p-4">
                  <div className="text-xs text-[#555C78]">Precisione Ritmica</div>
                  <div className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#171A2B]">
                    {evaluation.timingAccuracyPct}%
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#6A7291]">
                    {evaluation.perfectCount} perf. · {evaluation.goodCount} ok
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-3 sm:p-4">
                  <div className="text-xs text-[#555C78]">
                    {evaluation.courseType === 'melodic' ? 'Intonazione' : 'Scarto Medio'}
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#171A2B]">
                    {evaluation.courseType === 'melodic'
                      ? `${evaluation.pitchAccuracyPct}%`
                      : `±${evaluation.meanAbsDeltaMs}ms`}
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#6A7291]">
                    {evaluation.courseType === 'melodic'
                      ? `Scarto ±${evaluation.meanAbsDeltaMs}ms`
                      : `${evaluation.earlyCount} ant · ${evaluation.lateCount} rit`}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-3 sm:p-4">
                  <div className="text-xs text-[#555C78]">Note Mancate</div>
                  <div className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#171A2B]">
                    {evaluation.missedCount}
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#6A7291]">
                    su {evaluation.soundedCount} attese
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-3 sm:p-4">
                  <div className="text-xs text-[#555C78]">Errori Pause / Alt.</div>
                  <div className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#171A2B]">
                    {evaluation.extraOnRestCount + evaluation.wrongPitchCount}
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#6A7291]">
                    {evaluation.extraOnRestCount} pause · {evaluation.wrongPitchCount} alt.
                  </div>
                </div>
              </div>

              {/* Note-by-Note Deterministic Timeline */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#555C78]">
                  Analisi Nota per Nota
                </h3>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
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
                        className={`rounded-xl border px-2.5 sm:px-3.5 py-2 sm:py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-[11px] sm:text-xs min-w-0 ${borderStyle}`}
                      >
                        <div className="min-w-0 truncate">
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
            </div>
          </section>
        );
      })()}

      {/* Mobile Sticky Thumb-Zone Focus Bar during active Solfeggio (replaces bottom nav) */}
      {isBusy && !standMode && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E8F4] px-3.5 py-2.5 pb-safe">
          {inputMode === 'tap' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  recordManualEvent('tap', null);
                }}
                className={`flex-1 min-h-[52px] rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 touch-manipulation select-none transition-transform ${
                  tapFlash
                    ? 'bg-[#3945A8] text-white scale-[0.98]'
                    : 'bg-[#5562C8] text-white active:scale-[0.98]'
                }`}
              >
                <Hand className="w-4 h-4 shrink-0" />
                <span>Batti qui a tempo</span>
              </button>
              <button
                type="button"
                onClick={handleAbortExercise}
                className="min-h-[52px] px-4 rounded-2xl bg-[#C6384B] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Ferma</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAbortExercise}
              className="w-full min-h-[50px] rounded-2xl bg-[#C6384B] text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>
                {phase === 'intro'
                  ? 'Ascolta la nota… (Tocca per fermare)'
                  : phase === 'count-in'
                    ? `Preparati: ${preCountNumber}… (Ferma)`
                    : 'Ferma esercizio'}
              </span>
            </button>
          )}
        </div>
      )}
      </>
      )}
    </div>
  );
};
