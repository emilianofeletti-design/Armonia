import React from 'react';
import { CURRICULUM_LESSONS, getLessonById } from '../shared/musicData';
import type { PracticeMode, PracticeSessionRecord, TopicId, TopicMastery } from '../shared/types';

interface ProgressViewProps {
  masteryMap: Partial<Record<TopicId, TopicMastery>>;
  sessions: PracticeSessionRecord[];
  onStartPractice: (topicId: TopicId, mode: PracticeMode) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  masteryMap,
  sessions,
  onStartPractice,
}) => {
  const recentChartSessions = [...sessions].slice(0, 12).reverse();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#171A2B]">
          Monitoraggio Progressi
        </h1>
        <p className="mt-1 text-sm text-[#555C78]">
          Analisi della padronanza su teoria ed ear training, velocità di risposta e pianificazione del ripasso spaziato.
        </p>
      </div>

      {/* Mastery Matrix across all 6 Topics */}
      <section className="rounded-3xl bg-white border border-[#E5E8F4] overflow-hidden">
        <div className="px-6 py-5 border-b border-[#EEF0FA]">
          <h2 className="font-display text-lg font-semibold text-[#171A2B]">
            Padronanza per argomento
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F9FD] border-b border-[#E5E8F4] text-xs font-semibold text-[#555C78]">
                <th className="px-6 py-3.5">Argomento</th>
                <th className="px-4 py-3.5 text-right">Teoria</th>
                <th className="px-4 py-3.5 text-right">Ear Training</th>
                <th className="px-4 py-3.5 text-right">Velocità</th>
                <th className="px-4 py-3.5 text-right">Livello</th>
                <th className="px-4 py-3.5 text-right">Prossimo ripasso</th>
                <th className="px-6 py-3.5 text-right">Azione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2FA]">
              {CURRICULUM_LESSONS.map((lesson) => {
                const m = masteryMap[lesson.id];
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
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-[#555C78]">
                      L{m?.currentLevel ?? 1}/3
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums text-xs text-[#555C78]">
                      {nextReview}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => onStartPractice(lesson.id, quizPct > earPct + 10 ? 'ear' : 'quiz')}
                        className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#5562C8] hover:bg-[#F1F3FB] transition-colors whitespace-nowrap"
                      >
                        Allenati
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Accuracy & Speed Trend Chart (Inline SVG) */}
      <section className="rounded-3xl bg-white border border-[#E5E8F4] p-6 space-y-4">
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
              className="w-full min-w-[340px] h-44"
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
      <section className="rounded-3xl bg-white border border-[#E5E8F4] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#171A2B]">Storico sessioni</h2>

        {sessions.length === 0 ? (
          <p className="text-sm text-[#555C78]">Nessuna sessione ancora salvata.</p>
        ) : (
          <div className="divide-y divide-[#F0F2FA]">
            {sessions.slice(0, 15).map((s) => (
              <div
                key={s.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-semibold text-[#171A2B]">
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
                <div className="flex items-center gap-4 font-mono tabular-nums text-xs sm:text-sm">
                  <span className="text-[#171A2B] font-semibold">{s.accuracyPct}%</span>
                  <span className="text-[#9E4F7E]">{(s.avgResponseMs / 1000).toFixed(1)}s</span>
                  <span className="text-[#5562C8] font-semibold">{s.totalScore} pt</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
