import { midiToFrequency } from '../shared/musicData';
import { midiToItalianLabel } from '../shared/solfeggioEngine';
import type {
  CapturedPitchFrame,
  MelodicAnchorInterval,
  MelodicGuideTimbre,
  MelodicVoiceOctaveShift,
  SolfeggioCourseType,
  SolfeggioExercise,
} from '../shared/solfeggioTypes';
import { scheduleVocalSolfeggioNote } from './vocalSolfeggioSynth';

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
  yinThreshold = 0.28,
): YinPitchResult | null {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0 || buffer.length < 256) {
    return null;
  }

  // Silence gate avoids amplifying floating-point noise while capturing soft voices & distant mics
  const rms = computeFrameRms(buffer);
  if (rms < 0.0025) {
    return null;
  }

  // Anti-aliased 2x box-average downsampling for >=32kHz streams:
  // cuts CPU load ~6-8x (<1ms/frame) while naturally suppressing high-frequency clicks & sibilants.
  let workBuf = buffer;
  let effSampleRate = sampleRate;
  if (sampleRate >= 32000 && buffer.length >= 1024) {
    const halfLen = buffer.length >> 1;
    const ds = new Float32Array(halfLen);
    for (let i = 0; i < halfLen; i++) {
      ds[i] = (buffer[i * 2] + buffer[i * 2 + 1]) * 0.5;
    }
    workBuf = ds;
    effSampleRate = sampleRate * 0.5;
  }

  const minLag = Math.max(2, Math.floor(effSampleRate / maxHz));
  const maxLag = Math.min(Math.floor(workBuf.length / 2) - 1, Math.ceil(effSampleRate / minHz));
  if (maxLag <= minLag + 2) {
    return null;
  }

  // 45ms integration window covers >=2.5 full cycles even at 55 Hz bass while keeping YIN ultra-fast
  const maxAvailableWindow = workBuf.length - maxLag - 1;
  const targetWindow = Math.max(256, Math.round(effSampleRate * 0.045));
  const windowSize = Math.min(maxAvailableWindow, targetWindow);
  if (windowSize < 128) {
    return null;
  }

  // 1. Squared difference function d(tau) starting from tau = 1 for exact CMNDF normalization
  const diff = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let j = 0; j < windowSize; j++) {
      const delta = workBuf[j] - workBuf[j + tau];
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

  // 3a. Standard YIN fallback: if breathy/reverberant voice just missed yinThreshold, check global dip
  if (bestTau === -1) {
    let minTau = minLag;
    let minVal = cmndf[minLag];
    for (let tau = minLag + 1; tau <= maxLag; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        minTau = tau;
      }
    }
    if (minVal < Math.min(0.36, yinThreshold + 0.08)) {
      bestTau = minTau;
    } else {
      return null;
    }
  }

  // 3b. Multi-harmonic fundamental recovery (2x octave AND 3x twelfth):
  // Rescues male/rich voices whose strong vocal formants boost H2 or H3 (which otherwise
  // causes a false perfect-fifth pitch-class jump), while requiring a clear CMNDF drop
  // so clean soprano/child fundamentals never jump down to false subharmonics.
  if (cmndf[bestTau] > 0.08) {
    let chosenTau = bestTau;
    const checks: { mult: number; minParentDip: number; ratio: number; minDrop: number }[] = [
      { mult: 2, minParentDip: 0.08, ratio: 0.72, minDrop: 0.025 },
      { mult: 3, minParentDip: 0.12, ratio: 0.5, minDrop: 0.04 },
    ];
    for (const { mult, minParentDip, ratio, minDrop } of checks) {
      if (cmndf[chosenTau] <= minParentDip) continue;
      const center = bestTau * mult;
      if (center > maxLag - 2) continue;
      const targetLow = Math.max(minLag, center - 3);
      const targetHigh = Math.min(maxLag, center + 3);
      let candTau = targetLow;
      for (let t = targetLow + 1; t <= targetHigh; t++) {
        if (cmndf[t] < cmndf[candTau]) candTau = t;
      }
      while (candTau + 1 <= maxLag && cmndf[candTau + 1] < cmndf[candTau]) {
        candTau += 1;
      }
      while (candTau - 1 >= minLag && cmndf[candTau - 1] < cmndf[candTau]) {
        candTau -= 1;
      }
      if (
        cmndf[candTau] < cmndf[chosenTau] * ratio &&
        cmndf[chosenTau] - cmndf[candTau] >= minDrop
      ) {
        chosenTau = candTau;
      }
    }
    bestTau = chosenTau;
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

  const frequencyHz = effSampleRate / refinedTau;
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
  private lowPass: BiquadFilterNode | null = null;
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
    // In melodic mode, never let a high persisted rhythmic noise floor silence singing
    this.adaptiveNoiseRms =
      options.courseType === 'melodic'
        ? Math.min(0.008, options.noiseFloorRms ?? 0.006)
        : (options.noiseFloorRms ?? 0.012);
  }

  public updateOptions(patch: Partial<MicMonitorOptions>): void {
    this.options = { ...this.options, ...patch };
    if (patch.noiseFloorRms !== undefined) {
      this.adaptiveNoiseRms =
        this.options.courseType === 'melodic'
          ? Math.min(0.008, patch.noiseFloorRms)
          : patch.noiseFloorRms;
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
      // Raw PCM capture: WebRTC AEC/AGC treats sustained sung vowels as howling/feedback
      // and ducks the mic on every click, so speech processing MUST stay disabled for music.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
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
    if (isMelodic) {
      // Gentle 1250 Hz low-pass removes high woodblock metronome clicks & consonant hiss before YIN
      this.lowPass = ctx.createBiquadFilter();
      this.lowPass.type = 'lowpass';
      this.lowPass.frequency.value = 1250;
      this.lowPass.Q.value = 0.7;
      this.highPass.connect(this.lowPass);
      this.lowPass.connect(this.analyser);
    } else {
      this.lowPass = null;
      this.highPass.connect(this.analyser);
    }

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
      this.lowPass?.disconnect();
      this.analyser?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.source = null;
    this.highPass = null;
    this.lowPass = null;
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

    // Update adaptive background floor slowly only during quiet frames (capped low in melodic mode)
    if (rms < thresholdRms * 0.85) {
      const nextFloor = this.adaptiveNoiseRms * 0.96 + Math.max(0.0025, rms) * 0.04;
      this.adaptiveNoiseRms = isMelodic ? Math.min(0.015, nextFloor) : nextFloor;
    }

    // Stream continuous voiced pitch frames for melodic vocal contour evaluation (Do2..Do6)
    if (
      isMelodic &&
      pitch &&
      pitch.clarity >= 0.62 &&
      pitch.frequencyHz <= 1080 &&
      rms >= Math.max(0.0025, Math.min(0.012, thresholdRms * 0.45))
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
  volume = 0.22,
  nodesOut?: AudioNode[],
): void {
  // Crisp woodblock click strictly above the 1100 Hz vocal YIN ceiling (1450-1900 Hz)
  // so speaker metronome bleed never interferes with sung pitch tracking even without headphones.
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(isAccent ? 1920 : 1480, whenSec);
  osc.frequency.exponentialRampToValueAtTime(isAccent ? 1520 : 1240, whenSec + 0.022);

  gain.gain.setValueAtTime(0.0001, whenSec);
  gain.gain.linearRampToValueAtTime(isAccent ? volume : volume * 0.7, whenSec + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.032);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(whenSec);
  osc.stop(whenSec + 0.038);
  nodesOut?.push(osc, gain);
}

const rhythmicClapBufferCache = new Map<number, AudioBuffer>();

function getOrCreateRhythmicClapBuffer(ctx: AudioContext): AudioBuffer {
  const cached = rhythmicClapBufferCache.get(ctx.sampleRate);
  if (cached) return cached;
  const length = Math.max(256, Math.floor(ctx.sampleRate * 0.045));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic crisp noise burst (two micro-transients like a natural hand clap / snare rim)
  let seed = 0x517cc1b7;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    const t = i / ctx.sampleRate;
    const flapEnv =
      Math.exp(-t * 140) * 0.75 +
      (t > 0.009 ? Math.exp(-(t - 0.009) * 115) * 0.65 : 0);
    data[i] = white * flapEnv;
  }
  rhythmicClapBufferCache.set(ctx.sampleRate, buffer);
  return buffer;
}

function scheduleRhythmicGuideHit(
  ctx: AudioContext,
  whenSec: number,
  isAccent: boolean,
  durSec: number,
  nodesOut: AudioNode[],
  volume = 0.56,
): void {
  // 1. Punchy low-mid hand-drum / conga attack (distinct from the 1480-1920 Hz metronome click)
  const drumOsc = ctx.createOscillator();
  const drumGain = ctx.createGain();
  drumOsc.type = 'sine';
  drumOsc.frequency.setValueAtTime(isAccent ? 310 : 255, whenSec);
  drumOsc.frequency.exponentialRampToValueAtTime(isAccent ? 128 : 108, whenSec + 0.055);

  drumGain.gain.setValueAtTime(0.0001, whenSec);
  drumGain.gain.linearRampToValueAtTime(volume * (isAccent ? 0.85 : 0.7), whenSec + 0.003);
  drumGain.gain.exponentialRampToValueAtTime(0.0001, whenSec + 0.095);

  drumOsc.connect(drumGain);
  drumGain.connect(ctx.destination);
  drumOsc.start(whenSec);
  drumOsc.stop(whenSec + 0.105);
  nodesOut.push(drumOsc, drumGain);

  // 2. Crisp hand-clap / rim snap transient so subdivisions & syncopations cut through clearly
  const clapSrc = ctx.createBufferSource();
  clapSrc.buffer = getOrCreateRhythmicClapBuffer(ctx);
  const clapFilter = ctx.createBiquadFilter();
  clapFilter.type = 'bandpass';
  clapFilter.frequency.setValueAtTime(isAccent ? 1250 : 1050, whenSec);
  clapFilter.Q.setValueAtTime(1.4, whenSec);
  const clapGain = ctx.createGain();
  clapGain.gain.setValueAtTime(volume * (isAccent ? 0.92 : 0.78), whenSec);

  clapSrc.connect(clapFilter);
  clapFilter.connect(clapGain);
  clapGain.connect(ctx.destination);
  clapSrc.start(whenSec);
  clapSrc.stop(whenSec + 0.048);
  nodesOut.push(clapSrc, clapFilter, clapGain);

  // 3. Gentle warm duration sustain on longer notes so half/whole/tied notes clearly differ from rests
  if (durSec >= 0.24) {
    const bodyOsc = ctx.createOscillator();
    const bodyFilter = ctx.createBiquadFilter();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(isAccent ? 196 : 164.81, whenSec);
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(520, whenSec);

    const holdPeak = volume * 0.16;
    const releaseEnd = whenSec + Math.max(0.18, durSec * 0.9);
    bodyGain.gain.setValueAtTime(0.0001, whenSec);
    bodyGain.gain.linearRampToValueAtTime(holdPeak, whenSec + 0.014);
    bodyGain.gain.exponentialRampToValueAtTime(holdPeak * 0.35, whenSec + durSec * 0.7);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(whenSec);
    bodyOsc.stop(releaseEnd + 0.015);
    nodesOut.push(bodyOsc, bodyFilter, bodyGain);
  }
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
  guideTimbre: MelodicGuideTimbre = 'voice',
  firstNoteLabel?: string | null,
  tonicMode: 'major' | 'minor' = 'major',
): void {
  // Tonic triad arpeggio (major +4 or minor +3) on warm guide piano cadencing onto the sustained first note
  const thirdInterval = tonicMode === 'minor' ? 3 : 4;
  scheduleGuideTone(ctx, tonicMidi, startSec + 0.0, 0.32, nodesOut, 0.14);
  scheduleGuideTone(ctx, tonicMidi + thirdInterval, startSec + 0.34, 0.32, nodesOut, 0.13);
  scheduleGuideTone(ctx, tonicMidi + 7, startSec + 0.68, 0.34, nodesOut, 0.13);
  if (guideTimbre === 'voice') {
    scheduleVocalSolfeggioNote(ctx, firstNoteMidi, startSec + 1.08, 0.96, nodesOut, {
      noteLabel: firstNoteLabel,
      gain: 0.64,
    });
  } else {
    scheduleGuideTone(ctx, firstNoteMidi, startSec + 1.08, 0.95, nodesOut, 0.2);
  }
}

export async function playMelodicReferenceCue(
  tonicMidi: number,
  firstNoteMidi: number,
  existingCtx?: AudioContext | null,
  octaveShift: MelodicVoiceOctaveShift = 0,
  guideTimbre: MelodicGuideTimbre = 'voice',
  firstNoteLabel?: string | null,
  tonicMode: 'major' | 'minor' = 'major',
): Promise<{ durationMs: number; stop: () => void }> {
  const ctx = await getWarmSolfeggioAudioContext(existingCtx);
  const createdNodes: AudioNode[] = [];
  scheduleMelodicReferenceIntro(
    ctx,
    ctx.currentTime + 0.08,
    tonicMidi + octaveShift,
    firstNoteMidi + octaveShift,
    createdNodes,
    guideTimbre,
    firstNoteLabel,
    tonicMode,
  );
  return {
    durationMs: 2250,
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

export async function playSingleMelodicGuideSample(
  midi: number,
  noteLabel?: string | null,
  existingCtx?: AudioContext | null,
  guideTimbre: MelodicGuideTimbre = 'voice',
): Promise<void> {
  const ctx = await getWarmSolfeggioAudioContext(existingCtx);
  const nodes: AudioNode[] = [];
  const whenSec = ctx.currentTime + 0.06;
  if (guideTimbre === 'voice') {
    scheduleVocalSolfeggioNote(ctx, midi, whenSec, 0.62, nodes, {
      noteLabel,
      gain: 0.62,
    });
  } else {
    scheduleGuideTone(ctx, midi, whenSec, 0.56, nodes, 0.18);
  }
}

export interface FundamentalsRhythmNote {
  startBeat: number;
  durationBeats: number;
  isRest: boolean;
  /** Optional MIDI pitch to play (defaults to G4 = 67) */
  midi?: number;
  /** Optional index linking this note to a visual slot in the UI */
  slotIndex?: number;
}

export interface FundamentalsRhythmPreviewOptions {
  denominator?: 4 | 8;
  onBeat?: (beatIndex: number) => void;
  onSlot?: (slotIndex: number | null) => void;
  onComplete?: () => void;
}

/**
 * Plays a short rhythmic bar or figure demonstration with steady metronome clicks,
 * clear pitched+percussive duration playback, and optional frame-accurate visual
 * cursor callbacks synchronized to WebAudio time.
 */
export async function playFundamentalsRhythmPreview(
  notes: FundamentalsRhythmNote[],
  totalBeats: number,
  bpm = 76,
  existingCtx?: AudioContext | null,
  options?: FundamentalsRhythmPreviewOptions,
): Promise<{ durationMs: number; stop: () => void }> {
  const ctx = await getWarmSolfeggioAudioContext(existingCtx);
  const createdNodes: AudioNode[] = [];
  const beatSec = 60 / Math.max(48, Math.min(130, bpm));
  const startSec = ctx.currentTime + 0.08;
  const isCompound68 = options?.denominator === 8 && Math.abs(totalBeats - 3) < 0.05;
  const clickCount = isCompound68 ? 6 : Math.max(1, Math.min(8, Math.ceil(totalBeats)));
  const clickStepBeats = isCompound68 ? 0.5 : 1;
  const totalSec = isCompound68 ? 3 * beatSec : clickCount * beatSec;

  // Schedule steady metronome beats across the bar (6/8 accents on 1st and 4th eighth)
  for (let b = 0; b < clickCount; b++) {
    const isPrimaryAccent = b === 0;
    const isSecondaryAccent = isCompound68 && b === 3;
    const vol = isPrimaryAccent ? 0.25 : isSecondaryAccent ? 0.21 : 0.15;
    scheduleMetronomeClick(
      ctx,
      startSec + b * clickStepBeats * beatSec,
      isPrimaryAccent || isSecondaryAccent,
      vol,
      createdNodes,
    );
  }

  // Schedule each sounded note with percussive onset + clear warm sustained pitch matching its duration
  for (const n of notes) {
    if (n.isRest) continue;
    const whenSec = startSec + n.startBeat * beatSec;
    const durSec = Math.max(0.085, n.durationBeats * beatSec * 0.9);
    const isDownbeat = Math.abs(n.startBeat) < 0.01;
    scheduleRhythmicGuideHit(ctx, whenSec, isDownbeat, durSec, createdNodes, 0.4);
    scheduleGuideTone(ctx, n.midi ?? 67, whenSec, durSec, createdNodes, 0.14);
  }

  const durationMs = Math.round((totalSec + 0.22) * 1000);
  let stopped = false;
  let rafId: number | null = null;
  let lastBeat = -1;
  let lastSlot: number | null = null;

  const hasVisualCallbacks = Boolean(options?.onBeat || options?.onSlot || options?.onComplete);

  const tickVisual = () => {
    if (stopped) return;
    const elapsedSec = ctx.currentTime - startSec;
    if (elapsedSec >= totalSec + 0.12) {
      if (lastSlot !== null) {
        lastSlot = null;
        options?.onSlot?.(null);
      }
      options?.onBeat?.(-1);
      options?.onComplete?.();
      rafId = null;
      return;
    }

    if (elapsedSec >= 0) {
      const elapsedBeats = elapsedSec / beatSec;
      const currentBeat = Math.min(clickCount - 1, Math.floor(elapsedBeats / clickStepBeats));
      if (currentBeat !== lastBeat) {
        lastBeat = currentBeat;
        options?.onBeat?.(currentBeat);
      }

      let activeSlot: number | null = null;
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (elapsedBeats >= n.startBeat - 0.01 && elapsedBeats < n.startBeat + n.durationBeats - 0.01) {
          activeSlot = n.slotIndex ?? i;
          break;
        }
      }
      if (activeSlot !== lastSlot) {
        lastSlot = activeSlot;
        options?.onSlot?.(activeSlot);
      }
    }

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(tickVisual);
    }
  };

  if (hasVisualCallbacks && typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    rafId = window.requestAnimationFrame(tickVisual);
  }

  return {
    durationMs,
    stop: () => {
      stopped = true;
      if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      for (const node of createdNodes) {
        try {
          if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
            (node as OscillatorNode).stop();
          }
          node.disconnect();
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
    guideTimbre?: MelodicGuideTimbre;
  },
): Promise<ScheduledExerciseClock> {
  const ctx = await getWarmSolfeggioAudioContext(options.ctx);
  const reportedOutputLatencyMs = getReportedOutputLatencyMs(ctx);
  const octaveShift = exercise.courseType === 'melodic' ? (options.referenceOctaveShift ?? 0) : 0;
  const guideTimbre: MelodicGuideTimbre = options.guideTimbre ?? 'voice';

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
  const firstSoundedEvent = exercise.events.find(
    (ev) => ev.requiresOnset && ev.expectedMidi !== null,
  );

  // 0. Tonal reference arpeggio + starting note before the pre-count clicks
  if (shouldPlayIntro && exercise.tonicMidi !== null) {
    scheduleMelodicReferenceIntro(
      ctx,
      introStartCtxSec,
      exercise.tonicMidi + octaveShift,
      (exercise.firstNoteMidi ?? exercise.tonicMidi) + octaveShift,
      createdNodes,
      guideTimbre,
      firstSoundedEvent?.noteLabel ?? null,
      exercise.tonicMode ?? 'major',
    );
  }

  // 1. Pre-count clicks (supports 2/4, 3/4, 4/4, 5/4, 6/8, 9/8, 12/8, and 7/8 accents)
  const accentSteps = exercise.accentStepIndices ?? [0];
  const tsNum = exercise.timeSignature.numerator;
  const tsDen = exercise.timeSignature.denominator;
  const isGroupedPreCount =
    (tsDen === 8 && (tsNum === 6 || tsNum === 7)) || (tsDen === 4 && tsNum === 5);

  for (let b = 0; b < exercise.preCountBeats; b++) {
    const clickSec = preCountStartCtxSec + (b * exercise.preCountBeatMs) / 1000;
    const isAccent = isGroupedPreCount ? accentSteps.includes(b) : b === 0;
    const vol = b === 0 ? 0.3 : isAccent ? 0.24 : 0.19;
    scheduleMetronomeClick(ctx, clickSec, isAccent, vol, createdNodes);
  }

  // 2. Metronome clicks across all exercise measures
  if (options.metronomeEnabled) {
    const isEighthMeter = tsDen === 8;
    const clicksPerBar = tsNum;
    const stepSec = isEighthMeter ? 60 / exercise.bpm / 2 : 60 / exercise.bpm;
    // Keep the metronome slightly softer when the rhythmic clap/drum guide is playing in foreground
    const metroVol =
      exercise.courseType === 'rhythmic' && options.guideEnabled ? 0.13 : 0.22;

    for (let bar = 0; bar < exercise.barsCount; bar++) {
      for (let beat = 0; beat < clicksPerBar; beat++) {
        const clickSec = exerciseStartCtxSec + (bar * clicksPerBar + beat) * stepSec;
        const isAccent = accentSteps.includes(beat);
        const beatVol = beat === 0 ? metroVol * 1.12 : isAccent ? metroVol * 0.96 : metroVol * 0.78;
        scheduleMetronomeClick(ctx, clickSec, isAccent, beatVol, createdNodes);
      }
    }
  }

  // 3. Full guide track OR progressive bar-anchor tones (first sounded note every 1 / 2 / 4 bars)
  if (options.guideEnabled) {
    for (let i = 0; i < exercise.events.length; i++) {
      const ev = exercise.events[i];
      if (ev.isRest || ev.isTiedContinuation || ev.expectedMidi === null) continue;
      // Combine any immediately tied continuation events so sung/played/clapped notes sustain seamlessly
      let combinedMs = ev.durationMs;
      for (let j = i + 1; j < exercise.events.length; j++) {
        const nextEv = exercise.events[j];
        if (nextEv.isTiedContinuation) {
          combinedMs += nextEv.durationMs;
        } else {
          break;
        }
      }
      const whenSec = exerciseStartCtxSec + ev.expectedMs / 1000;
      const durSec = Math.max(0.14, (combinedMs / 1000) * 0.88);
      if (exercise.courseType === 'melodic') {
        if (guideTimbre === 'voice') {
          scheduleVocalSolfeggioNote(ctx, ev.expectedMidi + octaveShift, whenSec, durSec, createdNodes, {
            noteLabel: ev.noteLabel,
            gain: 0.62,
          });
        } else {
          scheduleGuideTone(ctx, ev.expectedMidi + octaveShift, whenSec, durSec, createdNodes, 0.15);
        }
      } else {
        scheduleRhythmicGuideHit(ctx, whenSec, ev.beatInBar === 1, durSec, createdNodes, 0.58);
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
      if (guideTimbre === 'voice') {
        const durSec = Math.min(0.42, Math.max(0.24, (firstInBar.durationMs / 1000) * 0.64));
        scheduleVocalSolfeggioNote(
          ctx,
          firstInBar.expectedMidi + octaveShift,
          whenSec,
          durSec,
          createdNodes,
          {
            noteLabel: firstInBar.noteLabel,
            gain: 0.4,
          },
        );
      } else {
        const durSec = Math.min(0.32, Math.max(0.18, (firstInBar.durationMs / 1000) * 0.52));
        scheduleGuideTone(ctx, firstInBar.expectedMidi + octaveShift, whenSec, durSec, createdNodes, 0.1);
      }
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
