export type TopicId =
  | 'notazione'
  | 'scala-cromatica'
  | 'scale-maggiori'
  | 'scala-minore-naturale'
  | 'intervalli'
  | 'triadi'
  | 'rivolti-triadi'
  | 'accordi-settima'
  | 'scale-minori-arm-mel'
  | 'modi-maggiori'
  | 'modi-minori'
  | 'progressioni-armoniche';

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type PracticeMode = 'quiz' | 'ear';
export type AnswerInputMode = 'choice' | 'keyboard';
export type InstrumentTimbre = 'piano' | 'guitar' | 'synth';
export type OctaveShift = -12 | 0 | 12;

export interface NoteInfo {
  pitchClass: number; // 0 = C ... 11 = B
  sharpName: string;
  flatName: string;
  italianSharp: string;
  italianFlat: string;
  isBlack: boolean;
}

export interface AudioPrompt {
  kind: 'note' | 'interval' | 'scale' | 'chord';
  midiNotes: number[];
  chordSequence?: number[][];
  playbackStyle: 'melodic-up' | 'melodic-down' | 'harmonic' | 'arpeggio';
  tempoBpm?: number;
  referenceMidi?: number;
}

export interface VisualHint {
  kind: 'staff' | 'keyboard' | 'formula';
  midiNotes?: number[];
  highlightRootMidi?: number;
  clef?: 'treble' | 'bass';
  formulaText?: string;
  preferFlats?: boolean;
}

export interface KeyboardAnswerSpec {
  expectedMidis: number[];
  matchByPitchClass?: boolean;
  requireExactBass?: boolean;
  anchorMidi?: number;
  instruction: string;
}

export interface MusicQuestion {
  id: string;
  signatureHash: string;
  topicId: TopicId;
  mode: PracticeMode;
  skillLevel: SkillLevel;
  conceptTag: string;
  prompt: string;
  subPrompt?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  audioPrompt?: AudioPrompt;
  visualHint?: VisualHint;
  revealKeyboardMidi?: number[];
  keyboardAnswer?: KeyboardAnswerSpec;
  parMs: number;
}

export interface AnswerRecord {
  questionId: string;
  signatureHash: string;
  conceptTag: string;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  responseMs: number;
  basePoints: number;
  speedBonus: number;
  streakMultiplier: number;
  totalPoints: number;
}

export type MasterySeal = 'none' | 'bronze' | 'silver' | 'gold';

export interface ConsistencyBonusSummary {
  qualifiedForStreak: boolean;
  eligibleForBonus: boolean;
  multiplier: number;
  bonusPct: number;
  bonusXp: number;
}

export interface TopicProgressionState {
  topicId: TopicId;
  order: number;
  unlocked: boolean;
  unlockedLevels: SkillLevel[];
  prerequisiteTopicId: TopicId | null;
  lockReason: string;
  levelLockReasons: Record<SkillLevel, string>;
  seal: MasterySeal;
  canTakePlacementExam: boolean;
}

export interface MusicianRankSummary {
  rankTitle: string;
  nextRankTitle: string | null;
  nextRankThresholdLabel: string | null;
  unlockedModulesCount: number;
  totalModulesCount: number;
  bronzeOrBetterCount: number;
  silverOrBetterCount: number;
  goldCount: number;
  consistencyBonusPct: number;
  maxConsistencyBonusPct: number;
}

export interface CurriculumProgressionSnapshot {
  byTopic: Record<TopicId, TopicProgressionState>;
  rank: MusicianRankSummary;
}

export interface SessionAnalytics {
  topicId: TopicId;
  mode: PracticeMode;
  skillLevel: SkillLevel;
  seed: number;
  totalQuestions: number;
  correctCount: number;
  accuracyPct: number;
  avgResponseMs: number;
  fastestMs: number;
  totalScore: number;
  speedBonusTotal: number;
  maxStreak: number;
  speedTier: 'Fulmine' | 'Rapido' | 'Costante' | 'Riflessivo';
  weakConcepts: string[];
  strongConcepts: string[];
  nextRecommendedAction: string;
  answers: AnswerRecord[];
  isPlacementExam?: boolean;
  placementTargetTopicId?: TopicId;
  placementPassed?: boolean;
  consistencyBonusXp?: number;
  consistencyMultiplier?: number;
  consistencyBonusPct?: number;
  isQualifyingStreak?: boolean;
}

export interface LessonSection {
  heading: string;
  body: string;
  formula?: string;
  interactiveExample?: {
    label: string;
    caption: string;
    audioPrompt: AudioPrompt;
    highlightMidi: number[];
  };
  keyPoints?: string[];
}

export interface TopicLesson {
  id: TopicId;
  order: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  estimatedMinutes: number;
  accentHue: 'indigo' | 'plum';
  summary: string;
  earTrainingFocus: string;
  sections: LessonSection[];
  quickReference: {
    headers: string[];
    rows: string[][];
  };
}

export interface UserProfile {
  uid: string;
  displayName: string;
  skillLevel: SkillLevel;
  dailyGoalMinutes: number;
  dailyGoalQuestions: number;
  focusTopics: TopicId[];
  reminderEnabled: boolean;
  reminderTime: string; // HH:MM
  reminderDays: number[]; // 0-6 (0=Dom..6=Sab)
  totalXp: number;
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string; // YYYY-MM-DD or ''
}

export interface TopicMastery {
  userId: string;
  topicId: TopicId;
  quizMastery: number;
  earMastery: number;
  questionsAnswered: number;
  correctAnswers: number;
  avgResponseMs: number;
  bestScore: number;
  currentLevel: number; // 1..3
  easeFactor: number;
  intervalDays: number;
  nextReviewAt: string; // ISO date
  recentHashes: string[]; // max 40
}

export interface PracticeSessionRecord {
  id: string;
  userId: string;
  topicId: TopicId;
  mode: PracticeMode;
  skillLevel: SkillLevel;
  totalQuestions: number;
  correctCount: number;
  accuracyPct: number;
  avgResponseMs: number;
  totalScore: number;
  speedBonusTotal: number;
  maxStreak: number;
  seed: number;
  weakConcepts: string[];
  completedAt: string;
}

export interface StudyRecommendation {
  topicId: TopicId;
  mode: PracticeMode;
  skillLevel: SkillLevel;
  reason: string;
  priorityScore: number;
  dueForReview: boolean;
}

export type FeedbackCategory = 'bug' | 'suggestion';
export type FeedbackStatus = 'open' | 'reviewed' | 'resolved';

export interface DeveloperFeedbackRecord {
  id: string;
  userId: string;
  authorName: string;
  category: FeedbackCategory;
  area: string;
  title: string;
  message: string;
  appContext: string;
  status: FeedbackStatus;
  createdAt: string;
  syncStatus: 'synced' | 'pending-local';
}

