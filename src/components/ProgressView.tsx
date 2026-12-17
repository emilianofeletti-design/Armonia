import React from 'react';
import { Award, Lock, Music2, ShieldCheck } from 'lucide-react';
import { CURRICULUM_LESSONS, getLessonById } from '../shared/musicData';
import { SEAL_LABELS } from '../shared/learningEngine';
import {
  computeSolfeggioProgression,
  MELODIC_SECTION_MAP,
  RHYTHMIC_SECTION_MAP,
  SOLFEGGIO_MODULES,
} from '../shared/solfeggioEngine';
import type {
  SolfeggioModuleId,
  SolfeggioModuleMastery,
  SolfeggioSectionId,
} from '../shared/solfeggioTypes';
import type {
  CurriculumProgressionSnapshot,
  MasterySeal,
  PracticeMode,
  PracticeSessionRecord,
  TopicId,
  TopicMastery,
} from '../shared/types';

interface ProgressViewProps {
  masteryMap: Partial<Record<TopicId, TopicMastery>>;
  sessions: PracticeSessionRecord[];
  progression: CurriculumProgressionSnapshot;
  solfeggioMasteryMap?: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>;
  unlockedMelodicSections?: SolfeggioSectionId[];
  unlockedRhythmicSections?: SolfeggioSectionId[];
  onStartPractice: (topicId: TopicId, mode: PracticeMode) => void;
  onStartPlacementExam: (targetTopicId: TopicId) => void;
  onOpenSolfeggio?: () => void;
}

const SEAL_TEXT_STYLE: Record<MasterySeal, string> = {
  none: 'text-[#7D85A2]',
  bronze: 'text-[#9A5B25] font-semibold',
  silver: 'text-[#4E5D78] font-semibold',
  gold: 'text-[#B57B0A] font-semibold',
};

export const ProgressView: React.FC<ProgressViewProps> = ({
  masteryMap,
  sessions,
  progression,
  solfeggioMasteryMap = {},
  unlockedMelodicSections = [],
  unlockedRhythmicSections = [],
  onStartPractice,
  onStartPlacementExam,
  onOpenSolfeggio,
}) => {
  const recentChartSessions = [...sessions].slice(0, 12).reverse();
  const { rank } = progression;
  const solfeggioProg = computeSolfeggioProgression(
    solfeggioMasteryMap,
    unlockedMelodicSections,
    unlockedRhythmicSections,
  );

  return (
    <div className="space-y-5 sm:space-y-8 min-w-0">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#171A2B]">
          Monitoraggio Progressi e Sigilli
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#555C78]">
          Sblocchi, Sigilli di Maestria (Bronzo, Argento, Oro), velocità di risposta e pianificazione del ripasso spaziato.
        </p>
      </div>

      {/* Rank & Seals Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="rounded-2xl bg-white border border-[#E5E8F4] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#555C78]">Grado attuale</p>
          <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-[#171A2B]">
            {rank.rankTitle}
          </p>
          <p className="mt-1 text-xs text-[#7D85A2]">
            {rank.nextRankThresholdLabel ?? 'Grado massimo raggiunto'}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5E8F4] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#555C78]">Moduli sbloccati</p>
          <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#5562C8]">
            {rank.unlockedModulesCount}/{rank.totalModulesCount}
          </p>
          <p className="mt-1 text-xs text-[#7D85A2]">Teoria ≥75% + Ear ≥70%</p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5E8F4] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#555C78]">Sigilli conseguiti</p>
          <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#B57B0A]">
            {rank.goldCount} Oro · {rank.silverOrBetterCount} Arg+
          </p>
          <p className="mt-1 text-xs text-[#7D85A2] font-mono tabular-nums">
            {rank.bronzeOrBetterCount} totali su {rank.totalModulesCount}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5E8F4] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#555C78]">Bonus Costanza</p>
          <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#9E4F7E]">
            +{rank.consistencyBonusPct}% XP
          </p>
          <p className="mt-1 text-xs text-[#7D85A2]">Attivo solo con acc. ≥80%</p>
        </div>
      </section>

      {/* Mastery Matrix across all 12 Topics */}
      <section className="rounded-3xl bg-white border border-[#E5E8F4] overflow-hidden">
        <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-[#EEF0FA]">
          <h2 className="font-display text-lg font-semibold text-[#171A2B]">
            Padronanza e Sigilli per argomento
          </h2>
        </div>

        {/* Mobile Compact Card List (zero horizontal scrolling) */}
        <div className="md:hidden divide-y divide-[#F0F2FA]">
          {CURRICULUM_LESSONS.map((lesson) => {
            const m = masteryMap[lesson.id];
            const prog = progression.byTopic[lesson.id];
            const quizPct = m?.quizMastery ?? 0;
            const earPct = m?.earMastery ?? 0;
            const reviewDate = m?.nextReviewAt ? new Date(m.nextReviewAt) : null;
            const nextReview =
              !reviewDate || Number.isNaN(reviewDate.getTime()) || reviewDate.getTime() <= Date.now()
                ? 'Oggi'
                : reviewDate.toLocaleDateString('it-IT', {
                    day: '2-digit',
                    month: 'short',
                  });

            return (
              <div key={lesson.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 text-sm truncate">
                    <span className="font-mono text-xs text-[#5562C8] shrink-0">
                      {String(lesson.order).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-[#171A2B] truncate">{lesson.title}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-[#555C78]">
                    <span>Teoria {quizPct}%</span>
                    <span className="text-[#9E4F7E]">Ear {earPct}%</span>
                    {m && m.avgResponseMs > 0 && <span>{(m.avgResponseMs / 1000).toFixed(1)}s</span>}
                    {!prog.unlocked ? (
                      <span className="inline-flex items-center gap-0.5 font-sans text-[#7D85A2]">
                        <Lock className="w-3 h-3" /> Bloccato
                      </span>
                    ) : (
                      <span className={`font-sans ${SEAL_TEXT_STYLE[prog.seal]}`}>
                        {prog.seal !== 'none' ? `· ${SEAL_LABELS[prog.seal]}` : `· Ripasso ${nextReview}`}
                      </span>
                    )}
                  </div>
                </div>

                {prog.unlocked ? (
                  <button
                    type="button"
                    onClick={() => onStartPractice(lesson.id, quizPct > earPct + 10 ? 'ear' : 'quiz')}
                    className="min-h-[40px] px-3 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#5562C8] hover:bg-[#F1F3FB] shrink-0"
                  >
                    Allenati
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartPlacementExam(lesson.id)}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl bg-[#171A2B] text-xs font-semibold text-white shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Esame</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FD] border-b border-[#E5E8F4] text-xs font-semibold text-[#555C78]">
                <th className="px-6 py-3.5">Argomento</th>
                <th className="px-4 py-3.5 text-right">Teoria</th>
                <th className="px-4 py-3.5 text-right">Ear Training</th>
                <th className="px-4 py-3.5 text-right">Velocità</th>
                <th className="px-4 py-3.5 text-right">Sigillo</th>
                <th className="px-4 py-3.5 text-right">Prossimo ripasso</th>
                <th className="px-6 py-3.5 text-right">Azione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2FA]">
              {CURRICULUM_LESSONS.map((lesson) => {
                const m = masteryMap[lesson.id];
                const prog = progression.byTopic[lesson.id];
                const quizPct = m?.quizMastery ?? 0;
                const earPct = m?.earMastery ?? 0;
                const reviewDate = m?.nextReviewAt ? new Date(m.nextReviewAt) : null;
                const nextReview =
                  !reviewDate || Number.isNaN(reviewDate.getTime()) || reviewDate.getTime() <= Date.now()
                    ? 'Oggi'
                    : reviewDate.toLocaleDateString('it-IT', {
                        day: '2-digit',
                        month: 'short',
                      });

                return (
                  <tr key={lesson.id} className="hover:bg-[#FAFBFD]">
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs text-[#5562C8] mr-2">
                        {String(lesson.order).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-[#171A2B]">{lesson.title}</span>
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#171A2B]">
                      {quizPct}%
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#9E4F7E]">
                      {earPct}%
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#555C78]">
                      {m && m.avgResponseMs > 0 ? `${(m.avgResponseMs / 1000).toFixed(1)}s` : '—'}
                    </td>
                    <td className="px-4 py-4 text-right text-xs whitespace-nowrap">
                      {!prog.unlocked ? (
                        <span className="inline-flex items-center justify-end gap-1 text-[#7D85A2]">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Bloccato</span>
                        </span>
                      ) : (
                        <span className={`inline-flex items-center justify-end gap-1 ${SEAL_TEXT_STYLE[prog.seal]}`}>
                          {prog.seal !== 'none' && <Award className="w-3.5 h-3.5" />}
                          <span>{SEAL_LABELS[prog.seal]}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-xs text-[#555C78]">
                      {prog.unlocked ? nextReview : '—'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {prog.unlocked ? (
                        <button
                          type="button"
                          onClick={() => onStartPractice(lesson.id, quizPct > earPct + 10 ? 'ear' : 'quiz')}
                          className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#5562C8] hover:bg-[#F1F3FB] transition-colors whitespace-nowrap"
                        >
                          Allenati
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onStartPlacementExam(lesson.id)}
                          className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#171A2B] hover:bg-[#EEF0FA] transition-colors whitespace-nowrap"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[#5562C8]" />
                          <span>Esame</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Accuracy & Speed Trend Chart (Inline SVG) */}
      <section className="rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#171A2B]">
              Andamento accuratezza ultime sessioni
            </h2>
            <p className="text-xs text-[#555C78]">
              Confronto cronologico tra precisione percentuale e tempi medi di esecuzione.
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-[#7D85A2]">
            {recentChartSessions.length} sessioni registrate
          </span>
        </div>

        {recentChartSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCE0F2] bg-[#F8F9FD] p-8 text-center">
            <p className="text-sm text-[#555C78]">
              Completa la tua prima sessione di teoria o ear training per visualizzare il grafico dell’andamento.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 600 180"
              className="w-full h-40 sm:h-44"
              role="img"
              aria-label="Grafico accuratezza sessioni"
            >
              {[0, 25, 50, 75, 100].map((val) => {
                const y = 148 - (val / 100) * 124;
                return (
                  <g key={val}>
                    <line x1="36" y1={y} x2="584" y2={y} stroke="#EEF0FA" strokeWidth="1" />
                    <text
                      x="28"
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#7D85A2"
                      fontFamily="var(--font-mono)"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {recentChartSessions.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#5562C8"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={recentChartSessions
                    .map((s, idx) => {
                      const x =
                        52 + (idx * 516) / Math.max(1, recentChartSessions.length - 1);
                      const y = 148 - (s.accuracyPct / 100) * 124;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
              )}

              {recentChartSessions.map((s, idx) => {
                const x =
                  recentChartSessions.length === 1
                    ? 300
                    : 52 + (idx * 516) / Math.max(1, recentChartSessions.length - 1);
                const y = 148 - (s.accuracyPct / 100) * 124;
                return (
                  <g key={s.id}>
                    <circle
                      cx={x}
                      cy={y}
                      r="4.5"
                      fill={s.mode === 'ear' ? '#9E4F7E' : '#5562C8'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x={x}
                      y="168"
                      textAnchor="middle"
                      fontSize="10"
                      fill="#7D85A2"
                      fontFamily="var(--font-mono)"
                    >
                      {(s.avgResponseMs / 1000).toFixed(1)}s
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* Session History List */}
      <section className="rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-6 space-y-3 sm:space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#171A2B]">Storico sessioni</h2>

        {sessions.length === 0 ? (
          <p className="text-sm text-[#555C78]">Nessuna sessione ancora salvata.</p>
        ) : (
          <div className="divide-y divide-[#F0F2FA]">
            {sessions.slice(0, 15).map((s) => (
              <div
                key={s.id}
                className="py-3 sm:py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#171A2B] truncate">
                    {getLessonById(s.topicId).title}
                  </p>
                  <p className="text-xs text-[#555C78] mt-0.5">
                    {s.mode === 'ear' ? 'Ear Training' : 'Quiz Teoria'} ·{' '}
                    {new Date(s.completedAt).toLocaleDateString('it-IT', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 sm:gap-4 font-mono tabular-nums text-xs sm:text-sm shrink-0">
                  <span className="text-[#171A2B] font-semibold">{s.accuracyPct}%</span>
                  <span className="text-[#9E4F7E] hidden sm:inline">{(s.avgResponseMs / 1000).toFixed(1)}s</span>
                  <span className="text-[#5562C8] font-semibold">{s.totalScore} pt</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Solfeggio Ritmico & Melodico Progress Matrix */}
      <section className="rounded-3xl bg-white border border-[#E5E8F4] overflow-hidden">
        <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-[#EEF0FA] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Music2 className="w-4 h-4 text-[#5562C8]" />
            <h2 className="font-display text-lg font-semibold text-[#171A2B]">
              Solfeggio Ritmico & Melodico
            </h2>
          </div>
          {onOpenSolfeggio && (
            <button
              type="button"
              onClick={onOpenSolfeggio}
              className="text-xs font-semibold text-[#5562C8] hover:underline whitespace-nowrap"
            >
              Vai al Solfeggio
            </button>
          )}
        </div>

        {/* Mobile Compact Solfeggio List (zero horizontal scrolling) */}
        <div className="md:hidden divide-y divide-[#F0F2FA]">
          {SOLFEGGIO_MODULES.map((mod) => {
            const p = solfeggioProg[mod.id];
            const m = p.mastery;
            const pathLabel =
              mod.courseType === 'rhythmic'
                ? mod.sectionId
                  ? `Ritm. Sez. ${mod.sectionId} · ${RHYTHMIC_SECTION_MAP[mod.sectionId].shortTitle}`
                  : 'Ritmico'
                : mod.sectionId
                  ? `Mel. Sez. ${mod.sectionId} · ${MELODIC_SECTION_MAP[mod.sectionId].shortTitle}`
                  : 'Melodico';
            return (
              <div key={mod.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-sm truncate">
                    <span
                      className={`font-mono text-xs shrink-0 ${
                        mod.courseType === 'melodic' ? 'text-[#9E4F7E]' : 'text-[#5562C8]'
                      }`}
                    >
                      {mod.code}
                    </span>
                    <span className="font-semibold text-[#171A2B] truncate">{mod.title}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-[#555C78]">
                    <span className="font-sans">{pathLabel}</span>
                    <span>· {Math.min(p.qualifiedPasses, p.requiredPasses)}/{p.requiredPasses} prove</span>
                    <span>· {m ? `${m.bestAccuracyPct}%` : '—'}</span>
                  </div>
                </div>
                <div className="text-xs shrink-0">
                  {!p.unlocked ? (
                    <span className="inline-flex items-center gap-1 text-[#7D85A2]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Bloccato</span>
                    </span>
                  ) : (
                    <span className={SEAL_TEXT_STYLE[m?.seal ?? 'none']}>
                      {SEAL_LABELS[m?.seal ?? 'none']}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FD] border-b border-[#E5E8F4] text-xs font-semibold text-[#555C78]">
                <th className="px-6 py-3.5">Modulo</th>
                <th className="px-4 py-3.5 text-right">Sezione</th>
                <th className="px-4 py-3.5 text-right">Consolidamento</th>
                <th className="px-4 py-3.5 text-right">Precisione</th>
                <th className="px-4 py-3.5 text-right">Scarto migliore</th>
                <th className="px-6 py-3.5 text-right">Sigillo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2FA]">
              {SOLFEGGIO_MODULES.map((mod) => {
                const p = solfeggioProg[mod.id];
                const m = p.mastery;
                const pathLabel =
                  mod.courseType === 'rhythmic'
                    ? mod.sectionId
                      ? `Ritm. Sez. ${mod.sectionId} · ${RHYTHMIC_SECTION_MAP[mod.sectionId].shortTitle}`
                      : 'Ritmico'
                    : mod.sectionId
                      ? `Mel. Sez. ${mod.sectionId} · ${MELODIC_SECTION_MAP[mod.sectionId].shortTitle}`
                      : 'Melodico';
                return (
                  <tr key={mod.id} className="hover:bg-[#FAFBFD]">
                    <td className="px-6 py-3.5">
                      <span
                        className={`font-mono text-xs mr-2 ${
                          mod.courseType === 'melodic' ? 'text-[#9E4F7E]' : 'text-[#5562C8]'
                        }`}
                      >
                        {mod.code}
                      </span>
                      <span className="font-semibold text-[#171A2B]">{mod.title}</span>
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-[#555C78] whitespace-nowrap">
                      {pathLabel}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs">
                      <span className={p.consolidated ? 'font-semibold text-[#0F7B55]' : 'text-[#555C78]'}>
                        {Math.min(p.qualifiedPasses, p.requiredPasses)}/{p.requiredPasses}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#171A2B]">
                      {m ? `${m.bestAccuracyPct}%` : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#555C78]">
                      {m ? `±${m.bestMeanAbsDeltaMs}ms` : '—'}
                    </td>
                    <td className="px-6 py-3.5 text-right text-xs">
                      {!p.unlocked ? (
                        <span className="inline-flex items-center justify-end gap-1 text-[#7D85A2]">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Bloccato</span>
                        </span>
                      ) : (
                        <span className={SEAL_TEXT_STYLE[m?.seal ?? 'none']}>
                          {SEAL_LABELS[m?.seal ?? 'none']}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
