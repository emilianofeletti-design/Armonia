import type { MasterySeal } from './types';

export type SolfeggioCourseType = 'rhythmic' | 'melodic';

export type SolfeggioSectionId = 'A' | 'B' | 'C' | 'D' | 'E';
export type MelodicSectionId = SolfeggioSectionId;

export type SolfeggioModuleId =
  | 'ritmico-1'
  | 'ritmico-2'
  | 'ritmico-3'
  | 'ritmico-4'
  | 'ritmico-5'
  | 'ritmico-6'
  | 'ritmico-7'
  | 'ritmico-8'
  | 'ritmico-9'
  | 'ritmico-10'
  | 'ritmico-11'
  | 'ritmico-12'
  | 'ritmico-13'
  | 'ritmico-14'
  | 'melodico-1'
  | 'melodico-2'
  | 'melodico-3'
  | 'melodico-4'
  | 'melodico-5'
  | 'melodico-6'
  | 'melodico-7'
  | 'melodico-8'
  | 'melodico-9'
  | 'melodico-10'
  | 'melodico-11'
  | 'melodico-12'
  | 'melodico-13'
  | 'melodico-14';

export interface SolfeggioSectionDef {
  id: SolfeggioSectionId;
  courseType?: SolfeggioCourseType;
  code: string; // 'Sez. A' .. 'Sez. E'
  shortTitle: string;
  title: string;
  subtitle: string;
  objectiveSummary: string;
  prerequisiteSectionId: SolfeggioSectionId | null;
  entryModuleId: SolfeggioModuleId;
  /** Diagnostic module used when taking the 1-shot Section Skip Exam to unlock this section */
  skipExamModuleId: SolfeggioModuleId | null;
  moduleIds: SolfeggioModuleId[];
}

export type MelodicSectionDef = SolfeggioSectionDef;

export type SolfeggioInputMode = 'mic' | 'tap' | 'keyboard' | 'midi';

export type MelodicAnchorInterval = 0 | 1 | 2 | 4;

export type MelodicVoiceOctaveShift = 0 | -12;

export type MelodicGuideTimbre = 'voice' | 'piano';

export interface TimeSignatureSpec {
  numerator: number;
  denominator: 4 | 8;
}

export interface SolfeggioModuleDef {
  id: SolfeggioModuleId;
  courseType: SolfeggioCourseType;
  sectionId?: MelodicSectionId;
  order: number;
  code: string; // e.g. 'R1', 'M1'..'M14'
  title: string;
  subtitle: string;
  description: string;
  focusSummary: string;
  didacticGoal?: string;
  defaultBars: number;
  defaultAnchorBars: MelodicAnchorInterval;
  defaultBpm: number;
  minBpm: number;
  maxBpm: number;
  timeSignatures: TimeSignatureSpec[];
  prerequisiteModuleId: SolfeggioModuleId | null;
  unlockMinAccuracyPct: number;
  unlockMinPitchAccuracyPct: number;
  unlockMaxMeanDeltaMs: number;
  unlockRequiredPasses: number;
  unlockMinBpm: number;
}

export type SolfeggioFigureDuration = 1 | 2 | 4 | 8 | 16;

export interface ExpectedBeatEvent {
  index: number;
  barIndex: number;
  beatInBar: number; // 1-based musical beat position in bar
  startTick: number; // 960 ticks per quarter note
  durationTicks: number;
  expectedMs: number;
  endMs: number;
  durationMs: number;
  figureDuration: SolfeggioFigureDuration;
  dots: 0 | 1;
  tupletNumerator?: number;
  tupletDenominator?: number;
  isRest: boolean;
  isTiedContinuation: boolean;
  requiresOnset: boolean; // !isRest && !isTiedContinuation
  expectedMidi: number | null; // 57..76 for melodic, 71 (B4 neutral) for rhythmic sounded notes, null for rests
  alphaTexPitch: string | null; // e.g. 'C4', 'F#4', 'Bb4'
  noteLabel: string; // Italian label e.g. 'Do4', 'Pausa', 'Colpo'
}

export interface SolfeggioExercise {
  id: string;
  moduleId: SolfeggioModuleId;
  courseType: SolfeggioCourseType;
  seed: number;
  bpm: number;
  barsCount: number;
  timeSignature: TimeSignatureSpec;
  /** Human-readable beat grouping label for compound/asymmetric meters (e.g. '5/4 (3+2)', '7/8 (2+2+3)', '9/8 · 3 mov.') */
  meterGroupingLabel?: string;
  /** 0-based metronome step indices per bar receiving a strong/secondary accent */
  accentStepIndices?: number[];
  keySignature?: string; // AlphaTex \ks token e.g. 'C', 'G', 'F', 'D', 'Bb', 'Am', 'Eminor', 'Dminor', 'Bminor', 'Gminor'
  keyLabel?: string; // Italian human label e.g. 'Do maggiore', 'La minore', 'Sol maggiore (1♯)'
  tonicMode?: 'major' | 'minor';
  totalTicks: number;
  totalDurationMs: number;
  preCountBeats: number;
  preCountBeatMs: number;
  tonicMidi: number | null;
  firstNoteMidi: number | null;
  alphaTex: string;
  events: ExpectedBeatEvent[];
  soundedEventsCount: number;
}

export interface CapturedPerformanceEvent {
  id: string;
  timestampMs: number; // relative to bar 1 beat 1 (0 ms), before latency offset adjustment
  source: SolfeggioInputMode;
  detectedMidi: number | null;
  detectedFrequencyHz?: number | null;
  centsOff?: number | null;
  clarity?: number | null;
}

export interface CapturedPitchFrame {
  timestampMs: number; // relative to bar 1 beat 1 (0 ms), before latency offset adjustment
  midi: number;
  frequencyHz: number;
  centsOff: number;
  clarity: number;
  rms: number;
}

export type BeatEvaluationStatus =
  | 'perfect'
  | 'good'
  | 'early'
  | 'late'
  | 'missed'
  | 'wrong-pitch'
  | 'rest-ok'
  | 'extra-on-rest'
  | 'tie-hold';

export interface EvaluatedBeatResult {
  expectedIndex: number;
  barIndex: number;
  requiresOnset: boolean;
  isRest: boolean;
  isTiedContinuation: boolean;
  expectedMs: number;
  expectedMidi: number | null;
  expectedLabel: string;
  matchedTimestampMs: number | null;
  deltaMs: number | null; // positive = late, negative = early
  detectedMidi: number | null;
  detectedLabel: string | null;
  centsOff: number | null;
  status: BeatEvaluationStatus;
  feedbackLabel: string;
  timingScore: number; // 0..100 for onset events
  pitchCorrect: boolean;
}

export interface SolfeggioEvaluationResult {
  exerciseId: string;
  moduleId: SolfeggioModuleId;
  courseType: SolfeggioCourseType;
  bpm: number;
  inputMode: SolfeggioInputMode;
  allowOctaveEquivalent: boolean;
  latencyOffsetMs: number;
  soundedCount: number;
  matchedCount: number;
  perfectCount: number;
  goodCount: number;
  earlyCount: number;
  lateCount: number;
  missedCount: number;
  wrongPitchCount: number;
  octaveMismatchCount: number;
  extraOnRestCount: number;
  unmatchedExtraHits: number;
  timingAccuracyPct: number;
  pitchAccuracyPct: number;
  overallAccuracyPct: number;
  meanAbsDeltaMs: number;
  meanSignedDeltaMs: number;
  deltaStdDevMs: number;
  earnedSeal: MasterySeal;
  baseXp: number;
  qualifiesForStreak: boolean;
  beatResults: EvaluatedBeatResult[];
}

export interface SolfeggioModuleMastery {
  moduleId: SolfeggioModuleId;
  attempts: number;
  /** Number of distinct exercises passed under full consolidation rules (no guide, target tempo, joint accuracy+timing+pitch) */
  qualifiedPasses: number;
  /** Distinct exercise IDs (seed-scoped) already counted toward consolidation so repeating one memorized score cannot cheese unlocks */
  qualifiedExerciseIds: string[];
  bestAccuracyPct: number;
  bestTimingAccuracyPct: number;
  bestPitchAccuracyPct: number;
  bestMeanAbsDeltaMs: number;
  lastAccuracyPct: number;
  lastMeanAbsDeltaMs: number;
  seal: MasterySeal;
  lastPracticedAt: string;
}

export interface SolfeggioMasteryQualification {
  qualified: boolean;
  isNewDistinctScore: boolean;
  reasons: string[];
  requiredAccuracyPct: number;
  requiredPitchAccuracyPct: number;
  maxMeanDeltaMs: number;
  requiredMinBpm: number;
  requiredPasses: number;
}

export interface SolfeggioSessionRecord {
  id: string;
  moduleId: SolfeggioModuleId;
  courseType: SolfeggioCourseType;
  exerciseId?: string;
  bpm: number;
  inputMode: SolfeggioInputMode;
  guideEnabled?: boolean;
  qualifiedForUnlock?: boolean;
  overallAccuracyPct: number;
  timingAccuracyPct: number;
  pitchAccuracyPct: number;
  meanAbsDeltaMs: number;
  soundedCount: number;
  xpEarned: number;
  consistencyBonusXp: number;
  seal: MasterySeal;
  completedAt: string;
}

export interface SolfeggioModuleProgression {
  module: SolfeggioModuleDef;
  unlocked: boolean;
  unlockedBySkip?: boolean;
  lockReason: string;
  mastery: SolfeggioModuleMastery | null;
  /** Consolidation progress inside THIS module toward unlocking the next level (or mastering final level) */
  qualifiedPasses: number;
  requiredPasses: number;
  consolidated: boolean;
  /** Progress of this module's prerequisite (for locked cards) */
  prereqQualifiedPasses: number;
  prereqRequiredPasses: number;
}

export interface SectionSkipExamQualification {
  courseType: SolfeggioCourseType;
  targetSectionId: SolfeggioSectionId;
  passed: boolean;
  reasons: string[];
  requiredAccuracyPct: number;
  requiredPitchAccuracyPct: number;
  maxMeanDeltaMs: number;
  requiredMinBpm: number;
}

export type FundamentalsDrillId =
  | 'valori'
  | 'battuta'
  | 'lettura'
  | 'chiave_basso'
  | 'alterazioni'
  | 'scrittura'
  | 'ponte';

export interface FundamentalsDrillMastery {
  drillId: FundamentalsDrillId;
  attempts: number;
  bestAccuracyPct: number;
  passed: boolean;
  lastPracticedAt: string;
}

