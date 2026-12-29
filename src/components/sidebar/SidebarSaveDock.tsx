import { Download, LogOut, Save } from 'lucide-react';
import React from 'react';
import { isTauriRuntime } from '../../services/saveService';

interface SidebarSaveDockProps {
  setConfirmSaveOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleExport: () => Promise<void>;
  exitToMenu: () => void;
}

/** Salvataggio, esportazione e uscita. */
export const SidebarSaveDock: React.FC<SidebarSaveDockProps> = ({ setConfirmSaveOpen, handleExport, exitToMenu }) => {
  return (
    <div className="p-2.5 border-t border-white/[0.08] bg-[#050811]/95 space-y-1.5 relative z-10">
      <button
        onClick={() => setConfirmSaveOpen(true)}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 text-xs font-bold transition-all cursor-pointer"
      >
        <Save className="w-3.5 h-3.5 text-emerald-400" />
        Salva Carriera
      </button>

      <div className="flex items-center gap-1.5">
        {isTauriRuntime() && (
          <button
            onClick={handleExport}
            title="Esporta salvataggio su file .JSON"
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/[0.08] text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>.JSON</span>
          </button>
        )}

        <button
          onClick={exitToMenu}
          className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/60 hover:bg-red-950/60 border border-white/[0.06] hover:border-red-500/30 text-slate-400 hover:text-red-300 text-[11px] font-semibold transition-all cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Menu Principale</span>
        </button>
      </div>
    </div>
  );
};
