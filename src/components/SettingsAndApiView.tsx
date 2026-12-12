import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check, Cloud, Code2, LogIn, LogOut, RefreshCw, Send } from 'lucide-react';
import type { User } from 'firebase/auth';
import { CURRICULUM_LESSONS } from '../shared/musicData';
import type { SkillLevel, TopicId, UserProfile } from '../shared/types';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendPracticeReminderNotification,
  type NotificationPermissionState,
} from '../lib/notifications';
import {
  applyAppUpdateNow,
  checkForAppUpdateNow,
  usePWAUpdateStatus,
} from '../lib/pwaUpdater';
import { PWAInstallButton } from './PWAControls';
import { FeedbackBox } from './FeedbackBox';

interface SettingsAndApiViewProps {
  profile: UserProfile;
  firebaseUser: User | null;
  pendingSyncCount: number;
  onSaveProfile: (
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
  ) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
}

const WEEKDAYS = [
  { id: 1, label: 'Lun' },
  { id: 2, label: 'Mar' },
  { id: 3, label: 'Mer' },
  { id: 4, label: 'Gio' },
  { id: 5, label: 'Ven' },
  { id: 6, label: 'Sab' },
  { id: 0, label: 'Dom' },
];

const API_ENDPOINTS = [
  { method: 'GET', path: '/api/v1/health', auth: 'Pubblica', desc: 'Stato operativo del servizio API.' },
  { method: 'GET', path: '/api/v1/openapi.json', auth: 'Pubblica', desc: 'Specifica OpenAPI 3.0.3 completa.' },
  { method: 'GET', path: '/api/v1/curriculum', auth: 'Pubblica', desc: 'I 12 moduli di teoria musicale ed ear training.' },
  {
    method: 'GET',
    path: '/api/v1/curriculum/:topicId',
    auth: 'Pubblica',
    desc: 'Dettaglio singolo argomento e tabelle di riferimento.',
  },
  {
    method: 'POST',
    path: '/api/v1/engine/sequence',
    auth: 'Pubblica',
    desc: 'Motore deterministico anti-ripetizione per generare sequenze.',
  },
  {
    method: 'POST',
    path: '/api/v1/engine/score',
    auth: 'Pubblica',
    desc: 'Calcolo punteggio accuratezza + bonus velocità + serie.',
  },
  {
    method: 'GET',
    path: '/api/v1/users/me/progress',
    auth: 'Bearer JWT',
    desc: 'Recupera progressi Firestore verificando il token RS256 Firebase.',
  },
  {
    method: 'PUT',
    path: '/api/v1/users/me/study-plan',
    auth: 'Bearer JWT',
    desc: 'Valida e aggiorna piano di studio e promemoria.',
  },
];

export const SettingsAndApiView: React.FC<SettingsAndApiViewProps> = ({
  profile,
  firebaseUser,
  pendingSyncCount,
  onSaveProfile,
  onSignIn,
  onSignOut,
  onSyncNow,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(profile.skillLevel);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(profile.dailyGoalMinutes);
  const [dailyGoalQuestions, setDailyGoalQuestions] = useState(profile.dailyGoalQuestions);
  const [focusTopics, setFocusTopics] = useState<TopicId[]>(profile.focusTopics);
  const [reminderEnabled, setReminderEnabled] = useState(profile.reminderEnabled);
  const [reminderTime, setReminderTime] = useState(profile.reminderTime);
  const [reminderDays, setReminderDays] = useState<number[]>(profile.reminderDays);

  const [savedNotice, setSavedNotice] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermissionState>(getNotificationPermission());
  const [notifMessage, setNotifMessage] = useState<string>('');
  const [apiPreview, setApiPreview] = useState<string>('');
  const [testingApi, setTestingApi] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const pwaUpdate = usePWAUpdateStatus();
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setSkillLevel(profile.skillLevel);
    setDailyGoalMinutes(profile.dailyGoalMinutes);
    setDailyGoalQuestions(profile.dailyGoalQuestions);
    setFocusTopics(profile.focusTopics);
    setReminderEnabled(profile.reminderEnabled);
    setReminderTime(profile.reminderTime);
    setReminderDays(profile.reminderDays);
  }, [profile]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const toggleFocusTopic = (id: TopicId) => {
    setFocusTopics((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((t) => t !== id)
          : prev
        : [...prev, id],
    );
  };

  const toggleReminderDay = (day: number) => {
    setReminderDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({
      displayName,
      skillLevel,
      dailyGoalMinutes,
      dailyGoalQuestions,
      focusTopics,
      reminderEnabled,
      reminderTime,
      reminderDays,
    });
    setSavedNotice(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      savedTimerRef.current = null;
    }, 2600);
  };

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      setReminderEnabled(true);
      setNotifMessage('Notifiche attivate. Salva il piano per confermare l’orario scelto.');
    } else if (result === 'denied') {
      setNotifMessage('Permesso negato dal browser: abilitalo dalle impostazioni del sito.');
    } else {
      setNotifMessage('Notifiche non disponibili in questo ambiente.');
    }
  };

  const handleTestNotification = async () => {
    const res = await sendPracticeReminderNotification(
      'Accordo & Metro · Promemoria di ripasso',
      `Sessione programmata alle ${reminderTime}: pronto per ${dailyGoalQuestions} esercizi?`,
    );
    setNotifMessage(
      res.delivered
        ? 'Notifica di prova inviata con successo.'
        : res.reason || 'Impossibile inviare la notifica di prova.',
    );
  };

  const runApiProbe = async (kind: 'health' | 'sequence') => {
    setTestingApi(true);
    try {
      const resp =
        kind === 'health'
          ? await fetch('/api/v1/health')
          : await fetch('/api/v1/engine/sequence', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                topicId: focusTopics[0] ?? 'intervalli',
                mode: 'ear',
                skillLevel,
                count: 3,
                seed: 4242,
                recentHashes: [],
              }),
            });
      const text = await resp.text();
      try {
        const json = JSON.parse(text);
        setApiPreview(JSON.stringify(json, null, 2));
      } catch {
        setApiPreview(`HTTP ${resp.status}: ${text.slice(0, 400)}`);
      }
    } catch {
      setApiPreview('Modalità offline attiva: l’API REST risponde quando la connessione è presente; il motore locale continua a funzionare.');
    } finally {
      setTestingApi(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-8">
      <div>
        <h1 className="font-display text-xl sm:text-3xl font-semibold text-[#171A2B]">
          Piano di Studio, Notifiche e Supporto
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#555C78] leading-snug sm:leading-relaxed">
          Personalizza il programma in base al tuo livello, imposta il promemoria quotidiano, segnala bug o consigli allo sviluppatore e consulta la documentazione REST API.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Left Column: Study Program & Daily Push Reminders */}
        <form
          onSubmit={(e) => void handleSave(e)}
          className="lg:col-span-7 rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-8 space-y-4 sm:space-y-6"
        >
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#171A2B]">
            Programma personalizzato
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#555C78]">Nome profilo</span>
              <input
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#DCE0F2] px-3.5 text-sm text-[#171A2B] focus:outline-2 focus:outline-[#5562C8]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#555C78]">Livello di abilità</span>
              <select
                value={skillLevel}
                onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
                className="w-full min-h-[44px] rounded-xl border border-[#DCE0F2] bg-white px-3.5 text-sm text-[#171A2B] focus:outline-2 focus:outline-[#5562C8]"
              >
                <option value="beginner">Principiante</option>
                <option value="intermediate">Intermedio</option>
                <option value="advanced">Avanzato</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#555C78]">Obiettivo giornaliero (minuti)</span>
                <span className="font-mono tabular-nums font-semibold text-[#171A2B]">
                  {dailyGoalMinutes} min
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                className="w-full accent-[#5562C8]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#555C78]">Domande giornaliere</span>
                <span className="font-mono tabular-nums font-semibold text-[#171A2B]">
                  {dailyGoalQuestions} domande
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={40}
                step={1}
                value={dailyGoalQuestions}
                onChange={(e) => setDailyGoalQuestions(Number(e.target.value))}
                className="w-full accent-[#5562C8]"
              />
            </div>
          </div>

          {/* Focus Topics (2-col on mobile to save vertical space) */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#555C78]">
              Argomenti prioritari nel piano giornaliero
            </span>
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
              {CURRICULUM_LESSONS.map((lesson) => {
                const selected = focusTopics.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => toggleFocusTopic(lesson.id)}
                    className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-1.5 sm:gap-2 transition-colors min-w-0 ${
                      selected
                        ? 'border-[#5562C8] bg-[#F4F6FD] text-[#171A2B]'
                        : 'border-[#E5E8F4] bg-white text-[#555C78] hover:border-[#C7CEE9]'
                    }`}
                  >
                    <span className="truncate">
                      {String(lesson.order).padStart(2, '0')}. {lesson.shortTitle}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#5562C8] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily Push Notification Reminder */}
          <div className="pt-4 sm:pt-5 border-t border-[#EEF0FA] space-y-3.5 sm:space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#171A2B]">
                  Promemoria quotidiano
                </h3>
                <p className="text-xs text-[#555C78] mt-0.5">
                  Notifiche push / locali per ricordare la sessione di ripasso.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reminderEnabled}
                onClick={() => setReminderEnabled((prev) => !prev)}
                className={`min-h-[36px] w-14 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                  reminderEnabled ? 'bg-[#5562C8] justify-end' : 'bg-[#D8DDF0] justify-start'
                }`}
              >
                <span className="h-6 w-6 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-4">
              <label className="space-y-1 shrink-0">
                <span className="block text-xs font-medium text-[#555C78]">Orario</span>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[#DCE0F2] px-3 font-mono tabular-nums text-sm text-[#171A2B]"
                />
              </label>

              <div className="space-y-1 flex-1 min-w-0">
                <span className="block text-xs font-medium text-[#555C78]">Giorni attivi</span>
                <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:gap-1.5">
                  {WEEKDAYS.map((day) => {
                    const active = reminderDays.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        onClick={() => toggleReminderDay(day.id)}
                        className={`min-h-[44px] w-full sm:w-auto sm:min-w-[44px] px-1 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#9E4F7E] text-white'
                            : 'bg-[#F1F3FB] text-[#555C78] hover:text-[#171A2B]'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {notifPerm !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void handleEnableNotifications()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#171A2B] hover:bg-[#F4F6FC] transition-colors"
                >
                  <Bell className="w-4 h-4 text-[#9E4F7E]" />
                  <span>Autorizza notifiche browser</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleTestNotification()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#5562C8] hover:bg-[#F4F6FC] transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Invia notifica di prova</span>
              </button>
            </div>

            {notifMessage && <p className="text-xs text-[#555C78]">{notifMessage}</p>}
          </div>

          <div className="pt-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#5562C8] text-white text-sm font-semibold hover:bg-[#4652B4] transition-colors"
            >
              Salva piano di studio
            </button>
            {savedNotice && (
              <span className="text-xs font-semibold text-[#0F7B55]">
                Preferenze salvate correttamente.
              </span>
            )}
          </div>
        </form>

        {/* Right Column: Cloud Sync, PWA Install, and OpenAPI REST Documentation */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-6">
          {/* Cloud Sync & PWA Card */}
          <section className="rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#171A2B]">
                Sincronizzazione Cloud e PWA
              </h2>
              <Cloud className="w-5 h-5 text-[#5562C8] shrink-0" />
            </div>

            {firebaseUser ? (
              <div className="space-y-3">
                <p className="text-sm text-[#3E445D]">
                  Connesso come <strong className="text-[#171A2B]">{firebaseUser.email}</strong>. I progressi vengono sincronizzati su Firestore in modo sicuro e cifrato per utente.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {pendingSyncCount > 0 && (
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={async () => {
                        setSyncing(true);
                        await onSyncNow();
                        setSyncing(false);
                      }}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4652B4]"
                    >
                      <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                      <span>Sincronizza coda ({pendingSyncCount})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#171A2B] hover:bg-[#F4F6FC]"
                  >
                    <LogOut className="w-4 h-4 text-[#555C78]" />
                    <span>Disconnetti</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-[#555C78] leading-relaxed">
                  Puoi esercitarti completamente offline in locale oppure accedere con Google per sincronizzare progressi, serie e statistiche tra dispositivi.
                </p>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#171A2B] text-white text-xs font-semibold hover:bg-[#272C45] transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Accedi con Google (Firestore Sync)</span>
                </button>
              </div>
            )}

            <div className="pt-4 border-t border-[#EEF0FA] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="block text-xs font-medium text-[#171A2B]">
                    App installabile con aggiornamento automatico cache
                  </span>
                  <span className="block font-mono tabular-nums text-[11px] text-[#6A7291]">
                    Build: {pwaUpdate.buildId}
                    {pwaUpdate.lastCheckedAt ? ` · Verifica ${pwaUpdate.lastCheckedAt}` : ''}
                  </span>
                </div>
                <PWAInstallButton />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={pwaUpdate.checking}
                  onClick={() => void checkForAppUpdateNow(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#171A2B] hover:bg-[#F4F6FC] disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#5562C8] ${pwaUpdate.checking ? 'animate-spin' : ''}`} />
                  <span>{pwaUpdate.checking ? 'Controllo in corso…' : 'Verifica aggiornamenti'}</span>
                </button>
                {pwaUpdate.updateReady && (
                  <button
                    type="button"
                    onClick={applyAppUpdateNow}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#0F7B55] text-white text-xs font-semibold hover:bg-[#0B5E41] transition-colors"
                  >
                    <span>Applica nuova versione</span>
                  </button>
                )}
              </div>

              {pwaUpdate.statusMessage && (
                <p className="text-xs text-[#555C78]">{pwaUpdate.statusMessage}</p>
              )}
            </div>
          </section>

          {/* Documented OpenAPI REST Explorer */}
          <section className="rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#171A2B]">
                  API REST Documentata (OpenAPI 3.0)
                </h2>
                <p className="text-xs text-[#555C78] mt-0.5">
                  Licenza MIT · Stack 100% open source (React, Express, Web Audio API, Workbox).
                </p>
              </div>
              <Code2 className="w-5 h-5 text-[#9E4F7E] shrink-0" />
            </div>

            <div className="divide-y divide-[#F0F2FA] border border-[#E5E8F4] rounded-2xl overflow-hidden">
              {API_ENDPOINTS.map((ep) => (
                <div key={ep.method + ep.path} className="px-3.5 py-2.5 bg-white text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#5562C8] truncate">
                      {ep.method} {ep.path}
                    </span>
                    <span className="text-[11px] text-[#7D85A2] shrink-0">{ep.auth}</span>
                  </div>
                  <p className="text-[#555C78] mt-0.5">{ep.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={testingApi}
                onClick={() => void runApiProbe('health')}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#171A2B] hover:bg-[#F4F6FC]"
              >
                Testa /health
              </button>
              <button
                type="button"
                disabled={testingApi}
                onClick={() => void runApiProbe('sequence')}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#5562C8] hover:bg-[#F4F6FC]"
              >
                Testa /engine/sequence
              </button>
              <a
                href="/api/v1/openapi.json"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-[#9E4F7E] hover:underline"
              >
                Apri openapi.json
              </a>
            </div>

            {apiPreview && (
              <pre className="rounded-xl bg-[#171A2B] text-[#E8ECFA] p-3.5 text-[11px] font-mono overflow-x-auto max-h-56">
                {apiPreview}
              </pre>
            )}
          </section>
        </div>
      </div>

      <FeedbackBox
        firebaseUser={firebaseUser}
        authorName={displayName || profile.displayName}
      />
    </div>
  );
};
