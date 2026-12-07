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
import { updateTopicMasteryAfterSession } from '../shared/learningEngine';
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
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadLocalSnapshot(): LocalStoreSnapshot {
  const profile = safeParse<UserProfile>(localStorage.getItem(LOCAL_PROFILE_KEY), createDefaultProfile());
  const masteryMap = safeParse<Partial<Record<TopicId, TopicMastery>>>(
    localStorage.getItem(LOCAL_MASTERY_KEY),
    {},
  );
  const sessions = safeParse<PracticeSessionRecord[]>(localStorage.getItem(LOCAL_SESSIONS_KEY), []);
  const queue = safeParse<unknown[]>(localStorage.getItem(LOCAL_SYNC_QUEUE_KEY), []);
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

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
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
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextStreak = lastPracticeDate === yesterday ? currentStreak + 1 : 1;
  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(longestStreak, nextStreak),
    lastPracticeDate: today,
  };
}

function sanitizeFocusTopics(topics: TopicId[]): TopicId[] {
  const valid = new Set(TOPIC_ORDER);
  return Array.from(new Set(topics.filter((t) => valid.has(t)))).slice(0, 10);
}

function sanitizeReminderDays(days: number[]): number[] {
  return Array.from(new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).slice(0, 7);
}

function sanitizeReminderTime(time: string): string {
  return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time) ? time : '19:00';
}

function sanitizeSkillLevel(level: SkillLevel): SkillLevel {
  return ['beginner', 'intermediate', 'advanced'].includes(level) ? level : 'beginner';
}

/**
 * Ensures the parent /users/{uid} document exists in Firestore and loads cloud progress.
 */
export async function syncWithFirestoreOnLogin(
  uid: string,
  displayName: string,
): Promise<LocalStoreSnapshot> {
  const local = loadLocalSnapshot();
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
        skillLevel: sanitizeSkillLevel(data.skillLevel as SkillLevel),
        dailyGoalMinutes: Number(data.dailyGoalMinutes || 15),
        dailyGoalQuestions: Number(data.dailyGoalQuestions || 12),
        focusTopics: sanitizeFocusTopics((data.focusTopics as TopicId[]) || mergedProfile.focusTopics),
        reminderEnabled: Boolean(data.reminderEnabled),
        reminderTime: sanitizeReminderTime(String(data.reminderTime || '19:00')),
        reminderDays: sanitizeReminderDays((data.reminderDays as number[]) || [1, 2, 3, 4, 5]),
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
    handleFirestoreError(error, OperationType.WRITE, userPath);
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
    handleFirestoreError(error, OperationType.LIST, masteryPath);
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
    // If composite index is still building or offline, keep local sessions gracefully
    if (error instanceof Error && error.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(error, OperationType.LIST, sessionsPath);
    }
  }

  saveLocalSnapshot(mergedProfile, masteryMap, sessions);
  return { profile: mergedProfile, masteryMap, sessions, pendingSyncCount: 0 };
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

  const user = auth.currentUser;
  if (user && navigator.onLine) {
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
      handleFirestoreError(error, OperationType.UPDATE, userPath);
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
): Promise<LocalStoreSnapshot> {
  const user = auth.currentUser;
  const effectiveUid = user?.uid ?? current.profile.uid;
  const sessionId = `sess_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

  const nextMastery = updateTopicMasteryAfterSession(
    current.masteryMap[analytics.topicId],
    effectiveUid,
    analytics,
  );

  const streakInfo = computeUpdatedStreak(
    current.profile.lastPracticeDate,
    current.profile.currentStreak,
    current.profile.longestStreak,
  );

  const nextProfile: UserProfile = {
    ...current.profile,
    uid: effectiveUid,
    totalXp: Math.min(10000000, current.profile.totalXp + analytics.totalScore),
    currentStreak: streakInfo.currentStreak,
    longestStreak: streakInfo.longestStreak,
    lastPracticeDate: streakInfo.lastPracticeDate,
  };

  const sessionRecord: PracticeSessionRecord = {
    id: sessionId,
    userId: effectiveUid,
    topicId: analytics.topicId,
    mode: analytics.mode,
    skillLevel: analytics.skillLevel,
    totalQuestions: analytics.totalQuestions,
    correctCount: analytics.correctCount,
    accuracyPct: analytics.accuracyPct,
    avgResponseMs: analytics.avgResponseMs,
    totalScore: analytics.totalScore,
    speedBonusTotal: analytics.speedBonusTotal,
    maxStreak: analytics.maxStreak,
    seed: analytics.seed,
    weakConcepts: analytics.weakConcepts.slice(0, 15),
    completedAt: new Date().toISOString(),
  };

  const nextMasteryMap: Partial<Record<TopicId, TopicMastery>> = {
    ...current.masteryMap,
    [analytics.topicId]: nextMastery,
  };
  const nextSessions = [sessionRecord, ...current.sessions].slice(0, 80);
  saveLocalSnapshot(nextProfile, nextMasteryMap, nextSessions);

  if (user && navigator.onLine) {
    await writeSessionBundleToFirestore(user.uid, sessionId, analytics, nextMastery, nextProfile);
    return {
      profile: nextProfile,
      masteryMap: nextMasteryMap,
      sessions: nextSessions,
      pendingSyncCount: current.pendingSyncCount,
    };
  }

  // Queue for offline sync when connectivity returns
  const queue = safeParse<PendingSyncItem[]>(localStorage.getItem(LOCAL_SYNC_QUEUE_KEY), []);
  queue.push({ sessionId, analytics, mastery: nextMastery });
  localStorage.setItem(LOCAL_SYNC_QUEUE_KEY, JSON.stringify(queue.slice(-30)));

  return {
    profile: nextProfile,
    masteryMap: nextMasteryMap,
    sessions: nextSessions,
    pendingSyncCount: queue.length,
  };
}

async function writeSessionBundleToFirestore(
  uid: string,
  sessionId: string,
  analytics: SessionAnalytics,
  mastery: TopicMastery,
  profile: UserProfile,
): Promise<void> {
  // 1. Update user progress counters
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
    handleFirestoreError(error, OperationType.UPDATE, userPath);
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
    handleFirestoreError(error, OperationType.WRITE, masteryPath);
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
    handleFirestoreError(error, OperationType.CREATE, sessionPath);
  }
}

export async function flushOfflineSyncQueue(profile: UserProfile): Promise<number> {
  const user = auth.currentUser;
  if (!user || !navigator.onLine) return 0;

  const queue = safeParse<PendingSyncItem[]>(localStorage.getItem(LOCAL_SYNC_QUEUE_KEY), []);
  if (queue.length === 0) return 0;

  let synced = 0;
  for (const item of queue) {
    await writeSessionBundleToFirestore(
      user.uid,
      item.sessionId,
      item.analytics,
      { ...item.mastery, userId: user.uid },
      { ...profile, uid: user.uid },
    );
    synced += 1;
  }

  localStorage.setItem(LOCAL_SYNC_QUEUE_KEY, JSON.stringify([]));
  return synced;
}
