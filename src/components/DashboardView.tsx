import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Headphones,
  Lock,
  Music2,
  Play,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CURRICULUM_LESSONS, getLessonById } from '../shared/musicData';
import { SOLFEGGIO_MODULES } from '../shared/solfeggioEngine';
import type { SolfeggioModuleId, SolfeggioModuleMastery } from '../shared/solfeggioTypes';
import {
  SEAL_LABELS,
  buildDailyStudyRecommendations,
  extractActiveWeakConcepts,
  toLocalIsoDate,
} from '../shared/learningEngine';
import type {
  CurriculumProgressionSnapshot,
  MasterySeal,
  PracticeMode,
  PracticeSessionRecord,
  SkillLevel,
  TopicId,
  TopicMastery,
  UserProfile,
} from '../shared/types';
import { HorizonIllustration } from './HorizonIllustration';

interface DashboardViewProps {
  profile: UserProfile;
  masteryMap: Partial<Record<TopicId, TopicMastery>>;
  sessions: PracticeSessionRecord[];
  progression: CurriculumProgressionSnapshot;
  solfeggioMasteryMap?: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>;
  onStartPractice: (topicId: TopicId, mode: PracticeMode, level?: SkillLevel) => void;
  onStartPlacementExam: (targetTopicId: TopicId) => void;
  onStartTargetedReview: () => void;
  onOpenLesson: (topicId: TopicId) => void;
  onOpenSolfeggio?: () => void;
}

const LEVEL_LABELS: Record<SkillLevel, string> = {
  beginner: 'Principiante',
  intermediate: 'Intermedio',
  advanced: 'Avanzato',
};

const SEAL_COLOR: Record<MasterySeal, string> = {
  none: 'text-[#7D85A2]',
  bronze: 'text-[#9A5B25]',
  silver: 'text-[#4E5D78]',
  gold: 'text-[#B57B0A]',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  masteryMap,
  sessions,
  progression,
  solfeggioMasteryMap = {},
  onStartPractice,
  onStartPlacementExam,
  onStartTargetedReview,
  onOpenLesson,
  onOpenSolfeggio,
}) => {
  const solfeggioCompletedCount = Object.values(solfeggioMasteryMap).filter(
    (m) => m && m.seal !== 'none',
  ).length;
  const recommendations = buildDailyStudyRecommendations(profile, masteryMap);
  const topRec =
    recommendations.find((r) => progression.byTopic[r.topicId].unlocked) ?? recommendations[0];
  const topLesson = getLessonById(topRec.topicId);

  const activeWeak = extractActiveWeakConcepts(sessions, masteryMap);
  const activeWeakCount = activeWeak.allTags.length;
  const dueReviewCount = recommendations.filter((r) => {
    const m = masteryMap[r.topicId];
    const alreadyMastered = Boolean(m && m.quizMastery >= 85 && m.earMastery >= 80);
    return Boolean(
      !alreadyMastered &&
        progression.byTopic[r.topicId].unlocked &&
        m &&
        m.questionsAnswered > 0 &&
        r.dueForReview,
    );
  }).length;
  const flashHeadline =
    activeWeakCount > 0
      ? `${activeWeakCount} ${activeWeakCount === 1 ? 'concetto debole attivo' : 'concetti deboli attivi'} da consolidare`
      : dueReviewCount > 0
        ? `${dueReviewCount} ${dueReviewCount === 1 ? 'modulo' : 'moduli'} pronti per il ripasso programmato`
        : 'Riscaldamento veloce dai tuoi argomenti attuali';

  const todayIso = toLocalIsoDate(new Date());
  const todayQuestions = sessions
    .filter((s) => {
      const d = new Date(s.completedAt);
      return Number.isNaN(d.getTime()) ? s.completedAt.slice(0, 10) === todayIso : toLocalIsoDate(d) === todayIso;
    })
    .reduce((acc, s) => acc + s.totalQuestions, 0);
  const dailyPct = Math.min(100, Math.round((todayQuestions / Math.max(1, profile.dailyGoalQuestions)) * 100));

  const masteryValues = Object.values(masteryMap).filter((m): m is TopicMastery => Boolean(m));
  const totalAnswered = masteryValues.reduce((acc, m) => acc + m.questionsAnswered, 0);
  const totalCorrect = masteryValues.reduce((acc, m) => acc + m.correctAnswers, 0);
  const avgAccuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const weightedMsSum = masteryValues.reduce(
    (acc, m) => acc + (m.avgResponseMs > 0 ? m.avgResponseMs * m.questionsAnswered : 0),
    0,
  );
  const weightedAnswered = masteryValues.reduce(
    (acc, m) => acc + (m.avgResponseMs > 0 ? m.questionsAnswered : 0),
    0,
  );
  const avgMs = weightedAnswered > 0 ? Math.round(weightedMsSum / weightedAnswered) : 0;
  const { rank } = progression;

  return (
    <div className="space-y-4 sm:space-y-8">
      {/* Mobile Quick-Start ("Un solo passo") — Big unmistakable thumb buttons for kids & beginners */}
      <section
        aria-label="Avvio rapido"
        className="md:hidden rounded-3xl border border-[#DCE0F2] bg-white p-4 space-y-3"
      >
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-[#555C78]">Cosa vuoi fare adesso?</p>
          <h2 className="font-display text-lg font-semibold text-[#171A2B]">
            Scegli e inizia subito
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-2.5">
          {onOpenSolfeggio && (
            <button
              type="button"
              onClick={onOpenSolfeggio}
              className="w-full min-h-[58px] px-4 py-3 rounded-2xl bg-[#9E4F7E] text-white text-left flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
                  <Music2 className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight">Inizia Solfeggio</div>
                  <div className="text-[11px] text-white/85 truncate">
                    Canta o batti il tempo con lo spartito
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onStartPractice(topRec.topicId, topRec.mode, topRec.skillLevel)}
            className="w-full min-h-[58px] px-4 py-3 rounded-2xl bg-[#5562C8] text-white text-left flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
                {topRec.mode === 'ear' ? (
                  <Headphones className="w-5 h-5" />
                ) : (
                  <Play className="w-5 h-5" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold leading-tight">Allenamento di oggi</div>
                <div className="text-[11px] text-white/85 truncate">
                  {topLesson.shortTitle} · {topRec.mode === 'ear' ? 'Ascolto' : 'Quiz'}
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </section>

      {/* Editorial Hero with subtle twilight-to-indigo atmospheric background */}
      <section className="relative overflow-hidden rounded-3xl border border-[#DCE0F2] bg-white">
        <HorizonIllustration className="absolute inset-0" />
        <div className="relative z-10 p-4 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
          <div className="max-w-2xl space-y-2 sm:space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#555C78]">
              <span className="font-semibold text-[#171A2B]">Grado {rank.rankTitle}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {rank.unlockedModulesCount}/{rank.totalModulesCount} moduli attivi
              </span>
              <span aria-hidden="true">·</span>
              <span>Livello {LEVEL_LABELS[profile.skillLevel]}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-[#171A2B]">
              {topLesson.order < 10 ? `0${topLesson.order}. ` : `${topLesson.order}. `}
              {topLesson.title}
            </h1>
            <p className="text-xs sm:text-base text-[#3E445D] leading-relaxed">
              {topRec.reason}
            </p>
          </div>

          <div className="w-full lg:w-[400px] shrink-0 space-y-3 sm:space-y-4">
            {/* Daily goal progress bar */}
            <div className="space-y-1.5 rounded-2xl bg-white/80 backdrop-blur-xs border border-[#E5E8F4] p-3 sm:p-3.5">
              <div className="flex items-center justify-between text-xs text-[#555C78]">
                <span>Obiettivo quotidiano</span>
                <span className="font-mono tabular-nums font-medium text-[#171A2B]">
                  {todayQuestions} / {profile.dailyGoalQuestions} ({dailyPct}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#EEF0FA] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#9E4F7E] to-[#5562C8] transition-all duration-300"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>

            {/* Thumb-friendly side-by-side CTAs */}
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => onStartPractice(topRec.topicId, topRec.mode, topRec.skillLevel)}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[46px] sm:min-h-[48px] px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#5562C8] text-white text-xs sm:text-sm font-semibold hover:bg-[#4652B4] active:scale-[0.98] transition-all whitespace-nowrap"
              >
                {topRec.mode === 'ear' ? (
                  <Headphones className="w-4 h-4 shrink-0" />
                ) : (
                  <Play className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {topRec.mode === 'ear' ? 'Ear Training' : 'Quiz Teoria'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenLesson(topRec.topicId)}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[46px] sm:min-h-[48px] px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl border border-[#DCE0F2] bg-white/95 text-[#171A2B] text-xs sm:text-sm font-medium hover:bg-[#F4F6FC] active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-[#9E4F7E] shrink-0" />
                <span>Lezione</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-column KPI strip */}
      <section
        aria-label="Riepilogo prestazioni"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4"
      >
        <div className="rounded-2xl bg-white border border-[#E5E8F4] p-3.5 sm:p-5">
          <p className="text-xs font-medium text-[#555C78]">Serie qualificata</p>
          <p className="mt-1 sm:mt-1.5 font-mono tabular-nums text-xl sm:text-3xl font-semibold text-[#171A2B]">
            {profile.currentStreak}
            <span className="ml-1 font-sans text-xs font-normal text-[#555C78]">giorni</span>
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-[#7D85A2] font-mono tabular-nums leading-snug">
            {rank.consistencyBonusPct > 0
              ? `+${rank.consistencyBonusPct}% XP (se acc. ≥80%) · Max ${profile.longestStreak} gg`
              : `Valida con ≥5 dom. e ≥70% · Max ${profile.longestStreak} gg`}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5E8F4] p-3.5 sm:p-5">
          <p className="text-xs font-medium text-[#555C78]">Punteggio e Sigilli</p>
          <p className="mt-1 sm:mt-1.5 font-mono tabular-nums text-xl sm:text-3xl font-semibold text-[#5562C8]">
            {profile.totalXp.toLocaleString('it-IT')}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-[#7D85A2] font-mono tabular-nums leading-snug">
            {rank.goldCount} Oro · {rank.silverOrBetterCount} Arg+ · {rank.bronzeOrBetterCount} Bro+
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5E8F4] p-3.5 sm:p-5">
          <p className="text-xs font-medium text-[#555C78]">Precisione media</p>
          <p className="mt-1 sm:mt-1.5 font-mono tabular-nums text-xl sm:text-3xl font-semibold text-[#171A2B]">
            {totalAnswered > 0 ? `${avgAccuracy}%` : '—'}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-[#7D85A2] font-mono tabular-nums">
            {totalAnswered} risposte totali
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5E8F4] p-3.5 sm:p-5">
          <p className="text-xs font-medium text-[#555C78]">Velocità media</p>
          <p className="mt-1 sm:mt-1.5 font-mono tabular-nums text-xl sm:text-3xl font-semibold text-[#9E4F7E]">
            {avgMs > 0 ? `${(avgMs / 1000).toFixed(1)}s` : '—'}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-[#7D85A2]">Sigillo Oro: ≤4.5s e ≥90%</p>
        </div>
      </section>

      {/* Ripasso Mirato dagli Errori · 5 Flashcard Strip */}
      <section className="rounded-2xl bg-white border border-[#DCE0F2] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#9E4F7E]">
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>Ripasso Mirato · 5 flashcard giornaliere</span>
          </div>
          <h2 className="font-display text-base sm:text-lg font-semibold text-[#171A2B]">
            {flashHeadline}
          </h2>
          <p className="text-xs sm:text-sm text-[#555C78]">
            Sessione lampo da 5 domande selezionate dagli errori recenti e dagli argomenti in scadenza.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartTargetedReview}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[48px] px-5 rounded-xl bg-[#9E4F7E] text-white text-sm font-semibold hover:bg-[#88416B] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
        >
          <Zap className="w-4 h-4 shrink-0" />
          <span>Avvia ripasso lampo (5)</span>
        </button>
      </section>

      {/* Corso di Solfeggio Ritmico & Melodico Quick Strip */}
      {onOpenSolfeggio && (
        <section className="rounded-2xl bg-white border border-[#DCE0F2] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5562C8]">
              <Music2 className="w-3.5 h-3.5 shrink-0" />
              <span>Corso di Solfeggio · Ritmico & Melodico</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#555C78]">
                {solfeggioCompletedCount}/{SOLFEGGIO_MODULES.length} sigilli
              </span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#171A2B]">
              Lettura a prima vista con spartito live e microfono
            </h2>
            <p className="text-xs sm:text-sm text-[#555C78]">
              Esercitati su pulsazioni, suddivisioni, 3/4, 6/8 e melodie in chiave di violino con valutazione in millisecondi.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSolfeggio}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[48px] px-5 rounded-xl bg-[#5562C8] text-white text-sm font-semibold hover:bg-[#4652B4] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <Music2 className="w-4 h-4 shrink-0" />
            <span>Apri Solfeggio</span>
          </button>
        </section>
      )}

      {/* 12-Topic Interactive Curriculum Roadmap */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#171A2B]">
              Programma di Teoria ed Ear Training
            </h2>
            <p className="text-sm text-[#555C78] mt-0.5">
              Sblocca ogni modulo con Teoria ≥75% ed Ear ≥70% sul modulo precedente, oppure supera l’Esame di Sbarramento.
            </p>
          </div>
          <p className="text-xs text-[#555C78] font-mono tabular-nums">
            {rank.nextRankTitle
              ? `Prossimo grado: ${rank.nextRankTitle}`
              : 'Grado massimo: Maestro'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {CURRICULUM_LESSONS.map((lesson) => {
            const mastery = masteryMap[lesson.id];
            const prog = progression.byTopic[lesson.id];
            const quizPct = mastery?.quizMastery ?? 0;
            const earPct = mastery?.earMastery ?? 0;
            const isFocus = profile.focusTopics.includes(lesson.id);
            const rec = recommendations.find((r) => r.topicId === lesson.id);

            return (
              <article
                key={lesson.id}
                className={`min-w-0 rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-5 transition-colors ${
                  prog.unlocked
                    ? 'bg-white border-[#E5E8F4] hover:border-[#C7CEE9]'
                    : 'bg-[#FAFBFD] border-[#E5E8F4]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#555C78]">
                    <span className="font-mono tabular-nums font-medium text-[#5562C8]">
                      {String(lesson.order).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-1.5 truncate">
                      {!prog.unlocked ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[#6C7390]">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>Bloccato</span>
                        </span>
                      ) : prog.seal !== 'none' ? (
                        <span className={`inline-flex items-center gap-1 font-semibold ${SEAL_COLOR[prog.seal]}`}>
                          <Award className="w-3.5 h-3.5 shrink-0" />
                          <span>Sigillo {SEAL_LABELS[prog.seal]}</span>
                        </span>
                      ) : (
                        <span>{lesson.estimatedMinutes} min</span>
                      )}

                      {isFocus && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#9E4F7E] font-medium">Nel piano</span>
                        </>
                      )}
                      {prog.unlocked && rec?.dueForReview && mastery && mastery.questionsAnswered > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#5562C8] font-medium">Ripasso</span>
                        </>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-2 font-display text-lg font-semibold text-[#171A2B]">
                    {lesson.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-[#555C78] leading-relaxed">
                    {prog.unlocked ? lesson.subtitle : prog.lockReason}
                  </p>
                </div>

                <div className="space-y-4">
                  {/* Dual progress bars: Theory & Ear Training */}
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#F0F2FA]">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#555C78]">
                        <span>Teoria</span>
                        <span className="font-mono tabular-nums font-medium text-[#171A2B]">
                          {quizPct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#EEF0FA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#5562C8] transition-all"
                          style={{ width: `${quizPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#555C78]">
                        <span>Ear Training</span>
                        <span className="font-mono tabular-nums font-medium text-[#171A2B]">
                          {earPct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#F7EDF2] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#9E4F7E] transition-all"
                          style={{ width: `${earPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Action bar with 44px+ touch targets */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id)}
                      className="min-h-[44px] px-2.5 rounded-xl border border-[#E5E8F4] bg-[#F8F9FD] text-xs font-medium text-[#171A2B] hover:bg-[#EEF0FA] transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#555C78] shrink-0" />
                      <span>Lezione</span>
                    </button>

                    {prog.unlocked ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onStartPractice(lesson.id, 'quiz')}
                          className="min-h-[44px] px-2.5 rounded-xl bg-[#5562C8] text-xs font-medium text-white hover:bg-[#4652B4] transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>Quiz</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartPractice(lesson.id, 'ear')}
                          className="min-h-[44px] px-2.5 rounded-xl bg-[#9E4F7E] text-xs font-medium text-white hover:bg-[#88416B] transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                        >
                          <Headphones className="w-3.5 h-3.5 shrink-0" />
                          <span>Ear</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStartPlacementExam(lesson.id)}
                        className="col-span-2 min-h-[44px] px-3 rounded-xl bg-[#171A2B] text-xs font-semibold text-white hover:bg-[#272C45] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Esame di sbarramento</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Quick shortcut footer note for spaced repetition */}
      {sessions.length > 0 && (
        <section className="rounded-2xl bg-white border border-[#E5E8F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#555C78]">Ultima sessione completata</p>
            <p className="mt-1 text-sm font-semibold text-[#171A2B]">
              {getLessonById(sessions[0].topicId).title} ·{' '}
              {sessions[0].mode === 'ear' ? 'Ear Training' : 'Quiz Teoria'} ·{' '}
              <span className="font-mono tabular-nums text-[#5562C8]">
                {sessions[0].accuracyPct}% ({sessions[0].totalScore} pt)
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartPractice(sessions[0].topicId, sessions[0].mode)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#5562C8] hover:bg-[#F4F6FC] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Ripeti con nuove domande</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}
    </div>
  );
};

