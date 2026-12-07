import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#5562C8] text-white font-medium hover:bg-[#4652B4] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[44px] px-3.5 py-2 text-xs' : 'min-h-[44px] px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Installa PWA</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8DDF0] bg-white text-[#171A2B] font-medium hover:bg-[#F1F3FB] transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px] px-3.5 py-2 text-xs' : 'min-h-[44px] px-4 py-2.5 text-sm'
          }`}
        >
          <Share className="w-4 h-4 text-[#5562C8] shrink-0" />
          <span>Installa su iOS</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171A2B]/45 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Istruzioni installazione iOS"
          >
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 border border-[#E5E8F4]">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#171A2B]">
                  Installa Armonia su iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#555C78] hover:bg-[#F1F3FB]"
                  aria-label="Chiudi"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2.5 text-sm text-[#555C78] leading-relaxed list-decimal list-inside">
                <li>
                  Tocca il pulsante <strong className="text-[#171A2B]">Condividi</strong> nella barra di Safari.
                </li>
                <li>
                  Scorri il menu e seleziona <strong className="text-[#171A2B]">Aggiungi a schermata Home</strong>.
                </li>
                <li>
                  Conferma con <strong className="text-[#171A2B]">Aggiungi</strong> per usare Armonia anche offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#5562C8] text-white text-sm font-medium hover:bg-[#4652B4] transition-colors"
              >
                Ho capito
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (!compact) {
    return (
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D8DDF0] bg-white text-[#171A2B] text-sm font-medium hover:bg-[#F1F3FB] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 text-[#5562C8] shrink-0" />
        <span>Guida installazione offline</span>
      </button>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ pendingSyncCount?: number }> = ({ pendingSyncCount = 0 }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 right-4 md:left-auto md:right-6 z-40 flex items-center gap-2.5 rounded-xl bg-[#171A2B] px-4 py-2.5 text-xs font-medium text-white shadow-lg max-w-md"
    >
      <WifiOff className="w-4 h-4 text-[#DFA1B4] shrink-0" />
      <span>
        Modalità offline attiva — lezioni, quiz ed ear training disponibili.
        {pendingSyncCount > 0 ? ` ${pendingSyncCount} sessioni in coda di sincronizzazione.` : ''}
      </span>
    </div>
  );
};
