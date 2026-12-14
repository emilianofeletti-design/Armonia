import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { computeConsistencyBonus, isQualifyingStreakSession, toLocalIsoDate } from '../shared/learningEngine';
import { computeSolfeggioSeal } from '../shared/solfeggioEngine';
import type {
  MelodicGuideTimbre,
  MelodicVoiceOctaveShift,
  SolfeggioEvaluationResult,
  SolfeggioInputMode,
  SolfeggioModuleId,
  SolfeggioModuleMastery,
  SolfeggioSessionRecord,
} from '../shared/solfeggioTypes';
import type { MasterySeal, UserProfile } from '../shared/types';
import { auth, db } from './firebase';
import { saveLocalSnapshot, type LocalStoreSnapshot } from './storage';

const SOLFEGGIO_STORAGE_KEY = 'armonia_solfeggio_v1';

export interface SolfeggioStoreState {
  masteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>;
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

    return {
      masteryMap:
        parsed.masteryMap && typeof parsed.masteryMap === 'object' && !Array.isArray(parsed.masteryMap)
          ? parsed.masteryMap
          : {},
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
}

/**
 * Records a completed Solfeggio session locally and credits qualified XP + daily streak
 * into the main Armonia UserProfile cleanly (strictly respecting existing Firestore schema).
 */
export async function recordCompletedSolfeggioSession(
  currentMainStore: LocalStoreSnapshot,
  currentSolfeggio: SolfeggioStoreState,
  evaluation: SolfeggioEvaluationResult,
): Promise<RecordedSolfeggioOutcome> {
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

  const attemptSeal = computeSolfeggioSeal(
    evaluation.overallAccuracyPct,
    evaluation.meanAbsDeltaMs,
    1,
  );
  const highestSeal: MasterySeal =
    prevMastery && SEAL_RANK[prevMastery.seal] > SEAL_RANK[attemptSeal]
      ? prevMastery.seal
      : attemptSeal;

  const updatedModuleMastery: SolfeggioModuleMastery = {
    moduleId: evaluation.moduleId,
    attempts: prevAttempts + 1,
    bestAccuracyPct: Math.max(prevMastery?.bestAccuracyPct ?? 0, evaluation.overallAccuracyPct),
    bestTimingAccuracyPct: Math.max(
      prevMastery?.bestTimingAccuracyPct ?? 0,
      evaluation.timingAccuracyPct,
    ),
    bestPitchAccuracyPct: Math.max(
      prevMastery?.bestPitchAccuracyPct ?? 0,
      evaluation.pitchAccuracyPct,
    ),
    bestMeanAbsDeltaMs:
      prevMastery && prevMastery.attempts > 0
        ? Math.min(prevMastery.bestMeanAbsDeltaMs, evaluation.meanAbsDeltaMs)
        : evaluation.meanAbsDeltaMs,
    lastAccuracyPct: evaluation.overallAccuracyPct,
    lastMeanAbsDeltaMs: evaluation.meanAbsDeltaMs,
    seal: highestSeal,
    lastPracticedAt: nowIso,
  };

  const sessionRecord: SolfeggioSessionRecord = {
    id: `solf_sess_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    moduleId: evaluation.moduleId,
    courseType: evaluation.courseType,
    bpm: evaluation.bpm,
    inputMode: evaluation.inputMode,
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

  const nextSolfeggioStore: SolfeggioStoreState = {
    ...currentSolfeggio,
    masteryMap: {
      ...currentSolfeggio.masteryMap,
      [evaluation.moduleId]: updatedModuleMastery,
    },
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
    newModuleSeal: highestSeal,
  };
}
