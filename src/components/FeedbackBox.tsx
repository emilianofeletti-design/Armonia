import React, { useEffect, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lightbulb,
  MessageSquarePlus,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  DeveloperFeedbackRecord,
  FeedbackCategory,
  FeedbackStatus,
} from '../shared/types';
import {
  DEVELOPER_ADMIN_EMAIL,
  buildAppContextSnapshot,
  buildGitHubIssueUrl,
  fetchCloudFeedback,
  flushPendingFeedback,
  loadLocalFeedback,
  submitFeedbackReport,
  updateFeedbackStatus,
} from '../lib/feedbackStorage';

interface FeedbackBoxProps {
  firebaseUser: User | null;
  authorName: string;
}

const FEEDBACK_AREAS = [
  'Generale / Interfaccia',
  '01. Notazione Internazionale',
  '02. Scala Cromatica',
  '03. Scale Maggiori',
  '04. Scala Minore Naturale',
  '05. Intervalli Musicali',
  '06. Triadi',
  '07. Rivolti delle Triadi',
  '08. Accordi di Settima e Circolo delle Quinte',
  '09. Scale Minori Armonica e Melodica',
  '10. Modi della Scala Maggiore',
  '11. Modi delle Scale Minori',
  '12. Progressioni Armoniche',
  'Ear Training / Audio',
  'Tastiera interattiva / Ripasso mirato',
  'PWA / Modalità Offline',
];

const STATUS_BADGE: Record<
  FeedbackStatus,
  { label: string; className: string }
> = {
  open: {
    label: 'Inviata',
    className: 'bg-[#EEF0FA] text-[#5562C8]',
  },
  reviewed: {
    label: 'In valutazione',
    className: 'bg-[#FDF4F7] text-[#9E4F7E]',
  },
  resolved: {
    label: 'Risolta',
    className: 'bg-[#EAF7F1] text-[#0F7B55]',
  },
};

export const FeedbackBox: React.FC<FeedbackBoxProps> = ({
  firebaseUser,
  authorName,
}) => {
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [area, setArea] = useState<string>(FEEDBACK_AREAS[0]);
  const [title, setTitle] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [includeContext, setIncludeContext] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [reports, setReports] = useState<DeveloperFeedbackRecord[]>(() =>
    loadLocalFeedback(),
  );
  const [adminReports, setAdminReports] = useState<DeveloperFeedbackRecord[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const isAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email === DEVELOPER_ADMIN_EMAIL;

  useEffect(() => {
    let active = true;
    const syncAndLoad = async () => {
      if (firebaseUser && navigator.onLine) {
        try {
          await flushPendingFeedback();
          const cloud = await fetchCloudFeedback(isAdmin);
          if (!active) return;
          if (isAdmin) {
            setAdminReports(cloud);
          } else if (cloud.length > 0) {
            const localPending = loadLocalFeedback().filter(
              (item) => item.syncStatus === 'pending-local',
            );
            const merged = [...localPending, ...cloud].slice(0, 20);
            setReports(merged);
          }
        } catch {
          // Non-blocking: local reports remain visible
        }
      }
    };
    void syncAndLoad();
    return () => {
      active = false;
    };
  }, [firebaseUser, isAdmin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedTitle = title.trim();
    const trimmedMessage = message.trim();

    if (trimmedTitle.length < 3) {
      setErrorMsg('Inserisci un titolo breve (almeno 3 caratteri).');
      return;
    }
    if (trimmedMessage.length < 10) {
      setErrorMsg('Descrivi il bug o il consiglio con almeno 10 caratteri.');
      return;
    }

    setSubmitting(true);
    try {
      const { record, syncedToCloud } = await submitFeedbackReport({
        category,
        area,
        title: trimmedTitle,
        message: trimmedMessage,
        includeContext,
        authorName,
      });

      setReports((prev) => [record, ...prev].slice(0, 20));
      if (isAdmin && syncedToCloud) {
        setAdminReports((prev) => [record, ...prev].slice(0, 50));
      }

      setTitle('');
      setMessage('');
      setSuccessMsg(
        syncedToCloud
          ? 'Segnalazione inviata allo sviluppatore. Grazie per il contributo!'
          : 'Segnalazione salvata in locale: verrà inviata appena accedi online, oppure puoi aprirla subito su GitHub Issues.',
      );
    } catch {
      setErrorMsg(
        'Impossibile completare l’invio automatico. Usa il pulsante GitHub Issues qui sotto.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminStatusChange = async (
    feedbackId: string,
    nextStatus: FeedbackStatus,
  ) => {
    setUpdatingId(feedbackId);
    try {
      await updateFeedbackStatus(feedbackId, nextStatus);
      setAdminReports((prev) =>
        prev.map((item) =>
          item.id === feedbackId ? { ...item, status: nextStatus } : item,
        ),
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const githubIssueUrl = buildGitHubIssueUrl({
    category,
    area,
    title,
    message,
    appContext: includeContext ? buildAppContextSnapshot() : '',
  });

  return (
    <section
      id="feedback-box"
      className="rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-8 space-y-4 sm:space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#171A2B]">
            Segnala un bug o invia un consiglio
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#555C78] leading-snug sm:leading-relaxed">
            Hai trovato un errore in un esercizio, un problema audio su smartphone o vuoi proporre un nuovo argomento? Scrivi direttamente allo sviluppatore.
          </p>
        </div>
        <MessageSquarePlus className="w-6 h-6 text-[#5562C8] shrink-0 hidden sm:block" />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 sm:space-y-4">
        {/* Category Switch */}
        <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setCategory('bug')}
            className={`min-h-[44px] px-2.5 sm:px-4 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap ${
              category === 'bug'
                ? 'border-[#9E4F7E] bg-[#FDF6F9] text-[#9E4F7E]'
                : 'border-[#DCE0F2] bg-white text-[#555C78] hover:text-[#171A2B]'
            }`}
          >
            <Bug className="w-4 h-4 shrink-0" />
            <span>Segnala un bug</span>
          </button>
          <button
            type="button"
            onClick={() => setCategory('suggestion')}
            className={`min-h-[44px] px-2.5 sm:px-4 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors whitespace-nowrap ${
              category === 'suggestion'
                ? 'border-[#5562C8] bg-[#F4F6FD] text-[#5562C8]'
                : 'border-[#DCE0F2] bg-white text-[#555C78] hover:text-[#171A2B]'
            }`}
          >
            <Lightbulb className="w-4 h-4 shrink-0" />
            <span>Consiglio / Idea</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#555C78]">
              Sezione o argomento
            </span>
            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE0F2] bg-white px-3.5 text-sm text-[#171A2B] focus:outline-2 focus:outline-[#5562C8]"
            >
              {FEEDBACK_AREAS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#555C78]">
              Oggetto breve
            </span>
            <input
              type="text"
              maxLength={120}
              placeholder={
                category === 'bug'
                  ? 'Es. Audio intervalli basso su Safari iOS'
                  : 'Es. Aggiungere accordi di settima'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DCE0F2] px-3.5 text-sm text-[#171A2B] placeholder:text-[#98A0BC] focus:outline-2 focus:outline-[#5562C8]"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#555C78]">
              {category === 'bug'
                ? 'Cosa è successo e come riprodurlo?'
                : 'Quale miglioramento o funzione vorresti?'}
            </span>
            <span className="font-mono tabular-nums text-[#7D85A2]">
              {message.length}/2000
            </span>
          </div>
          <textarea
            rows={4}
            maxLength={2000}
            placeholder={
              category === 'bug'
                ? 'Descrivi cosa stavi facendo, cosa ti aspettavi e cosa è apparso sullo schermo...'
                : 'Racconta la tua idea o suggerimento per rendere Accordo & Metro più utile...'
            }
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-xl border border-[#DCE0F2] p-3.5 text-sm text-[#171A2B] placeholder:text-[#98A0BC] focus:outline-2 focus:outline-[#5562C8] resize-y"
          />
        </label>

        <label className="flex items-start gap-2.5 text-xs text-[#555C78] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeContext}
            onChange={(e) => setIncludeContext(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-[#5562C8]"
          />
          <span>
            Includi dettagli tecnici essenziali (modalità PWA/browser, stato rete, risoluzione schermo) per velocizzare la diagnosi.
          </span>
        </label>

        {errorMsg && (
          <p className="rounded-xl bg-[#FDF4F7] border border-[#EADCE5] px-3.5 py-2.5 text-xs font-medium text-[#9E4F7E]">
            {errorMsg}
          </p>
        )}

        {successMsg && (
          <div className="rounded-xl bg-[#EAF7F1] border border-[#C6EBD8] px-3.5 py-2.5 text-xs font-medium text-[#0F7B55] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-[#5562C8] text-white text-sm font-semibold hover:bg-[#4652B4] disabled:opacity-60 transition-colors"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>
              {submitting ? 'Invio in corso...' : 'Invia allo sviluppatore'}
            </span>
          </button>

          <a
            href={githubIssueUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl border border-[#DCE0F2] text-xs sm:text-sm font-semibold text-[#171A2B] hover:bg-[#F4F6FC] transition-colors"
          >
            <ExternalLink className="w-4 h-4 text-[#5562C8] shrink-0" />
            <span>Apri su GitHub Issues</span>
          </a>
        </div>
      </form>

      {/* User's Recent Local/Synced Reports */}
      {reports.length > 0 && (
        <div className="pt-4 sm:pt-5 border-t border-[#EEF0FA] space-y-2.5 sm:space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7D85A2]">
            Le tue segnalazioni recenti ({reports.length})
          </h3>
          <div className="space-y-2">
            {reports.slice(0, 5).map((item) => {
              const badge = STATUS_BADGE[item.status];
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#EEF0FA] bg-[#FAFBFD] px-3.5 py-2.5 sm:px-4 sm:py-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-[#171A2B]">
                      {item.category === 'bug' ? (
                        <Bug className="w-3.5 h-3.5 text-[#9E4F7E]" />
                      ) : (
                        <Lightbulb className="w-3.5 h-3.5 text-[#5562C8]" />
                      )}
                      <span>{item.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.syncStatus === 'pending-local' ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#FFF5E6] px-2 py-0.5 text-[11px] font-medium text-[#9A6300]">
                          <Clock className="w-3 h-3" />
                          In coda locale
                        </span>
                      ) : (
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[#555C78] line-clamp-2">{item.message}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Developer Admin Inbox (visible only to verified developer account) */}
      {isAdmin && (
        <div className="pt-5 border-t border-[#EEF0FA] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5562C8]" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171A2B]">
                Inbox Sviluppatore ({adminReports.length})
              </h3>
            </div>
          </div>
          {adminReports.length === 0 ? (
            <p className="text-xs text-[#7D85A2]">
              Nessuna segnalazione ricevuta su Firestore finora.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {adminReports.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#DCE0F2] bg-white p-4 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#171A2B]">
                      [{item.category === 'bug' ? 'BUG' : 'IDEA'}] {item.title}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[item.status].className}`}
                    >
                      {STATUS_BADGE[item.status].label}
                    </span>
                  </div>
                  <p className="text-[#3E445D] whitespace-pre-line">
                    {item.message}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7D85A2]">
                    <span>
                      {item.authorName} · {item.area}
                    </span>
                    {item.appContext && (
                      <span className="font-mono">{item.appContext}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.status !== 'reviewed' && (
                      <button
                        type="button"
                        disabled={updatingId === item.id}
                        onClick={() =>
                          void handleAdminStatusChange(item.id, 'reviewed')
                        }
                        className="min-h-[36px] px-3 rounded-lg border border-[#DCE0F2] font-semibold text-[#9E4F7E] hover:bg-[#FDF6F9]"
                      >
                        In valutazione
                      </button>
                    )}
                    {item.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={updatingId === item.id}
                        onClick={() =>
                          void handleAdminStatusChange(item.id, 'resolved')
                        }
                        className="min-h-[36px] px-3 rounded-lg border border-[#DCE0F2] font-semibold text-[#0F7B55] hover:bg-[#EAF7F1]"
                      >
                        Segna risolta
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
