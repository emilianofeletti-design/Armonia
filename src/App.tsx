import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BarChart3, BookOpen, Compass, Headphones, Music2, SlidersHorizontal } from 'lucide-react';
import type { PracticeMode, SessionAnalytics, SkillLevel, TopicId, UserProfile } from './shared/types';
import { computeCurriculumProgression } from './shared/learningEngine';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  clearLocalSnapshotOnSignOut,
  flushOfflineSyncQueue,
  loadLocalSnapshot,
  persistStudyPlan,
  recordCompletedSession,
  syncWithFirestoreOnLogin,
  type LocalStoreSnapshot,
} from './lib/storage';
import { loadSolfeggioStore, type SolfeggioStoreState } from './lib/solfeggioStorage';
import { startDailyReminderWatcher } from './lib/notifications';
import { flushPendingFeedback } from './lib/feedbackStorage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator, PWAInstallButton, PWAUpdateBanner } from './components/PWAControls';
import { DashboardView } from './components/DashboardView';
import { LessonsView } from './components/LessonsView';
import { PracticeView } from './components/PracticeView';
import { ProgressView } from './components/ProgressView';
import { SettingsAndApiView } from './components/SettingsAndApiView';
import { SolfeggioView } from './components/SolfeggioView';

type TabId = 'dashboard' | 'lessons' | 'practice' | 'solfeggio' | 'progress' | 'settings';

const NAV_ITEMS: {
  id: TabId;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: Compass },
  { id: 'lessons', label: 'Teoria', mobileLabel: 'Teoria', icon: BookOpen },
  { id: 'practice', label: 'Esercizi', mobileLabel: 'Esercizi', icon: Headphones },
  { id: 'solfeggio', label: 'Solfeggio', mobileLabel: 'Solfeggio', icon: Music2 },
  { id: 'progress', label: 'Progressi', mobileLabel: 'Progressi', icon: BarChart3 },
];

function ArmoniaApp() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [store, setStore] = useState<LocalStoreSnapshot>(() => loadLocalSnapshot());
  const [solfeggioStore, setSolfeggioStore] = useState<SolfeggioStoreState>(() =>
    loadSolfeggioStore(),
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string>('');

  const [selectedLessonTopic, setSelectedLessonTopic] = useState<TopicId>('notazione');
  const [practiceTopic, setPracticeTopic] = useState<TopicId>('notazione');
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('quiz');
  const [practiceLevel, setPracticeLevel] = useState<SkillLevel>(store.profile.skillLevel);
  const [autoStartSignal, setAutoStartSignal] = useState<number>(0);
  const [targetedReviewSignal, setTargetedReviewSignal] = useState<number>(0);
  const [placementTargetTopic, setPlacementTargetTopic] = useState<TopicId>('scale-maggiori');
  const [placementExamSignal, setPlacementExamSignal] = useState<number>(0);
  const [mobileExerciseFocused, setMobileExerciseFocused] = useState<boolean>(false);

  const isOnline = useOnlineStatus();
  const storeRef = useRef(store);
  storeRef.current = store;

  const progression = useMemo(
    () =>
      computeCurriculumProgression(
        store.masteryMap,
        store.sessions,
        store.profile.currentStreak,
      ),
    [store.masteryMap, store.sessions, store.profile.currentStreak],
  );

  // Firebase Auth listener & automatic Firestore synchronization
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && navigator.onLine) {
        try {
          const synced = await syncWithFirestoreOnLogin(
            user.uid,
            user.displayName || user.email?.split('@')[0] || 'Studente',
          );
          setStore(synced);
          const flushed = await flushOfflineSyncQueue(synced.profile);
          if (flushed > 0) {
            const refreshed = await syncWithFirestoreOnLogin(
              user.uid,
              synced.profile.displayName,
            );
            setStore(refreshed);
          }
          await flushPendingFeedback();
        } catch (err) {
          console.error('Sync warning:', err);
        }
      }
    });
    return unsubscribe;
  }, []);

  // Flush queued offline sessions and pending feedback when browser returns online
  useEffect(() => {
    if (!isOnline || !firebaseUser) return;
    void flushPendingFeedback();
    if (store.pendingSyncCount === 0) return;
    void flushOfflineSyncQueue(store.profile).then((count) => {
      if (count > 0) {
        setStore((prev) => ({ ...prev, pendingSyncCount: 0 }));
      }
    });
  }, [isOnline, firebaseUser, store.pendingSyncCount, store.profile]);

  // Daily study reminder watcher
  useEffect(() => {
    return startDailyReminderWatcher(() => ({
      enabled: storeRef.current.profile.reminderEnabled,
      time: storeRef.current.profile.reminderTime,
      days: storeRef.current.profile.reminderDays,
    }));
  }, []);

  const handleStartPractice = useCallback(
    (topicId: TopicId, mode: PracticeMode, level?: SkillLevel) => {
      const topicProg = progression.byTopic[topicId];
      if (!topicProg.unlocked) {
        setPlacementTargetTopic(topicId);
        setPlacementExamSignal((n) => n + 1);
        setActiveTab('practice');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const desiredLevel = level ?? storeRef.current.profile.skillLevel;
      const unlockedLevels = topicProg.unlockedLevels;
      const safeLevel = unlockedLevels.includes(desiredLevel)
        ? desiredLevel
        : (unlockedLevels[unlockedLevels.length - 1] ?? 'beginner');

      setPracticeTopic(topicId);
      setPracticeMode(mode);
      setPracticeLevel(safeLevel);
      setAutoStartSignal((n) => n + 1);
      setActiveTab('practice');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [progression],
  );

  const handleStartPlacementExam = useCallback((targetTopicId: TopicId) => {
    setPlacementTargetTopic(targetTopicId);
    setPlacementExamSignal((n) => n + 1);
    setActiveTab('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartTargetedReview = useCallback(() => {
    setTargetedReviewSignal((n) => n + 1);
    setActiveTab('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenLesson = useCallback((topicId: TopicId) => {
    setSelectedLessonTopic(topicId);
    setActiveTab('lessons');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSessionComplete = useCallback(async (analytics: SessionAnalytics) => {
    const updated = await recordCompletedSession(storeRef.current, analytics);
    setStore(updated);
    return updated.enrichedAnalytics;
  }, []);

  const handleSaveProfile = useCallback(
    async (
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
    ) => {
      const updated = await persistStudyPlan(storeRef.current, patch);
      setStore(updated);
      setPracticeLevel(updated.profile.skillLevel);
    },
    [],
  );

  const handleSignIn = useCallback(async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Accesso annullato o bloccato dal browser. Puoi comunque continuare offline.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setFirebaseUser(null);
    const resetStore = clearLocalSnapshotOnSignOut();
    setStore(resetStore);
    setPracticeLevel(resetStore.profile.skillLevel);
  }, []);

  const handleManualSync = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      await flushOfflineSyncQueue(storeRef.current.profile);
      const refreshed = await syncWithFirestoreOnLogin(
        firebaseUser.uid,
        storeRef.current.profile.displayName,
      );
      setStore(refreshed);
    } catch {
      setAuthError('Sincronizzazione rimandata: controlla la connessione e riprova tra poco.');
    }
  }, [firebaseUser]);

  return (
    <div
      className="min-h-screen overflow-x-clip text-[#171A2B] flex flex-col"
      style={{
        background:
          'linear-gradient(180deg, #FDF8F8 0%, #F7F7FC 28%, #F8F9FD 100%)',
      }}
    >
      {/* Desktop 3-Zone Top Bar (Compact 56px mobile header; scrolls away in short mobile landscape to maximize score height) */}
      <header className="sticky top-0 z-30 h-14 md:h-16 mobile-landscape:static mobile-landscape:h-11 bg-white/90 backdrop-blur-md border-b border-[#E5E8F4]">
        <div className="max-w-6xl mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-2 md:gap-8">
          {/* Zone 1: Clean single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-[17px] sm:text-xl font-semibold tracking-tight text-[#171A2B] whitespace-nowrap shrink-0 hover:text-[#5562C8] transition-colors"
          >
            Accordo &amp; Metro
          </button>

          {/* Zone 2: 5 clean single-line text navigation links on desktop */}
          <nav
            aria-label="Navigazione principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#555C78]"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-[#171A2B] border-[#5562C8] font-semibold'
                      : 'border-transparent hover:text-[#171A2B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Piano di Studio / Impostazioni + Single Primary Account CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              title="Piano di studio e Impostazioni"
              aria-label="Piano di studio e Impostazioni"
              className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'settings'
                  ? 'border-[#5562C8] bg-[#F7F8FE] text-[#5562C8]'
                  : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden lg:inline">Piano</span>
            </button>
            <button
              type="button"
              onClick={() => (firebaseUser ? setActiveTab('settings') : void handleSignIn())}
              className="min-h-[44px] px-3 sm:px-4 py-2 rounded-xl bg-[#171A2B] text-white text-xs font-semibold hover:bg-[#272C45] transition-colors whitespace-nowrap shrink-0"
            >
              {firebaseUser ? store.profile.displayName.split(' ')[0] : 'Accedi'}
            </button>
          </div>
        </div>
      </header>

      {authError && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="rounded-xl border border-[#EADCE5] bg-[#FDF9FB] px-4 py-2.5 text-xs text-[#9E4F7E] flex items-center justify-between gap-2">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError('')}
              className="font-semibold underline whitespace-nowrap"
            >
              Chiudi
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 min-w-0 max-w-6xl mx-auto w-full px-3.5 sm:px-6 py-4 sm:py-8 pb-28 md:pb-12 mobile-landscape:py-2.5 mobile-landscape:pb-16">
        {activeTab === 'dashboard' && (
          <DashboardView
            profile={store.profile}
            masteryMap={store.masteryMap}
            sessions={store.sessions}
            progression={progression}
            solfeggioMasteryMap={solfeggioStore.masteryMap}
            onStartPractice={handleStartPractice}
            onStartPlacementExam={handleStartPlacementExam}
            onStartTargetedReview={handleStartTargetedReview}
            onOpenLesson={handleOpenLesson}
            onOpenSolfeggio={() => {
              setActiveTab('solfeggio');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'lessons' && (
          <LessonsView
            selectedTopicId={selectedLessonTopic}
            progression={progression}
            onSelectTopic={setSelectedLessonTopic}
            onStartPractice={handleStartPractice}
            onStartPlacementExam={handleStartPlacementExam}
          />
        )}

        {activeTab === 'practice' && (
          <PracticeView
            profile={store.profile}
            initialTopicId={practiceTopic}
            initialMode={practiceMode}
            initialLevel={practiceLevel}
            autoStartSignal={autoStartSignal}
            targetedReviewSignal={targetedReviewSignal}
            placementTargetTopic={placementTargetTopic}
            placementExamSignal={placementExamSignal}
            masteryMap={store.masteryMap}
            sessions={store.sessions}
            progression={progression}
            onSessionComplete={handleSessionComplete}
            onReturnDashboard={() => {
              setMobileExerciseFocused(false);
              setActiveTab('dashboard');
            }}
            onExerciseFocusChange={setMobileExerciseFocused}
          />
        )}

        {activeTab === 'solfeggio' && (
          <SolfeggioView
            mainStore={store}
            solfeggioStore={solfeggioStore}
            onUpdateStores={(nextMain, nextSolf) => {
              setStore(nextMain);
              setSolfeggioStore(nextSolf);
            }}
            onExerciseFocusChange={setMobileExerciseFocused}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            masteryMap={store.masteryMap}
            sessions={store.sessions}
            progression={progression}
            solfeggioMasteryMap={solfeggioStore.masteryMap}
            unlockedMelodicSections={solfeggioStore.unlockedMelodicSections}
            unlockedRhythmicSections={solfeggioStore.unlockedRhythmicSections}
            onStartPractice={handleStartPractice}
            onStartPlacementExam={handleStartPlacementExam}
            onOpenSolfeggio={() => {
              setActiveTab('solfeggio');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsAndApiView
            profile={store.profile}
            firebaseUser={firebaseUser}
            pendingSyncCount={store.pendingSyncCount}
            onSaveProfile={handleSaveProfile}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncNow={handleManualSync}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-[#E5E8F4] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-[#7D85A2]">
          <span>Accordo &amp; Metro · Progetto gratuito e open source per lo studio di teoria, armonia e solfeggio</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                window.setTimeout(() => {
                  document.getElementById('feedback-box')?.scrollIntoView({ behavior: 'smooth' });
                }, 60);
              }}
              className="hover:text-[#5562C8] transition-colors"
            >
              Segnala bug o consiglio
            </button>
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#5562C8] transition-colors"
            >
              Documentazione API OpenAPI 3.0
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (Hidden during active exercises to prevent accidental exits) */}
      {!mobileExerciseFocused && (
        <nav
          aria-label="Navigazione mobile"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E8F4] pb-safe"
        >
          <div className="grid grid-cols-5 h-16 mobile-landscape:h-11 items-center">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMobileExerciseFocused(false);
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`min-h-[44px] mobile-landscape:min-h-[40px] flex flex-col mobile-landscape:flex-row items-center justify-center gap-1 mobile-landscape:gap-1.5 transition-colors ${
                    active ? 'text-[#5562C8]' : 'text-[#6A7291]'
                  }`}
                >
                  <Icon className="w-5 h-5 mobile-landscape:w-4 mobile-landscape:h-4" />
                  <span className="text-[10px] font-medium tracking-tight leading-none">
                    {item.mobileLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <PWAUpdateBanner />
      <OfflineIndicator pendingSyncCount={store.pendingSyncCount} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ArmoniaApp />
    </ErrorBoundary>
  );
}
