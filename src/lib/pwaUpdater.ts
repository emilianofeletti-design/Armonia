import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

declare const __APP_BUILD_ID__: string;

export interface PWAUpdateState {
  updateReady: boolean;
  checking: boolean;
  lastCheckedAt: string | null;
  statusMessage: string;
  buildId: string;
}

const listeners = new Set<(state: PWAUpdateState) => void>();
let swRegistration: ServiceWorkerRegistration | undefined;
let initialized = false;
let busyLockCount = 0;

let state: PWAUpdateState = {
  updateReady: false,
  checking: false,
  lastCheckedAt: null,
  statusMessage: '',
  buildId: typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev',
};

function notify(): void {
  const snapshot = { ...state };
  listeners.forEach((cb) => cb(snapshot));
}

function setState(patch: Partial<PWAUpdateState>): void {
  state = { ...state, ...patch };
  notify();
}

export function acquireExerciseBusyLock(): () => void {
  busyLockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    busyLockCount = Math.max(0, busyLockCount - 1);
  };
}

export function applyAppUpdateNow(): void {
  window.location.reload();
}

export async function checkForAppUpdateNow(manual = false): Promise<'updated' | 'up-to-date' | 'unavailable'> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    if (manual) {
      setState({
        checking: false,
        statusMessage: 'Service Worker non supportato in questo browser.',
      });
    }
    return 'unavailable';
  }

  if (!navigator.onLine) {
    if (manual) {
      setState({
        checking: false,
        statusMessage: 'Sei offline: gli aggiornamenti verranno controllati appena torni online.',
      });
    }
    return 'unavailable';
  }

  setState({
    checking: true,
    statusMessage: manual ? 'Controllo nuova versione su GitHub…' : state.statusMessage,
  });

  try {
    const reg = swRegistration ?? (await navigator.serviceWorker.getRegistration());
    if (!reg) {
      setState({
        checking: false,
        lastCheckedAt: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
        statusMessage: manual ? 'Modalità anteprima locale attiva.' : state.statusMessage,
      });
      return 'unavailable';
    }

    // Bust intermediate HTTP cache (e.g. GitHub Pages 10-min cache) on sw.js before reg.update()
    try {
      const swUrl = reg.active?.scriptURL || reg.waiting?.scriptURL || `${import.meta.env.BASE_URL}sw.js`;
      await fetch(swUrl, { cache: 'no-store' });
    } catch {
      // Ignore network hiccup on preflight; reg.update() still handles standard check
    }

    await reg.update();

    const nowLabel = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    if (reg.waiting || reg.installing || state.updateReady) {
      setState({
        checking: false,
        lastCheckedAt: nowLabel,
        updateReady: true,
        statusMessage: 'Nuova versione trovata e in attivazione…',
      });
      return 'updated';
    }

    setState({
      checking: false,
      lastCheckedAt: nowLabel,
      statusMessage: manual ? 'App già aggiornata all’ultima build.' : state.statusMessage,
    });
    return 'up-to-date';
  } catch {
    setState({
      checking: false,
      statusMessage: manual ? 'Impossibile contattare il server aggiornamenti ora.' : state.statusMessage,
    });
    return 'unavailable';
  }
}

export function initPWAUpdater(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  let reloadScheduled = false;
  const handleUpdateActivated = () => {
    if (reloadScheduled) return;
    if (busyLockCount > 0) {
      // Never interrupt an active Solfeggio or Quiz run; surface a 1-tap banner instead
      setState({
        updateReady: true,
        statusMessage: 'Nuova versione pronta: tocca Aggiorna al termine dell’esercizio.',
      });
      return;
    }
    reloadScheduled = true;
    window.location.reload();
  };

  registerSW({
    immediate: true,
    onNeedReload() {
      handleUpdateActivated();
    },
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      if (!registration) return;

      // Immediate background check once registered
      void checkForAppUpdateNow(false);

      // Re-check whenever an installed iOS/Android standalone PWA comes back to foreground
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void checkForAppUpdateNow(false);
        }
      });

      window.addEventListener('online', () => {
        void checkForAppUpdateNow(false);
      });

      // Periodic 15-minute poll if app stays open
      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void checkForAppUpdateNow(false);
        }
      }, 15 * 60 * 1000);
    },
  });

  // Extra safeguard: reload if SW controller swaps externally via skipWaiting()
  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) {
        handleUpdateActivated();
      }
    });
  }
}

export function usePWAUpdateStatus(): PWAUpdateState {
  const [snap, setSnap] = useState<PWAUpdateState>(() => ({ ...state }));
  useEffect(() => {
    listeners.add(setSnap);
    return () => {
      listeners.delete(setSnap);
    };
  }, []);
  return snap;
}
