import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { exportCareerToFileDialog, isTauriRuntime } from '../services/saveService';
import { useGameStore } from '../store/gameStore';
import { finishLeaving } from '../store/leaveGame';

interface ErrorRecoveryProps {
  /** `app`: tutto il gioco; `view`: solo la schermata aperta, il resto continua a funzionare */
  scope: 'app' | 'view';
  children: React.ReactNode;
}

interface ErrorRecoveryState {
  error: Error | null;
  notice: string | null;
}

const BUTTON =
  'px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer';

/** Al posto della pagina bianca: spiega l'errore e permette di salvare e ripartire. */
export class ErrorRecovery extends React.Component<ErrorRecoveryProps, ErrorRecoveryState> {
  override state: ErrorRecoveryState = { error: null, notice: null };

  static getDerivedStateFromError(error: unknown): Partial<ErrorRecoveryState> {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  private retry = () => this.setState({ error: null, notice: null });

  private save = async () => {
    const saved = await useGameStore.getState().saveCurrentCareer(true);
    this.setState({
      notice: saved
        ? 'Carriera salvata. La versione precedente resta recuperabile da Carica Salvataggio.'
        : 'Salvataggio non riuscito.',
    });
  };

  private exportSave = async () => {
    const { career } = useGameStore.getState();
    if (!career) return;
    try {
      if (await exportCareerToFileDialog(career)) this.setState({ notice: 'Carriera esportata.' });
    } catch {
      this.setState({ notice: 'Esportazione non riuscita.' });
    }
  };

  private goToOffice = () => {
    useGameStore.setState({ activeTab: 'office' });
    this.retry();
  };

  override render() {
    const { error, notice } = this.state;
    if (!error) return this.props.children;
    const isApp = this.props.scope === 'app';
    const hasCareer = Boolean(useGameStore.getState().career);

    return (
      <div
        className={`${
          isApp ? 'h-screen w-screen' : 'flex-1'
        } bg-[#050811] text-slate-100 flex items-center justify-center p-6 overflow-y-auto`}
      >
        <div role="alert" className="fm-modal rounded-2xl max-w-lg w-full p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            {isApp ? 'Il gioco si è fermato per un errore' : 'Questa schermata ha avuto un errore'}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            {hasCareer
              ? 'La carriera è ancora in memoria: puoi salvarla prima di ripartire.'
              : 'Nessuna carriera era aperta: puoi ripartire senza perdere nulla.'}
          </p>
          <pre className="text-[11px] text-slate-400 bg-black/40 rounded-xl p-3 whitespace-pre-wrap break-words max-h-32 overflow-y-auto">
            {error.message}
          </pre>
          {notice && <p className="text-xs font-semibold text-emerald-300">{notice}</p>}
          <div className="flex flex-wrap gap-2">
            {hasCareer && (
              <button
                onClick={() => void this.save()}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                Salva la carriera
              </button>
            )}
            {hasCareer && isTauriRuntime() && (
              <button onClick={() => void this.exportSave()} className={BUTTON}>
                Esporta su file
              </button>
            )}
            {!isApp && (
              <button onClick={this.goToOffice} className={BUTTON}>
                Torna all’Ufficio
              </button>
            )}
            <button onClick={this.retry} className={BUTTON}>
              Riprova
            </button>
            <button onClick={() => window.location.reload()} className={BUTTON}>
              Riavvia il gioco
            </button>
            {isApp && isTauriRuntime() && (
              <button onClick={() => void finishLeaving('close')} className={BUTTON}>
                Chiudi
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
