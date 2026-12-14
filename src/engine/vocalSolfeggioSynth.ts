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
  f1: number; b1: number; a1: number;
  f2: number; b2: number; a2: number;
  f3: number; b3: number; a3: number;
  f4: number; b4: number; a4: number;
  f5: number; b5: number; a5: number;
  /** Chest fundamental warmth multiplier */
  chestGain: number;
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
 * Calibrated Italian conservatory sung vowel formants with explicit parallel formant
 * amplitudes (avoiding high-frequency cascade rolloff so vowels sound open, warm & clear).
 */
const ITALIAN_VOWELS: Record<'o_closed' | 'o_open' | 'e_open' | 'i' | 'a', FormantTarget> = {
  o_closed: {
    f1: 440, b1: 66, a1: 1.0,
    f2: 840, b2: 86, a2: 0.54,
    f3: 2480, b3: 155, a3: 0.16,
    f4: 3120, b4: 220, a4: 0.11,
    f5: 3820, b5: 290, a5: 0.04,
    chestGain: 0.68,
    loudnessGain: 1.0,
  },
  o_open: {
    f1: 535, b1: 76, a1: 1.0,
    f2: 920, b2: 92, a2: 0.60,
    f3: 2520, b3: 160, a3: 0.18,
    f4: 3180, b4: 225, a4: 0.12,
    f5: 3860, b5: 290, a5: 0.045,
    chestGain: 0.68,
    loudnessGain: 0.98,
  },
  e_open: {
    f1: 545, b1: 76, a1: 0.90,
    f2: 1860, b2: 112, a2: 0.56,
    f3: 2580, b3: 165, a3: 0.25,
    f4: 3300, b4: 230, a4: 0.14,
    f5: 3960, b5: 300, a5: 0.05,
    chestGain: 0.76,
    loudnessGain: 0.97,
  },
  i: {
    f1: 300, b1: 62, a1: 0.92,
    f2: 2260, b2: 115, a2: 0.48,
    f3: 3020, b3: 175, a3: 0.25,
    f4: 3620, b4: 240, a4: 0.11,
    f5: 4160, b5: 310, a5: 0.04,
    chestGain: 0.80,
    loudnessGain: 1.04,
  },
  a: {
    f1: 720, b1: 84, a1: 1.0,
    f2: 1220, b2: 98, a2: 0.70,
    f3: 2560, b3: 165, a3: 0.24,
    f4: 3240, b4: 225, a4: 0.13,
    f5: 3920, b5: 295, a5: 0.05,
    chestGain: 0.70,
    loudnessGain: 0.94,
  },
};

const SYLLABLE_SPECS: Record<SolfeggioSyllable, SyllableArticulation> = {
  do: {
    vowel: ITALIAN_VOWELS.o_closed,
    onsetF1: 240,
    onsetF2: 1720,
    onsetF3: 2640,
    consonantLeadSec: 0.036,
    transitionSec: 0.055,
    consonantType: 'd',
  },
  re: {
    vowel: ITALIAN_VOWELS.e_open,
    onsetF1: 350,
    onsetF2: 1460,
    onsetF3: 1720,
    consonantLeadSec: 0.038,
    transitionSec: 0.052,
    consonantType: 'r',
  },
  mi: {
    vowel: ITALIAN_VOWELS.i,
    onsetF1: 270,
    onsetF2: 1160,
    onsetF3: 2260,
    consonantLeadSec: 0.056,
    transitionSec: 0.052,
    consonantType: 'm',
  },
  fa: {
    vowel: ITALIAN_VOWELS.a,
    onsetF1: 390,
    onsetF2: 1060,
    onsetF3: 2380,
    consonantLeadSec: 0.062,
    transitionSec: 0.048,
    consonantType: 'f',
  },
  sol: {
    vowel: ITALIAN_VOWELS.o_open,
    onsetF1: 365,
    onsetF2: 1580,
    onsetF3: 2620,
    consonantLeadSec: 0.066,
    transitionSec: 0.048,
    consonantType: 's',
    hasCodaL: true,
  },
  la: {
    vowel: ITALIAN_VOWELS.a,
    onsetF1: 365,
    onsetF2: 1100,
    onsetF3: 2780,
    consonantLeadSec: 0.050,
    transitionSec: 0.048,
    consonantType: 'l',
  },
  si: {
    vowel: ITALIAN_VOWELS.i,
    onsetF1: 315,
    onsetF2: 1780,
    onsetF3: 2720,
    consonantLeadSec: 0.066,
    transitionSec: 0.046,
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

// ── Constant-Peak 2nd-Order Digital Bandpass Resonator ───────────────────────

class BandpassResonator {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b0 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private readonly sampleRate: number;

  constructor(sampleRate: number) {
    this.sampleRate = sampleRate;
  }

  public setParams(freqHz: number, bandwidthHz: number): void {
    const nyquist = this.sampleRate * 0.46;
    const f = Math.max(45, Math.min(nyquist, freqHz));
    const bw = Math.max(22, Math.min(nyquist * 0.9, bandwidthHz));
    const w0 = (2 * Math.PI * f) / this.sampleRate;
    const cosW0 = Math.cos(w0);
    const sinW0 = Math.sin(w0);
    const q = Math.max(0.45, f / bw);
    const alpha = sinW0 / (2 * q);
    const invA0 = 1 / (1 + alpha);

    // RBJ constant-0dB-peak bandpass: peak magnitude = 1.0 at center frequency
    this.b0 = alpha * invA0;
    this.b2 = -alpha * invA0;
    this.a1 = -2 * cosW0 * invA0;
    this.a2 = (1 - alpha) * invA0;
  }

  public process(x: number): number {
    const y = this.b0 * x + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

class SchroederAllpass {
  private readonly buf: Float32Array;
  private idx = 0;
  private readonly g: number;

  constructor(delaySamples: number, feedback = 0.42) {
    this.buf = new Float32Array(Math.max(8, delaySamples));
    this.g = feedback;
  }

  public process(x: number): number {
    const delayed = this.buf[this.idx];
    const v = x + delayed * this.g;
    this.buf[this.idx] = v;
    this.idx = (this.idx + 1) % this.buf.length;
    return delayed - v * this.g;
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
 * Smooth Liljencrants-Fant (LF)-inspired glottal flow & derivative pair.
 * Eliminates the discontinuous slope corner of basic Rosenberg pulses by using a
 * smooth exponential return segment (`returnSoftness`), preventing buzzy upper-harmonic harshness.
 * Returns { flow, derivative }.
 */
function lfGlottalPulse(
  phase: number,
  openQuotient: number,
  asymmetry: number,
  returnSoftness: number,
): { flow: number; derivative: number } {
  const te = openQuotient; // glottal closing instant
  const tp = te * asymmetry; // peak glottal flow instant

  if (phase < tp) {
    const u = phase / Math.max(0.05, tp);
    // Smooth half-raised cosine rise into peak flow
    const flow = 0.5 * (1 - Math.cos(Math.PI * u));
    const derivative = 0.5 * (Math.PI / Math.max(0.05, tp)) * Math.sin(Math.PI * u) * 0.28;
    return { flow, derivative };
  }

  if (phase < te) {
    const u = (phase - tp) / Math.max(0.03, te - tp);
    // Smooth downward swing into glottal excitation instant
    const flow = Math.cos(0.5 * Math.PI * u);
    const derivative =
      -0.5 * (Math.PI / Math.max(0.03, te - tp)) * Math.sin(0.5 * Math.PI * u) * 0.42;
    return { flow, derivative };
  }

  // Smooth exponential return phase (softens spectral rolloff above ~2.5 kHz)
  const dt = phase - te;
  const tau = Math.max(0.008, returnSoftness);
  const decay = Math.exp(-dt / tau);
  const tailDecay = Math.exp(-(1 - te) / tau);
  const rem = Math.max(0, (decay - tailDecay) / Math.max(1e-4, 1 - tailDecay));
  return {
    flow: rem * 0.04,
    derivative: -rem * 0.42 * (1 - Math.min(0.65, dt / (tau * 2.5))),
  };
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

  // Smooth register-dependent vocal tract length scaling (zero sudden voice break across octaves):
  // Baritone C3 (48) ~0.94x -> Tenor/Alto (~1.02x) -> Soprano/Child C4-G5 (60..79) ~1.10x
  const registerT = smoothStep(46, 65, clampedMidi);
  const tractScale = lerp(0.94, 1.10, registerT);

  // Compress consonant pre-roll slightly on very fast notes (16ths / rapid 8ths) so rhythm stays crisp
  const clampedVowelDur = Math.max(0.11, Math.min(3.4, vowelDurationSec));
  const speedScale = Math.min(1, Math.max(0.58, clampedVowelDur / 0.24));
  const consonantLeadSec = spec.consonantLeadSec * speedScale;
  const transitionSec = spec.transitionSec * speedScale;
  const codaLSec =
    spec.hasCodaL && clampedVowelDur >= 0.22 ? Math.min(0.085, clampedVowelDur * 0.2) : 0;
  const releaseSec = 0.072;
  const roomTailSec = 0.055;
  const totalDurationSec = consonantLeadSec + clampedVowelDur + releaseSec + roomTailSec;
  const numSamples = Math.max(256, Math.ceil(totalDurationSec * sampleRate));
  const out = new Float32Array(numSamples);

  // Target steady-state formants with gentle singer's formant tuning on high soprano pitches
  const targetF1 = Math.max(spec.vowel.f1 * tractScale, f0 * 1.14);
  const targetF2 = Math.max(spec.vowel.f2 * tractScale, targetF1 + 260);
  const targetF3 = spec.vowel.f3 * Math.min(1.08, tractScale);
  const targetF4 = spec.vowel.f4 * Math.min(1.06, tractScale);
  const targetF5 = spec.vowel.f5 * Math.min(1.04, tractScale);

  const onsetF1 = Math.max(spec.onsetF1 * tractScale, Math.min(targetF1, f0 * 1.05));
  const onsetF2 = spec.onsetF2 * tractScale;
  const onsetF3 = spec.onsetF3 * Math.min(1.08, tractScale);

  // Parallel constant-peak bandpass vowel resonators (F1..F5)
  const res1 = new BandpassResonator(sampleRate);
  const res2 = new BandpassResonator(sampleRate);
  const res3 = new BandpassResonator(sampleRate);
  const res4 = new BandpassResonator(sampleRate);
  const res5 = new BandpassResonator(sampleRate);

  // Parallel chest warmth, nasal murmur & consonant frication bandpass resonators
  const resChest = new BandpassResonator(sampleRate);
  const resNasalLow = new BandpassResonator(sampleRate);
  const resNasalMid = new BandpassResonator(sampleRate);
  const resFricA = new BandpassResonator(sampleRate);
  const resFricB = new BandpassResonator(sampleRate);
  const resAspiration = new BandpassResonator(sampleRate);

  // Sub-glottal chest resonance locks tightly onto f0 fundamental to ground the sung pitch
  resChest.setParams(Math.max(105, Math.min(440, f0)), Math.max(70, f0 * 0.65));
  resNasalLow.setParams(270 * tractScale, 90);
  resNasalMid.setParams(1080 * tractScale, 190);
  resAspiration.setParams(Math.max(1400, targetF2), 750);

  if (spec.consonantType === 's') {
    // Pure narrow high-frequency alveolar sibilant (no low-mid noise mud)
    resFricA.setParams(5900, 1450);
    resFricB.setParams(8100, 1750);
  } else if (spec.consonantType === 'f') {
    // Gentle airy labiodental breathiness
    resFricA.setParams(2100, 1100);
    resFricB.setParams(4800, 1800);
  } else if (spec.consonantType === 'd') {
    // Short clean alveolar plosive release
    resFricA.setParams(2150, 750);
    resFricB.setParams(3600, 1050);
  } else if (spec.consonantType === 'r') {
    // Crisp soft Italian alveolar tap transient
    resFricA.setParams(1950, 620);
    resFricB.setParams(3100, 880);
  } else {
    resFricA.setParams(2400, 850);
    resFricB.setParams(3900, 1150);
  }

  // Static upper formants (singer's formant ring + air)
  res4.setParams(targetF4, spec.vowel.b4);
  res5.setParams(targetF5, spec.vowel.b5);

  // Warm glottal tilt 1-pole lowpass (eliminates high-frequency harshness)
  const tiltCutoff = lerp(2200, 3200, registerT);
  const tiltAlpha = Math.exp((-2 * Math.PI * tiltCutoff) / sampleRate);
  let tiltState = 0;

  // High-pass DC blocker (~42 Hz) on final output
  const hpCoeff = Math.exp((-2 * Math.PI * 42) / sampleRate);
  let hpPrevX = 0;
  let hpPrevY = 0;

  // Diffused warm studio room allpasses + gentle low-pass warmth
  const ap1 = new SchroederAllpass(Math.round(0.0043 * sampleRate), 0.36);
  const ap2 = new SchroederAllpass(Math.round(0.0113 * sampleRate), 0.32);
  let roomLp = 0;
  const roomLpAlpha = Math.exp((-2 * Math.PI * 2600) / sampleRate);

  const noise = createNoiseRng(clampedMidi * 997 + syllable.charCodeAt(0) * 131);
  let phase = 0;
  let jitterLp = 0;
  let driftLp = 0;
  const vibratoRateHz = 5.4;
  const vibratoMaxSemis = clampedVowelDur >= 0.32 ? 0.13 : 0.05;
  const updateStride = 16; // refresh time-varying formant coefficients every 16 samples (~0.36ms)

  const vowelEndSec = consonantLeadSec + clampedVowelDur;
  const noteEndSec = vowelEndSec + releaseSec;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const nRaw = noise();

    // Very gentle physiological shimmer/jitter + slow organic micro-drift (~±2 cents)
    jitterLp = jitterLp * 0.992 + nRaw * 0.008;
    driftLp = driftLp * 0.9994 + nRaw * 0.0006;

    // Natural delayed singing vibrato (ramps in smoothly after 165ms on sustained notes)
    const vowelTime = Math.max(0, t - consonantLeadSec);
    const vibEnv =
      smoothStep(0.165, 0.42, vowelTime) *
      (1 - smoothStep(clampedVowelDur - 0.06, clampedVowelDur + 0.02, vowelTime));
    const vibSemis = vibratoMaxSemis * vibEnv * Math.sin(2 * Math.PI * vibratoRateHz * vowelTime);

    // Subtle human vocal pitch centering on entry (-20 cents gliding into exact pitch within 34ms)
    const scoopSemis = -0.2 * (1 - smoothStep(0, 0.034, vowelTime));
    const instFreq =
      f0 * Math.pow(2, (vibSemis + scoopSemis + jitterLp * 0.04 + driftLp * 0.18) / 12);

    phase += instFreq / sampleRate;
    if (phase >= 1) phase -= 1;

    // Update time-varying F1, F2, F3 formants every 16 samples
    if (i % updateStride === 0) {
      let curF1 = targetF1;
      let curF2 = targetF2;
      let curF3 = targetF3;

      if (t < consonantLeadSec + transitionSec) {
        const glide = smoothStep(consonantLeadSec * 0.65, consonantLeadSec + transitionSec, t);
        curF1 = lerp(onsetF1, targetF1, glide);
        curF2 = lerp(onsetF2, targetF2, glide);
        curF3 = lerp(onsetF3, targetF3, glide);
      }

      // Authentic /l/ lateral coda glide at the end of "Sol"
      if (codaLSec > 0 && t > vowelEndSec - codaLSec) {
        const codaT = smoothStep(vowelEndSec - codaLSec, vowelEndSec, t);
        curF1 = lerp(curF1, Math.max(375 * tractScale, f0 * 1.05), codaT);
        curF2 = lerp(curF2, 1100 * tractScale, codaT);
        curF3 = lerp(curF3, 2820 * Math.min(1.08, tractScale), codaT);
      }

      res1.setParams(curF1, spec.vowel.b1);
      res2.setParams(curF2, spec.vowel.b2);
      res3.setParams(curF3, spec.vowel.b3);
    }

    // Lyric breath-pressure curve: warm bloom at entry, expressive center, soft release
    const breathSwell = 0.78 + 0.22 * smoothStep(0, 0.085, vowelTime);
    const openQuotient = lerp(0.66, 0.59, smoothStep(0, 0.09, vowelTime));
    const returnSoftness = lerp(0.058, 0.036, smoothStep(0, 0.09, vowelTime));

    const glottal = lfGlottalPulse(phase, openQuotient, 0.68, returnSoftness);
    tiltState = (1 - tiltAlpha) * glottal.derivative + tiltAlpha * tiltState;

    // Subtle phase-locked vocal breathiness (mostly on note onset + gentle vocal air)
    const onsetBreath = 1 + 0.8 * (1 - smoothStep(0, 0.06, vowelTime));
    const breathGate = phase < openQuotient ? 1.0 : 0.2;
    const aspiration = resAspiration.process(nRaw * 0.032 * breathGate * onsetBreath);

    // Envelopes for voicing body, nasal murmur, and consonant frication
    let vocalEnv = 0;
    let nasalEnv = 0;
    let fricEnv = 0;

    const endFade = 1 - smoothStep(vowelEndSec - 0.012, noteEndSec, t);

    if (spec.consonantType === 'd') {
      // /d/: soft voiced pre-closure -> brief crisp alveolar burst -> full vowel
      const burstCenter = consonantLeadSec * 0.78;
      const burstDist = Math.abs(t - burstCenter) / Math.max(0.004, consonantLeadSec * 0.16);
      fricEnv = burstDist < 1 ? (1 - burstDist) * 0.34 : 0;
      nasalEnv =
        smoothStep(0, 0.007, t) *
        (1 - smoothStep(burstCenter - 0.004, consonantLeadSec + 0.004, t)) *
        0.38;
      vocalEnv = smoothStep(burstCenter, consonantLeadSec + 0.018, t) * endFade;
    } else if (spec.consonantType === 'r') {
      // /r/: crisp Italian alveolar tap (short voiced glide + single tongue-tip flap) -> /e/
      const tapCenter = consonantLeadSec * 0.52;
      const tapWidth = Math.max(0.008, consonantLeadSec * 0.25);
      const tapDip = 1 - 0.84 * Math.exp(-Math.pow((t - tapCenter) / tapWidth, 2));
      const tapBurstDist =
        Math.abs(t - (tapCenter + tapWidth * 0.85)) / Math.max(0.004, tapWidth * 0.5);
      fricEnv = tapBurstDist < 1 ? (1 - tapBurstDist) * 0.2 : 0;
      vocalEnv = smoothStep(0, 0.01, t) * tapDip * endFade;
    } else if (spec.consonantType === 'm') {
      // /m/: warm pitched bilabial nasal murmur -> seamless opening into /i/
      const releaseT = smoothStep(consonantLeadSec * 0.78, consonantLeadSec + 0.018, t);
      nasalEnv = smoothStep(0, 0.012, t) * (1 - releaseT) * 0.88;
      vocalEnv = releaseT * endFade;
    } else if (spec.consonantType === 'f') {
      // /f/: soft airy labiodental breath onset -> open warm /a/
      fricEnv =
        smoothStep(0, consonantLeadSec * 0.25, t) *
        (1 - smoothStep(consonantLeadSec * 0.78, consonantLeadSec + 0.015, t)) *
        0.22;
      vocalEnv = smoothStep(consonantLeadSec * 0.72, consonantLeadSec + 0.022, t) * endFade;
    } else if (spec.consonantType === 's') {
      // /s/: crisp high-frequency alveolar sibilant -> /o/ (+ coda /l/) or /i/
      fricEnv =
        smoothStep(0, consonantLeadSec * 0.2, t) *
        (1 - smoothStep(consonantLeadSec * 0.82, consonantLeadSec + 0.01, t)) *
        0.28;
      vocalEnv = smoothStep(consonantLeadSec * 0.76, consonantLeadSec + 0.02, t) * endFade;
    } else {
      // /l/: warm voiced alveolar lateral onset -> open /a/
      const lateralRelease = smoothStep(consonantLeadSec * 0.76, consonantLeadSec + 0.02, t);
      nasalEnv = smoothStep(0, 0.012, t) * (1 - lateralRelease) * 0.42;
      vocalEnv = (0.48 * smoothStep(0, 0.012, t) + 0.52 * lateralRelease) * endFade;
    }

    // Gentle acoustic attenuation during coda /l/ on "Sol"
    if (codaLSec > 0 && t > vowelEndSec - codaLSec) {
      const codaT = smoothStep(vowelEndSec - codaLSec, vowelEndSec, t);
      vocalEnv *= 1 - 0.46 * codaT;
      nasalEnv = Math.max(nasalEnv, codaT * 0.26 * endFade);
    }

    // Parallel constant-peak formant synthesis with alternating polarity (+F1 -F2 +F3 -F4 +F5)
    // so adjacent formants sum cleanly without phase-null notches, plus warm sub-glottal chest body.
    const voicedExc = tiltState + aspiration;
    const f1Out = res1.process(voicedExc) * spec.vowel.a1;
    const f2Out = res2.process(voicedExc) * spec.vowel.a2;
    const f3Out = res3.process(voicedExc) * spec.vowel.a3;
    const f4Out = res4.process(voicedExc) * spec.vowel.a4;
    const f5Out = res5.process(voicedExc) * spec.vowel.a5;
    const chestOut = resChest.process(glottal.flow * 0.85) * spec.vowel.chestGain;

    const vowelBody = chestOut + f1Out - f2Out + f3Out - f4Out + f5Out;

    // Parallel nasal & crisp bandpass consonant frication branches
    const nasalOut =
      nasalEnv > 0.0001
        ? (resNasalLow.process(glottal.flow * 0.7 + tiltState * 0.3) * 0.92 +
            resNasalMid.process(tiltState) * 0.2) *
          nasalEnv
        : 0;
    const fricOut =
      fricEnv > 0.0001
        ? (resFricA.process(nRaw) * 0.65 + resFricB.process(nRaw) * 0.45) * fricEnv
        : 0;

    // Smooth entry edge prevents micro-clicks on sample start
    const entryFade = smoothStep(0, 0.004, t);
    const drySample =
      (vowelBody * vocalEnv * breathSwell * 0.62 + nasalOut * 0.52 + fricOut * 0.34) * entryFade;

    // DC blocker
    const hpOut = drySample - hpPrevX + hpCoeff * hpPrevY;
    hpPrevX = drySample;
    hpPrevY = hpOut;

    // Subtle diffused studio room warmth (zero metallic comb resonance)
    const diffused = ap2.process(ap1.process(hpOut));
    roomLp = (1 - roomLpAlpha) * diffused + roomLpAlpha * roomLp;
    out[i] = hpOut * 0.88 + roomLp * 0.14;
  }

  // Perceptual RMS normalization across the steady vowel body so Do/Re/Mi/Fa/Sol/La/Si match volume cleanly
  const rmsStart = Math.min(numSamples - 1, Math.floor((consonantLeadSec + 0.02) * sampleRate));
  const rmsEnd = Math.min(
    numSamples,
    Math.max(rmsStart + 64, Math.floor((vowelEndSec - 0.02) * sampleRate)),
  );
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
  const targetRms = 0.21 * spec.vowel.loudnessGain;
  const rawGain = vowelRms > 1e-5 ? targetRms / vowelRms : 1;
  const safeGain = peak > 1e-5 ? Math.min(rawGain, 0.9 / peak) : 1;

  for (let i = 0; i < numSamples; i++) {
    // Gentle warm tube-style soft saturation
    out[i] = Math.tanh(out[i] * safeGain * 1.12) * 0.88;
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
  const level = Math.max(0.05, Math.min(1.0, options?.gain ?? 0.62));
  const startSec = Math.max(ctx.currentTime + 0.005, whenSec - consonantLeadSec);

  gainNode.gain.setValueAtTime(level, startSec);

  src.connect(gainNode);
  gainNode.connect(ctx.destination);
  src.start(startSec);

  nodesOut.push(src, gainNode);
}
