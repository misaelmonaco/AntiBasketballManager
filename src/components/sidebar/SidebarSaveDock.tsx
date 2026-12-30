import { Download, LogOut, Save } from 'lucide-react';
import React from 'react';
import { isTauriRuntime } from '../../services/saveService';
import { useSaveStatus } from '../../store/saveStatus';

interface SidebarSaveDockProps {
  setConfirmSaveOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleExport: () => Promise<void>;
  exitToMenu: () => void;
}

/** Salvataggio, esportazione e uscita. */
export const SidebarSaveDock: React.FC<SidebarSaveDockProps> = ({ setConfirmSaveOpen, handleExport, exitToMenu }) => {
  const savedAt = useSaveStatus((s) => s.savedAt);
  const savedLabel =
    savedAt &&
    `ultimo alle ${new Date(savedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
  return (
    <div className="p-2.5 border-t border-white/[0.08] bg-[#050811]/95 flex items-center gap-1 relative z-10">
      <button
        onClick={() => setConfirmSaveOpen(true)}
        className="flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl whitespace-nowrap bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 text-xs font-bold transition-all cursor-pointer"
      >
        <Save className="w-3.5 h-3.5 text-emerald-400" />
        <span className="text-left leading-tight">
          Salva Carriera
          {savedLabel && (
            <span className="block text-[11px] font-medium text-emerald-300/70">{savedLabel}</span>
          )}
        </span>
      </button>

        {isTauriRuntime() && (
          <button
            onClick={handleExport}
            title="Esporta salvataggio su file .JSON"
            aria-label="Esporta salvataggio"
            className="flex items-center justify-center p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/[0.08] text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
          </button>
        )}

        <button
          onClick={exitToMenu}
          title="Torna al menu principale"
          className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-slate-900/60 hover:bg-red-950/60 border border-white/[0.06] hover:border-red-500/30 text-slate-400 hover:text-red-300 text-[11px] font-semibold transition-all cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Menu</span>
        </button>
    </div>
  );
};
