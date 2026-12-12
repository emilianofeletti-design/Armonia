import { midiToFrequency } from '../shared/musicData';
import { midiToItalianLabel } from '../shared/solfeggioEngine';
import type {
  CapturedPitchFrame,
  MelodicAnchorInterval,
  MelodicVoiceOctaveShift,
  SolfeggioCourseType,
  SolfeggioExercise,
} from '../shared/solfeggioTypes';

export interface YinPitchResult {
  frequencyHz: number;
  midi: number;
  centsOff: number;
  clarity: number;
  noteLabel: string;
}

export interface MicTelemetrySnapshot {
  rms: number;
  dbFs: number;
  pitch: YinPitchResult | null;
}

export interface MicDetectedEvent {
  timestampMs: number;
  detectedMidi: number | null;
  detectedFrequencyHz: number | null;
  centsOff: number | null;
  clarity: number | null;
}

// ── Pure Deterministic DSP Utilities (Node + Browser Testable) ───────────────

export function computeFrameRms(buffer: Float32Array): number {
  if (buffer.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < buffer.length; i++) {
    const s = buffer[i];
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / buffer.length);
}

export function frequencyToMidiAndCents(freqHz: number): { midi: number; centsOff: number } {
  const midiFloat = 69 + 12 * Math.log2(freqHz / 440);
  const midi = Math.round(midiFloat);
  const centsOff = Math.round((midiFloat - midi) * 100);
  return { midi, centsOff };
}

/**
 * Deterministic YIN pitch detector (de Cheveigné & Kawahara, 2002).
 * Pure function operating on a mono PCM time-domain buffer.
 * Supports deep bass/baritone voices (down to 55 Hz / A1) through soprano (1100 Hz).
 */
export function detectPitchYin(
  buffer: Float32Array,
  sampleRate: number,
  minHz = 55,
  maxHz = 1100,
  yinThreshold = 0.22,
): YinPitchResult | null {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0 || buffer.length < 256) {
    return null;
  }

  // Silence gate avoids amplifying floating-point noise while capturing soft children's voices
  const rms = computeFrameRms(buffer);
  if (rms < 0.0035) {
    return null;
  }

  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(Math.floor(buffer.length / 2) - 1, Math.ceil(sampleRate / minHz));
  if (maxLag <= minLag + 2) {
    return null;
  }

  const windowSize = buffer.length - maxLag - 1;
  if (windowSize < 128) {
    return null;
  }

  // 1. Squared difference function d(tau) starting from tau = 1 for exact CMNDF normalization
  const diff = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let j = 0; j < windowSize; j++) {
      const delta = buffer[j] - buffer[j + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  // 2. Cumulative Mean Normalized Difference Function (CMNDF)
  const cmndf = new Float32Array(maxLag + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // 3. Absolute threshold search: first local minimum below yinThreshold
  let bestTau = -1;
  for (let tau = minLag; tau <= maxLag; tau++) {
    if (cmndf[tau] < yinThreshold) {
      while (tau + 1 <= maxLag && cmndf[tau + 1] < cmndf[tau]) {
        tau += 1;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau === -1) {
    return null;
  }

  // 3b. Harmonic octave-up recovery for male voices on small mics (weak f0, strong 2*f0):
  // If bestTau is only a moderate dip (>0.04) and the double-period (one octave lower) has a
  // significantly deeper dip, prefer the true fundamental period.
  if (cmndf[bestTau] > 0.04 && bestTau * 2 <= maxLag - 2) {
    const targetLow = Math.max(minLag, bestTau * 2 - 2);
    const targetHigh = Math.min(maxLag, bestTau * 2 + 2);
    let octTau = targetLow;
    for (let t = targetLow + 1; t <= targetHigh; t++) {
      if (cmndf[t] < cmndf[octTau]) octTau = t;
    }
    while (octTau + 1 <= maxLag && cmndf[octTau + 1] < cmndf[octTau]) {
      octTau += 1;
    }
    while (octTau - 1 >= minLag && cmndf[octTau - 1] < cmndf[octTau]) {
      octTau -= 1;
    }
    if (cmndf[octTau] < cmndf[bestTau] * 0.85) {
      bestTau = octTau;
    }
  }

  // 4. Parabolic interpolation around bestTau for sub-sample pitch accuracy
  let refinedTau = bestTau;
  if (bestTau > minLag && bestTau < maxLag) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * s1 - s2 - s0;
    if (Math.abs(denom) > 1e-9) {
      const shift = (s2 - s0) / (2 * denom);
      if (Math.abs(shift) < 1) {
        refinedTau = bestTau + shift;
      }
    }
  }

  const frequencyHz = sampleRate / refinedTau;
  if (!Number.isFinite(frequencyHz) || frequencyHz < minHz || frequencyHz > maxHz) {
    return null;
  }

  const clarity = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
  const { midi, centsOff } = frequencyToMidiAndCents(frequencyHz);

  return {
    frequencyHz: Number(frequencyHz.toFixed(1)),
    midi,
    centsOff,
    clarity: Number(clarity.toFixed(2)),
    noteLabel: midiToItalianLabel(midi),
  };
}

// ── Live Web Audio Microphone Capture & Deterministic Onset/Pitch Monitor ──────

export interface MicMonitorOptions {
  courseType: SolfeggioCourseType;
  sensitivity?: number; // 0.5 (strict) .. 2.0 (sensitive), default 1.0
  noiseFloorRms?: number;
  allowOctaveEquivalent?: boolean;
  getExerciseMs?: (ctxTimeSec: number) => number;
  onTelemetry?: (snapshot: MicTelemetrySnapshot) => void;
  onDetectedEvent?: (event: MicDetectedEvent) => void;
  onPitchFrame?: (frame: CapturedPitchFrame) => void;
}

export class SolfeggioMicMonitor {
  private ctx: AudioContext | null = null;
  private ownsContext = false;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private highPass: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private settleTimer: number | null = null;
  private timeBuffer = new Float32Array(2048);

  private adaptiveNoiseRms: number;
  private prevRms = 0;
  private lastOnsetPerfMs = -9999;
  private lastLegatoMidi: number | null = null;
  private candidateLegatoMidi: number | null = null;
  private candidateLegatoFrames = 0;
  private active = false;
  private options: MicMonitorOptions;

  constructor(options: MicMonitorOptions) {
    this.options = options;
    this.adaptiveNoiseRms = options.noiseFloorRms ?? 0.012;
  }

  public updateOptions(patch: Partial<MicMonitorOptions>): void {
    this.options = { ...this.options, ...patch };
    if (patch.noiseFloorRms !== undefined) {
      this.adaptiveNoiseRms = patch.noiseFloorRms;
    }
  }

  public getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  public getEstimatedNoiseFloor(): number {
    return this.adaptiveNoiseRms;
  }

  public async start(sharedContext?: AudioContext | null): Promise<AudioContext> {
    if (this.active && this.ctx) return this.ctx;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Il browser non supporta l’accesso al microfono (Web Audio / getUserMedia).');
    }

    let stream: MediaStream;
    const isMelodic = this.options.courseType === 'melodic';
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          // Melodic: AEC cancels speaker metronome/anchors, AGC levels soft children's voices automatically
          echoCancellation: isMelodic,
          noiseSuppression: false,
          autoGainControl: isMelodic,
        },
      });
    } catch (firstErr) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        const name = err instanceof DOMException ? err.name : firstErr instanceof DOMException ? firstErr.name : '';
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        const inIframe = typeof window !== 'undefined' && window.self !== window.top;

        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          throw new Error('Nessun microfono trovato su questo dispositivo.');
        }
        if (
          name === 'NotAllowedError' ||
          name === 'SecurityError' ||
          msg.includes('permission') ||
          msg.includes('policy')
        ) {
          throw new Error(
            inIframe
              ? 'Microfono bloccato nel riquadro di anteprima: usa l’icona "Apri in nuova scheda" in alto a destra della preview (oppure l’URL dell’app).'
              : 'Permesso microfono negato nel browser: consenti il microfono dall’icona lucchetto nella barra indirizzi.',
          );
        }
        throw err instanceof Error ? err : new Error('Errore di accesso al microfono.');
      }
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = sharedContext ?? new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.ownsContext = !sharedContext;
    this.ctx = ctx;
    this.stream = stream;
    this.source = ctx.createMediaStreamSource(stream);
    this.highPass = ctx.createBiquadFilter();
    this.highPass.type = 'highpass';
    // 55 Hz in melodic mode preserves bass/baritone fundamentals (Do2=65Hz, Sol2=98Hz, Do3=131Hz)
    this.highPass.frequency.value = isMelodic ? 55 : 82;
    this.highPass.Q.value = 0.7;

    this.analyser = ctx.createAnalyser();
    // 4096 samples in melodic mode gives ~85ms window at 48kHz for rock-solid low-octave YIN accuracy
    this.analyser.fftSize = isMelodic ? 4096 : 2048;
    this.analyser.smoothingTimeConstant = 0;

    this.source.connect(this.highPass);
    this.highPass.connect(this.analyser);

    this.timeBuffer = new Float32Array(this.analyser.fftSize);
    this.prevRms = 0;
    this.lastOnsetPerfMs = -9999;
    this.lastLegatoMidi = null;
    this.candidateLegatoMidi = null;
    this.candidateLegatoFrames = 0;
    this.active = true;

    this.loop();
    return ctx;
  }

  public stop(): void {
    this.active = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.settleTimer !== null) {
      window.clearTimeout(this.settleTimer);
      this.settleTimer = null;
    }
    try {
      this.source?.disconnect();
      this.highPass?.disconnect();
      this.analyser?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.source = null;
    this.highPass = null;
    this.analyser = null;

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ownsContext && this.ctx) {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
  }

  private loop = (): void => {
    if (!this.active || !this.analyser || !this.ctx) return;

    this.analyser.getFloatTimeDomainData(this.timeBuffer);
    const rms = computeFrameRms(this.timeBuffer);
    const dbFs = rms > 1e-6 ? Math.max(-96, Math.round(20 * Math.log10(rms))) : -96;

    const isMelodic = this.options.courseType === 'melodic';
    const pitch =
      isMelodic || rms >= 0.014
        ? detectPitchYin(this.timeBuffer, this.ctx.sampleRate)
        : null;

    this.options.onTelemetry?.({ rms, dbFs, pitch });

    const sensitivity = Math.max(0.5, Math.min(2.0, this.options.sensitivity ?? 1.0));
    const thresholdRms = isMelodic
      ? Math.max(0.008, this.adaptiveNoiseRms * (1.85 / sensitivity))
      : Math.max(0.016, this.adaptiveNoiseRms * (2.6 / sensitivity));
    const nowPerf = performance.now();
    const ctxTime = this.ctx.currentTime;
    const exerciseMs = this.options.getExerciseMs ? this.options.getExerciseMs(ctxTime) : 0;
    const halfBufferMs = (this.timeBuffer.length / 2 / this.ctx.sampleRate) * 1000;

    // Update adaptive background floor slowly only during quiet frames
    if (rms < thresholdRms * 0.85) {
      this.adaptiveNoiseRms = this.adaptiveNoiseRms * 0.96 + Math.max(0.003, rms) * 0.04;
    }

    // Stream continuous voiced pitch frames for melodic vocal contour evaluation (Do2..Do6)
    if (
      isMelodic &&
      pitch &&
      pitch.clarity >= 0.72 &&
      pitch.frequencyHz <= 1080 &&
      rms >= Math.max(0.004, thresholdRms * 0.55)
    ) {
      this.options.onPitchFrame?.({
        timestampMs: exerciseMs - halfBufferMs,
        midi: pitch.midi,
        frequencyHz: pitch.frequencyHz,
        centsOff: pitch.centsOff,
        clarity: pitch.clarity,
        rms,
      });
    }

    const refractoryMs = isMelodic ? 120 : 92;
    const isTransientRise =
      rms >= thresholdRms &&
      rms > this.prevRms * (isMelodic ? 1.32 : 1.45) &&
      nowPerf - this.lastOnsetPerfMs >= refractoryMs;

    const isSameNoteWithOctaveRule = (a: number | null, b: number | null): boolean => {
      if (a === null || b === null) return false;
      if (this.options.allowOctaveEquivalent !== false) {
        return ((a % 12) + 12) % 12 === ((b % 12) + 12) % 12;
      }
      return a === b;
    };

    if (isTransientRise) {
      this.lastOnsetPerfMs = nowPerf;
      if (!isMelodic) {
        this.options.onDetectedEvent?.({
          timestampMs: exerciseMs,
          detectedMidi: pitch?.midi ?? null,
          detectedFrequencyHz: pitch?.frequencyHz ?? null,
          centsOff: pitch?.centsOff ?? null,
          clarity: pitch?.clarity ?? null,
        });
      } else {
        // Melodic transient: preserve attack timestampMs while allowing ~52ms for consonant -> vowel stabilization
        if (pitch && pitch.clarity >= 0.78) {
          this.lastLegatoMidi = pitch.midi;
          this.options.onDetectedEvent?.({
            timestampMs: exerciseMs - halfBufferMs * 0.5,
            detectedMidi: pitch.midi,
            detectedFrequencyHz: pitch.frequencyHz,
            centsOff: pitch.centsOff,
            clarity: pitch.clarity,
          });
        } else {
          const capturedTimestampMs = exerciseMs - halfBufferMs * 0.5;
          if (this.settleTimer !== null) {
            window.clearTimeout(this.settleTimer);
          }
          this.settleTimer = window.setTimeout(() => {
            this.settleTimer = null;
            if (!this.active || !this.analyser || !this.ctx) return;
            const settleBuf = new Float32Array(this.analyser.fftSize);
            this.analyser.getFloatTimeDomainData(settleBuf);
            const settledPitch = detectPitchYin(settleBuf, this.ctx.sampleRate);
            if (settledPitch && settledPitch.clarity >= 0.72) {
              this.lastLegatoMidi = settledPitch.midi;
              this.options.onDetectedEvent?.({
                timestampMs: capturedTimestampMs,
                detectedMidi: settledPitch.midi,
                detectedFrequencyHz: settledPitch.frequencyHz,
                centsOff: settledPitch.centsOff,
                clarity: settledPitch.clarity,
              });
            }
          }, 52);
        }
      }
    } else if (
      isMelodic &&
      pitch &&
      pitch.clarity >= 0.78 &&
      pitch.frequencyHz <= 1080 &&
      rms >= Math.max(0.004, thresholdRms * 0.55) &&
      nowPerf - this.lastOnsetPerfMs >= 140
    ) {
      // Legato pitch change detection (ignoring harmonic octave flickers when octave-equivalent is active)
      if (!isSameNoteWithOctaveRule(pitch.midi, this.lastLegatoMidi)) {
        if (isSameNoteWithOctaveRule(this.candidateLegatoMidi, pitch.midi)) {
          this.candidateLegatoFrames += 1;
        } else {
          this.candidateLegatoMidi = pitch.midi;
          this.candidateLegatoFrames = 1;
        }
        if (this.candidateLegatoFrames >= 2) {
          this.lastOnsetPerfMs = nowPerf;
          this.lastLegatoMidi = pitch.midi;
          this.candidateLegatoMidi = null;
          this.candidateLegatoFrames = 0;
          this.options.onDetectedEvent?.({
            timestampMs: exerciseMs - halfBufferMs,
            detectedMidi: pitch.midi,
            detectedFrequencyHz: pitch.frequencyHz,
            centsOff: pitch.centsOff,
            clarity: pitch.clarity,
          });
        }
      } else {
        this.candidateLegatoMidi = null;
        this.candidateLegatoFrames = 0;
      }
    } else if (!pitch || rms < thresholdRms * 0.5) {
      this.lastLegatoMidi = null;
      this.candidateLegatoMidi = null;
      this.candidateLegatoFrames = 0;
    }

    this.prevRms = this.prevRms * 0.55 + rms * 0.45;
    this.rafId = window.requestAnimationFrame(this.loop);
  };
}

// ── Precision Metronome & Guide Track Scheduler ──────────────────────────────

export interface ScheduledExerciseClock {
  ctx: AudioContext;
  introDurationMs: number;
  preCountStartCtxSec: number;
  exerciseStartCtxSec: number;
  exerciseEndCtxSec: number;
  /** Speaker-output synchronized exercise ms for Tap / Keyboard / MIDI events */
  getExerciseMsFromPerf: (perfNowMs?: number) => number;
  /** Current speaker-output synchronized exercise ms for visual pre-count and cursor */
  getCurrentOutputExerciseMs: () => number;
  /** Estimated browser-reported audio output latency in ms */
  reportedOutputLatencyMs: number;
  stop: () => void;
}

let sharedSolfeggioAudioCtx: AudioContext | null = null;

export async function getWarmSolfeggioAudioContext(existingCtx?: AudioContext | null): Promise<AudioContext> {
  if (existingCtx) {
    const wasSuspended = existingCtx.state === 'suspended';
    if (wasSuspended) {
      await existingCtx.resume();
    }
    if (wasSuspended || existingCtx.currentTime < 0.05) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 65));
    }
    return existingCtx;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!sharedSolfeggioAudioCtx || sharedSolfeggioAudioCtx.state === 'closed') {
    sharedSolfeggioAudioCtx = new AudioCtx();
  }
  const wasSuspended = sharedSolfeggioAudioCtx.state === 'suspended';
  if (wasSuspended) {
    await sharedSolfeggioAudioCtx.resume();
  }
  // Ensure the OS audio thread has actually rendered >=1 quantum before reading currentTime
  if (wasSuspended || sharedSolfeggioAudioCtx.currentTime < 0.05) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 65));
  }
  return sharedSolfeggioAudioCtx;
}

function getReportedOutputLatencyMs(ctx: AudioContext): number {
  const ext = ctx as AudioContext & { outputLatency?: number; baseLatency?: number };
  const rawSec =
    typeof ext.outputLatency === 'number' && ext.outputLatency > 0
      ? ext.outputLatency
      : typeof ext.baseLatency === 'number' && ext.baseLatency > 0
        ? ext.baseLatency
        : 0.035;
  return Math.max(0, Math.min(400, rawSec * 1000));
}

function scheduleMetronomeClick(
  ctx: AudioContext,
  whenSec: number,
  isAccent: boolean,
  volume = 0.24,
  nodesOut?: AudioNode[],
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(isAccent ? 1180 : 820, whenSec);
  osc.frequency.exponentialRampToValueAtTime(isAccent ? 640 : 480, whenSec + 0.035);

  gain.gain.setValueAtTime(0.0001, whenSec);
  gain.gain.linearRampToValueAtTime(isAccent ? volume : volume * 0.72, whenSec + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.055);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(whenSec);
  osc.stop(whenSec + 0.065);
  nodesOut?.push(osc, gain);
}

export function playMetronomePulseNow(ctx: AudioContext, isAccent = true): void {
  scheduleMetronomeClick(ctx, ctx.currentTime + 0.015, isAccent, 0.26);
}

function scheduleGuideTone(
  ctx: AudioContext,
  midi: number,
  whenSec: number,
  durSec: number,
  nodesOut: AudioNode[],
  peakGain = 0.15,
): void {
  const freq = midiToFrequency(Math.max(36, Math.min(96, midi)));
  const oscMain = ctx.createOscillator();
  const oscHarm = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  oscMain.type = 'triangle';
  oscMain.frequency.setValueAtTime(freq, whenSec);
  oscHarm.type = 'sine';
  oscHarm.frequency.setValueAtTime(freq * 2, whenSec);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(freq * 5, 4200), whenSec);

  gain.gain.setValueAtTime(0.0001, whenSec);
  gain.gain.linearRampToValueAtTime(peakGain, whenSec + 0.015);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.02, peakGain * 0.42),
    whenSec + Math.max(0.08, durSec * 0.65),
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, whenSec + durSec + 0.06);

  oscMain.connect(filter);
  oscHarm.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  oscMain.start(whenSec);
  oscHarm.start(whenSec);
  oscMain.stop(whenSec + durSec + 0.08);
  oscHarm.stop(whenSec + durSec + 0.08);
  nodesOut.push(oscMain, oscHarm, filter, gain);
}

const MELODIC_INTRO_DURATION_SEC = 2.6;

function scheduleMelodicReferenceIntro(
  ctx: AudioContext,
  startSec: number,
  tonicMidi: number,
  firstNoteMidi: number,
  nodesOut: AudioNode[],
): void {
  // Tonic major triad arpeggio cadencing onto the sustained first note of the score
  scheduleGuideTone(ctx, tonicMidi, startSec + 0.0, 0.32, nodesOut, 0.15);
  scheduleGuideTone(ctx, tonicMidi + 4, startSec + 0.34, 0.32, nodesOut, 0.14);
  scheduleGuideTone(ctx, tonicMidi + 7, startSec + 0.68, 0.34, nodesOut, 0.14);
  scheduleGuideTone(ctx, firstNoteMidi, startSec + 1.08, 0.95, nodesOut, 0.2);
}

export async function playMelodicReferenceCue(
  tonicMidi: number,
  firstNoteMidi: number,
  existingCtx?: AudioContext | null,
  octaveShift: MelodicVoiceOctaveShift = 0,
): Promise<{ durationMs: number; stop: () => void }> {
  const ctx = await getWarmSolfeggioAudioContext(existingCtx);
  const createdNodes: AudioNode[] = [];
  scheduleMelodicReferenceIntro(
    ctx,
    ctx.currentTime + 0.06,
    tonicMidi + octaveShift,
    firstNoteMidi + octaveShift,
    createdNodes,
  );
  return {
    durationMs: 2200,
    stop: () => {
      for (const n of createdNodes) {
        try {
          if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
            (n as OscillatorNode).stop();
          }
          n.disconnect();
        } catch {
          // already finished
        }
      }
    },
  };
}

/**
 * Warms up AudioContext cleanly before scheduling optional melodic reference intro,
 * pre-count clicks, measure clicks, bar pitch anchors, and optional full guide notes.
 */
export async function startSolfeggioExerciseClock(
  exercise: SolfeggioExercise,
  options: {
    ctx?: AudioContext | null;
    metronomeEnabled: boolean;
    guideEnabled: boolean;
    referenceIntroEnabled?: boolean;
    anchorEveryBars?: MelodicAnchorInterval;
    referenceOctaveShift?: MelodicVoiceOctaveShift;
  },
): Promise<ScheduledExerciseClock> {
  const ctx = await getWarmSolfeggioAudioContext(options.ctx);
  const reportedOutputLatencyMs = getReportedOutputLatencyMs(ctx);
  const octaveShift = exercise.courseType === 'melodic' ? (options.referenceOctaveShift ?? 0) : 0;

  const shouldPlayIntro =
    exercise.courseType === 'melodic' &&
    options.referenceIntroEnabled !== false &&
    exercise.tonicMidi !== null;
  const introDurationSec = shouldPlayIntro ? MELODIC_INTRO_DURATION_SEC : 0;

  const nowCtx = ctx.currentTime;
  const introStartCtxSec = nowCtx + 0.14;
  const preCountStartCtxSec = introStartCtxSec + introDurationSec;
  const preCountTotalSec = (exercise.preCountBeats * exercise.preCountBeatMs) / 1000;
  const exerciseStartCtxSec = preCountStartCtxSec + preCountTotalSec;
  const exerciseEndCtxSec = exerciseStartCtxSec + exercise.totalDurationMs / 1000;

  const createdNodes: AudioNode[] = [];

  // 0. Tonal reference arpeggio + starting note before the pre-count clicks
  if (shouldPlayIntro && exercise.tonicMidi !== null) {
    scheduleMelodicReferenceIntro(
      ctx,
      introStartCtxSec,
      exercise.tonicMidi + octaveShift,
      (exercise.firstNoteMidi ?? exercise.tonicMidi) + octaveShift,
      createdNodes,
    );
  }

  // 1. Pre-count clicks
  for (let b = 0; b < exercise.preCountBeats; b++) {
    const clickSec = preCountStartCtxSec + (b * exercise.preCountBeatMs) / 1000;
    const isCompound = exercise.timeSignature.numerator === 6 && exercise.timeSignature.denominator === 8;
    const isAccent = b === 0 || (isCompound && b === 3);
    scheduleMetronomeClick(ctx, clickSec, isAccent, 0.28, createdNodes);
  }

  // 2. Metronome clicks across all exercise measures
  if (options.metronomeEnabled) {
    const isCompound = exercise.timeSignature.numerator === 6 && exercise.timeSignature.denominator === 8;
    const clicksPerBar = isCompound ? 6 : exercise.timeSignature.numerator;
    const stepSec = isCompound ? 60 / exercise.bpm / 2 : 60 / exercise.bpm;

    for (let bar = 0; bar < exercise.barsCount; bar++) {
      for (let beat = 0; beat < clicksPerBar; beat++) {
        const clickSec = exerciseStartCtxSec + (bar * clicksPerBar + beat) * stepSec;
        const isAccent = beat === 0 || (isCompound && beat === 3);
        scheduleMetronomeClick(ctx, clickSec, isAccent, 0.22, createdNodes);
      }
    }
  }

  // 3. Full guide track OR progressive bar-anchor tones (first sounded note every 1 / 2 / 4 bars)
  if (options.guideEnabled) {
    for (const ev of exercise.events) {
      if (ev.isRest || ev.isTiedContinuation || ev.expectedMidi === null) continue;
      const whenSec = exerciseStartCtxSec + ev.expectedMs / 1000;
      const durSec = Math.max(0.14, (ev.durationMs / 1000) * 0.85);
      if (exercise.courseType === 'melodic') {
        scheduleGuideTone(ctx, ev.expectedMidi + octaveShift, whenSec, durSec, createdNodes, 0.15);
      } else {
        scheduleMetronomeClick(ctx, whenSec, ev.beatInBar === 1, 0.14, createdNodes);
      }
    }
  } else if (
    exercise.courseType === 'melodic' &&
    options.anchorEveryBars &&
    options.anchorEveryBars > 0
  ) {
    for (let bar = 0; bar < exercise.barsCount; bar++) {
      if (bar % options.anchorEveryBars !== 0) continue;
      const firstInBar = exercise.events.find(
        (ev) => ev.barIndex === bar && ev.requiresOnset && ev.expectedMidi !== null,
      );
      if (!firstInBar || firstInBar.expectedMidi === null) continue;
      const whenSec = exerciseStartCtxSec + firstInBar.expectedMs / 1000;
      const durSec = Math.min(0.65, Math.max(0.22, (firstInBar.durationMs / 1000) * 0.85));
      scheduleGuideTone(ctx, firstInBar.expectedMidi + octaveShift, whenSec, durSec, createdNodes, 0.14);
    }
  }

  const getExerciseMsFromPerf = (perfNowMs = performance.now()): number => {
    if (typeof ctx.getOutputTimestamp === 'function') {
      const ts = ctx.getOutputTimestamp();
      if (
        ts &&
        typeof ts.contextTime === 'number' &&
        ts.contextTime > 0 &&
        typeof ts.performanceTime === 'number' &&
        ts.performanceTime > 0
      ) {
        return (ts.contextTime - exerciseStartCtxSec) * 1000 + (perfNowMs - ts.performanceTime);
      }
    }
    const curCtx = ctx.currentTime;
    const curPerf = performance.now();
    return (curCtx - exerciseStartCtxSec) * 1000 - reportedOutputLatencyMs + (perfNowMs - curPerf);
  };

  const getCurrentOutputExerciseMs = (): number => getExerciseMsFromPerf(performance.now());

  return {
    ctx,
    introDurationMs: Math.round(introDurationSec * 1000),
    preCountStartCtxSec,
    exerciseStartCtxSec,
    exerciseEndCtxSec,
    reportedOutputLatencyMs,
    getExerciseMsFromPerf,
    getCurrentOutputExerciseMs,
    stop: () => {
      for (const n of createdNodes) {
        try {
          if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
            (n as OscillatorNode).stop();
          }
          n.disconnect();
        } catch {
          // already finished
        }
      }
    },
  };
}

export interface CalibrationClickTrack {
  ctx: AudioContext;
  baseCtxSec: number;
  expectedOffsetsMs: number[];
  reportedOutputLatencyMs: number;
  getMsFromPerf: (perfNowMs?: number) => number;
  getCurrentOutputMs: () => number;
  stop: () => void;
}

/**
 * Sample-accurate 4-beat calibration click track (75 BPM = 800ms per beat)
 * sharing identical output-timestamp synchronization with live exercises.
 */
export async function startCalibrationClickTrack(
  existingCtx?: AudioContext | null,
): Promise<CalibrationClickTrack> {
  const ctx = await getWarmSolfeggioAudioContext(existingCtx);
  const reportedOutputLatencyMs = getReportedOutputLatencyMs(ctx);
  const baseCtxSec = ctx.currentTime + 0.14;
  const expectedOffsetsMs = [800, 1600, 2400, 3200];
  const createdNodes: AudioNode[] = [];

  expectedOffsetsMs.forEach((offsetMs, idx) => {
    scheduleMetronomeClick(ctx, baseCtxSec + offsetMs / 1000, idx === 0, 0.28, createdNodes);
  });

  const getMsFromPerf = (perfNowMs = performance.now()): number => {
    if (typeof ctx.getOutputTimestamp === 'function') {
      const ts = ctx.getOutputTimestamp();
      if (
        ts &&
        typeof ts.contextTime === 'number' &&
        ts.contextTime > 0 &&
        typeof ts.performanceTime === 'number' &&
        ts.performanceTime > 0
      ) {
        return (ts.contextTime - baseCtxSec) * 1000 + (perfNowMs - ts.performanceTime);
      }
    }
    const curCtx = ctx.currentTime;
    const curPerf = performance.now();
    return (curCtx - baseCtxSec) * 1000 - reportedOutputLatencyMs + (perfNowMs - curPerf);
  };

  return {
    ctx,
    baseCtxSec,
    expectedOffsetsMs,
    reportedOutputLatencyMs,
    getMsFromPerf,
    getCurrentOutputMs: () => getMsFromPerf(performance.now()),
    stop: () => {
      for (const n of createdNodes) {
        try {
          if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
            (n as OscillatorNode).stop();
          }
          n.disconnect();
        } catch {
          // already finished
        }
      }
    },
  };
}

// ── Web MIDI Helper (Graceful Optional Support) ──────────────────────────────

export interface MidiListenerHandle {
  connectedDevices: string[];
  disconnect: () => void;
}

export async function attachMidiNoteListener(
  onNoteOn: (midi: number, timestampPerfMs: number) => void,
): Promise<MidiListenerHandle> {
  if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
    throw new Error('Web MIDI non è supportato da questo browser.');
  }

  const access = await (
    navigator as Navigator & { requestMIDIAccess: () => Promise<MIDIAccess> }
  ).requestMIDIAccess();

  const connectedDevices: string[] = [];
  const boundInputs: MIDIInput[] = [];

  const handleMessage = (ev: MIDIMessageEvent) => {
    const data = ev.data;
    if (!data || data.length < 3) return;
    const status = data[0] & 0xf0;
    const note = data[1];
    const velocity = data[2];
    if (status === 0x90 && velocity > 0) {
      onNoteOn(note, performance.now());
    }
  };

  access.inputs.forEach((input) => {
    connectedDevices.push(input.name || 'Dispositivo MIDI');
    input.addEventListener('midimessage', handleMessage as EventListener);
    boundInputs.push(input);
  });

  return {
    connectedDevices,
    disconnect: () => {
      for (const input of boundInputs) {
        input.removeEventListener('midimessage', handleMessage as EventListener);
      }
    },
  };
}
