import { createSeededRng } from './learningEngine';
import { CHROMATIC_NOTES } from './musicData';
import type { MasterySeal } from './types';
import type {
  BeatEvaluationStatus,
  CapturedPerformanceEvent,
  CapturedPitchFrame,
  EvaluatedBeatResult,
  ExpectedBeatEvent,
  MelodicVoiceOctaveShift,
  SolfeggioCourseType,
  SolfeggioEvaluationResult,
  SolfeggioExercise,
  SolfeggioFigureDuration,
  SolfeggioInputMode,
  SolfeggioMasteryQualification,
  SolfeggioModuleDef,
  SolfeggioModuleId,
  SolfeggioModuleMastery,
  SolfeggioModuleProgression,
  TimeSignatureSpec,
} from './solfeggioTypes';

export const TICKS_PER_QUARTER = 960;

export const SOLFEGGIO_MODULES: SolfeggioModuleDef[] = [
  // ── 01. PERCORSO RITMICO (Propedeutico) ───────────────────────────────────
  {
    id: 'ritmico-1',
    courseType: 'rhythmic',
    order: 1,
    code: 'R1',
    title: 'Pulsazione & Valori Base',
    subtitle: 'Semibreve, minima, semiminima e pause in 4/4',
    description:
      'Interiorizza la pulsazione regolare battendo le mani o suonando figure da 1, 2 e 4 tempi con pause chiare sul quarto.',
    focusSummary: '4/4 · Semiminime, minime, semibrevi e pause',
    defaultBars: 4,
    defaultAnchorBars: 0,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 108,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: null,
    unlockMinAccuracyPct: 0,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 999,
    unlockRequiredPasses: 0,
    unlockMinBpm: 64,
  },
  {
    id: 'ritmico-2',
    courseType: 'rhythmic',
    order: 2,
    code: 'R2',
    title: 'Suddivisioni in Crome & Pause',
    subtitle: 'Coppie di ottavi, levare e tempi binari (2/4, 4/4)',
    description:
      'Controlla la divisione binaria del battito alternando semiminime, coppie di crome e pause improvvise sul battere o sul levare.',
    focusSummary: '4/4 & 2/4 · Crome, pause di quarto e attacchi in levare',
    defaultBars: 5,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 52,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 2, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-1',
    unlockMinAccuracyPct: 80,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 115,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },
  {
    id: 'ritmico-3',
    courseType: 'rhythmic',
    order: 3,
    code: 'R3',
    title: 'Tempi Ternari & Punti di Valore',
    subtitle: 'Valzer in 3/4, note puntate e legature di valore',
    description:
      'Padroneggia la cadenza ternaria in 3/4, il prolungamento del punto di valore (minima e semiminima col punto) e le legature tra battiti.',
    focusSummary: '3/4 & 4/4 · Note puntate, pause puntate e legature',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 52,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 3, denominator: 4 },
      { numerator: 4, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-2',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 105,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },
  {
    id: 'ritmico-4',
    courseType: 'rhythmic',
    order: 4,
    code: 'R4',
    title: 'Sincopi, Terzine & 6/8',
    subtitle: 'Gruppi irregolari, sincopi, semicrome e tempo composto',
    description:
      'Affronta le figure ritmiche avanzate del repertorio: terzine di crome, quartine di semicrome, sincopi e andamento composto in 6/8.',
    focusSummary: '4/4 & 6/8 · Terzine, semicrome, sincopi',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 76,
    minBpm: 55,
    maxBpm: 116,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 6, denominator: 8 },
    ],
    prerequisiteModuleId: 'ritmico-3',
    unlockMinAccuracyPct: 85,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 95,
    unlockRequiredPasses: 5,
    unlockMinBpm: 70,
  },

  // ── 02. PERCORSO MELODICO ─────────────────────────────────────────────────
  {
    id: 'melodico-1',
    courseType: 'melodic',
    order: 1,
    code: 'M1',
    title: 'Pentacordo in Do (Do4–Sol4)',
    subtitle: 'Gradi congiunti in chiave di violino senza alterazioni',
    description:
      'Leggi a prima vista, canta o suona le prime cinque note in chiave di violino (Do4–Sol4) con riferimento iniziale e appoggio sulla 1ª nota di ogni misura.',
    focusSummary: '4/4 · Do4–Sol4 · Appoggio ogni misura',
    defaultBars: 4,
    defaultAnchorBars: 1,
    defaultBpm: 68,
    minBpm: 48,
    maxBpm: 100,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: null,
    unlockMinAccuracyPct: 0,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 999,
    unlockRequiredPasses: 0,
    unlockMinBpm: 62,
  },
  {
    id: 'melodico-2',
    courseType: 'melodic',
    order: 2,
    code: 'M2',
    title: 'Ottava Completa Do4–Do5',
    subtitle: 'Scala di Do maggiore, salti di 3ª/5ª e pause',
    description:
      'Estendi la lettura su tutta l’ottava centrale combinando gradi congiunti, arpeggi sulla triade di Do e nota di riferimento ogni 2 misure.',
    focusSummary: '4/4 · Do4–Do5 · Salti di 3ª/5ª e pause',
    defaultBars: 6,
    defaultAnchorBars: 2,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 104,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-1',
    unlockMinAccuracyPct: 80,
    unlockMinPitchAccuracyPct: 80,
    unlockMaxMeanDeltaMs: 145,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },
  {
    id: 'melodico-3',
    courseType: 'melodic',
    order: 3,
    code: 'M3',
    title: 'Alterazioni & Crome Melodiche',
    subtitle: 'Fa♯, Si♭, salti di 4ª/6ª e appoggio ogni 4 misure',
    description:
      'Intona con sicurezza le alterazioni delle tonalità vicine (Sol e Fa maggiore) su 8 battute con verifica tonale ogni 4 misure.',
    focusSummary: '3/4 & 4/4 · Fa♯4, Si♭4 · Crome e salti di 4ª/6ª',
    defaultBars: 8,
    defaultAnchorBars: 4,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 106,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
    ],
    prerequisiteModuleId: 'melodico-2',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 82,
    unlockMaxMeanDeltaMs: 135,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },
  {
    id: 'melodico-4',
    courseType: 'melodic',
    order: 4,
    code: 'M4',
    title: 'Fraseggio Misto & Salto Armonico',
    subtitle: 'Estensione Do4–Mi5, note puntate e ritmo composto 6/8',
    description:
      'Combina lettura ritmica avanzata (note puntate, crome e 6/8) e salti ampi su 8 battute mantenendo l’intonazione dal solo riferimento iniziale.',
    focusSummary: '4/4 & 6/8 · Do4–Mi5 · Solo riferimento iniziale',
    defaultBars: 8,
    defaultAnchorBars: 0,
    defaultBpm: 76,
    minBpm: 54,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 6, denominator: 8 },
    ],
    prerequisiteModuleId: 'melodico-3',
    unlockMinAccuracyPct: 85,
    unlockMinPitchAccuracyPct: 85,
    unlockMaxMeanDeltaMs: 125,
    unlockRequiredPasses: 5,
    unlockMinBpm: 70,
  },
];

export const SOLFEGGIO_MODULE_MAP: Record<SolfeggioModuleId, SolfeggioModuleDef> =
  SOLFEGGIO_MODULES.reduce(
    (acc, mod) => {
      acc[mod.id] = mod;
      return acc;
    },
    {} as Record<SolfeggioModuleId, SolfeggioModuleDef>,
  );

export function getModulesByCourse(courseType: SolfeggioCourseType): SolfeggioModuleDef[] {
  return SOLFEGGIO_MODULES.filter((m) => m.courseType === courseType).sort((a, b) => a.order - b.order);
}

export function getDefaultModuleForCourse(courseType: SolfeggioCourseType): SolfeggioModuleId {
  return courseType === 'rhythmic' ? 'ritmico-1' : 'melodico-1';
}

/** Pitch lookup table for AlphaTex & Italian labels (MIDI 60 = C4 .. MIDI 76 = E5). */
interface PitchSpelling {
  alphaTex: string;
  italian: string;
}

const PITCH_SPELLING_TABLE: Record<number, PitchSpelling> = {
  60: { alphaTex: 'C4', italian: 'Do4' },
  61: { alphaTex: 'C#4', italian: 'Do♯4' },
  62: { alphaTex: 'D4', italian: 'Re4' },
  63: { alphaTex: 'Eb4', italian: 'Mi♭4' },
  64: { alphaTex: 'E4', italian: 'Mi4' },
  65: { alphaTex: 'F4', italian: 'Fa4' },
  66: { alphaTex: 'F#4', italian: 'Fa♯4' },
  67: { alphaTex: 'G4', italian: 'Sol4' },
  68: { alphaTex: 'Ab4', italian: 'La♭4' },
  69: { alphaTex: 'A4', italian: 'La4' },
  70: { alphaTex: 'Bb4', italian: 'Si♭4' },
  71: { alphaTex: 'B4', italian: 'Si4' },
  72: { alphaTex: 'C5', italian: 'Do5' },
  73: { alphaTex: 'C#5', italian: 'Do♯5' },
  74: { alphaTex: 'D5', italian: 'Re5' },
  75: { alphaTex: 'Eb5', italian: 'Mi♭5' },
  76: { alphaTex: 'E5', italian: 'Mi5' },
};

export function midiToItalianLabel(midi: number | null): string {
  if (midi === null || !Number.isFinite(midi)) return '—';
  const rounded = Math.round(midi);
  if (PITCH_SPELLING_TABLE[rounded]) {
    return PITCH_SPELLING_TABLE[rounded].italian;
  }
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return `${CHROMATIC_NOTES[pc].italianSharp}${octave}`;
}

/** Returns the Italian note name without octave digit (e.g. "Do", "Sol", "Si♭") for child-friendly display. */
export function midiToItalianNoteNameOnly(midi: number | null): string {
  if (midi === null || !Number.isFinite(midi)) return '—';
  return midiToItalianLabel(midi).replace(/-?\d+$/, '');
}

function getPitchSpelling(midi: number): PitchSpelling {
  const rounded = Math.round(midi);
  if (PITCH_SPELLING_TABLE[rounded]) {
    return PITCH_SPELLING_TABLE[rounded];
  }
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return {
    alphaTex: `${CHROMATIC_NOTES[pc].sharpName}${octave}`,
    italian: `${CHROMATIC_NOTES[pc].italianSharp}${octave}`,
  };
}

// ── Rhythmic Cell Library (Guaranteed Exact Bar/Beat Sums in 960 Ticks/Quarter) ──

interface RhythmicAtomSpec {
  figureDuration: SolfeggioFigureDuration;
  dots: 0 | 1;
  isRest: boolean;
  isTiedContinuation?: boolean;
  tupletNumerator?: number;
  tupletDenominator?: number;
}

function atomTicks(atom: RhythmicAtomSpec): number {
  const base = (4 / atom.figureDuration) * TICKS_PER_QUARTER;
  const dotted = atom.dots === 1 ? base * 1.5 : base;
  if (atom.tupletNumerator && atom.tupletDenominator) {
    return Math.round((dotted * atom.tupletDenominator) / atom.tupletNumerator);
  }
  return Math.round(dotted);
}

type RhythmicCell = RhythmicAtomSpec[];

const CELL_Q_NOTE: RhythmicCell = [{ figureDuration: 4, dots: 0, isRest: false }];
const CELL_Q_REST: RhythmicCell = [{ figureDuration: 4, dots: 0, isRest: true }];
const CELL_EIGHTH_PAIR: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_EIGHTH_OFFBEAT: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: true },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_HALF_NOTE: RhythmicCell = [{ figureDuration: 2, dots: 0, isRest: false }];
const CELL_HALF_REST: RhythmicCell = [{ figureDuration: 2, dots: 0, isRest: true }];
const CELL_WHOLE_NOTE: RhythmicCell = [{ figureDuration: 1, dots: 0, isRest: false }];
const CELL_DOTTED_HALF: RhythmicCell = [{ figureDuration: 2, dots: 1, isRest: false }];
const CELL_DOTTED_Q_EIGHTH: RhythmicCell = [
  { figureDuration: 4, dots: 1, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_TIE_HALF_QUARTER: RhythmicCell = [
  { figureDuration: 4, dots: 0, isRest: false },
  { figureDuration: 4, dots: 0, isRest: false, isTiedContinuation: true },
];
const CELL_SYNC_EIGHTH_Q_EIGHTH: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 4, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_TRIPLET: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false, tupletNumerator: 3, tupletDenominator: 2 },
  { figureDuration: 8, dots: 0, isRest: false, tupletNumerator: 3, tupletDenominator: 2 },
  { figureDuration: 8, dots: 0, isRest: false, tupletNumerator: 3, tupletDenominator: 2 },
];
const CELL_SIXTEENTH_QUAD: RhythmicCell = [
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
];

// 6/8 compound cells (each 1.5 quarter = 1440 ticks)
const CELL_68_THREE_EIGHTHS: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_68_Q_EIGHTH: RhythmicCell = [
  { figureDuration: 4, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_68_DOTTED_Q: RhythmicCell = [{ figureDuration: 4, dots: 1, isRest: false }];
const CELL_68_DOTTED_Q_REST: RhythmicCell = [{ figureDuration: 4, dots: 1, isRest: true }];
const CELL_68_EIGHTH_Q: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 4, dots: 0, isRest: false },
];

function buildRhythmicBarAtoms(
  moduleId: SolfeggioModuleId,
  ts: TimeSignatureSpec,
  barIndex: number,
  barsCount: number,
  rng: () => number,
): RhythmicAtomSpec[] {
  const isFinalBar = barIndex === barsCount - 1;
  const barTicks = Math.round((ts.numerator * 4 * TICKS_PER_QUARTER) / ts.denominator);

  if (ts.numerator === 6 && ts.denominator === 8) {
    // Two 1440-tick compound groups
    const pool: RhythmicCell[] =
      moduleId === 'ritmico-4'
        ? [CELL_68_THREE_EIGHTHS, CELL_68_Q_EIGHTH, CELL_68_DOTTED_Q, CELL_68_EIGHTH_Q, CELL_68_DOTTED_Q_REST]
        : [CELL_68_THREE_EIGHTHS, CELL_68_Q_EIGHTH, CELL_68_DOTTED_Q];
    const g1 = pool[Math.floor(rng() * (pool.length - (pool.includes(CELL_68_DOTTED_Q_REST) ? 1 : 0)))];
    const g2 = isFinalBar ? CELL_68_DOTTED_Q : pool[Math.floor(rng() * pool.length)];
    const atoms = [...g1, ...g2];
    if (isFinalBar || atoms.every((a) => a.isRest)) {
      return [...CELL_68_THREE_EIGHTHS, ...CELL_68_DOTTED_Q];
    }
    return atoms;
  }

  // Simple meters (2/4 -> 1920, 3/4 -> 2880, 4/4 -> 3840)
  let remaining = barTicks;
  const atoms: RhythmicAtomSpec[] = [];

  if (moduleId === 'ritmico-1') {
    if (isFinalBar) {
      return rng() > 0.5
        ? [...CELL_HALF_NOTE, ...CELL_HALF_NOTE]
        : [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    if (barIndex === 1 && rng() > 0.65) {
      return [...CELL_WHOLE_NOTE];
    }
    while (remaining > 0) {
      const canHalf = remaining >= 1920 && rng() > 0.55;
      if (canHalf) {
        const useRest = atoms.some((a) => !a.isRest) && rng() > 0.72;
        const cell = useRest ? CELL_HALF_REST : CELL_HALF_NOTE;
        atoms.push(...cell);
        remaining -= 1920;
      } else {
        const useRest = atoms.some((a) => !a.isRest) && remaining > 960 && rng() > 0.72;
        const cell = useRest ? CELL_Q_REST : CELL_Q_NOTE;
        atoms.push(...cell);
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  if (moduleId === 'ritmico-2') {
    if (isFinalBar) {
      return ts.numerator === 2
        ? [...CELL_EIGHTH_PAIR, ...CELL_Q_NOTE]
        : [...CELL_EIGHTH_PAIR, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    while (remaining > 0) {
      if (remaining >= 1920 && rng() > 0.75) {
        atoms.push(...(rng() > 0.3 ? CELL_HALF_NOTE : CELL_HALF_REST));
        remaining -= 1920;
      } else {
        const r = rng();
        if (r < 0.36) {
          atoms.push(...CELL_EIGHTH_PAIR);
        } else if (r < 0.52 && atoms.some((a) => !a.isRest)) {
          atoms.push(...CELL_EIGHTH_OFFBEAT);
        } else if (r < 0.74 || atoms.every((a) => a.isRest)) {
          atoms.push(...CELL_Q_NOTE);
        } else {
          atoms.push(...CELL_Q_REST);
        }
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  if (moduleId === 'ritmico-3') {
    if (isFinalBar) {
      return ts.numerator === 3
        ? [...CELL_DOTTED_HALF]
        : [...CELL_DOTTED_Q_EIGHTH, ...CELL_HALF_NOTE];
    }
    if (ts.numerator === 3 && rng() > 0.75) {
      return [...CELL_DOTTED_HALF];
    }
    while (remaining > 0) {
      if (remaining >= 1920 && rng() < 0.38) {
        atoms.push(...CELL_DOTTED_Q_EIGHTH);
        remaining -= 1920;
      } else if (remaining >= 1920 && rng() < 0.35 && atoms.some((a) => !a.isRest)) {
        atoms.push(...CELL_TIE_HALF_QUARTER);
        remaining -= 1920;
      } else {
        const r = rng();
        if (r < 0.35) {
          atoms.push(...CELL_EIGHTH_PAIR);
        } else if (r < 0.78 || atoms.every((a) => a.isRest)) {
          atoms.push(...CELL_Q_NOTE);
        } else {
          atoms.push(...CELL_Q_REST);
        }
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // ritmico-4 (or melodic-3/4 helper)
  if (isFinalBar) {
    return [...CELL_TRIPLET, ...CELL_EIGHTH_PAIR, ...CELL_HALF_NOTE];
  }
  while (remaining > 0) {
    if (remaining >= 1920 && rng() < 0.38) {
      atoms.push(...(rng() > 0.45 ? CELL_SYNC_EIGHTH_Q_EIGHTH : CELL_DOTTED_Q_EIGHTH));
      remaining -= 1920;
    } else {
      const r = rng();
      if (r < 0.28) {
        atoms.push(...CELL_TRIPLET);
      } else if (r < 0.48) {
        atoms.push(...CELL_SIXTEENTH_QUAD);
      } else if (r < 0.72) {
        atoms.push(...CELL_EIGHTH_PAIR);
      } else if (r < 0.88 || atoms.every((a) => a.isRest)) {
        atoms.push(...CELL_Q_NOTE);
      } else {
        atoms.push(...CELL_Q_REST);
      }
      remaining -= 960;
    }
  }
  return ensureAtLeastOneSoundedNote(atoms);
}

function buildMelodicBarAtoms(
  moduleId: SolfeggioModuleId,
  ts: TimeSignatureSpec,
  barIndex: number,
  barsCount: number,
  rng: () => number,
): RhythmicAtomSpec[] {
  const isFinalBar = barIndex === barsCount - 1;

  if (ts.numerator === 6 && ts.denominator === 8) {
    const g1 = rng() > 0.45 ? CELL_68_THREE_EIGHTHS : CELL_68_Q_EIGHTH;
    const g2 = isFinalBar ? CELL_68_DOTTED_Q : rng() > 0.35 ? CELL_68_THREE_EIGHTHS : CELL_68_DOTTED_Q;
    return [...g1, ...g2];
  }

  if (moduleId === 'melodico-1') {
    if (isFinalBar) {
      return [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    const pattern = rng();
    if (pattern < 0.55) {
      return [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_Q_NOTE];
    }
    if (pattern < 0.85) {
      return [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    return [...CELL_HALF_NOTE, ...CELL_HALF_NOTE];
  }

  if (moduleId === 'melodico-2') {
    if (isFinalBar) {
      return [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    const barTicks = Math.round((ts.numerator * 4 * TICKS_PER_QUARTER) / ts.denominator);
    let remaining = barTicks;
    const atoms: RhythmicAtomSpec[] = [];
    while (remaining > 0) {
      if (remaining >= 1920 && rng() > 0.65) {
        atoms.push(...CELL_HALF_NOTE);
        remaining -= 1920;
      } else {
        const useRest = atoms.length > 0 && !atoms[atoms.length - 1].isRest && remaining > 960 && rng() > 0.78;
        atoms.push(...(useRest ? CELL_Q_REST : CELL_Q_NOTE));
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  if (moduleId === 'melodico-3') {
    if (isFinalBar) {
      return ts.numerator === 3
        ? [...CELL_Q_NOTE, ...CELL_HALF_NOTE]
        : [...CELL_EIGHTH_PAIR, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    const barTicks = Math.round((ts.numerator * 4 * TICKS_PER_QUARTER) / ts.denominator);
    let remaining = barTicks;
    const atoms: RhythmicAtomSpec[] = [];
    while (remaining > 0) {
      if (remaining >= 1920 && rng() > 0.72) {
        atoms.push(...CELL_HALF_NOTE);
        remaining -= 1920;
      } else if (rng() < 0.34) {
        atoms.push(...CELL_EIGHTH_PAIR);
        remaining -= 960;
      } else {
        const useRest = atoms.length > 0 && remaining > 960 && rng() > 0.84;
        atoms.push(...(useRest ? CELL_Q_REST : CELL_Q_NOTE));
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // melodico-4 in 4/4
  if (isFinalBar) {
    return [...CELL_DOTTED_Q_EIGHTH, ...CELL_HALF_NOTE];
  }
  const barTicks = Math.round((ts.numerator * 4 * TICKS_PER_QUARTER) / ts.denominator);
  let remaining = barTicks;
  const atoms: RhythmicAtomSpec[] = [];
  while (remaining > 0) {
    if (remaining >= 1920 && rng() < 0.42) {
      atoms.push(...CELL_DOTTED_Q_EIGHTH);
      remaining -= 1920;
    } else if (rng() < 0.38) {
      atoms.push(...CELL_EIGHTH_PAIR);
      remaining -= 960;
    } else {
      const useRest = atoms.length > 0 && remaining > 960 && rng() > 0.85;
      atoms.push(...(useRest ? CELL_Q_REST : CELL_Q_NOTE));
      remaining -= 960;
    }
  }
  return ensureAtLeastOneSoundedNote(atoms);
}

function ensureAtLeastOneSoundedNote(atoms: RhythmicAtomSpec[]): RhythmicAtomSpec[] {
  if (atoms.some((a) => !a.isRest && !a.isTiedContinuation)) {
    return atoms;
  }
  return atoms.map((a, idx) => (idx === 0 ? { ...a, isRest: false, isTiedContinuation: false } : a));
}

function getMelodicPitchPool(
  moduleId: SolfeggioModuleId,
  variantIndex: number,
): { pool: number[]; tonic: number; featuredAccidentalMidi?: number } {
  if (moduleId === 'melodico-1') {
    return { pool: [60, 62, 64, 65, 67], tonic: 60 }; // C4..G4 pentachord
  }
  if (moduleId === 'melodico-2') {
    return { pool: [60, 62, 64, 65, 67, 69, 71, 72], tonic: 60 }; // Full C4..C5 octave
  }
  if (moduleId === 'melodico-3') {
    // Strictly alternate tonalities WITH genuine accidentals: G major (Fa#4=66) and F major (Sib4=70)
    if (variantIndex % 2 === 0) {
      return {
        pool: [62, 64, 66, 67, 69, 71, 72, 74],
        tonic: 67,
        featuredAccidentalMidi: 66, // Fa#4
      };
    }
    return {
      pool: [65, 67, 69, 70, 72, 74, 76],
      tonic: 65,
      featuredAccidentalMidi: 70, // Sib4
    };
  }
  // melodico-4: full wide tessitura (Do4..Mi5) rotating C major, F major (Sib4), G major (Fa#4)
  const modVar = ((variantIndex % 3) + 3) % 3;
  if (modVar === 0) {
    return { pool: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76], tonic: 60 };
  }
  if (modVar === 1) {
    return {
      pool: [62, 64, 65, 67, 69, 70, 72, 74, 76],
      tonic: 65,
      featuredAccidentalMidi: 70,
    };
  }
  return {
    pool: [62, 64, 66, 67, 69, 71, 72, 74, 76],
    tonic: 67,
    featuredAccidentalMidi: 66,
  };
}

function chooseNextMelodicMidi(
  moduleId: SolfeggioModuleId,
  pool: number[],
  prevMidi: number,
  soundedIndex: number,
  totalSounded: number,
  tonic: number,
  rng: () => number,
  featuredAccidentalMidi?: number,
): number {
  if (soundedIndex === 0 || soundedIndex === totalSounded - 1) {
    return tonic;
  }
  const prevIdx = pool.indexOf(prevMidi);
  const currentIdx = prevIdx >= 0 ? prevIdx : Math.max(0, pool.indexOf(tonic));
  const progress = soundedIndex / Math.max(1, totalSounded - 1);

  if (moduleId === 'melodico-1') {
    // Strictly stepwise motion (-1, 0, +1 index in pentachord)
    const stepChoices = [-1, 1, -1, 1, 0].map((d) =>
      Math.max(0, Math.min(pool.length - 1, currentIdx + d)),
    );
    return pool[stepChoices[Math.floor(rng() * stepChoices.length)]];
  }

  if (moduleId === 'melodico-2') {
    // Arch contour across FULL C4–C5 octave: climb smoothly toward La4–Do5 in middle, cadence back to Do4
    const ascendingBias = progress < 0.58;
    const deltaChoices = ascendingBias
      ? [-1, 1, 1, 2, 2, 3, -2, 4] // includes 3rds, 4ths, 5ths and reaches upper octave reliably
      : [-3, -2, -2, -1, -1, 1, 2, -4];
    const d = deltaChoices[Math.floor(rng() * deltaChoices.length)];
    let nextIdx = Math.max(0, Math.min(pool.length - 1, currentIdx + d));
    // Avoid stagnating on identical pitch consecutively in M2
    if (nextIdx === currentIdx) {
      nextIdx = currentIdx < pool.length - 1 ? currentIdx + 1 : currentIdx - 1;
    }
    return pool[nextIdx];
  }

  if (moduleId === 'melodico-3') {
    // Guide melodic line naturally through featured accidental (Fa#4 or Sib4) and include 4th/5th/6th leaps
    if (featuredAccidentalMidi !== undefined) {
      const accIdx = pool.indexOf(featuredAccidentalMidi);
      if (accIdx >= 0 && Math.abs(accIdx - currentIdx) <= 2 && accIdx !== currentIdx && rng() < 0.42) {
        return featuredAccidentalMidi;
      }
    }
    const deltaChoices = [-3, -2, -1, 1, 2, 3, -4, 4, -5];
    const d = deltaChoices[Math.floor(rng() * deltaChoices.length)];
    let nextIdx = Math.max(0, Math.min(pool.length - 1, currentIdx + d));
    if (nextIdx === currentIdx) {
      nextIdx = currentIdx < pool.length - 1 ? currentIdx + 1 : currentIdx - 1;
    }
    return pool[nextIdx];
  }

  // melodico-4: expressive wide harmonic range (Do4–Mi5) with genuine 4th/5th/6th leaps
  const ascendingBias = progress < 0.52;
  const deltaChoices = ascendingBias
    ? [-2, -1, 1, 2, 3, 4, 5, -3]
    : [-5, -4, -3, -2, -1, 1, 2, 3];
  const d = deltaChoices[Math.floor(rng() * deltaChoices.length)];
  let nextIdx = Math.max(0, Math.min(pool.length - 1, currentIdx + d));
  if (nextIdx === currentIdx) {
    nextIdx = currentIdx < pool.length - 1 ? currentIdx + 1 : currentIdx - 1;
  }
  return pool[nextIdx];
}

/**
 * Guarantees every generated exercise strictly practices the target skills of its level
 * (e.g., M2 NEVER looks like an M1 pentachord exercise; R2 ALWAYS includes eighth subdivisions, etc.).
 */
function meetsModulePedagogicalCriteria(
  moduleId: SolfeggioModuleId,
  events: ExpectedBeatEvent[],
  ts: TimeSignatureSpec,
): boolean {
  const sounded = events.filter((e) => e.requiresOnset && e.expectedMidi !== null);
  const rests = events.filter((e) => e.isRest);
  const ties = events.filter((e) => e.isTiedContinuation);
  const eighths = sounded.filter((e) => e.figureDuration === 8 && !e.tupletNumerator);
  const dotted = events.filter((e) => e.dots === 1 && !e.isRest);
  const triplets = sounded.filter((e) => e.tupletNumerator === 3);
  const sixteenths = sounded.filter((e) => e.figureDuration === 16);

  if (sounded.length < 4) return false;

  if (moduleId === 'ritmico-1') {
    const distinctDurations = new Set(sounded.map((e) => e.figureDuration));
    return distinctDurations.size >= 2 && rests.length >= 1;
  }

  if (moduleId === 'ritmico-2') {
    // Must genuinely test eighth-note subdivisions & rests/offbeats (never plain R1 quarters/halves)
    const hasOffbeat = sounded.some((e) => Math.abs((e.beatInBar % 1) - 0.5) < 0.08);
    return eighths.length >= 4 && hasOffbeat && rests.length >= 1;
  }

  if (moduleId === 'ritmico-3') {
    // Must genuinely test dotted rhythms AND ties (or ternary 3/4 dotted figures)
    if (ts.numerator === 3) {
      return dotted.length >= 2 && (ties.length >= 1 || eighths.length >= 2);
    }
    return dotted.length >= 2 && ties.length >= 1;
  }

  if (moduleId === 'ritmico-4') {
    if (ts.numerator === 6 && ts.denominator === 8) {
      const hasEighthQuarter = events.some(
        (e, idx) =>
          !e.isRest &&
          e.figureDuration === 8 &&
          idx + 1 < events.length &&
          !events[idx + 1].isRest &&
          events[idx + 1].figureDuration === 4 &&
          events[idx + 1].barIndex === e.barIndex,
      );
      return eighths.length >= 4 && dotted.length >= 2 && hasEighthQuarter;
    }
    const hasSyncopation = events.some(
      (e, idx) =>
        !e.isRest &&
        e.figureDuration === 8 &&
        idx + 2 < events.length &&
        !events[idx + 1].isRest &&
        events[idx + 1].figureDuration === 4 &&
        !events[idx + 2].isRest &&
        events[idx + 2].figureDuration === 8,
    );
    return triplets.length >= 3 && sixteenths.length >= 4 && hasSyncopation;
  }

  // Melodic checks
  const midis = sounded.map((e) => e.expectedMidi as number);
  const minMidi = Math.min(...midis);
  const maxMidi = Math.max(...midis);
  let leaps3rdOrMore = 0;
  let leaps4thOrMore = 0;
  for (let i = 1; i < midis.length; i++) {
    const gap = Math.abs(midis[i] - midis[i - 1]);
    if (gap >= 3) leaps3rdOrMore += 1;
    if (gap >= 5) leaps4thOrMore += 1;
  }

  if (moduleId === 'melodico-1') {
    const distinctPitches = new Set(midis);
    return distinctPitches.size >= 3 && maxMidi <= 67 && minMidi >= 60;
  }

  if (moduleId === 'melodico-2') {
    // Must break out of M1's Do4–Sol4 pentachord into La4/Si4/Do5, include leaps of 3rd+, AND at least 1 rest
    const upperOctaveNotes = midis.filter((m) => m >= 69).length;
    return upperOctaveNotes >= 3 && leaps3rdOrMore >= 2 && rests.length >= 1;
  }

  if (moduleId === 'melodico-3') {
    // Must contain genuine accidentals (Fa#4=66 or Sib4=70), melodic eighth-notes, and 4th+ leaps
    const accidentalHits = midis.filter((m) => m === 66 || m === 70).length;
    return accidentalHits >= 2 && eighths.length >= 4 && leaps4thOrMore >= 1;
  }

  // melodico-4: wide tessitura reaching Re5/Mi5 (>=74), span >= 10 semitones, wide harmonic leaps, dotted or 6/8 rhythm
  const rhythmicComplexityOk =
    ts.numerator === 6 && ts.denominator === 8
      ? eighths.length >= 4 && dotted.length >= 2
      : dotted.length >= 2 && eighths.length >= 4;
  return maxMidi >= 74 && maxMidi - minMidi >= 10 && leaps4thOrMore >= 2 && rhythmicComplexityOk;
}

function formatAlphaTexAtom(
  atom: RhythmicAtomSpec,
  midi: number | null,
  prevDuration: SolfeggioFigureDuration | null,
): string {
  const durationPrefix = atom.figureDuration !== prevDuration ? `:${atom.figureDuration} ` : '';
  const mods: string[] = [];
  if (atom.dots === 1) mods.push('d');
  if (atom.tupletNumerator) mods.push(`tu ${atom.tupletNumerator}`);
  if (atom.isTiedContinuation) mods.push('-');
  const modStr = mods.length > 0 ? `{${mods.join(' ')}}` : '';

  if (atom.isRest || midi === null) {
    return `${durationPrefix}r${modStr}`;
  }
  const spelling = getPitchSpelling(midi);
  return `${durationPrefix}${spelling.alphaTex}${modStr}`;
}

export interface GenerateSolfeggioParams {
  moduleId: SolfeggioModuleId;
  seed: number;
  bpm?: number;
  barsCount?: number;
}

function buildSolfeggioCandidate(
  mod: SolfeggioModuleDef,
  baseSeed: number,
  attemptOffset: number,
  bpm: number,
  barsCount: number,
): SolfeggioExercise {
  const derivedSeed = (baseSeed + attemptOffset * 7919) >>> 0 || 101;
  const rng = createSeededRng(derivedSeed);

  // Rotate time signatures deterministically with baseSeed so consecutive "Nuovo spartito" runs vary meters
  const tsIndex = Math.abs(baseSeed) % mod.timeSignatures.length;
  const timeSignature = mod.timeSignatures[tsIndex] ?? mod.timeSignatures[0];

  const isCompound = timeSignature.numerator === 6 && timeSignature.denominator === 8;
  const msPerQuarter = 60000 / bpm;
  const ticksToMs = (ticks: number): number => (ticks / TICKS_PER_QUARTER) * msPerQuarter;

  const pitchMeta =
    mod.courseType === 'melodic'
      ? getMelodicPitchPool(mod.id, Math.abs(baseSeed) + attemptOffset)
      : { pool: [71], tonic: 71, featuredAccidentalMidi: undefined };
  const { pool: pitchPool, tonic, featuredAccidentalMidi } = pitchMeta;

  // Build bars of atoms first
  const barsAtoms: RhythmicAtomSpec[][] = [];
  for (let b = 0; b < barsCount; b++) {
    const atoms =
      mod.courseType === 'rhythmic'
        ? buildRhythmicBarAtoms(mod.id, timeSignature, b, barsCount, rng)
        : buildMelodicBarAtoms(mod.id, timeSignature, b, barsCount, rng);
    barsAtoms.push(atoms);
  }

  // Count total sounded onset events so final note resolves on tonic cleanly
  let totalSoundedIndices = 0;
  for (const bar of barsAtoms) {
    for (const atom of bar) {
      if (!atom.isRest && !atom.isTiedContinuation) {
        totalSoundedIndices += 1;
      }
    }
  }

  const events: ExpectedBeatEvent[] = [];
  const barTexStrings: string[] = [];

  let cumulativeTick = 0;
  let prevMidi = tonic;
  let soundedCounter = 0;
  let globalIndex = 0;

  for (let b = 0; b < barsAtoms.length; b++) {
    const barAtoms = barsAtoms[b];
    const barStartTick = cumulativeTick;
    let prevDuration: SolfeggioFigureDuration | null = null;
    const atomTexParts: string[] = [];

    for (const atom of barAtoms) {
      const durTicks = atomTicks(atom);
      const startTick = cumulativeTick;
      const isTiedContinuation = Boolean(atom.isTiedContinuation);
      const requiresOnset = !atom.isRest && !isTiedContinuation;

      let midi: number | null = null;
      if (!atom.isRest) {
        if (mod.courseType === 'rhythmic') {
          midi = 71; // Neutral middle line B4
        } else if (isTiedContinuation) {
          midi = prevMidi;
        } else {
          midi = chooseNextMelodicMidi(
            mod.id,
            pitchPool,
            prevMidi,
            soundedCounter,
            totalSoundedIndices,
            tonic,
            rng,
            featuredAccidentalMidi,
          );
          prevMidi = midi;
          soundedCounter += 1;
        }
      }

      const expectedMs = ticksToMs(startTick);
      const durationMs = ticksToMs(durTicks);
      const beatInBar = 1 + (startTick - barStartTick) / TICKS_PER_QUARTER;

      const spelling = midi !== null ? getPitchSpelling(midi) : null;
      const noteLabel = atom.isRest
        ? 'Pausa'
        : mod.courseType === 'rhythmic'
          ? isTiedContinuation
            ? 'Legatura'
            : 'Colpo'
          : (spelling?.italian ?? 'Nota');

      events.push({
        index: globalIndex,
        barIndex: b,
        beatInBar: Number(beatInBar.toFixed(2)),
        startTick,
        durationTicks: durTicks,
        expectedMs,
        endMs: expectedMs + durationMs,
        durationMs,
        figureDuration: atom.figureDuration,
        dots: atom.dots,
        tupletNumerator: atom.tupletNumerator,
        tupletDenominator: atom.tupletDenominator,
        isRest: atom.isRest,
        isTiedContinuation,
        requiresOnset,
        expectedMidi: midi,
        alphaTexPitch: spelling?.alphaTex ?? null,
        noteLabel,
      });

      atomTexParts.push(formatAlphaTexAtom(atom, midi, prevDuration));
      prevDuration = atom.figureDuration;
      cumulativeTick += durTicks;
      globalIndex += 1;
    }

    barTexStrings.push(atomTexParts.join(' '));
  }

  const clefDirective = mod.courseType === 'rhythmic' ? '\\clef N' : '\\clef G2';
  // Explicit \instrument piano sets alphaTab displayTranspositionPitch=0 so C4 renders as middle C (not guitar C5)
  const instrumentDirective = mod.courseType === 'melodic' ? ' \\instrument piano' : '';
  const header = `\\tempo ${bpm} . \\staff{score} ${clefDirective} \\ts ${timeSignature.numerator} ${timeSignature.denominator} \\tuning piano${instrumentDirective}`;
  const alphaTex = `${header} ${barTexStrings.join(' | ')} |`;

  const preCountBeats = isCompound ? 6 : timeSignature.numerator;
  const preCountBeatMs = isCompound ? msPerQuarter * 0.5 : msPerQuarter;
  const firstOnset = events.find((e) => e.requiresOnset && e.expectedMidi !== null);

  return {
    id: `solf_${mod.id}_${baseSeed}_${bpm}`,
    moduleId: mod.id,
    courseType: mod.courseType,
    seed: baseSeed,
    bpm,
    barsCount,
    timeSignature,
    totalTicks: cumulativeTick,
    totalDurationMs: ticksToMs(cumulativeTick),
    preCountBeats,
    preCountBeatMs,
    tonicMidi: mod.courseType === 'melodic' ? tonic : null,
    firstNoteMidi: mod.courseType === 'melodic' ? (firstOnset?.expectedMidi ?? tonic) : null,
    alphaTex,
    events,
    soundedEventsCount: events.filter((e) => e.requiresOnset).length,
  };
}

/**
 * Deterministically builds both a valid AlphaTex score string and the canonical
 * ExpectedBeatEvent[] millisecond timeline while enforcing strict level-authentic criteria
 * so higher modules never collapse into lower-level exercises.
 */
export function generateSolfeggioExercise(params: GenerateSolfeggioParams): SolfeggioExercise {
  const mod = SOLFEGGIO_MODULE_MAP[params.moduleId] ?? SOLFEGGIO_MODULES[0];
  const seed = Math.abs(Math.floor(params.seed)) || 101;
  const bpm = Math.max(mod.minBpm, Math.min(mod.maxBpm, Math.round(params.bpm ?? mod.defaultBpm)));
  const barsCount = Math.max(2, Math.min(8, Math.round(params.barsCount ?? mod.defaultBars)));

  let fallback: SolfeggioExercise | null = null;
  for (let attempt = 0; attempt < 64; attempt++) {
    const candidate = buildSolfeggioCandidate(mod, seed, attempt, bpm, barsCount);
    if (!fallback) fallback = candidate;
    if (meetsModulePedagogicalCriteria(mod.id, candidate.events, candidate.timeSignature)) {
      return candidate;
    }
  }
  return fallback!;
}

// ── Deterministic Matching & Evaluation Engine ────────────────────────────────

const BASE_PERFECT_MS = 60;
const BASE_GOOD_MS = 125;
const BASE_MAX_WINDOW_MS = 195;

export function computeSolfeggioSeal(
  overallAccuracyPct: number,
  meanAbsDeltaMs: number,
  attempts: number,
): MasterySeal {
  if (attempts <= 0 || overallAccuracyPct < 70) return 'none';
  if (overallAccuracyPct >= 90 && meanAbsDeltaMs <= 65) return 'gold';
  if (overallAccuracyPct >= 80 && meanAbsDeltaMs <= 95) return 'silver';
  return 'bronze';
}

const VOCAL_PERFECT_MS = 135;
const VOCAL_GOOD_MS = 245;
const VOCAL_PITCH_TOLERANCE_CENTS = 65;
const VOCAL_DRIFT_TOLERANCE_CENTS = 58;
const VOCAL_DRIFT_MAX_RAW_CENTS = 85;
const VOCAL_MAX_GLOBAL_BIAS_CENTS = 45;
const VOCAL_CLUSTER_RADIUS_CENTS = 68;

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : Math.round(sorted[mid]);
}

function pitchClassOf(midi: number): number {
  return ((Math.round(midi) % 12) + 12) % 12;
}

function frameMidiFloat(f: CapturedPitchFrame): number {
  if (Number.isFinite(f.frequencyHz) && f.frequencyHz > 20) {
    return 69 + 12 * Math.log2(f.frequencyHz / 440);
  }
  const cents = Number.isFinite(f.centsOff) ? f.centsOff : 0;
  return f.midi + cents / 100;
}

/** Signed distance in cents from expectedMidi (wrapped into (-600, +600] when octave-equivalent). */
function signedCentsDistance(
  sungMidiFloat: number,
  expectedMidi: number,
  allowOctaveEquivalent: boolean,
): number {
  let diffSemis = sungMidiFloat - expectedMidi;
  if (allowOctaveEquivalent) {
    diffSemis = ((((diffSemis + 6) % 12) + 12) % 12) - 6;
  }
  return diffSemis * 100;
}

interface WeightedVocalFrame extends CapturedPitchFrame {
  adjustedMs: number;
  midiFloat: number;
  weight: number;
}

interface VocalPitchCluster {
  centerMidiFloat: number;
  frames: WeightedVocalFrame[];
  totalWeight: number;
}

function computeClusterFromCenter(
  frames: WeightedVocalFrame[],
  seedMidiFloat: number,
  allowOctaveEquivalent: boolean,
  radiusCents: number,
): VocalPitchCluster {
  const members: WeightedVocalFrame[] = [];
  let weightSum = 0;
  let offsetWeightedSum = 0;
  let octaveWeightedSum = 0;

  for (const f of frames) {
    const distCents = signedCentsDistance(f.midiFloat, seedMidiFloat, allowOctaveEquivalent);
    if (Math.abs(distCents) <= radiusCents) {
      members.push(f);
      weightSum += f.weight;
      offsetWeightedSum += distCents * f.weight;
      // Track actual sung octave cleanly around the seed
      const octaveShift = allowOctaveEquivalent
        ? Math.round((f.midiFloat - seedMidiFloat) / 12) * 12
        : 0;
      octaveWeightedSum += octaveShift * f.weight;
    }
  }

  if (weightSum <= 0 || members.length === 0) {
    return { centerMidiFloat: seedMidiFloat, frames: [], totalWeight: 0 };
  }

  const refinedOffsetSemis = offsetWeightedSum / weightSum / 100;
  const meanOctaveShift = allowOctaveEquivalent
    ? Math.round(octaveWeightedSum / weightSum / 12) * 12
    : 0;

  return {
    centerMidiFloat: seedMidiFloat + refinedOffsetSemis + meanOctaveShift,
    frames: members,
    totalWeight: weightSum,
  };
}

function findDominantVocalCluster(
  frames: WeightedVocalFrame[],
  expectedMidi: number | null,
  prevExpectedMidi: number | null,
  nextExpectedMidi: number | null,
  allowOctaveEquivalent: boolean,
  durMs: number,
): VocalPitchCluster {
  let bestCluster: VocalPitchCluster = {
    centerMidiFloat: frames[0].midiFloat,
    frames: [frames[0]],
    totalWeight: frames[0].weight,
  };
  const totalWindowWeight = frames.reduce((acc, f) => acc + f.weight, 0);

  for (const seed of frames) {
    const cand = computeClusterFromCenter(
      frames,
      seed.midiFloat,
      allowOctaveEquivalent,
      VOCAL_CLUSTER_RADIUS_CENTS,
    );
    if (cand.totalWeight > bestCluster.totalWeight) {
      bestCluster = cand;
    }
  }

  // Legato transition / carry-over guard:
  // If the heaviest cluster is merely a carry-over from the previous note (or early glide to the next)
  // while the singer clearly settled onto the expected note for a meaningful portion of the window,
  // credit the target pitch cluster so timing reflects the transition instead of a false wrong-pitch.
  if (expectedMidi !== null && totalWindowWeight > 0) {
    const bestDistToTarget = Math.abs(
      signedCentsDistance(bestCluster.centerMidiFloat, expectedMidi, allowOctaveEquivalent),
    );
    if (bestDistToTarget > VOCAL_PITCH_TOLERANCE_CENTS) {
      const isPrevCarryOver =
        prevExpectedMidi !== null &&
        Math.abs(signedCentsDistance(prevExpectedMidi, expectedMidi, allowOctaveEquivalent)) >= 80 &&
        Math.abs(signedCentsDistance(bestCluster.centerMidiFloat, prevExpectedMidi, allowOctaveEquivalent)) <= 75;
      const isNextAnticipation =
        nextExpectedMidi !== null &&
        Math.abs(signedCentsDistance(nextExpectedMidi, expectedMidi, allowOctaveEquivalent)) >= 80 &&
        Math.abs(signedCentsDistance(bestCluster.centerMidiFloat, nextExpectedMidi, allowOctaveEquivalent)) <= 75;

      if (isPrevCarryOver || isNextAnticipation) {
        const targetCluster = computeClusterFromCenter(
          frames,
          expectedMidi,
          allowOctaveEquivalent,
          VOCAL_CLUSTER_RADIUS_CENTS,
        );
        const minTargetFrames = durMs <= 450 ? 1 : 2;
        if (
          targetCluster.frames.length >= minTargetFrames &&
          targetCluster.totalWeight >= totalWindowWeight * 0.35
        ) {
          return targetCluster;
        }
      }
    }
  }

  return bestCluster;
}

/**
 * Continuous two-pass pitch-contour evaluator for sung / acoustic melodic solfeggio via microphone.
 * Evaluates sustained vowel intonation using continuous cent clustering (immune to semitone-boundary
 * vibrato splitting, consonants, portamento glides, metronome transients, repeated notes, octave
 * shifts, and slight a-cappella global pitch-center drift).
 */
function evaluateVocalMelodicPerformance(
  exercise: SolfeggioExercise,
  capturedEvents: CapturedPerformanceEvent[],
  pitchFrames: CapturedPitchFrame[],
  options: {
    inputMode: SolfeggioInputMode;
    allowOctaveEquivalent: boolean;
    latencyOffsetMs: number;
  },
): SolfeggioEvaluationResult {
  const { allowOctaveEquivalent, latencyOffsetMs } = options;

  const adjustedFrames: WeightedVocalFrame[] = pitchFrames
    .filter((f) => Number.isFinite(f.timestampMs) && Number.isFinite(f.midi))
    .map((f) => ({
      ...f,
      adjustedMs: f.timestampMs - latencyOffsetMs,
      midiFloat: frameMidiFloat(f),
      weight: f.clarity * Math.max(0.25, Math.min(1.0, f.rms * 16)),
    }))
    .filter((f) => f.adjustedMs >= -300 && f.adjustedMs <= exercise.totalDurationMs + 380)
    .sort((a, b) => a.adjustedMs - b.adjustedMs);

  const adjustedOnsets = capturedEvents
    .filter((c) => Number.isFinite(c.timestampMs))
    .map((c) => ({
      ...c,
      adjustedMs: c.timestampMs - latencyOffsetMs,
    }))
    .sort((a, b) => a.adjustedMs - b.adjustedMs);

  const onsetExpected = exercise.events.filter((e) => e.requiresOnset);

  // Precompute next sounded expected MIDI for each event (for legato anticipation guard)
  const nextSoundedMidiByIndex = new Map<number, number | null>();
  let upcomingMidi: number | null = null;
  for (let i = exercise.events.length - 1; i >= 0; i--) {
    const ev = exercise.events[i];
    nextSoundedMidiByIndex.set(ev.index, upcomingMidi);
    if (ev.requiresOnset && ev.expectedMidi !== null) {
      upcomingMidi = ev.expectedMidi;
    } else if (ev.isRest) {
      upcomingMidi = null;
    }
  }

  // Pass 1: Extract sustained continuous pitch cluster per sounded note
  interface SoundedPass1 {
    event: ExpectedBeatEvent;
    prevSoundedExpectedMidi: number | null;
    prevWasRest: boolean;
    cluster: VocalPitchCluster | null;
    rawErrorCents: number | null;
    wrappedErrorCents: number | null;
  }

  const pass1ByIndex = new Map<number, SoundedPass1>();
  const nearErrorsForGlobalBias: number[] = [];
  let soundedWithFramesCount = 0;

  let prevSoundedExpectedMidi: number | null = null;
  let prevWasRest = true;

  for (const ev of exercise.events) {
    if (ev.isRest) {
      prevWasRest = true;
      continue;
    }
    if (ev.isTiedContinuation) {
      continue;
    }

    const dur = ev.durationMs;
    const coreLeadIn = Math.min(130, Math.round(dur * 0.2));
    const coreTailTrim = Math.min(70, Math.round(dur * 0.12));
    const coreStart = ev.expectedMs + coreLeadIn;
    const coreEnd = Math.max(coreStart + 80, ev.endMs - coreTailTrim);

    let noteFrames = adjustedFrames.filter(
      (f) => f.adjustedMs >= coreStart && f.adjustedMs <= coreEnd,
    );
    if (noteFrames.length < 2) {
      noteFrames = adjustedFrames.filter(
        (f) => f.adjustedMs >= ev.expectedMs - 90 && f.adjustedMs <= ev.endMs + 90,
      );
    }

    const hasSingleClearFrame = noteFrames.length === 1 && noteFrames[0].clarity >= 0.68;
    const minRequiredFrames = hasSingleClearFrame ? 1 : 2;

    if (noteFrames.length < minRequiredFrames) {
      pass1ByIndex.set(ev.index, {
        event: ev,
        prevSoundedExpectedMidi,
        prevWasRest,
        cluster: null,
        rawErrorCents: null,
        wrappedErrorCents: null,
      });
    } else {
      const nextMidi = nextSoundedMidiByIndex.get(ev.index) ?? null;
      const cluster = findDominantVocalCluster(
        noteFrames,
        ev.expectedMidi,
        prevWasRest ? null : prevSoundedExpectedMidi,
        nextMidi,
        allowOctaveEquivalent,
        dur,
      );
      const rawErrorCents =
        ev.expectedMidi !== null
          ? signedCentsDistance(cluster.centerMidiFloat, ev.expectedMidi, allowOctaveEquivalent)
          : 0;
      const wrappedErrorCents =
        ev.expectedMidi !== null
          ? signedCentsDistance(cluster.centerMidiFloat, ev.expectedMidi, true)
          : 0;

      soundedWithFramesCount += 1;
      if (Math.abs(rawErrorCents) <= VOCAL_DRIFT_MAX_RAW_CENTS) {
        nearErrorsForGlobalBias.push(rawErrorCents);
      }

      pass1ByIndex.set(ev.index, {
        event: ev,
        prevSoundedExpectedMidi,
        prevWasRest,
        cluster,
        rawErrorCents,
        wrappedErrorCents,
      });
    }

    prevSoundedExpectedMidi = ev.expectedMidi;
    prevWasRest = false;
  }

  // Estimate singer's global a-cappella tuning center (capped at ±45 cents so semitone errors never pass)
  let globalTuningBiasCents = 0;
  const minNearForBias = Math.min(3, Math.max(1, soundedWithFramesCount));
  if (
    soundedWithFramesCount > 0 &&
    nearErrorsForGlobalBias.length >= minNearForBias &&
    nearErrorsForGlobalBias.length >= soundedWithFramesCount * 0.5
  ) {
    globalTuningBiasCents = Math.max(
      -VOCAL_MAX_GLOBAL_BIAS_CENTS,
      Math.min(VOCAL_MAX_GLOBAL_BIAS_CENTS, computeMedian(nearErrorsForGlobalBias)),
    );
  }

  // Pass 2: Grade timing & intonation with continuous tolerance and global tuning-center adaptation
  const beatResults: EvaluatedBeatResult[] = [];
  let perfectCount = 0;
  let goodCount = 0;
  let earlyCount = 0;
  let lateCount = 0;
  let missedCount = 0;
  let wrongPitchCount = 0;
  let octaveMismatchCount = 0;
  let extraOnRestCount = 0;
  let matchedCount = 0;
  let timingScoreSum = 0;
  let pitchCorrectCount = 0;
  const matchedAbsDeltas: number[] = [];
  const matchedSignedDeltas: number[] = [];

  for (const ev of exercise.events) {
    if (ev.isRest) {
      const restCoreStart = ev.expectedMs + 145;
      const restCoreEnd = ev.endMs - 90;
      const voicedInRest =
        restCoreEnd > restCoreStart
          ? adjustedFrames.filter(
              (f) =>
                f.adjustedMs >= restCoreStart &&
                f.adjustedMs <= restCoreEnd &&
                f.clarity >= 0.78,
            )
          : [];
      const hasSingingInRest = voicedInRest.length >= 8;
      if (hasSingingInRest) {
        extraOnRestCount += 1;
      }
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: false,
        isRest: true,
        isTiedContinuation: false,
        expectedMs: ev.expectedMs,
        expectedMidi: null,
        expectedLabel: 'Pausa',
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: hasSingingInRest ? 'extra-on-rest' : 'rest-ok',
        feedbackLabel: hasSingingInRest ? 'Voce su pausa' : 'Pausa rispettata',
        timingScore: hasSingingInRest ? 0 : 100,
        pitchCorrect: !hasSingingInRest,
      });
      continue;
    }

    if (ev.isTiedContinuation) {
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: false,
        isRest: false,
        isTiedContinuation: true,
        expectedMs: ev.expectedMs,
        expectedMidi: ev.expectedMidi,
        expectedLabel: ev.noteLabel,
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: 'tie-hold',
        feedbackLabel: 'Tenuta su legatura',
        timingScore: 100,
        pitchCorrect: true,
      });
      continue;
    }

    const p1 = pass1ByIndex.get(ev.index);
    if (!p1 || !p1.cluster) {
      missedCount += 1;
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: true,
        isRest: false,
        isTiedContinuation: false,
        expectedMs: ev.expectedMs,
        expectedMidi: ev.expectedMidi,
        expectedLabel: ev.noteLabel,
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: 'missed',
        feedbackLabel: 'Mancata',
        timingScore: 0,
        pitchCorrect: false,
      });
      continue;
    }

    const { cluster } = p1;
    const expectedMidi = ev.expectedMidi;
    const rawErrorCents = p1.rawErrorCents ?? 0;
    const wrappedErrorCents = p1.wrappedErrorCents ?? 0;
    const adjustedErrorCents = rawErrorCents - globalTuningBiasCents;

    const directPitchOk = Math.abs(rawErrorCents) <= VOCAL_PITCH_TOLERANCE_CENTS;
    const driftAdaptedPitchOk =
      Math.abs(globalTuningBiasCents) >= 10 &&
      Math.abs(rawErrorCents) <= VOCAL_DRIFT_MAX_RAW_CENTS &&
      Math.abs(adjustedErrorCents) <= VOCAL_DRIFT_TOLERANCE_CENTS;

    const pitchCorrect = expectedMidi === null ? true : directPitchOk || driftAdaptedPitchOk;
    const isOctaveOnlyMismatch =
      expectedMidi !== null &&
      !allowOctaveEquivalent &&
      !pitchCorrect &&
      Math.abs(wrappedErrorCents) <= VOCAL_PITCH_TOLERANCE_CENTS &&
      Math.abs(rawErrorCents) >= 600;

    if (isOctaveOnlyMismatch) {
      octaveMismatchCount += 1;
    }

    // Compute clean display MIDI: when pitch is accepted, display the matched pitch class in the
    // singer's sung octave so a +53c note isn't confusingly labeled as the neighboring semitone.
    const dominantMidi =
      pitchCorrect && expectedMidi !== null
        ? allowOctaveEquivalent
          ? expectedMidi + Math.round((cluster.centerMidiFloat - expectedMidi) / 12) * 12
          : expectedMidi
        : Math.round(cluster.centerMidiFloat);
    const displayCentsOff =
      expectedMidi !== null && pitchCorrect
        ? Math.round(rawErrorCents)
        : Math.round((cluster.centerMidiFloat - Math.round(cluster.centerMidiFloat)) * 100);

    // Estimate vocal attack / entry timing around ev.expectedMs
    const dur = ev.durationMs;
    const coreLeadIn = Math.min(130, Math.round(dur * 0.2));
    const coreTailTrim = Math.min(70, Math.round(dur * 0.12));
    const coreEnd = Math.max(ev.expectedMs + coreLeadIn + 80, ev.endMs - coreTailTrim);
    const isRepeatedPitch =
      !p1.prevWasRest &&
      p1.prevSoundedExpectedMidi !== null &&
      expectedMidi !== null &&
      pitchClassOf(p1.prevSoundedExpectedMidi) === pitchClassOf(expectedMidi);

    const entryLeadMs = Math.min(190, Math.round(dur * 0.42));
    const entryWindowStart = ev.expectedMs - entryLeadMs;
    const entryWindowEnd = Math.min(ev.endMs, ev.expectedMs + Math.max(280, Math.round(dur * 0.58)));
    const isInWinningCluster = (f: WeightedVocalFrame): boolean =>
      Math.abs(
        signedCentsDistance(f.midiFloat, cluster.centerMidiFloat, allowOctaveEquivalent),
      ) <= 75;

    let detectedEntryMs: number | null = null;

    if (isRepeatedPitch) {
      const nearestOnset = adjustedOnsets
        .filter((o) => o.adjustedMs >= entryWindowStart && o.adjustedMs <= entryWindowEnd)
        .sort((a, b) => Math.abs(a.adjustedMs - ev.expectedMs) - Math.abs(b.adjustedMs - ev.expectedMs))[0];
      if (nearestOnset) {
        detectedEntryMs = nearestOnset.adjustedMs;
      } else {
        const localFrames = adjustedFrames.filter(
          (f) => f.adjustedMs >= entryWindowStart && f.adjustedMs <= entryWindowEnd,
        );
        for (let i = 1; i < localFrames.length; i++) {
          if (localFrames[i].adjustedMs - localFrames[i - 1].adjustedMs >= 32) {
            detectedEntryMs = localFrames[i].adjustedMs;
            break;
          }
        }
        if (detectedEntryMs === null && localFrames.length >= 4) {
          let minRms = Infinity;
          let minIdx = -1;
          for (let i = 1; i < localFrames.length - 1; i++) {
            if (localFrames[i].rms < minRms) {
              minRms = localFrames[i].rms;
              minIdx = i;
            }
          }
          const peakRms = Math.max(...localFrames.map((f) => f.rms));
          if (minIdx > 0 && minRms < peakRms * 0.78) {
            detectedEntryMs = localFrames[minIdx + 1].adjustedMs;
          }
        }
        if (detectedEntryMs === null) {
          detectedEntryMs = ev.expectedMs;
        }
      }
    } else {
      const searchFrames = adjustedFrames.filter(
        (f) => f.adjustedMs >= entryWindowStart && f.adjustedMs <= entryWindowEnd,
      );
      for (let i = 0; i < searchFrames.length; i++) {
        const f = searchFrames[i];
        if (!isInWinningCluster(f)) continue;
        if (i === 0) {
          const earlierSame = adjustedFrames.some(
            (e) =>
              e.adjustedMs >= ev.expectedMs - 340 &&
              e.adjustedMs < entryWindowStart &&
              isInWinningCluster(e),
          );
          if (!earlierSame || ev.index === 0 || p1.prevWasRest) {
            detectedEntryMs = f.adjustedMs;
            break;
          }
        } else {
          const prevF = searchFrames[i - 1];
          const gapMs = f.adjustedMs - prevF.adjustedMs;
          if (gapMs >= 45 || !isInWinningCluster(prevF)) {
            detectedEntryMs = f.adjustedMs;
            break;
          }
        }
      }
      if (detectedEntryMs === null) {
        const earliestInNote = adjustedFrames.find(
          (f) =>
            f.adjustedMs >= entryWindowStart &&
            f.adjustedMs <= coreEnd &&
            isInWinningCluster(f),
        );
        detectedEntryMs = earliestInNote ? earliestInNote.adjustedMs : cluster.frames[0].adjustedMs;
      }

      // Credit preceding consonant attack ("Fa", "Sol", "Si", "Re") up to 130ms before vowel onset
      // when it lands closer to the beat than the stabilized vowel frame.
      if (detectedEntryMs > ev.expectedMs + 25) {
        const vowelEntryMs = detectedEntryMs;
        const consonantOnset = adjustedOnsets
          .filter(
            (o) =>
              o.adjustedMs >= Math.max(entryWindowStart, vowelEntryMs - 130) &&
              o.adjustedMs < vowelEntryMs,
          )
          .sort((a, b) => Math.abs(a.adjustedMs - ev.expectedMs) - Math.abs(b.adjustedMs - ev.expectedMs))[0];
        if (
          consonantOnset &&
          Math.abs(consonantOnset.adjustedMs - ev.expectedMs) < Math.abs(vowelEntryMs - ev.expectedMs)
        ) {
          detectedEntryMs = consonantOnset.adjustedMs;
        }
      }
    }

    const deltaMs = Math.round(detectedEntryMs - ev.expectedMs);
    const absDelta = Math.abs(deltaMs);
    matchedCount += 1;
    matchedAbsDeltas.push(absDelta);
    matchedSignedDeltas.push(deltaMs);

    let timingStatus: BeatEvaluationStatus;
    let timingScore: number;
    if (absDelta <= VOCAL_PERFECT_MS) {
      timingStatus = 'perfect';
      timingScore = 100;
      perfectCount += 1;
    } else if (absDelta <= VOCAL_GOOD_MS) {
      timingStatus = 'good';
      timingScore = 84;
      goodCount += 1;
    } else if (deltaMs < 0) {
      timingStatus = 'early';
      timingScore = 56;
      earlyCount += 1;
    } else {
      timingStatus = 'late';
      timingScore = 56;
      lateCount += 1;
    }

    if (pitchCorrect) {
      pitchCorrectCount += 1;
    } else {
      wrongPitchCount += 1;
    }

    const finalStatus: BeatEvaluationStatus = pitchCorrect ? timingStatus : 'wrong-pitch';
    const deltaSign = deltaMs >= 0 ? `+${deltaMs}ms` : `${deltaMs}ms`;
    const detectedLabel = midiToItalianLabel(dominantMidi);
    const octaveNoteSuffix =
      expectedMidi !== null && dominantMidi !== expectedMidi ? `${detectedLabel} · ` : '';

    let feedbackLabel: string;
    if (isOctaveOnlyMismatch) {
      feedbackLabel = `Ottava diversa: ${detectedLabel} (attesa ${ev.noteLabel})`;
    } else if (!pitchCorrect) {
      feedbackLabel = `Intonazione ${detectedLabel} (attesa ${ev.noteLabel}) · ${deltaSign}`;
    } else if (timingStatus === 'perfect') {
      feedbackLabel = `Perfetto (${octaveNoteSuffix}${deltaSign})`;
    } else if (timingStatus === 'good') {
      feedbackLabel = `A tempo (${octaveNoteSuffix}${deltaSign})`;
    } else if (timingStatus === 'early') {
      feedbackLabel = `Anticipo (${octaveNoteSuffix}${deltaSign})`;
    } else {
      feedbackLabel = `Ritardo (${octaveNoteSuffix}${deltaSign})`;
    }

    timingScoreSum += timingScore;

    beatResults.push({
      expectedIndex: ev.index,
      barIndex: ev.barIndex,
      requiresOnset: true,
      isRest: false,
      isTiedContinuation: false,
      expectedMs: ev.expectedMs,
      expectedMidi: ev.expectedMidi,
      expectedLabel: ev.noteLabel,
      matchedTimestampMs: Math.round(detectedEntryMs),
      deltaMs,
      detectedMidi: dominantMidi,
      detectedLabel,
      centsOff: displayCentsOff,
      status: finalStatus,
      feedbackLabel,
      timingScore,
      pitchCorrect,
    });
  }

  const soundedCount = Math.max(1, onsetExpected.length);
  const rawTimingPct = Math.round(timingScoreSum / soundedCount);
  const extraPenalty = extraOnRestCount * 6;
  const timingAccuracyPct = Math.max(0, Math.min(100, rawTimingPct - extraPenalty));
  const pitchAccuracyPct = Math.max(0, Math.min(100, Math.round((pitchCorrectCount / soundedCount) * 100)));
  const overallAccuracyPct = Math.round(timingAccuracyPct * 0.4 + pitchAccuracyPct * 0.6);

  const meanAbsDeltaMs =
    matchedAbsDeltas.length > 0
      ? Math.round(matchedAbsDeltas.reduce((acc, v) => acc + v, 0) / matchedAbsDeltas.length)
      : 0;

  const meanSignedDeltaMs =
    matchedSignedDeltas.length > 0
      ? Math.round(
          matchedSignedDeltas.reduce((acc, v) => acc + v, 0) / matchedSignedDeltas.length,
        )
      : 0;

  const deltaStdDevMs =
    matchedSignedDeltas.length > 1
      ? Math.round(
          Math.sqrt(
            matchedSignedDeltas.reduce(
              (acc, v) => acc + (v - meanSignedDeltaMs) ** 2,
              0,
            ) / matchedSignedDeltas.length,
          ),
        )
      : 0;

  const earnedSeal = computeSolfeggioSeal(overallAccuracyPct, meanAbsDeltaMs, 1);

  const tempoFactor = 0.85 + (exercise.bpm - 50) / 160;
  const baseXp =
    overallAccuracyPct < 40
      ? Math.max(10, Math.round(soundedCount * 1.5))
      : Math.max(
          20,
          Math.round(soundedCount * 9 * (overallAccuracyPct / 100) * tempoFactor * 1.2),
        );

  const qualifiesForStreak = soundedCount >= 5 && overallAccuracyPct >= 70;

  return {
    exerciseId: exercise.id,
    moduleId: exercise.moduleId,
    courseType: exercise.courseType,
    bpm: exercise.bpm,
    inputMode: options.inputMode,
    allowOctaveEquivalent,
    latencyOffsetMs,
    soundedCount,
    matchedCount,
    perfectCount,
    goodCount,
    earlyCount,
    lateCount,
    missedCount,
    wrongPitchCount,
    octaveMismatchCount,
    extraOnRestCount,
    unmatchedExtraHits: 0,
    timingAccuracyPct,
    pitchAccuracyPct,
    overallAccuracyPct,
    meanAbsDeltaMs,
    meanSignedDeltaMs,
    deltaStdDevMs,
    earnedSeal,
    baseXp,
    qualifiesForStreak,
    beatResults,
  };
}

/**
 * Automatically finds the best constant hardware/Bluetooth latency offset for a vocal
 * melodic recording. Because a constant shift cannot fix out-of-tune singing or erratic
 * rhythm, it strictly compensates real device round-trip audio latency on the very first try.
 */
export function findBestVocalLatencyEvaluation(
  exercise: SolfeggioExercise,
  capturedEvents: CapturedPerformanceEvent[],
  pitchFrames: CapturedPitchFrame[],
  options: {
    inputMode: SolfeggioInputMode;
    allowOctaveEquivalent?: boolean;
    currentOffsetMs: number;
  },
): { evaluation: SolfeggioEvaluationResult; adoptedOffsetMs: number | null } {
  const allowOctaveEquivalent = options.allowOctaveEquivalent ?? true;
  const baseOffset = Math.max(-150, Math.min(280, Math.round(options.currentOffsetMs)));
  const baseEval = evaluateSolfeggioPerformance(exercise, capturedEvents, {
    inputMode: options.inputMode,
    allowOctaveEquivalent,
    latencyOffsetMs: baseOffset,
    pitchFrames,
  });

  if (
    exercise.courseType !== 'melodic' ||
    options.inputMode !== 'mic' ||
    pitchFrames.length < 6 ||
    (baseEval.overallAccuracyPct >= 96 && baseEval.pitchAccuracyPct === 100)
  ) {
    return { evaluation: baseEval, adoptedOffsetMs: null };
  }

  const candidateOffsets = Array.from(
    new Set(
      [
        baseOffset,
        -60,
        0,
        50,
        100,
        150,
        200,
        250,
        280,
        Math.max(-150, Math.min(280, baseOffset + baseEval.meanSignedDeltaMs)),
      ].map((v) => Math.max(-150, Math.min(280, Math.round(v)))),
    ),
  );

  let bestEval = baseEval;
  let bestOffset = baseOffset;

  for (const offset of candidateOffsets) {
    if (offset === baseOffset) continue;
    const cand = evaluateSolfeggioPerformance(exercise, capturedEvents, {
      inputMode: options.inputMode,
      allowOctaveEquivalent,
      latencyOffsetMs: offset,
      pitchFrames,
    });
    const betterOverall = cand.overallAccuracyPct > bestEval.overallAccuracyPct;
    const tiedOverallBetterPitch =
      cand.overallAccuracyPct === bestEval.overallAccuracyPct &&
      cand.pitchAccuracyPct > bestEval.pitchAccuracyPct;
    const tiedBothLowerDelta =
      cand.overallAccuracyPct === bestEval.overallAccuracyPct &&
      cand.pitchAccuracyPct === bestEval.pitchAccuracyPct &&
      cand.meanAbsDeltaMs + 10 < bestEval.meanAbsDeltaMs;

    if (betterOverall || tiedOverallBetterPitch || tiedBothLowerDelta) {
      bestEval = cand;
      bestOffset = offset;
    }
  }

  // Refine finely around winning offset (±25ms) for tight hardware sync
  if (bestOffset !== baseOffset) {
    for (const fineDelta of [-25, 25]) {
      const fineOffset = Math.max(-150, Math.min(280, bestOffset + fineDelta));
      const cand = evaluateSolfeggioPerformance(exercise, capturedEvents, {
        inputMode: options.inputMode,
        allowOctaveEquivalent,
        latencyOffsetMs: fineOffset,
        pitchFrames,
      });
      if (
        cand.overallAccuracyPct > bestEval.overallAccuracyPct ||
        (cand.overallAccuracyPct === bestEval.overallAccuracyPct &&
          cand.meanAbsDeltaMs + 5 < bestEval.meanAbsDeltaMs)
      ) {
        bestEval = cand;
        bestOffset = fineOffset;
      }
    }
  }

  const significantImprovement =
    bestEval.pitchAccuracyPct >= 55 &&
    (bestEval.overallAccuracyPct >= baseEval.overallAccuracyPct + 5 ||
      (bestEval.pitchAccuracyPct >= baseEval.pitchAccuracyPct + 8 &&
        bestEval.overallAccuracyPct >= baseEval.overallAccuracyPct));

  if (significantImprovement && Math.abs(bestOffset - baseOffset) >= 20) {
    return { evaluation: bestEval, adoptedOffsetMs: bestOffset };
  }

  return { evaluation: baseEval, adoptedOffsetMs: null };
}

export function evaluateSolfeggioPerformance(
  exercise: SolfeggioExercise,
  capturedEvents: CapturedPerformanceEvent[],
  options: {
    inputMode: SolfeggioInputMode;
    allowOctaveEquivalent?: boolean;
    latencyOffsetMs?: number;
    pitchFrames?: CapturedPitchFrame[];
  },
): SolfeggioEvaluationResult {
  const allowOctaveEquivalent = options.allowOctaveEquivalent ?? true;
  const latencyOffsetMs = Number.isFinite(options.latencyOffsetMs)
    ? Math.max(-280, Math.min(320, Number(options.latencyOffsetMs)))
    : 0;

  // Use continuous pitch-contour evaluation for sung / acoustic melodic solfeggio via microphone
  if (
    exercise.courseType === 'melodic' &&
    options.inputMode === 'mic' &&
    options.pitchFrames &&
    options.pitchFrames.length > 0
  ) {
    return evaluateVocalMelodicPerformance(exercise, capturedEvents, options.pitchFrames, {
      inputMode: options.inputMode,
      allowOctaveEquivalent,
      latencyOffsetMs,
    });
  }

  // Normalize captured timestamps using calibrated latency offset
  const adjustedCaptured = capturedEvents
    .filter((c) => Number.isFinite(c.timestampMs))
    .map((c) => ({
      ...c,
      adjustedMs: c.timestampMs - latencyOffsetMs,
    }))
    .sort((a, b) => a.adjustedMs - b.adjustedMs);

  const onsetExpected = exercise.events.filter((e) => e.requiresOnset);

  // Build candidate (expectedIndex, capturedIndex, absDelta) pairs within max matching window
  interface MatchCandidate {
    expectedArrayIdx: number;
    capturedIdx: number;
    absDelta: number;
    deltaMs: number;
  }

  const candidates: MatchCandidate[] = [];
  for (let ei = 0; ei < onsetExpected.length; ei++) {
    const exp = onsetExpected[ei];
    const prevGap = ei > 0 ? exp.expectedMs - onsetExpected[ei - 1].expectedMs : 1000;
    const nextGap =
      ei < onsetExpected.length - 1 ? onsetExpected[ei + 1].expectedMs - exp.expectedMs : 1000;
    const minNeighborGap = Math.min(prevGap, nextGap);
    const dynamicMaxWindow = Math.min(
      BASE_MAX_WINDOW_MS,
      Math.max(105, Math.round(minNeighborGap * 0.62)),
    );

    for (let ci = 0; ci < adjustedCaptured.length; ci++) {
      const cap = adjustedCaptured[ci];
      const deltaMs = Math.round(cap.adjustedMs - exp.expectedMs);
      const absDelta = Math.abs(deltaMs);
      if (absDelta <= dynamicMaxWindow) {
        candidates.push({
          expectedArrayIdx: ei,
          capturedIdx: ci,
          absDelta,
          deltaMs,
        });
      }
    }
  }

  // Sort strictly by smallest timing error so optimal 1-to-1 matching avoids stealing adjacent beats
  candidates.sort((a, b) => a.absDelta - b.absDelta);

  const matchedExpected = new Map<number, (typeof adjustedCaptured)[number] & { deltaMs: number }>();
  const usedCapturedIndices = new Set<number>();

  for (const cand of candidates) {
    const exp = onsetExpected[cand.expectedArrayIdx];
    if (matchedExpected.has(exp.index) || usedCapturedIndices.has(cand.capturedIdx)) {
      continue;
    }
    const cap = adjustedCaptured[cand.capturedIdx];
    matchedExpected.set(exp.index, { ...cap, deltaMs: cand.deltaMs });
    usedCapturedIndices.add(cand.capturedIdx);
  }

  // Identify extra hits falling inside rest intervals (or anywhere outside matched notes)
  const restHitCountsByEventIndex = new Map<number, number>();
  let extraOnRestCount = 0;
  let unmatchedExtraHits = 0;

  for (let ci = 0; ci < adjustedCaptured.length; ci++) {
    if (usedCapturedIndices.has(ci)) continue;
    const cap = adjustedCaptured[ci];
    if (cap.adjustedMs < -180 || cap.adjustedMs > exercise.totalDurationMs + 220) {
      continue;
    }

    const hitRest = exercise.events.find(
      (e) =>
        e.isRest &&
        cap.adjustedMs >= e.expectedMs + 45 &&
        cap.adjustedMs <= e.endMs - 35,
    );
    if (hitRest) {
      extraOnRestCount += 1;
      restHitCountsByEventIndex.set(
        hitRest.index,
        (restHitCountsByEventIndex.get(hitRest.index) ?? 0) + 1,
      );
    } else {
      unmatchedExtraHits += 1;
    }
  }

  const beatResults: EvaluatedBeatResult[] = [];
  let perfectCount = 0;
  let goodCount = 0;
  let earlyCount = 0;
  let lateCount = 0;
  let missedCount = 0;
  let wrongPitchCount = 0;
  let octaveMismatchCount = 0;
  let timingScoreSum = 0;
  let pitchCorrectCount = 0;
  const matchedAbsDeltas: number[] = [];
  const matchedSignedDeltas: number[] = [];

  for (const ev of exercise.events) {
    if (ev.isRest) {
      const restHits = restHitCountsByEventIndex.get(ev.index) ?? 0;
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: false,
        isRest: true,
        isTiedContinuation: false,
        expectedMs: ev.expectedMs,
        expectedMidi: null,
        expectedLabel: 'Pausa',
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: restHits > 0 ? 'extra-on-rest' : 'rest-ok',
        feedbackLabel: restHits > 0 ? `Colpo su pausa (${restHits})` : 'Pausa rispettata',
        timingScore: restHits > 0 ? 0 : 100,
        pitchCorrect: restHits === 0,
      });
      continue;
    }

    if (ev.isTiedContinuation) {
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: false,
        isRest: false,
        isTiedContinuation: true,
        expectedMs: ev.expectedMs,
        expectedMidi: ev.expectedMidi,
        expectedLabel: ev.noteLabel,
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: 'tie-hold',
        feedbackLabel: 'Tenuta su legatura',
        timingScore: 100,
        pitchCorrect: true,
      });
      continue;
    }

    const match = matchedExpected.get(ev.index);
    if (!match) {
      missedCount += 1;
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: true,
        isRest: false,
        isTiedContinuation: false,
        expectedMs: ev.expectedMs,
        expectedMidi: ev.expectedMidi,
        expectedLabel: ev.noteLabel,
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: 'missed',
        feedbackLabel: 'Mancata',
        timingScore: 0,
        pitchCorrect: false,
      });
      continue;
    }

    const absDelta = Math.abs(match.deltaMs);
    matchedAbsDeltas.push(absDelta);
    matchedSignedDeltas.push(match.deltaMs);

    let timingStatus: BeatEvaluationStatus;
    let timingScore: number;
    if (absDelta <= BASE_PERFECT_MS) {
      timingStatus = 'perfect';
      timingScore = 100;
      perfectCount += 1;
    } else if (absDelta <= BASE_GOOD_MS) {
      timingStatus = 'good';
      timingScore = 82;
      goodCount += 1;
    } else if (match.deltaMs < 0) {
      timingStatus = 'early';
      timingScore = 48;
      earlyCount += 1;
    } else {
      timingStatus = 'late';
      timingScore = 48;
      lateCount += 1;
    }

    // Melodic pitch check
    let pitchCorrect = true;
    let isOctaveOnlyMismatch = false;
    if (exercise.courseType === 'melodic' && ev.expectedMidi !== null) {
      if (match.detectedMidi === null || !Number.isFinite(match.detectedMidi)) {
        pitchCorrect = false;
      } else {
        const expectedPc = pitchClassOf(ev.expectedMidi);
        const detectedPc = pitchClassOf(match.detectedMidi);
        const isExactMidi = Math.round(match.detectedMidi) === ev.expectedMidi;
        const noteMatch = allowOctaveEquivalent ? expectedPc === detectedPc : isExactMidi;
        const centsOk =
          match.centsOff === null ||
          match.centsOff === undefined ||
          Math.abs(match.centsOff) <= 45;
        pitchCorrect = noteMatch && centsOk;
        isOctaveOnlyMismatch = !allowOctaveEquivalent && expectedPc === detectedPc && !isExactMidi && centsOk;
        if (isOctaveOnlyMismatch) {
          octaveMismatchCount += 1;
        }
      }
    }

    if (pitchCorrect) {
      pitchCorrectCount += 1;
    } else {
      wrongPitchCount += 1;
    }

    const finalStatus: BeatEvaluationStatus = pitchCorrect ? timingStatus : 'wrong-pitch';
    const deltaSign = match.deltaMs >= 0 ? `+${match.deltaMs}ms` : `${match.deltaMs}ms`;
    const detectedLabel =
      match.detectedMidi !== null ? midiToItalianLabel(match.detectedMidi) : null;

    let feedbackLabel: string;
    if (isOctaveOnlyMismatch && detectedLabel) {
      feedbackLabel = `Ottava diversa: ${detectedLabel} (attesa ${ev.noteLabel})`;
    } else if (!pitchCorrect) {
      feedbackLabel = detectedLabel
        ? `Intonazione ${detectedLabel} (attesa ${ev.noteLabel}) · ${deltaSign}`
        : `Altezza non rilevata (attesa ${ev.noteLabel})`;
    } else if (timingStatus === 'perfect') {
      feedbackLabel = `Perfetto (${deltaSign})`;
    } else if (timingStatus === 'good') {
      feedbackLabel = `A tempo (${deltaSign})`;
    } else if (timingStatus === 'early') {
      feedbackLabel = `Anticipo (${deltaSign})`;
    } else {
      feedbackLabel = `Ritardo (${deltaSign})`;
    }

    timingScoreSum += timingScore;
    beatResults.push({
      expectedIndex: ev.index,
      barIndex: ev.barIndex,
      requiresOnset: true,
      isRest: false,
      isTiedContinuation: false,
      expectedMs: ev.expectedMs,
      expectedMidi: ev.expectedMidi,
      expectedLabel: ev.noteLabel,
      matchedTimestampMs: Math.round(match.adjustedMs),
      deltaMs: match.deltaMs,
      detectedMidi: match.detectedMidi,
      detectedLabel,
      centsOff: match.centsOff ?? null,
      status: finalStatus,
      feedbackLabel,
      timingScore,
      pitchCorrect,
    });
  }

  const soundedCount = Math.max(1, onsetExpected.length);
  const rawTimingPct = Math.round(timingScoreSum / soundedCount);
  const extraPenalty = extraOnRestCount * 6 + Math.max(0, unmatchedExtraHits - 2) * 3;
  const timingAccuracyPct = Math.max(0, Math.min(100, rawTimingPct - extraPenalty));

  const pitchAccuracyPct =
    exercise.courseType === 'rhythmic'
      ? 100
      : Math.max(0, Math.min(100, Math.round((pitchCorrectCount / soundedCount) * 100)));

  const overallAccuracyPct =
    exercise.courseType === 'rhythmic'
      ? timingAccuracyPct
      : Math.round(timingAccuracyPct * 0.45 + pitchAccuracyPct * 0.55);

  const meanAbsDeltaMs =
    matchedAbsDeltas.length > 0
      ? Math.round(matchedAbsDeltas.reduce((acc, v) => acc + v, 0) / matchedAbsDeltas.length)
      : 0;

  const meanSignedDeltaMs =
    matchedSignedDeltas.length > 0
      ? Math.round(
          matchedSignedDeltas.reduce((acc, v) => acc + v, 0) / matchedSignedDeltas.length,
        )
      : 0;

  const deltaStdDevMs =
    matchedSignedDeltas.length > 1
      ? Math.round(
          Math.sqrt(
            matchedSignedDeltas.reduce(
              (acc, v) => acc + (v - meanSignedDeltaMs) ** 2,
              0,
            ) / matchedSignedDeltas.length,
          ),
        )
      : 0;

  const earnedSeal = computeSolfeggioSeal(overallAccuracyPct, meanAbsDeltaMs, 1);

  const tempoFactor = 0.85 + (exercise.bpm - 50) / 160;
  const courseFactor = exercise.courseType === 'melodic' ? 1.2 : 1.0;
  const baseXp =
    overallAccuracyPct < 40
      ? Math.max(10, Math.round(soundedCount * 1.5))
      : Math.max(
          20,
          Math.round(soundedCount * 9 * (overallAccuracyPct / 100) * tempoFactor * courseFactor),
        );

  const qualifiesForStreak = soundedCount >= 5 && overallAccuracyPct >= 70;

  return {
    exerciseId: exercise.id,
    moduleId: exercise.moduleId,
    courseType: exercise.courseType,
    bpm: exercise.bpm,
    inputMode: options.inputMode,
    allowOctaveEquivalent,
    latencyOffsetMs,
    soundedCount,
    matchedCount: matchedExpected.size,
    perfectCount,
    goodCount,
    earlyCount,
    lateCount,
    missedCount,
    wrongPitchCount,
    octaveMismatchCount,
    extraOnRestCount,
    unmatchedExtraHits,
    timingAccuracyPct,
    pitchAccuracyPct,
    overallAccuracyPct,
    meanAbsDeltaMs,
    meanSignedDeltaMs,
    deltaStdDevMs,
    earnedSeal,
    baseXp,
    qualifiesForStreak,
    beatResults,
  };
}

/**
 * Automatically detects whether the singer's natural register is in the lower octave
 * (e.g. male baritone/tenor/bass singing Do3–Sol3) or in the written/upper octave
 * (e.g. child/soprano/alto singing Do4–La5), so future reference cues adapt silently.
 */
export function inferVocalOctaveShift(
  pitchFrames: CapturedPitchFrame[],
  exercise: SolfeggioExercise,
): MelodicVoiceOctaveShift | null {
  if (exercise.courseType !== 'melodic') return null;
  const validFrames = pitchFrames.filter(
    (f) => Number.isFinite(f.midi) && f.clarity >= 0.65 && f.timestampMs >= -150,
  );
  if (validFrames.length < 8) return null;

  const expectedMidis = exercise.events
    .filter((e) => e.requiresOnset && e.expectedMidi !== null)
    .map((e) => e.expectedMidi as number);
  if (expectedMidis.length === 0) return null;

  const medianSung = computeMedian(validFrames.map((f) => f.midi));
  const medianScore = computeMedian(expectedMidis);
  const diff = medianSung - medianScore;

  if (diff <= -7) return -12;
  if (diff >= -4) return 0;
  return null;
}

/**
 * Detects a steady systematic hardware/Bluetooth latency offset (e.g., consistent +115ms
 * delay with low variance across >=3 notes) so the app can silently self-calibrate
 * without forcing children or students through manual calibration screens.
 */
export function computeAutoLatencyCompensation(
  evaluation: SolfeggioEvaluationResult,
  currentOffsetMs: number,
): number | null {
  const timedBeats = evaluation.beatResults.filter(
    (b) => b.deltaMs !== null && b.status !== 'extra-on-rest',
  );
  if (timedBeats.length < Math.max(3, Math.ceil(evaluation.soundedCount * 0.6))) return null;
  if (Math.abs(evaluation.meanSignedDeltaMs) < 55) return null;
  if (evaluation.deltaStdDevMs > 65) return null;

  const proposed = Math.max(
    -150,
    Math.min(280, Math.round(currentOffsetMs + evaluation.meanSignedDeltaMs)),
  );
  if (Math.abs(proposed - currentOffsetMs) < 20) return null;
  return proposed;
}

/**
 * Canonical score key ignoring tempo so changing BPM on the exact same sheet music
 * cannot double-count as a distinct sight-reading consolidation pass.
 */
export function getCanonicalScoreKey(exerciseId: string): string {
  const parts = exerciseId.split('_');
  if (parts.length >= 4 && parts[0] === 'solf') {
    return `${parts[1]}_${parts[2]}`;
  }
  return exerciseId;
}

/**
 * Returns the exact consolidation standard required inside `moduleId` to prove mastery
 * (matching the next module's unlock bar, or strict mastery standard on the final level).
 */
export function getModuleConsolidationTarget(moduleId: SolfeggioModuleId): {
  requiredAccuracyPct: number;
  requiredPitchAccuracyPct: number;
  maxMeanDeltaMs: number;
  requiredPasses: number;
  requiredMinBpm: number;
} {
  const mod = SOLFEGGIO_MODULE_MAP[moduleId];
  const nextMod = SOLFEGGIO_MODULES.find((m) => m.prerequisiteModuleId === moduleId);
  if (nextMod) {
    return {
      requiredAccuracyPct: nextMod.unlockMinAccuracyPct,
      requiredPitchAccuracyPct: nextMod.unlockMinPitchAccuracyPct,
      maxMeanDeltaMs: nextMod.unlockMaxMeanDeltaMs,
      requiredPasses: nextMod.unlockRequiredPasses,
      requiredMinBpm: mod.unlockMinBpm,
    };
  }
  // Final module (R4 / M4) consolidation benchmark
  return {
    requiredAccuracyPct: 85,
    requiredPitchAccuracyPct: mod.courseType === 'melodic' ? 85 : 0,
    maxMeanDeltaMs: mod.courseType === 'melodic' ? 120 : 95,
    requiredPasses: 5,
    requiredMinBpm: mod.unlockMinBpm,
  };
}

/**
 * Single source of truth determining whether a completed Solfeggio performance genuinely
 * consolidates the current level (joint accuracy + timing + melodic pitch + target tempo +
 * continuous guide OFF + distinct sight-reading score).
 */
export function evaluateSolfeggioQualification(
  evaluation: SolfeggioEvaluationResult,
  options: {
    guideEnabled: boolean;
    existingQualifiedExerciseIds?: string[];
  },
): SolfeggioMasteryQualification {
  const target = getModuleConsolidationTarget(evaluation.moduleId);
  const scoreKey = getCanonicalScoreKey(evaluation.exerciseId);
  const existingKeys = new Set(
    (options.existingQualifiedExerciseIds ?? []).map((id) => getCanonicalScoreKey(id)),
  );
  const isNewDistinctScore = !existingKeys.has(scoreKey);

  const reasons: string[] = [];

  if (options.guideEnabled) {
    reasons.push('Disattiva la Guida continua per convalidare la prova in autonomia.');
  }
  if (evaluation.bpm < target.requiredMinBpm) {
    reasons.push(`Porta il tempo ad almeno ${target.requiredMinBpm} BPM (eseguito a ${evaluation.bpm} BPM).`);
  }
  if (evaluation.overallAccuracyPct < target.requiredAccuracyPct) {
    reasons.push(
      `Serve almeno il ${target.requiredAccuracyPct}% di punteggio totale (ottenuto ${evaluation.overallAccuracyPct}%).`,
    );
  }
  if (
    evaluation.courseType === 'melodic' &&
    evaluation.pitchAccuracyPct < target.requiredPitchAccuracyPct
  ) {
    reasons.push(
      `Serve almeno il ${target.requiredPitchAccuracyPct}% di intonazione (ottenuto ${evaluation.pitchAccuracyPct}%).`,
    );
  }
  if (evaluation.meanAbsDeltaMs > target.maxMeanDeltaMs) {
    reasons.push(
      `Mantieni lo scarto medio entro ±${target.maxMeanDeltaMs}ms (ottenuto ±${evaluation.meanAbsDeltaMs}ms).`,
    );
  }
  if (reasons.length === 0 && !isNewDistinctScore) {
    reasons.push('Questo spartito è già stato convalidato: premi «Nuovo spartito» per la prova successiva.');
  }

  return {
    qualified: reasons.length === 0 && isNewDistinctScore,
    isNewDistinctScore,
    reasons,
    requiredAccuracyPct: target.requiredAccuracyPct,
    requiredPitchAccuracyPct: target.requiredPitchAccuracyPct,
    maxMeanDeltaMs: target.maxMeanDeltaMs,
    requiredMinBpm: target.requiredMinBpm,
    requiredPasses: target.requiredPasses,
  };
}

/** Computes progressive module unlocks per course requiring real multi-score consolidation. */
export function computeSolfeggioProgression(
  masteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>,
): Record<SolfeggioModuleId, SolfeggioModuleProgression> {
  const result = {} as Record<SolfeggioModuleId, SolfeggioModuleProgression>;

  for (const mod of SOLFEGGIO_MODULES) {
    const mastery = masteryMap[mod.id] ?? null;
    const ownTarget = getModuleConsolidationTarget(mod.id);
    const ownQualifiedPasses = mastery?.qualifiedPasses ?? 0;

    if (!mod.prerequisiteModuleId) {
      result[mod.id] = {
        module: mod,
        unlocked: true,
        lockReason: '',
        mastery,
        qualifiedPasses: ownQualifiedPasses,
        requiredPasses: ownTarget.requiredPasses,
        consolidated: ownQualifiedPasses >= ownTarget.requiredPasses,
        prereqQualifiedPasses: 0,
        prereqRequiredPasses: 0,
      };
      continue;
    }

    const prereqDef = SOLFEGGIO_MODULE_MAP[mod.prerequisiteModuleId];
    const prereqMastery = masteryMap[mod.prerequisiteModuleId];
    const prereqQualifiedPasses = prereqMastery?.qualifiedPasses ?? 0;
    const prereqRequiredPasses = Math.max(1, mod.unlockRequiredPasses);

    const passesOk = prereqQualifiedPasses >= prereqRequiredPasses;
    const accOk = (prereqMastery?.bestAccuracyPct ?? 0) >= mod.unlockMinAccuracyPct;
    const pitchOk =
      mod.courseType === 'rhythmic' ||
      (prereqMastery?.bestPitchAccuracyPct ?? 0) >= mod.unlockMinPitchAccuracyPct;
    const deltaOk =
      Boolean(prereqMastery && prereqMastery.attempts > 0) &&
      prereqMastery!.bestMeanAbsDeltaMs <= mod.unlockMaxMeanDeltaMs;

    const unlocked = passesOk && accOk && pitchOk && deltaOk;
    const remaining = Math.max(0, prereqRequiredPasses - prereqQualifiedPasses);
    const pitchPart =
      mod.courseType === 'melodic' ? `, intonazione ≥${mod.unlockMinPitchAccuracyPct}%` : '';
    const lockReason = unlocked
      ? ''
      : `Consolida "${prereqDef.code}": ${prereqQualifiedPasses}/${prereqRequiredPasses} spartiti diversi (ancora ${remaining} con ≥${mod.unlockMinAccuracyPct}%${pitchPart}, ±${mod.unlockMaxMeanDeltaMs}ms, senza guida).`;

    result[mod.id] = {
      module: mod,
      unlocked,
      lockReason,
      mastery,
      qualifiedPasses: ownQualifiedPasses,
      requiredPasses: ownTarget.requiredPasses,
      consolidated: ownQualifiedPasses >= ownTarget.requiredPasses,
      prereqQualifiedPasses,
      prereqRequiredPasses,
    };
  }

  return result;
}
