import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { computeConsistencyBonus, isQualifyingStreakSession, toLocalIsoDate } from '../shared/learningEngine';
import {
  computeSolfeggioProgression,
  computeSolfeggioSeal,
  evaluateSectionSkipExam,
  evaluateSolfeggioQualification,
  getCanonicalScoreKey,
  SOLFEGGIO_MODULES,
} from '../shared/solfeggioEngine';
import type {
  FundamentalsDrillId,
  FundamentalsDrillMastery,
  MelodicGuideTimbre,
  MelodicVoiceOctaveShift,
  SectionSkipExamQualification,
  SolfeggioCourseType,
  SolfeggioEvaluationResult,
  SolfeggioInputMode,
  SolfeggioMasteryQualification,
  SolfeggioModuleId,
  SolfeggioModuleMastery,
  SolfeggioSectionId,
  SolfeggioSessionRecord,
} from '../shared/solfeggioTypes';
import type { MasterySeal, UserProfile } from '../shared/types';
import { auth, db } from './firebase';
import { saveLocalSnapshot, type LocalStoreSnapshot } from './storage';

const SOLFEGGIO_STORAGE_KEY = 'armonia_solfeggio_v1';

export interface SolfeggioStoreState {
  masteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>;
  fundamentalsMastery: Partial<Record<FundamentalsDrillId, FundamentalsDrillMastery>>;
  unlockedMelodicSections: SolfeggioSectionId[];
  unlockedRhythmicSections: SolfeggioSectionId[];
  sessions: SolfeggioSessionRecord[];
  micLatencyOffsetMs: number;
  audioOutputLatencyMs: number;
  micSensitivity: number;
  noiseFloorRms: number;
  preferredInputMode: SolfeggioInputMode;
  allowOctaveEquivalent: boolean;
  melodicReferenceOctaveShift: MelodicVoiceOctaveShift;
  melodicGuideTimbre: MelodicGuideTimbre;
}

const DEFAULT_SOLFEGGIO_STATE: SolfeggioStoreState = {
  masteryMap: {},
  fundamentalsMastery: {},
  unlockedMelodicSections: [],
  unlockedRhythmicSections: [],
  sessions: [],
  micLatencyOffsetMs: 35,
  audioOutputLatencyMs: 0,
  micSensitivity: 1.0,
  noiseFloorRms: 0.012,
  preferredInputMode: 'mic',
  allowOctaveEquivalent: true,
  melodicReferenceOctaveShift: 0,
  melodicGuideTimbre: 'voice',
};

const SEAL_RANK: Record<MasterySeal, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function loadSolfeggioStore(): SolfeggioStoreState {
  if (typeof window === 'undefined') return { ...DEFAULT_SOLFEGGIO_STATE };
  try {
    const raw = localStorage.getItem(SOLFEGGIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SOLFEGGIO_STATE };
    const parsed = JSON.parse(raw) as Partial<SolfeggioStoreState>;
    const inputMode: SolfeggioInputMode =
      parsed.preferredInputMode === 'tap' ||
      parsed.preferredInputMode === 'keyboard' ||
      parsed.preferredInputMode === 'midi'
        ? parsed.preferredInputMode
        : 'mic';

    const rawMasteryMap =
      parsed.masteryMap && typeof parsed.masteryMap === 'object' && !Array.isArray(parsed.masteryMap)
        ? parsed.masteryMap
        : {};
    const normalizedMasteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>> = {};
    for (const [key, value] of Object.entries(rawMasteryMap)) {
      if (!value || typeof value !== 'object') continue;
      const m = value as Partial<SolfeggioModuleMastery>;
      const qualifiedIds = Array.isArray(m.qualifiedExerciseIds)
        ? m.qualifiedExerciseIds.filter((x): x is string => typeof x === 'string').slice(0, 40)
        : [];
      const qualifiedPasses =
        typeof m.qualifiedPasses === 'number' && Number.isFinite(m.qualifiedPasses)
          ? Math.max(qualifiedIds.length, Math.max(0, Math.round(m.qualifiedPasses)))
          : qualifiedIds.length;
      normalizedMasteryMap[key as SolfeggioModuleId] = {
        moduleId: key as SolfeggioModuleId,
        attempts: typeof m.attempts === 'number' && Number.isFinite(m.attempts) ? m.attempts : 0,
        qualifiedPasses,
        qualifiedExerciseIds: qualifiedIds,
        bestAccuracyPct: typeof m.bestAccuracyPct === 'number' ? m.bestAccuracyPct : 0,
        bestTimingAccuracyPct: typeof m.bestTimingAccuracyPct === 'number' ? m.bestTimingAccuracyPct : 0,
        bestPitchAccuracyPct: typeof m.bestPitchAccuracyPct === 'number' ? m.bestPitchAccuracyPct : 0,
        bestMeanAbsDeltaMs: typeof m.bestMeanAbsDeltaMs === 'number' ? m.bestMeanAbsDeltaMs : 999,
        lastAccuracyPct: typeof m.lastAccuracyPct === 'number' ? m.lastAccuracyPct : 0,
        lastMeanAbsDeltaMs: typeof m.lastMeanAbsDeltaMs === 'number' ? m.lastMeanAbsDeltaMs : 999,
        seal: m.seal === 'bronze' || m.seal === 'silver' || m.seal === 'gold' ? m.seal : 'none',
        lastPracticedAt: typeof m.lastPracticedAt === 'string' ? m.lastPracticedAt : '',
      };
    }

    const rawFundMap =
      parsed.fundamentalsMastery &&
      typeof parsed.fundamentalsMastery === 'object' &&
      !Array.isArray(parsed.fundamentalsMastery)
        ? parsed.fundamentalsMastery
        : {};
    const normalizedFundamentals: Partial<Record<FundamentalsDrillId, FundamentalsDrillMastery>> = {};
    for (const [key, value] of Object.entries(rawFundMap)) {
      if (!value || typeof value !== 'object') continue;
      const f = value as Partial<FundamentalsDrillMastery>;
      normalizedFundamentals[key as FundamentalsDrillId] = {
        drillId: key as FundamentalsDrillId,
        attempts: typeof f.attempts === 'number' && Number.isFinite(f.attempts) ? f.attempts : 0,
        bestAccuracyPct: typeof f.bestAccuracyPct === 'number' ? f.bestAccuracyPct : 0,
        passed: Boolean(f.passed),
        lastPracticedAt: typeof f.lastPracticedAt === 'string' ? f.lastPracticedAt : '',
      };
    }

    const rawUnlockedMelodic = Array.isArray(parsed.unlockedMelodicSections)
      ? parsed.unlockedMelodicSections.filter(
          (x): x is SolfeggioSectionId => x === 'A' || x === 'B' || x === 'C' || x === 'D' || x === 'E',
        )
      : [];
    const unlockedMelodicSections = Array.from(new Set(rawUnlockedMelodic));

    const rawUnlockedRhythmic = Array.isArray(parsed.unlockedRhythmicSections)
      ? parsed.unlockedRhythmicSections.filter(
          (x): x is SolfeggioSectionId => x === 'A' || x === 'B' || x === 'C' || x === 'D' || x === 'E',
        )
      : [];
    const unlockedRhythmicSections = Array.from(new Set(rawUnlockedRhythmic));

    return {
      masteryMap: normalizedMasteryMap,
      fundamentalsMastery: normalizedFundamentals,
      unlockedMelodicSections,
      unlockedRhythmicSections,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 60) : [],
      micLatencyOffsetMs:
        typeof parsed.micLatencyOffsetMs === 'number' && Number.isFinite(parsed.micLatencyOffsetMs)
          ? Math.max(-150, Math.min(280, Math.round(parsed.micLatencyOffsetMs)))
          : DEFAULT_SOLFEGGIO_STATE.micLatencyOffsetMs,
      audioOutputLatencyMs:
        typeof parsed.audioOutputLatencyMs === 'number' && Number.isFinite(parsed.audioOutputLatencyMs)
          ? Math.max(-150, Math.min(280, Math.round(parsed.audioOutputLatencyMs)))
          : DEFAULT_SOLFEGGIO_STATE.audioOutputLatencyMs,
      micSensitivity:
        typeof parsed.micSensitivity === 'number' && Number.isFinite(parsed.micSensitivity)
          ? Math.max(0.5, Math.min(2.0, Number(parsed.micSensitivity.toFixed(2))))
          : DEFAULT_SOLFEGGIO_STATE.micSensitivity,
      noiseFloorRms:
        typeof parsed.noiseFloorRms === 'number' && Number.isFinite(parsed.noiseFloorRms)
          ? Math.max(0.004, Math.min(0.15, parsed.noiseFloorRms))
          : DEFAULT_SOLFEGGIO_STATE.noiseFloorRms,
      preferredInputMode: inputMode,
      allowOctaveEquivalent:
        typeof parsed.allowOctaveEquivalent === 'boolean'
          ? parsed.allowOctaveEquivalent
          : DEFAULT_SOLFEGGIO_STATE.allowOctaveEquivalent,
      melodicReferenceOctaveShift:
        parsed.melodicReferenceOctaveShift === -12 ? -12 : 0,
      melodicGuideTimbre:
        parsed.melodicGuideTimbre === 'piano' ? 'piano' : 'voice',
    };
  } catch {
    return { ...DEFAULT_SOLFEGGIO_STATE };
  }
}

export function saveSolfeggioStore(state: SolfeggioStoreState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      SOLFEGGIO_STORAGE_KEY,
      JSON.stringify({
        ...state,
        sessions: state.sessions.slice(0, 60),
      }),
    );
  } catch {
    // ignore quota errors
  }
}

function getTodayIsoDate(): string {
  return toLocalIsoDate(new Date());
}

function getYesterdayIsoDate(): string {
  const now = new Date();
  return toLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
}

function computeNextStreak(
  lastPracticeDate: string,
  currentStreak: number,
  longestStreak: number,
): { currentStreak: number; longestStreak: number; lastPracticeDate: string } {
  const today = getTodayIsoDate();
  if (lastPracticeDate === today) {
    return {
      currentStreak: Math.max(1, currentStreak),
      longestStreak: Math.max(1, longestStreak, currentStreak),
      lastPracticeDate: today,
    };
  }
  const yesterday = getYesterdayIsoDate();
  const nextStreak = lastPracticeDate === yesterday ? currentStreak + 1 : 1;
  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(longestStreak, nextStreak),
    lastPracticeDate: today,
  };
}

export interface RecordedSolfeggioOutcome {
  nextSolfeggioStore: SolfeggioStoreState;
  nextMainStore: LocalStoreSnapshot;
  totalXpEarned: number;
  consistencyBonusXp: number;
  consistencyBonusPct: number;
  qualifiesForStreak: boolean;
  newModuleSeal: MasterySeal;
  qualification: SolfeggioMasteryQualification;
  qualifiedPassesAfter: number;
  requiredPasses: number;
  justUnlockedNextModuleId: SolfeggioModuleId | null;
}

/**
 * Records a completed Solfeggio session locally and credits qualified XP + daily streak
 * into the main Armonia UserProfile cleanly (strictly respecting existing Firestore schema).
 */
export async function recordCompletedSolfeggioSession(
  currentMainStore: LocalStoreSnapshot,
  currentSolfeggio: SolfeggioStoreState,
  evaluation: SolfeggioEvaluationResult,
  runContext?: { guideEnabled?: boolean },
): Promise<RecordedSolfeggioOutcome> {
  const guideEnabled = Boolean(runContext?.guideEnabled);
  const qualifiesForStreak = isQualifyingStreakSession({
    totalQuestions: evaluation.soundedCount,
    accuracyPct: evaluation.overallAccuracyPct,
  });

  const streakInfo = qualifiesForStreak
    ? computeNextStreak(
        currentMainStore.profile.lastPracticeDate,
        currentMainStore.profile.currentStreak,
        currentMainStore.profile.longestStreak,
      )
    : {
        currentStreak: currentMainStore.profile.currentStreak,
        longestStreak: currentMainStore.profile.longestStreak,
        lastPracticeDate: currentMainStore.profile.lastPracticeDate,
      };

  const consistency = computeConsistencyBonus(
    streakInfo.currentStreak,
    evaluation.overallAccuracyPct,
    evaluation.baseXp,
    evaluation.soundedCount,
  );

  const totalXpEarned = evaluation.baseXp + consistency.bonusXp;
  const nowIso = new Date().toISOString();
  const prevMastery = currentSolfeggio.masteryMap[evaluation.moduleId];
  const prevAttempts = prevMastery?.attempts ?? 0;
  const prevQualifiedIds = prevMastery?.qualifiedExerciseIds ?? [];
  const prevQualifiedPasses = prevMastery?.qualifiedPasses ?? prevQualifiedIds.length;

  const prevProgression = computeSolfeggioProgression(
    currentSolfeggio.masteryMap,
    currentSolfeggio.unlockedMelodicSections,
    currentSolfeggio.unlockedRhythmicSections,
  );
  const qualification = evaluateSolfeggioQualification(evaluation, {
    guideEnabled,
    existingQualifiedExerciseIds: prevQualifiedIds,
  });

  const canonicalScoreKey = getCanonicalScoreKey(evaluation.exerciseId);
  const nextQualifiedIds = qualification.qualified
    ? [...prevQualifiedIds, canonicalScoreKey].slice(-40)
    : prevQualifiedIds;
  const nextQualifiedPasses = qualification.qualified
    ? prevQualifiedPasses + 1
    : prevQualifiedPasses;

  const attemptSeal = computeSolfeggioSeal(
    evaluation.overallAccuracyPct,
    evaluation.meanAbsDeltaMs,
    1,
  );
  const highestSeal: MasterySeal =
    prevMastery && SEAL_RANK[prevMastery.seal] > SEAL_RANK[attemptSeal]
      ? prevMastery.seal
      : attemptSeal;

  // Only update best mastery metrics when run was without continuous guide (or first recorded attempt)
  const countsTowardBestMetrics = !guideEnabled || !prevMastery;

  const updatedModuleMastery: SolfeggioModuleMastery = {
    moduleId: evaluation.moduleId,
    attempts: prevAttempts + 1,
    qualifiedPasses: nextQualifiedPasses,
    qualifiedExerciseIds: nextQualifiedIds,
    bestAccuracyPct: countsTowardBestMetrics
      ? Math.max(prevMastery?.bestAccuracyPct ?? 0, evaluation.overallAccuracyPct)
      : (prevMastery?.bestAccuracyPct ?? 0),
    bestTimingAccuracyPct: countsTowardBestMetrics
      ? Math.max(prevMastery?.bestTimingAccuracyPct ?? 0, evaluation.timingAccuracyPct)
      : (prevMastery?.bestTimingAccuracyPct ?? 0),
    bestPitchAccuracyPct: countsTowardBestMetrics
      ? Math.max(prevMastery?.bestPitchAccuracyPct ?? 0, evaluation.pitchAccuracyPct)
      : (prevMastery?.bestPitchAccuracyPct ?? 0),
    bestMeanAbsDeltaMs: countsTowardBestMetrics
      ? prevMastery && prevMastery.attempts > 0
        ? Math.min(prevMastery.bestMeanAbsDeltaMs, evaluation.meanAbsDeltaMs)
        : evaluation.meanAbsDeltaMs
      : (prevMastery?.bestMeanAbsDeltaMs ?? 999),
    lastAccuracyPct: evaluation.overallAccuracyPct,
    lastMeanAbsDeltaMs: evaluation.meanAbsDeltaMs,
    seal: !guideEnabled ? highestSeal : (prevMastery?.seal ?? 'none'),
    lastPracticedAt: nowIso,
  };

  const sessionRecord: SolfeggioSessionRecord = {
    id: `solf_sess_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    moduleId: evaluation.moduleId,
    courseType: evaluation.courseType,
    exerciseId: evaluation.exerciseId,
    bpm: evaluation.bpm,
    inputMode: evaluation.inputMode,
    guideEnabled,
    qualifiedForUnlock: qualification.qualified,
    overallAccuracyPct: evaluation.overallAccuracyPct,
    timingAccuracyPct: evaluation.timingAccuracyPct,
    pitchAccuracyPct: evaluation.pitchAccuracyPct,
    meanAbsDeltaMs: evaluation.meanAbsDeltaMs,
    soundedCount: evaluation.soundedCount,
    xpEarned: totalXpEarned,
    consistencyBonusXp: consistency.bonusXp,
    seal: attemptSeal,
    completedAt: nowIso,
  };

  const nextMasteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>> = {
    ...currentSolfeggio.masteryMap,
    [evaluation.moduleId]: updatedModuleMastery,
  };

  const nextProgression = computeSolfeggioProgression(
    nextMasteryMap,
    currentSolfeggio.unlockedMelodicSections,
    currentSolfeggio.unlockedRhythmicSections,
  );
  const nextModuleDef = SOLFEGGIO_MODULES.find((m) => m.prerequisiteModuleId === evaluation.moduleId);
  const justUnlockedNextModuleId: SolfeggioModuleId | null =
    nextModuleDef &&
    !prevProgression[nextModuleDef.id].unlocked &&
    nextProgression[nextModuleDef.id].unlocked
      ? nextModuleDef.id
      : null;

  const nextSolfeggioStore: SolfeggioStoreState = {
    ...currentSolfeggio,
    masteryMap: nextMasteryMap,
    sessions: [sessionRecord, ...currentSolfeggio.sessions].slice(0, 60),
  };
  saveSolfeggioStore(nextSolfeggioStore);

  const nextProfile: UserProfile = {
    ...currentMainStore.profile,
    totalXp: Math.min(10000000, currentMainStore.profile.totalXp + totalXpEarned),
    currentStreak: streakInfo.currentStreak,
    longestStreak: streakInfo.longestStreak,
    lastPracticeDate: streakInfo.lastPracticeDate,
  };

  saveLocalSnapshot(nextProfile, currentMainStore.masteryMap, currentMainStore.sessions);

  const user = auth?.currentUser;
  if (user && db && navigator.onLine) {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        totalXp: nextProfile.totalXp,
        currentStreak: nextProfile.currentStreak,
        longestStreak: nextProfile.longestStreak,
        lastPracticeDate: nextProfile.lastPracticeDate,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Transient offline or missing doc: local profile snapshot already updated safely
    }
  }

  return {
    nextSolfeggioStore,
    nextMainStore: {
      ...currentMainStore,
      profile: nextProfile,
    },
    totalXpEarned,
    consistencyBonusXp: consistency.bonusXp,
    consistencyBonusPct: consistency.bonusPct,
    qualifiesForStreak,
    newModuleSeal: updatedModuleMastery.seal,
    qualification,
    qualifiedPassesAfter: nextQualifiedPasses,
    requiredPasses: qualification.requiredPasses,
    justUnlockedNextModuleId,
  };
}

export interface RecordedFundamentalsOutcome {
  nextSolfeggioStore: SolfeggioStoreState;
  nextMainStore: LocalStoreSnapshot;
  xpEarned: number;
  passedNow: boolean;
  newlyPassed: boolean;
}

/**
 * Records a completed Level 0 Fundamentals drill round (Note Values, Measure Math, Staff Reading, or Staff Writing).
 */
export async function recordFundamentalsDrillResult(
  currentMainStore: LocalStoreSnapshot,
  currentSolfeggio: SolfeggioStoreState,
  result: {
    drillId: FundamentalsDrillId;
    correctCount: number;
    totalCount: number;
    passMinAccuracyPct?: number;
  },
): Promise<RecordedFundamentalsOutcome> {
  const accuracyPct =
    result.totalCount > 0 ? Math.round((result.correctCount / result.totalCount) * 100) : 0;
  const passMin = result.passMinAccuracyPct ?? 80;
  const passedNow = accuracyPct >= passMin;
  const prev = currentSolfeggio.fundamentalsMastery?.[result.drillId];
  const newlyPassed = passedNow && !prev?.passed;
  const nowIso = new Date().toISOString();

  const updatedEntry: FundamentalsDrillMastery = {
    drillId: result.drillId,
    attempts: (prev?.attempts ?? 0) + 1,
    bestAccuracyPct: Math.max(prev?.bestAccuracyPct ?? 0, accuracyPct),
    passed: Boolean(prev?.passed || passedNow),
    lastPracticedAt: nowIso,
  };

  const nextSolfeggioStore: SolfeggioStoreState = {
    ...currentSolfeggio,
    fundamentalsMastery: {
      ...(currentSolfeggio.fundamentalsMastery ?? {}),
      [result.drillId]: updatedEntry,
    },
  };
  saveSolfeggioStore(nextSolfeggioStore);

  const xpEarned = Math.max(15, result.correctCount * 10 + (newlyPassed ? 40 : 0));
  const qualifiesForStreak = isQualifyingStreakSession({
    totalQuestions: result.totalCount,
    accuracyPct,
  });
  const streakInfo = qualifiesForStreak
    ? computeNextStreak(
        currentMainStore.profile.lastPracticeDate,
        currentMainStore.profile.currentStreak,
        currentMainStore.profile.longestStreak,
      )
    : {
        currentStreak: currentMainStore.profile.currentStreak,
        longestStreak: currentMainStore.profile.longestStreak,
        lastPracticeDate: currentMainStore.profile.lastPracticeDate,
      };

  const nextProfile: UserProfile = {
    ...currentMainStore.profile,
    totalXp: Math.min(10000000, currentMainStore.profile.totalXp + xpEarned),
    currentStreak: streakInfo.currentStreak,
    longestStreak: streakInfo.longestStreak,
    lastPracticeDate: streakInfo.lastPracticeDate,
  };
  saveLocalSnapshot(nextProfile, currentMainStore.masteryMap, currentMainStore.sessions);

  const user = auth?.currentUser;
  if (user && db && navigator.onLine) {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        totalXp: nextProfile.totalXp,
        currentStreak: nextProfile.currentStreak,
        longestStreak: nextProfile.longestStreak,
        lastPracticeDate: nextProfile.lastPracticeDate,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Offline-safe fallback already saved
    }
  }

  return {
    nextSolfeggioStore,
    nextMainStore: {
      ...currentMainStore,
      profile: nextProfile,
    },
    xpEarned,
    passedNow,
    newlyPassed,
  };
}

export interface RecordedSectionSkipOutcome {
  nextSolfeggioStore: SolfeggioStoreState;
  nextMainStore: LocalStoreSnapshot;
  skipResult: SectionSkipExamQualification;
  xpEarned: number;
  newlyUnlockedSection: boolean;
}

/**
 * Records a completed Solfeggio Section Skip Exam attempt (Rhythmic or Melodic).
 * Passing unlocks the target section immediately so advanced conservatory students
 * can jump directly to the next section without repeating foundational levels.
 */
export async function recordSectionSkipExamSession(
  currentMainStore: LocalStoreSnapshot,
  currentSolfeggio: SolfeggioStoreState,
  targetSectionId: SolfeggioSectionId,
  evaluation: SolfeggioEvaluationResult,
  runContext?: { guideEnabled?: boolean; courseType?: SolfeggioCourseType },
): Promise<RecordedSectionSkipOutcome> {
  const guideEnabled = Boolean(runContext?.guideEnabled);
  const courseType: SolfeggioCourseType = runContext?.courseType ?? evaluation.courseType;
  const skipResult = evaluateSectionSkipExam(targetSectionId, evaluation, {
    guideEnabled,
    courseType,
  });
  const prevUnlockedMelodic = currentSolfeggio.unlockedMelodicSections ?? [];
  const prevUnlockedRhythmic = currentSolfeggio.unlockedRhythmicSections ?? [];
  const prevUnlocked = courseType === 'rhythmic' ? prevUnlockedRhythmic : prevUnlockedMelodic;
  const alreadyUnlocked = prevUnlocked.includes(targetSectionId);
  const newlyUnlockedSection = skipResult.passed && !alreadyUnlocked;
  const nextUnlocked: SolfeggioSectionId[] = newlyUnlockedSection
    ? [...prevUnlocked, targetSectionId]
    : prevUnlocked;

  const nowIso = new Date().toISOString();
  const xpEarned = Math.max(20, evaluation.baseXp + (newlyUnlockedSection ? 60 : 0));

  const qualifiesForStreak = isQualifyingStreakSession({
    totalQuestions: evaluation.soundedCount,
    accuracyPct: evaluation.overallAccuracyPct,
  });
  const streakInfo = qualifiesForStreak
    ? computeNextStreak(
        currentMainStore.profile.lastPracticeDate,
        currentMainStore.profile.currentStreak,
        currentMainStore.profile.longestStreak,
      )
    : {
        currentStreak: currentMainStore.profile.currentStreak,
        longestStreak: currentMainStore.profile.longestStreak,
        lastPracticeDate: currentMainStore.profile.lastPracticeDate,
      };

  const sessionRecord: SolfeggioSessionRecord = {
    id: `solf_skip_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    moduleId: evaluation.moduleId,
    courseType: evaluation.courseType,
    exerciseId: evaluation.exerciseId,
    bpm: evaluation.bpm,
    inputMode: evaluation.inputMode,
    guideEnabled,
    qualifiedForUnlock: skipResult.passed,
    overallAccuracyPct: evaluation.overallAccuracyPct,
    timingAccuracyPct: evaluation.timingAccuracyPct,
    pitchAccuracyPct: evaluation.pitchAccuracyPct,
    meanAbsDeltaMs: evaluation.meanAbsDeltaMs,
    soundedCount: evaluation.soundedCount,
    xpEarned,
    consistencyBonusXp: 0,
    seal: computeSolfeggioSeal(evaluation.overallAccuracyPct, evaluation.meanAbsDeltaMs, 1),
    completedAt: nowIso,
  };

  const nextSolfeggioStore: SolfeggioStoreState = {
    ...currentSolfeggio,
    unlockedMelodicSections:
      courseType === 'melodic' ? nextUnlocked : prevUnlockedMelodic,
    unlockedRhythmicSections:
      courseType === 'rhythmic' ? nextUnlocked : prevUnlockedRhythmic,
    sessions: [sessionRecord, ...currentSolfeggio.sessions].slice(0, 60),
  };
  saveSolfeggioStore(nextSolfeggioStore);

  const nextProfile: UserProfile = {
    ...currentMainStore.profile,
    totalXp: Math.min(10000000, currentMainStore.profile.totalXp + xpEarned),
    currentStreak: streakInfo.currentStreak,
    longestStreak: streakInfo.longestStreak,
    lastPracticeDate: streakInfo.lastPracticeDate,
  };
  saveLocalSnapshot(nextProfile, currentMainStore.masteryMap, currentMainStore.sessions);

  const user = auth?.currentUser;
  if (user && db && navigator.onLine) {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        totalXp: nextProfile.totalXp,
        currentStreak: nextProfile.currentStreak,
        longestStreak: nextProfile.longestStreak,
        lastPracticeDate: nextProfile.lastPracticeDate,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Offline-safe fallback already saved
    }
  }

  return {
    nextSolfeggioStore,
    nextMainStore: {
      ...currentMainStore,
      profile: nextProfile,
    },
    skipResult,
    xpEarned,
    newlyUnlockedSection,
  };
}


