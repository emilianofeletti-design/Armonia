import { midiToFrequency } from '../shared/musicData';

export type SolfeggioSyllable = 'do' | 're' | 'mi' | 'fa' | 'sol' | 'la' | 'si';

export type MelodicGuideTimbre = 'voice' | 'piano';

export interface RenderedVocalSample {
  samples: Float32Array;
  sampleRate: number;
  syllable: SolfeggioSyllable;
  midi: number;
  frequencyHz: number;
  /** Time from sample start to perceptual vowel onset (P-center) in seconds */
  consonantLeadSec: number;
  /** Total rendered duration in seconds */
  totalDurationSec: number;
}

interface FormantTarget {
  f1: number;
  b1: number;
  f2: number;
  b2: number;
  f3: number;
  b3: number;
  f4: number;
  b4: number;
  f5: number;
  b5: number;
  /** Natural perceptual loudness compensation multiplier per vowel */
  loudnessGain: number;
}

interface SyllableArticulation {
  vowel: FormantTarget;
  /** Formant locus at the beginning of the consonant->vowel glide */
  onsetF1: number;
  onsetF2: number;
  onsetF3: number;
  /** Perceptual lead-in before vowel nucleus (P-center alignment) */
  consonantLeadSec: number;
  /** Coarticulation formant transition duration into steady vowel */
  transitionSec: number;
  consonantType: 'd' | 'r' | 'm' | 'f' | 's' | 'l';
  hasCodaL?: boolean;
}

/**
 * Calibrated Italian conservatory sung vowel formants (base mezzo/tenor reference,
 * scaled dynamically by vocal register so soprano/child and baritone both sound natural).
 */
const ITALIAN_VOWELS: Record<'o_closed' | 'o_open' | 'e_open' | 'i' | 'a', FormantTarget> = {
  o_closed: {
    f1: 445, b1: 68,
    f2: 830, b2: 88,
    f3: 2480, b3: 155,
    f4: 3150, b4: 210,
    f5: 3850, b5: 280,
    loudnessGain: 1.0,
  },
  o_open: {
    f1: 535, b1: 78,
    f2: 910, b2: 95,
    f3: 2520, b3: 160,
    f4: 3200, b4: 215,
    f5: 3880, b5: 280,
    loudnessGain: 0.96,
  },
  e_open: {
    f1: 560, b1: 76,
    f2: 1860, b2: 115,
    f3: 2560, b3: 165,
    f4: 3320, b4: 225,
    f5: 4000, b5: 290,
    loudnessGain: 0.96,
  },
  i: {
    f1: 295, b1: 62,
    f2: 2280, b2: 120,
    f3: 3040, b3: 185,
    f4: 3650, b4: 240,
    f5: 4200, b5: 300,
    loudnessGain: 1.08,
  },
  a: {
    f1: 730, b1: 86,
    f2: 1220, b2: 98,
    f3: 2560, b3: 165,
    f4: 3260, b4: 220,
    f5: 3940, b5: 290,
    loudnessGain: 0.92,
  },
};

const SYLLABLE_SPECS: Record<SolfeggioSyllable, SyllableArticulation> = {
  do: {
    vowel: ITALIAN_VOWELS.o_closed,
    onsetF1: 230,
    onsetF2: 1750,
    onsetF3: 2660,
    consonantLeadSec: 0.036,
    transitionSec: 0.052,
    consonantType: 'd',
  },
  re: {
    vowel: ITALIAN_VOWELS.e_open,
    onsetF1: 350,
    onsetF2: 1460,
    onsetF3: 1760,
    consonantLeadSec: 0.038,
    transitionSec: 0.048,
    consonantType: 'r',
  },
  mi: {
    vowel: ITALIAN_VOWELS.i,
    onsetF1: 270,
    onsetF2: 1140,
    onsetF3: 2240,
    consonantLeadSec: 0.058,
    transitionSec: 0.048,
    consonantType: 'm',
  },
  fa: {
    vowel: ITALIAN_VOWELS.a,
    onsetF1: 380,
    onsetF2: 1050,
    onsetF3: 2350,
    consonantLeadSec: 0.064,
    transitionSec: 0.044,
    consonantType: 'f',
  },
  sol: {
    vowel: ITALIAN_VOWELS.o_open,
    onsetF1: 360,
    onsetF2: 1580,
    onsetF3: 2640,
    consonantLeadSec: 0.068,
    transitionSec: 0.044,
    consonantType: 's',
    hasCodaL: true,
  },
  la: {
    vowel: ITALIAN_VOWELS.a,
    onsetF1: 365,
    onsetF2: 1090,
    onsetF3: 2760,
    consonantLeadSec: 0.052,
    transitionSec: 0.046,
    consonantType: 'l',
  },
  si: {
    vowel: ITALIAN_VOWELS.i,
    onsetF1: 320,
    onsetF2: 1780,
    onsetF3: 2680,
    consonantLeadSec: 0.068,
    transitionSec: 0.042,
    consonantType: 's',
  },
};

const PC_TO_SYLLABLE: SolfeggioSyllable[] = [
  'do',  // C
  'do',  // C#
  're',  // D
  'mi',  // Eb
  'mi',  // E
  'fa',  // F
  'fa',  // F#
  'sol', // G
  'sol', // G#
  'la',  // A
  'si',  // Bb
  'si',  // B
];

/**
 * Resolves the Italian conservatory solfège syllable (Do, Re, Mi, Fa, Sol, La, Si)
 * from an explicit note label (e.g. "Fa#4", "Sib4", "Sol4") or MIDI pitch class fallback.
 */
export function resolveSolfeggioSyllable(midi: number, noteLabel?: string | null): SolfeggioSyllable {
  if (noteLabel) {
    const lower = noteLabel.trim().toLowerCase();
    if (lower.startsWith('sol')) return 'sol';
    if (lower.startsWith('do')) return 'do';
    if (lower.startsWith('re')) return 're';
    if (lower.startsWith('mi')) return 'mi';
    if (lower.startsWith('fa')) return 'fa';
    if (lower.startsWith('la')) return 'la';
    if (lower.startsWith('si')) return 'si';
  }
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  return PC_TO_SYLLABLE[pc];
}

// ── 2nd-Order Digital Klatt Formant Resonator ────────────────────────────────

class KlattResonator {
  private y1 = 0;
  private y2 = 0;
  private a = 1;
  private b = 0;
  private c = 0;
  private readonly sampleRate: number;

  constructor(sampleRate: number) {
    this.sampleRate = sampleRate;
  }

  public setParams(freqHz: number, bandwidthHz: number): void {
    const nyquist = this.sampleRate * 0.48;
    const f = Math.max(40, Math.min(nyquist, freqHz));
    const bw = Math.max(25, Math.min(nyquist * 0.6, bandwidthHz));
    const r = Math.exp((-Math.PI * bw) / this.sampleRate);
    this.c = -(r * r);
    this.b = 2 * r * Math.cos((2 * Math.PI * f) / this.sampleRate);
    this.a = 1 - this.b - this.c;
  }

  public process(x: number): number {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/**
 * Deterministic PRNG for noise/aspiration so vocal buffers are reproducible in tests & caching.
 */
function createNoiseRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

/**
 * Rosenberg-C glottal volume-velocity derivative (analytically includes lip radiation +6 dB/oct).
 * Produces an organic vocal fold harmonic spectrum without sawtooth harshness.
 */
function rosenbergGlottalDerivative(phase: number, openQuotient = 0.62, speedRatio = 0.7): number {
  if (phase >= openQuotient) return 0;
  const tp = openQuotient * speedRatio;
  if (phase < tp) {
    return 0.5 * (Math.PI / tp) * Math.sin((Math.PI * phase) / tp) * 0.36;
  }
  const tn = openQuotient - tp;
  const u = (phase - tp) / tn;
  return -0.5 * (Math.PI / tn) * Math.sin(0.5 * Math.PI * u) * 0.48;
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Pure deterministic PCM synthesizer generating an in-tune Italian sung vocal sample
 * ("Do", "Re", "Mi", "Fa", "Sol", "La", "Si") at exact equal-temperament concert pitch (A4=440Hz).
 * Safe to run in both Browser and Node.js (for automated pitch & acoustic verification).
 */
export function renderVocalSolfeggioPcm(
  syllable: SolfeggioSyllable,
  midi: number,
  vowelDurationSec: number,
  sampleRate = 44100,
): RenderedVocalSample {
  const clampedMidi = Math.max(36, Math.min(88, Math.round(midi)));
  const f0 = midiToFrequency(clampedMidi);
  const spec = SYLLABLE_SPECS[syllable];

  // Register-dependent vocal tract length scaling:
  // Female / child treble range (midi >= 58) uses brighter ~1.10x formants; male tenor/baritone uses ~0.95x
  const tractScale = clampedMidi >= 58 ? 1.10 : 0.95;

  // Compress consonant pre-roll slightly on very fast notes (16ths / rapid 8ths) so rhythm stays crisp
  const clampedVowelDur = Math.max(0.11, Math.min(3.4, vowelDurationSec));
  const speedScale = Math.min(1, Math.max(0.58, clampedVowelDur / 0.24));
  const consonantLeadSec = spec.consonantLeadSec * speedScale;
  const transitionSec = spec.transitionSec * speedScale;
  const codaLSec = spec.hasCodaL && clampedVowelDur >= 0.22 ? Math.min(0.082, clampedVowelDur * 0.2) : 0;
  const releaseSec = 0.068;
  const roomTailSec = 0.045;
  const totalDurationSec = consonantLeadSec + clampedVowelDur + releaseSec + roomTailSec;
  const numSamples = Math.max(256, Math.ceil(totalDurationSec * sampleRate));
  const out = new Float32Array(numSamples);

  // Target steady-state formants with gentle singer's formant tuning on high soprano pitches
  const targetF1 = Math.max(spec.vowel.f1 * tractScale, f0 * 1.12);
  const targetF2 = Math.max(spec.vowel.f2 * tractScale, targetF1 + 260);
  const targetF3 = spec.vowel.f3 * Math.min(1.08, tractScale);
  const targetF4 = spec.vowel.f4 * Math.min(1.06, tractScale);
  const targetF5 = spec.vowel.f5 * Math.min(1.04, tractScale);

  const onsetF1 = Math.max(spec.onsetF1 * tractScale, Math.min(targetF1, f0 * 1.05));
  const onsetF2 = spec.onsetF2 * tractScale;
  const onsetF3 = spec.onsetF3 * Math.min(1.08, tractScale);

  // Cascade vowel resonators (F1 -> F2 -> F3 -> F4 -> F5)
  const res1 = new KlattResonator(sampleRate);
  const res2 = new KlattResonator(sampleRate);
  const res3 = new KlattResonator(sampleRate);
  const res4 = new KlattResonator(sampleRate);
  const res5 = new KlattResonator(sampleRate);

  // Parallel nasal murmur & consonant frication resonators
  const resNasalLow = new KlattResonator(sampleRate);
  const resNasalMid = new KlattResonator(sampleRate);
  const resFricA = new KlattResonator(sampleRate);
  const resFricB = new KlattResonator(sampleRate);
  const resAspiration = new KlattResonator(sampleRate);

  resNasalLow.setParams(275 * tractScale, 85);
  resNasalMid.setParams(1120 * tractScale, 170);
  resAspiration.setParams(targetF2, 480);

  if (spec.consonantType === 's') {
    resFricA.setParams(5300, 1050);
    resFricB.setParams(7600, 1450);
  } else if (spec.consonantType === 'f') {
    resFricA.setParams(1950, 720);
    resFricB.setParams(4700, 1500);
  } else if (spec.consonantType === 'd') {
    resFricA.setParams(2850, 820);
    resFricB.setParams(4300, 1100);
  } else if (spec.consonantType === 'r') {
    resFricA.setParams(2250, 680);
    resFricB.setParams(3400, 950);
  } else {
    resFricA.setParams(2600, 800);
    resFricB.setParams(4200, 1100);
  }

  // Static upper formants
  res4.setParams(targetF4, spec.vowel.b4);
  res5.setParams(targetF5, spec.vowel.b5);

  // Spectral tilt 1-pole lowpass (warms glottal pulse so it sounds sung, never buzzy)
  const tiltCutoff = clampedMidi >= 58 ? 2900 : 2150;
  const tiltAlpha = Math.exp((-2 * Math.PI * tiltCutoff) / sampleRate);
  let tiltState = 0;

  // High-pass DC blocker (~45 Hz) on final output
  const hpCoeff = Math.exp((-2 * Math.PI * 45) / sampleRate);
  let hpPrevX = 0;
  let hpPrevY = 0;

  const noise = createNoiseRng(clampedMidi * 997 + syllable.charCodeAt(0) * 131);
  let phase = 0;
  let jitterLp = 0;
  const vibratoRateHz = 5.35;
  const vibratoMaxSemis = clampedVowelDur >= 0.34 ? 0.14 : 0.06;
  const updateStride = 16; // refresh time-varying formant coefficients every 16 samples (~0.36ms)

  const vowelEndSec = consonantLeadSec + clampedVowelDur;
  const noteEndSec = vowelEndSec + releaseSec;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const nRaw = noise();

    // Gentle filtered micro-jitter (~±1.5 cents) for vocal liveliness without pitch drift
    jitterLp = jitterLp * 0.992 + nRaw * 0.008;

    // Natural delayed singing vibrato (ramps in smoothly after 170ms on sustained notes)
    const vowelTime = Math.max(0, t - consonantLeadSec);
    const vibEnv = smoothStep(0.16, 0.42, vowelTime) * (1 - smoothStep(clampedVowelDur - 0.06, clampedVowelDur + 0.02, vowelTime));
    const vibSemis = vibratoMaxSemis * vibEnv * Math.sin(2 * Math.PI * vibratoRateHz * vowelTime);

    // Subtle natural pitch scoop on attack (-14 cents gliding cleanly into center within 35ms)
    const scoopSemis = -0.14 * (1 - smoothStep(0, 0.036, vowelTime));
    const instFreq = f0 * Math.pow(2, (vibSemis + scoopSemis + jitterLp * 0.06) / 12);

    phase += instFreq / sampleRate;
    if (phase >= 1) phase -= 1;

    // Update time-varying F1, F2, F3 formants every 16 samples
    if (i % updateStride === 0) {
      let curF1 = targetF1;
      let curF2 = targetF2;
      let curF3 = targetF3;

      if (t < consonantLeadSec + transitionSec) {
        const glide = smoothStep(consonantLeadSec * 0.72, consonantLeadSec + transitionSec, t);
        curF1 = lerp(onsetF1, targetF1, glide);
        curF2 = lerp(onsetF2, targetF2, glide);
        curF3 = lerp(onsetF3, targetF3, glide);
      }

      // Authentic /l/ lateral coda glide at the end of "Sol"
      if (codaLSec > 0 && t > vowelEndSec - codaLSec) {
        const codaT = smoothStep(vowelEndSec - codaLSec, vowelEndSec, t);
        curF1 = lerp(curF1, Math.max(375 * tractScale, f0 * 1.05), codaT);
        curF2 = lerp(curF2, 1080 * tractScale, codaT);
        curF3 = lerp(curF3, 2760 * Math.min(1.08, tractScale), codaT);
      }

      res1.setParams(curF1, spec.vowel.b1);
      res2.setParams(curF2, spec.vowel.b2);
      res3.setParams(curF3, spec.vowel.b3);
    }

    // Glottal source + warmth spectral tilt
    const rawGlottal = rosenbergGlottalDerivative(phase, 0.63, 0.69);
    tiltState = (1 - tiltAlpha) * rawGlottal + tiltAlpha * tiltState;

    // Subtle phase-locked vocal breathiness (open vocal folds pass gentle air turbulence)
    const breathGate = phase < 0.62 ? 1.0 : 0.25;
    const aspiration = resAspiration.process(nRaw * 0.055 * breathGate);

    // Envelopes for voicing body, nasal murmur, and consonant frication
    let vocalEnv = 0;
    let nasalEnv = 0;
    let fricEnv = 0;

    const endFade = 1 - smoothStep(vowelEndSec - 0.01, noteEndSec, t);

    if (spec.consonantType === 'd') {
      // /d/: low voiced pre-closure -> brief alveolar burst -> full vowel
      const burstCenter = consonantLeadSec * 0.76;
      const burstDist = Math.abs(t - burstCenter) / Math.max(0.005, consonantLeadSec * 0.2);
      fricEnv = burstDist < 1 ? (1 - burstDist) * 0.42 : 0;
      nasalEnv = smoothStep(0, 0.008, t) * (1 - smoothStep(burstCenter - 0.004, consonantLeadSec + 0.004, t)) * 0.38;
      vocalEnv = smoothStep(burstCenter, consonantLeadSec + 0.018, t) * endFade;
    } else if (spec.consonantType === 'r') {
      // /r/: brief Italian alveolar flap (smooth quick tongue-tip dip + mini release) -> /e/
      const tapCenter = consonantLeadSec * 0.52;
      const tapWidth = Math.max(0.009, consonantLeadSec * 0.28);
      const tapDip = 1 - 0.82 * Math.exp(-Math.pow((t - tapCenter) / tapWidth, 2));
      const tapBurstDist = Math.abs(t - (tapCenter + tapWidth * 0.85)) / Math.max(0.005, tapWidth * 0.55);
      fricEnv = tapBurstDist < 1 ? (1 - tapBurstDist) * 0.22 : 0;
      vocalEnv = smoothStep(0, 0.012, t) * tapDip * endFade;
    } else if (spec.consonantType === 'm') {
      // /m/: pitched bilabial nasal murmur -> smooth release into /i/
      const releaseT = smoothStep(consonantLeadSec * 0.82, consonantLeadSec + 0.018, t);
      nasalEnv = smoothStep(0, 0.015, t) * (1 - releaseT) * 0.85;
      vocalEnv = releaseT * endFade;
    } else if (spec.consonantType === 'f') {
      // /f/: soft unvoiced labiodental fricative -> /a/
      fricEnv =
        smoothStep(0, consonantLeadSec * 0.25, t) *
        (1 - smoothStep(consonantLeadSec * 0.78, consonantLeadSec + 0.015, t)) *
        0.24;
      vocalEnv = smoothStep(consonantLeadSec * 0.72, consonantLeadSec + 0.022, t) * endFade;
    } else if (spec.consonantType === 's') {
      // /s/: crisp alveolar sibilant -> /o/ (+ coda /l/) or /i/
      fricEnv =
        smoothStep(0, consonantLeadSec * 0.22, t) *
        (1 - smoothStep(consonantLeadSec * 0.8, consonantLeadSec + 0.012, t)) *
        0.34;
      vocalEnv = smoothStep(consonantLeadSec * 0.76, consonantLeadSec + 0.02, t) * endFade;
    } else {
      // /l/: voiced lateral onset -> /a/
      const lateralRelease = smoothStep(consonantLeadSec * 0.78, consonantLeadSec + 0.02, t);
      nasalEnv = smoothStep(0, 0.014, t) * (1 - lateralRelease) * 0.42;
      vocalEnv = (0.48 * smoothStep(0, 0.014, t) + 0.52 * lateralRelease) * endFade;
    }

    // Gentle acoustic attenuation during coda /l/ on "Sol"
    if (codaLSec > 0 && t > vowelEndSec - codaLSec) {
      const codaT = smoothStep(vowelEndSec - codaLSec, vowelEndSec, t);
      vocalEnv *= 1 - 0.48 * codaT;
    }

    // Cascade vowel tract output (F1 -> F2 -> F3 -> F4 -> F5)
    const voicedSource = tiltState + aspiration;
    let tract = res1.process(voicedSource);
    tract = res2.process(tract);
    tract = res3.process(tract);
    tract = res4.process(tract);
    tract = res5.process(tract);

    // Parallel nasal & frication branches
    const nasalOut =
      nasalEnv > 0.0001
        ? (resNasalLow.process(tiltState) * 0.85 + resNasalMid.process(tiltState) * 0.22) * nasalEnv
        : 0;
    const fricOut =
      fricEnv > 0.0001
        ? (resFricA.process(nRaw) * 0.65 + resFricB.process(nRaw) * 0.45) * fricEnv
        : 0;

    // Gentle soft-clip warmth + DC blocker
    const rawSample = tract * vocalEnv * 0.14 + nasalOut * 0.55 + fricOut * 0.35;
    const hpOut = rawSample - hpPrevX + hpCoeff * hpPrevY;
    hpPrevX = rawSample;
    hpPrevY = hpOut;

    out[i] = hpOut;
  }

  // Subtle warm acoustic early reflections (17ms + 29ms tap-in) so the voice sounds room-recorded
  const d1 = Math.round(0.017 * sampleRate);
  const d2 = Math.round(0.029 * sampleRate);
  for (let i = numSamples - 1; i >= 0; i--) {
    let wet = out[i];
    if (i >= d1) wet += out[i - d1] * 0.13;
    if (i >= d2) wet += out[i - d2] * 0.08;
    out[i] = wet;
  }

  // Perceptual RMS normalization across the steady vowel body so Do/Re/Mi/Fa/Sol/La/Si match volume cleanly
  const rmsStart = Math.min(numSamples - 1, Math.floor((consonantLeadSec + 0.02) * sampleRate));
  const rmsEnd = Math.min(numSamples, Math.max(rmsStart + 64, Math.floor((vowelEndSec - 0.02) * sampleRate)));
  let sumSq = 0;
  let peak = 0;
  for (let i = rmsStart; i < rmsEnd; i++) {
    const v = out[i];
    sumSq += v * v;
  }
  for (let i = 0; i < numSamples; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  const vowelRms = rmsEnd > rmsStart ? Math.sqrt(sumSq / (rmsEnd - rmsStart)) : 0;
  const targetRms = 0.19 * spec.vowel.loudnessGain;
  const rawGain = vowelRms > 1e-5 ? targetRms / vowelRms : 1;
  const safeGain = peak > 1e-5 ? Math.min(rawGain, 0.88 / peak) : 1;

  for (let i = 0; i < numSamples; i++) {
    // Soft tanh limiter avoids any digital clipping on consonant bursts
    out[i] = Math.tanh(out[i] * safeGain * 1.15) * 0.86;
  }

  return {
    samples: out,
    sampleRate,
    syllable,
    midi: clampedMidi,
    frequencyHz: Number(f0.toFixed(2)),
    consonantLeadSec,
    totalDurationSec,
  };
}

// ── Browser AudioBuffer LRU Cache & Sample-Accurate Scheduler ────────────────

const MAX_CACHED_BUFFERS = 96;
const vocalBufferCache = new Map<string, { buffer: AudioBuffer; consonantLeadSec: number }>();

function getOrCreateVocalBuffer(
  ctx: AudioContext,
  syllable: SolfeggioSyllable,
  midi: number,
  durSec: number,
): { buffer: AudioBuffer; consonantLeadSec: number } {
  const durBucket = Math.max(2, Math.min(68, Math.round(durSec * 20)));
  const key = `${ctx.sampleRate}:${syllable}:${Math.round(midi)}:${durBucket}`;
  const cached = vocalBufferCache.get(key);
  if (cached) {
    // Refresh LRU order
    vocalBufferCache.delete(key);
    vocalBufferCache.set(key, cached);
    return cached;
  }

  const rendered = renderVocalSolfeggioPcm(syllable, midi, durBucket / 20, ctx.sampleRate);
  const audioBuffer = ctx.createBuffer(1, rendered.samples.length, ctx.sampleRate);
  audioBuffer.getChannelData(0).set(rendered.samples);

  const entry = { buffer: audioBuffer, consonantLeadSec: rendered.consonantLeadSec };
  vocalBufferCache.set(key, entry);
  if (vocalBufferCache.size > MAX_CACHED_BUFFERS) {
    const oldestKey = vocalBufferCache.keys().next().value;
    if (oldestKey !== undefined) {
      vocalBufferCache.delete(oldestKey);
    }
  }
  return entry;
}

/**
 * Schedules a pitch-accurate Italian sung vocal sample ("Do", "Re", "Mi", "Fa", "Sol", "La", "Si")
 * aligned by its P-center so the vowel lands right on `whenSec`.
 */
export function scheduleVocalSolfeggioNote(
  ctx: AudioContext,
  midi: number,
  whenSec: number,
  durSec: number,
  nodesOut: AudioNode[],
  options?: {
    noteLabel?: string | null;
    gain?: number;
  },
): void {
  const syllable = resolveSolfeggioSyllable(midi, options?.noteLabel);
  const { buffer, consonantLeadSec } = getOrCreateVocalBuffer(ctx, syllable, midi, durSec);

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const gainNode = ctx.createGain();
  const level = Math.max(0.05, Math.min(1.0, options?.gain ?? 0.56));
  const startSec = Math.max(ctx.currentTime + 0.005, whenSec - consonantLeadSec);

  gainNode.gain.setValueAtTime(level, startSec);

  src.connect(gainNode);
  gainNode.connect(ctx.destination);
  src.start(startSec);

  nodesOut.push(src, gainNode);
}
