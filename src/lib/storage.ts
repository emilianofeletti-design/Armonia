import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { TOPIC_ORDER } from '../shared/musicData';
import type {
  PracticeSessionRecord,
  SessionAnalytics,
  SkillLevel,
  TopicId,
  TopicMastery,
  UserProfile,
} from '../shared/types';
import {
  applyPlacementExamPass,
  computeConsistencyBonus,
  isPlacementExamPassed,
  isQualifyingStreakSession,
  toLocalIsoDate,
  updateTopicMasteryAfterSession,
} from '../shared/learningEngine';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

const LOCAL_PROFILE_KEY = 'armonia_profile_v1';
const LOCAL_MASTERY_KEY = 'armonia_mastery_v1';
const LOCAL_SESSIONS_KEY = 'armonia_sessions_v1';
const LOCAL_SYNC_QUEUE_KEY = 'armonia_sync_queue_v1';

export interface LocalStoreSnapshot {
  profile: UserProfile;
  masteryMap: Partial<Record<TopicId, TopicMastery>>;
  sessions: PracticeSessionRecord[];
  pendingSyncCount: number;
}

export function createDefaultProfile(uid = 'local-guest', displayName = 'Studente'): UserProfile {
  return {
    uid,
    displayName: displayName.slice(0, 80) || 'Studente',
    skillLevel: 'beginner',
    dailyGoalMinutes: 15,
    dailyGoalQuestions: 12,
    focusTopics: ['notazione', 'scala-cromatica', 'scale-maggiori'],
    reminderEnabled: false,
    reminderTime: '19:00',
    reminderDays: [1, 2, 3, 4, 5],
    totalXp: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastPracticeDate: '',
  };
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function sanitizeFocusTopics(topics: unknown): TopicId[] {
  if (!Array.isArray(topics)) return ['notazione', 'scala-cromatica', 'scale-maggiori'];
  const valid = new Set(TOPIC_ORDER);
  const cleaned = Array.from(new Set(topics.filter((t): t is TopicId => typeof t === 'string' && valid.has(t as TopicId)))).slice(0, 12);
  return cleaned.length > 0 ? cleaned : ['notazione'];
}

function sanitizeReminderDays(days: unknown): number[] {
  if (!Array.isArray(days)) return [1, 2, 3, 4, 5];
  return Array.from(new Set(days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))).slice(0, 7);
}

function sanitizeReminderTime(time: unknown): string {
  return typeof time === 'string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time) ? time : '19:00';
}

function sanitizeSkillLevel(level: unknown): SkillLevel {
  return level === 'beginner' || level === 'intermediate' || level === 'advanced' ? level : 'beginner';
}

function normalizeProfile(raw: unknown): UserProfile {
  const def = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<UserProfile>;
  return {
    uid: typeof r.uid === 'string' && r.uid.trim() ? r.uid.slice(0, 128) : def.uid,
    displayName: typeof r.displayName === 'string' && r.displayName.trim() ? r.displayName.slice(0, 80) : def.displayName,
    skillLevel: sanitizeSkillLevel(r.skillLevel),
    dailyGoalMinutes:
      typeof r.dailyGoalMinutes === 'number' && Number.isFinite(r.dailyGoalMinutes)
        ? Math.min(120, Math.max(5, Math.round(r.dailyGoalMinutes)))
        : def.dailyGoalMinutes,
    dailyGoalQuestions:
      typeof r.dailyGoalQuestions === 'number' && Number.isFinite(r.dailyGoalQuestions)
        ? Math.min(100, Math.max(5, Math.round(r.dailyGoalQuestions)))
        : def.dailyGoalQuestions,
    focusTopics: sanitizeFocusTopics(r.focusTopics),
    reminderEnabled: Boolean(r.reminderEnabled),
    reminderTime: sanitizeReminderTime(r.reminderTime),
    reminderDays: sanitizeReminderDays(r.reminderDays),
    totalXp:
      typeof r.totalXp === 'number' && Number.isFinite(r.totalXp)
        ? Math.min(10000000, Math.max(0, Math.round(r.totalXp)))
        : 0,
    currentStreak:
      typeof r.currentStreak === 'number' && Number.isFinite(r.currentStreak)
        ? Math.min(10000, Math.max(0, Math.round(r.currentStreak)))
        : 0,
    longestStreak:
      typeof r.longestStreak === 'number' && Number.isFinite(r.longestStreak)
        ? Math.min(10000, Math.max(0, Math.round(r.longestStreak)))
        : 0,
    lastPracticeDate: typeof r.lastPracticeDate === 'string' ? r.lastPracticeDate.slice(0, 10) : '',
  };
}

export function loadLocalSnapshot(): LocalStoreSnapshot {
  const rawProfile = safeParse<unknown>(localStorage.getItem(LOCAL_PROFILE_KEY), null);
  const profile = normalizeProfile(rawProfile);

  const rawMastery = safeParse<unknown>(localStorage.getItem(LOCAL_MASTERY_KEY), {});
  const masteryMap: Partial<Record<TopicId, TopicMastery>> =
    rawMastery && typeof rawMastery === 'object' && !Array.isArray(rawMastery)
      ? (rawMastery as Partial<Record<TopicId, TopicMastery>>)
      : {};

  const rawSessions = safeParse<unknown>(localStorage.getItem(LOCAL_SESSIONS_KEY), []);
  const sessions = Array.isArray(rawSessions) ? (rawSessions as PracticeSessionRecord[]) : [];

  const rawQueue = safeParse<unknown>(localStorage.getItem(LOCAL_SYNC_QUEUE_KEY), []);
  const queue = Array.isArray(rawQueue) ? rawQueue : [];

  return { profile, masteryMap, sessions, pendingSyncCount: queue.length };
}

export function saveLocalSnapshot(
  profile: UserProfile,
  masteryMap: Partial<Record<TopicId, TopicMastery>>,
  sessions: PracticeSessionRecord[],
): void {
  localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  localStorage.setItem(LOCAL_MASTERY_KEY, JSON.stringify(masteryMap));
  localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(sessions.slice(0, 80)));
}

export function clearLocalSnapshotOnSignOut(): LocalStoreSnapshot {
  const fresh = createDefaultProfile();
  saveLocalSnapshot(fresh, {}, []);
  localStorage.setItem(LOCAL_SYNC_QUEUE_KEY, JSON.stringify([]));
  return {
    profile: fresh,
    masteryMap: {},
    sessions: [],
    pendingSyncCount: 0,
  };
}

function getTodayIsoDate(): string {
  return toLocalIsoDate(new Date());
}

function getYesterdayIsoDate(): string {
  const now = new Date();
  return toLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
}

function computeUpdatedStreak(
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

function isFirestorePermissionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const msg = error instanceof Error ? error.message : String(error);
  return code === 'permission-denied' || msg.includes('Missing or insufficient permissions');
}

function isFirestoreNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const msg = error instanceof Error ? error.message : String(error);
  return code === 'not-found' || msg.includes('No document to update');
}

/**
 * Ensures the parent /users/{uid} document exists in Firestore and loads cloud progress.
 * Isolates caches cleanly when switching between accounts.
 */
export async function syncWithFirestoreOnLogin(
  uid: string,
  displayName: string,
): Promise<LocalStoreSnapshot> {
  const rawLocal = loadLocalSnapshot();
  // Only carry over unauthenticated guest progress or same-UID local cache
  const canMergeLocal = rawLocal.profile.uid === 'local-guest' || rawLocal.profile.uid === uid;
  const local: LocalStoreSnapshot = canMergeLocal
    ? rawLocal
    : {
        profile: createDefaultProfile(uid, displayName),
        masteryMap: {},
        sessions: [],
        pendingSyncCount: 0,
      };

  if (!db) {
    return local;
  }

  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let mergedProfile: UserProfile = {
    ...local.profile,
    uid,
    displayName: (displayName || local.profile.displayName || 'Studente').slice(0, 80),
  };

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      mergedProfile = {
        uid,
        displayName: String(data.displayName || mergedProfile.displayName).slice(0, 80),
        skillLevel: sanitizeSkillLevel(data.skillLevel),
        dailyGoalMinutes: Number(data.dailyGoalMinutes || 15),
        dailyGoalQuestions: Number(data.dailyGoalQuestions || 12),
        focusTopics: sanitizeFocusTopics(data.focusTopics ?? mergedProfile.focusTopics),
        reminderEnabled: Boolean(data.reminderEnabled),
        reminderTime: sanitizeReminderTime(data.reminderTime),
        reminderDays: sanitizeReminderDays(data.reminderDays),
        totalXp: Math.max(Number(data.totalXp || 0), local.profile.totalXp),
        currentStreak: Math.max(Number(data.currentStreak || 0), local.profile.currentStreak),
        longestStreak: Math.max(Number(data.longestStreak || 0), local.profile.longestStreak),
        lastPracticeDate: String(data.lastPracticeDate || local.profile.lastPracticeDate || '').slice(0, 10),
      };
    } else {
      await setDoc(userRef, {
        uid,
        displayName: mergedProfile.displayName,
        skillLevel: sanitizeSkillLevel(mergedProfile.skillLevel),
        dailyGoalMinutes: Math.min(120, Math.max(5, Math.round(mergedProfile.dailyGoalMinutes))),
        dailyGoalQuestions: Math.min(100, Math.max(5, Math.round(mergedProfile.dailyGoalQuestions))),
        focusTopics: sanitizeFocusTopics(mergedProfile.focusTopics),
        reminderEnabled: Boolean(mergedProfile.reminderEnabled),
        reminderTime: sanitizeReminderTime(mergedProfile.reminderTime),
        reminderDays: sanitizeReminderDays(mergedProfile.reminderDays),
        totalXp: Math.max(0, Math.round(mergedProfile.totalXp)),
        currentStreak: Math.max(0, Math.round(mergedProfile.currentStreak)),
        longestStreak: Math.max(0, Math.round(mergedProfile.longestStreak)),
        lastPracticeDate: mergedProfile.lastPracticeDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
    // Transient offline/network error: keep local snapshot seamlessly
    saveLocalSnapshot(mergedProfile, local.masteryMap, local.sessions);
    return { ...local, profile: mergedProfile };
  }

  // Load topicMastery subcollection (bounded + scoped by userId to satisfy rules)
  const masteryMap: Partial<Record<TopicId, TopicMastery>> = { ...local.masteryMap };
  const masteryPath = `users/${uid}/topicMastery`;
  try {
    const q = query(collection(db, masteryPath), where('userId', '==', uid), limit(20));
    const snaps = await getDocs(q);
    snaps.forEach((docSnap) => {
      const d = docSnap.data();
      const topicId = d.topicId as TopicId;
      masteryMap[topicId] = {
        userId: uid,
        topicId,
        quizMastery: Number(d.quizMastery || 0),
        earMastery: Number(d.earMastery || 0),
        questionsAnswered: Number(d.questionsAnswered || 0),
        correctAnswers: Number(d.correctAnswers || 0),
        avgResponseMs: Number(d.avgResponseMs || 0),
        bestScore: Number(d.bestScore || 0),
        currentLevel: Number(d.currentLevel || 1),
        easeFactor: Number(d.easeFactor || 2.5),
        intervalDays: Number(d.intervalDays || 0),
        nextReviewAt: String(d.nextReviewAt || new Date().toISOString()),
        recentHashes: Array.isArray(d.recentHashes) ? (d.recentHashes as string[]).slice(0, 40) : [],
      };
    });
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      handleFirestoreError(error, OperationType.LIST, masteryPath);
    }
  }

  // Load recent practice sessions (bounded limit 40)
  let sessions: PracticeSessionRecord[] = [...local.sessions];
  const sessionsPath = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, sessionsPath),
      where('userId', '==', uid),
      orderBy('completedAt', 'desc'),
      limit(40),
    );
    const snaps = await getDocs(q);
    const cloudSessions: PracticeSessionRecord[] = [];
    snaps.forEach((docSnap) => {
      const d = docSnap.data();
      const completedAt =
        d.completedAt && typeof d.completedAt.toDate === 'function'
          ? d.completedAt.toDate().toISOString()
          : new Date().toISOString();
      cloudSessions.push({
        id: docSnap.id,
        userId: uid,
        topicId: d.topicId as TopicId,
        mode: d.mode,
        skillLevel: d.skillLevel,
        totalQuestions: Number(d.totalQuestions || 1),
        correctCount: Number(d.correctCount || 0),
        accuracyPct: Number(d.accuracyPct || 0),
        avgResponseMs: Number(d.avgResponseMs || 0),
        totalScore: Number(d.totalScore || 0),
        speedBonusTotal: Number(d.speedBonusTotal || 0),
        maxStreak: Number(d.maxStreak || 0),
        seed: Number(d.seed || 0),
        weakConcepts: Array.isArray(d.weakConcepts) ? (d.weakConcepts as string[]).slice(0, 15) : [],
        completedAt,
      });
    });
    if (cloudSessions.length > 0) {
      sessions = cloudSessions;
    }
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      handleFirestoreError(error, OperationType.LIST, sessionsPath);
    }
  }

  saveLocalSnapshot(mergedProfile, masteryMap, sessions);
  return {
    profile: mergedProfile,
    masteryMap,
    sessions,
    pendingSyncCount: rawLocal.pendingSyncCount,
  };
}

export async function persistStudyPlan(
  current: LocalStoreSnapshot,
  patch: Pick<
    UserProfile,
    | 'displayName'
    | 'skillLevel'
    | 'dailyGoalMinutes'
    | 'dailyGoalQuestions'
    | 'focusTopics'
    | 'reminderEnabled'
    | 'reminderTime'
    | 'reminderDays'
  >,
): Promise<LocalStoreSnapshot> {
  const updatedProfile: UserProfile = {
    ...current.profile,
    displayName: patch.displayName.trim().slice(0, 80) || 'Studente',
    skillLevel: sanitizeSkillLevel(patch.skillLevel),
    dailyGoalMinutes: Math.min(120, Math.max(5, Math.round(patch.dailyGoalMinutes))),
    dailyGoalQuestions: Math.min(100, Math.max(5, Math.round(patch.dailyGoalQuestions))),
    focusTopics: sanitizeFocusTopics(patch.focusTopics),
    reminderEnabled: Boolean(patch.reminderEnabled),
    reminderTime: sanitizeReminderTime(patch.reminderTime),
    reminderDays: sanitizeReminderDays(patch.reminderDays),
  };

  saveLocalSnapshot(updatedProfile, current.masteryMap, current.sessions);

  const user = auth?.currentUser;
  if (user && db && navigator.onLine) {
    const userPath = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: updatedProfile.displayName,
        skillLevel: updatedProfile.skillLevel,
        dailyGoalMinutes: updatedProfile.dailyGoalMinutes,
        dailyGoalQuestions: updatedProfile.dailyGoalQuestions,
        focusTopics: updatedProfile.focusTopics,
        reminderEnabled: updatedProfile.reminderEnabled,
        reminderTime: updatedProfile.reminderTime,
        reminderDays: updatedProfile.reminderDays,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (isFirestoreNotFoundError(error)) {
        try {
          await setDoc(doc(db, 'users', user.uid), {
            uid: user.uid,
            displayName: updatedProfile.displayName,
            skillLevel: updatedProfile.skillLevel,
            dailyGoalMinutes: updatedProfile.dailyGoalMinutes,
            dailyGoalQuestions: updatedProfile.dailyGoalQuestions,
            focusTopics: updatedProfile.focusTopics,
            reminderEnabled: updatedProfile.reminderEnabled,
            reminderTime: updatedProfile.reminderTime,
            reminderDays: updatedProfile.reminderDays,
            totalXp: Math.max(0, Math.round(updatedProfile.totalXp)),
            currentStreak: Math.max(0, Math.round(updatedProfile.currentStreak)),
            longestStreak: Math.max(0, Math.round(updatedProfile.longestStreak)),
            lastPracticeDate: updatedProfile.lastPracticeDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (createError) {
          if (isFirestorePermissionError(createError)) {
            handleFirestoreError(createError, OperationType.WRITE, userPath);
          }
        }
      } else if (isFirestorePermissionError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
      // Transient offline failure: local preferences remain saved safely
    }
  }

  return { ...current, profile: updatedProfile };
}

interface PendingSyncItem {
  sessionId: string;
  analytics: SessionAnalytics;
  mastery: TopicMastery;
}

export async function recordCompletedSession(
  current: LocalStoreSnapshot,
  analytics: SessionAnalytics,
): Promise<LocalStoreSnapshot & { enrichedAnalytics: SessionAnalytics }> {
  const user = auth?.currentUser;
  const effectiveUid = user?.uid ?? current.profile.uid;
  const sessionId = `sess_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

  // Anti-farming streak check: only sessions with >= 5 questions AND >= 70% accuracy advance daily streak
  const qualifyingStreak = isQualifyingStreakSession(analytics);
  const streakInfo = qualifyingStreak
    ? computeUpdatedStreak(
        current.profile.lastPracticeDate,
        current.profile.currentStreak,
        current.profile.longestStreak,
      )
    : {
        currentStreak: current.profile.currentStreak,
        longestStreak: current.profile.longestStreak,
        lastPracticeDate: current.profile.lastPracticeDate,
      };

  // Consistency XP bonus (+5%/day up to +25%) only applies if accuracy >= 80%; never alters mastery %
  const consistency = computeConsistencyBonus(
    streakInfo.currentStreak,
    analytics.accuracyPct,
    analytics.totalScore,
    analytics.totalQuestions,
  );

  const placementPassed = analytics.isPlacementExam ? isPlacementExamPassed(analytics) : undefined;
  const enrichedAnalytics: SessionAnalytics = {
    ...analytics,
    totalScore: Math.min(100000, analytics.totalScore + consistency.bonusXp),
    consistencyBonusXp: consistency.bonusXp,
    consistencyMultiplier: consistency.multiplier,
    consistencyBonusPct: consistency.bonusPct,
    isQualifyingStreak: qualifyingStreak,
    placementPassed,
  };

  const nextMastery =
    enrichedAnalytics.isPlacementExam && enrichedAnalytics.placementPassed
      ? applyPlacementExamPass(
          current.masteryMap[enrichedAnalytics.topicId],
          effectiveUid,
          enrichedAnalytics.topicId,
          enrichedAnalytics,
        )
      : updateTopicMasteryAfterSession(
          current.masteryMap[enrichedAnalytics.topicId],
          effectiveUid,
          enrichedAnalytics,
        );

  const nextProfile: UserProfile = {
    ...current.profile,
    uid: effectiveUid,
    totalXp: Math.min(10000000, current.profile.totalXp + enrichedAnalytics.totalScore),
    currentStreak: streakInfo.currentStreak,
    longestStreak: streakInfo.longestStreak,
    lastPracticeDate: streakInfo.lastPracticeDate,
  };

  const sessionRecord: PracticeSessionRecord = {
    id: sessionId,
    userId: effectiveUid,
    topicId: enrichedAnalytics.topicId,
    mode: enrichedAnalytics.mode,
    skillLevel: enrichedAnalytics.skillLevel,
    totalQuestions: enrichedAnalytics.totalQuestions,
    correctCount: enrichedAnalytics.correctCount,
    accuracyPct: enrichedAnalytics.accuracyPct,
    avgResponseMs: enrichedAnalytics.avgResponseMs,
    totalScore: enrichedAnalytics.totalScore,
    speedBonusTotal: enrichedAnalytics.speedBonusTotal,
    maxStreak: enrichedAnalytics.maxStreak,
    seed: enrichedAnalytics.seed,
    weakConcepts: enrichedAnalytics.weakConcepts.slice(0, 15),
    completedAt: new Date().toISOString(),
  };

  const nextMasteryMap: Partial<Record<TopicId, TopicMastery>> = {
    ...current.masteryMap,
    [enrichedAnalytics.topicId]: nextMastery,
  };
  const nextSessions = [sessionRecord, ...current.sessions].slice(0, 80);
  saveLocalSnapshot(nextProfile, nextMasteryMap, nextSessions);

  if (user && db && navigator.onLine) {
    try {
      await writeSessionBundleToFirestore(
        user.uid,
        sessionId,
        enrichedAnalytics,
        nextMastery,
        nextProfile,
      );
      return {
        profile: nextProfile,
        masteryMap: nextMasteryMap,
        sessions: nextSessions,
        pendingSyncCount: current.pendingSyncCount,
        enrichedAnalytics,
      };
    } catch (error) {
      if (isFirestorePermissionError(error)) {
        throw error;
      }
      // Transient network error while online: fall through to local offline queue
    }
  }

  // Queue for offline sync when connectivity returns
  const queue = safeParse<PendingSyncItem[]>(localStorage.getItem(LOCAL_SYNC_QUEUE_KEY), []);
  const nextQueue = Array.isArray(queue)
    ? [...queue, { sessionId, analytics: enrichedAnalytics, mastery: nextMastery }].slice(-30)
    : [];
  localStorage.setItem(LOCAL_SYNC_QUEUE_KEY, JSON.stringify(nextQueue));

  return {
    profile: nextProfile,
    masteryMap: nextMasteryMap,
    sessions: nextSessions,
    pendingSyncCount: nextQueue.length,
    enrichedAnalytics,
  };
}

async function writeSessionBundleToFirestore(
  uid: string,
  sessionId: string,
  analytics: SessionAnalytics,
  mastery: TopicMastery,
  profile: UserProfile,
): Promise<void> {
  if (!db) return;
  // 1. Update user progress counters (or create user doc if missing)
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      totalXp: Math.min(10000000, Math.max(0, Math.round(profile.totalXp))),
      currentStreak: Math.min(10000, Math.max(0, Math.round(profile.currentStreak))),
      longestStreak: Math.min(10000, Math.max(0, Math.round(profile.longestStreak))),
      lastPracticeDate: profile.lastPracticeDate.slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isFirestoreNotFoundError(error)) {
      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName: profile.displayName.slice(0, 80) || 'Studente',
        skillLevel: sanitizeSkillLevel(profile.skillLevel),
        dailyGoalMinutes: Math.min(120, Math.max(5, Math.round(profile.dailyGoalMinutes))),
        dailyGoalQuestions: Math.min(100, Math.max(5, Math.round(profile.dailyGoalQuestions))),
        focusTopics: sanitizeFocusTopics(profile.focusTopics),
        reminderEnabled: Boolean(profile.reminderEnabled),
        reminderTime: sanitizeReminderTime(profile.reminderTime),
        reminderDays: sanitizeReminderDays(profile.reminderDays),
        totalXp: Math.min(10000000, Math.max(0, Math.round(profile.totalXp))),
        currentStreak: Math.min(10000, Math.max(0, Math.round(profile.currentStreak))),
        longestStreak: Math.min(10000, Math.max(0, Math.round(profile.longestStreak))),
        lastPracticeDate: profile.lastPracticeDate.slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (isFirestorePermissionError(error)) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    } else {
      throw error;
    }
  }

  // 2. Upsert topic mastery
  const masteryPath = `users/${uid}/topicMastery/${analytics.topicId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'topicMastery', analytics.topicId), {
      userId: uid,
      topicId: analytics.topicId,
      quizMastery: Math.min(100, Math.max(0, Math.round(mastery.quizMastery))),
      earMastery: Math.min(100, Math.max(0, Math.round(mastery.earMastery))),
      questionsAnswered: Math.min(1000000, Math.max(0, Math.round(mastery.questionsAnswered))),
      correctAnswers: Math.min(mastery.questionsAnswered, Math.max(0, Math.round(mastery.correctAnswers))),
      avgResponseMs: Math.min(600000, Math.max(0, Math.round(mastery.avgResponseMs))),
      bestScore: Math.min(100000, Math.max(0, Math.round(mastery.bestScore))),
      currentLevel: Math.min(3, Math.max(1, Math.round(mastery.currentLevel))),
      easeFactor: Number(Math.min(3.5, Math.max(1.3, mastery.easeFactor)).toFixed(2)),
      intervalDays: Math.min(3650, Math.max(0, Math.round(mastery.intervalDays))),
      nextReviewAt: mastery.nextReviewAt.slice(0, 32),
      recentHashes: mastery.recentHashes.slice(0, 40).map((h) => h.slice(0, 128)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      handleFirestoreError(error, OperationType.WRITE, masteryPath);
    }
    throw error;
  }

  // 3. Create immutable session document
  const sessionPath = `users/${uid}/sessions/${sessionId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'sessions', sessionId), {
      userId: uid,
      topicId: analytics.topicId,
      mode: analytics.mode,
      skillLevel: analytics.skillLevel,
      totalQuestions: Math.min(100, Math.max(1, analytics.totalQuestions)),
      correctCount: Math.min(analytics.totalQuestions, Math.max(0, analytics.correctCount)),
      accuracyPct: Math.min(100, Math.max(0, Math.round(analytics.accuracyPct))),
      avgResponseMs: Math.min(600000, Math.max(0, Math.round(analytics.avgResponseMs))),
      totalScore: Math.min(100000, Math.max(0, Math.round(analytics.totalScore))),
      speedBonusTotal: Math.min(50000, Math.max(0, Math.round(analytics.speedBonusTotal))),
      maxStreak: Math.min(analytics.totalQuestions, Math.max(0, analytics.maxStreak)),
      seed: Math.min(4294967295, Math.max(0, Math.round(analytics.seed))),
      weakConcepts: analytics.weakConcepts.slice(0, 15).map((w) => w.slice(0, 128)),
      completedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      handleFirestoreError(error, OperationType.CREATE, sessionPath);
    }
    throw error;
  }
}

export async function flushOfflineSyncQueue(profile: UserProfile): Promise<number> {
  const user = auth?.currentUser;
  if (!user || !db || !navigator.onLine) return 0;

  const queue = safeParse<PendingSyncItem[]>(localStorage.getItem(LOCAL_SYNC_QUEUE_KEY), []);
  if (!Array.isArray(queue) || queue.length === 0) return 0;

  let synced = 0;
  const remaining: PendingSyncItem[] = [];

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    try {
      await writeSessionBundleToFirestore(
        user.uid,
        item.sessionId,
        item.analytics,
        { ...item.mastery, userId: user.uid },
        { ...profile, uid: user.uid },
      );
      synced += 1;
    } catch (error) {
      if (isFirestorePermissionError(error)) {
        throw error;
      }
      remaining.push(...queue.slice(i));
      break;
    }
  }

  localStorage.setItem(LOCAL_SYNC_QUEUE_KEY, JSON.stringify(remaining));
  return synced;
}
