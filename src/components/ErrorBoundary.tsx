import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Si è verificato un errore imprevisto.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Armonia ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Si è verificato un problema temporaneo nel caricamento dei dati.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'Accesso ai dati cloud negato: verifica di aver effettuato l’accesso con il tuo account.';
      }

      return (
        <div className="min-h-screen bg-[#F8F9FD] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E5E8F4] p-6 text-center">
            <h2 className="font-display text-xl font-semibold text-[#171A2B]">
              Qualcosa è andato storto
            </h2>
            <p className="mt-2 text-sm text-[#555C78] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#5562C8] text-white text-sm font-medium hover:bg-[#4652B4] transition-colors"
            >
              Ricarica applicazione
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
