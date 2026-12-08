import { toLocalIsoDate } from '../shared/learningEngine';
export type NotificationPermissionState = NotificationPermission | 'unsupported';

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function sendPracticeReminderNotification(
  title: string,
  body: string,
): Promise<{ delivered: boolean; reason?: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { delivered: false, reason: 'Notifiche browser non supportate su questo dispositivo.' };
  }
  if (Notification.permission !== 'granted') {
    return { delivered: false, reason: 'Consenti prima le notifiche dal pulsante qui sopra.' };
  }

  const iconUrl = new URL('pwa-192x192.png', new URL(import.meta.env.BASE_URL || './', window.location.href)).href;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: iconUrl,
          badge: iconUrl,
          tag: 'armonia-daily-reminder',
        });
        return { delivered: true };
      }
    }
    new Notification(title, {
      body,
      icon: iconUrl,
      tag: 'armonia-daily-reminder',
    });
    return { delivered: true };
  } catch {
    return {
      delivered: false,
      reason: 'Il browser ha bloccato la notifica in questa finestra; funzionerà aprendo la PWA installata.',
    };
  }
}

const LAST_FIRED_KEY = 'armonia_reminder_last_fired';

/**
 * Checks once per minute if the scheduled daily reminder time has arrived.
 */
export function startDailyReminderWatcher(
  getConfig: () => { enabled: boolean; time: string; days: number[] },
): () => void {
  const check = () => {
    const cfg = getConfig();
    if (!cfg.enabled || getNotificationPermission() !== 'granted') return;
    const now = new Date();
    const day = now.getDay();
    if (!cfg.days.includes(day)) return;

    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const currentHm = `${hh}:${mm}`;
    const todayStamp = `${toLocalIsoDate(now)}_${currentHm}`;

    if (currentHm === cfg.time && localStorage.getItem(LAST_FIRED_KEY) !== todayStamp) {
      localStorage.setItem(LAST_FIRED_KEY, todayStamp);
      void sendPracticeReminderNotification(
        'Accordo & Metro · Sessione di ripasso quotidiana',
        '10 minuti di teoria ed ear training oggi mantengono attiva la tua ritenzione.',
      );
    }
  };

  const intervalId = window.setInterval(check, 30_000);
  check();
  return () => window.clearInterval(intervalId);
}
