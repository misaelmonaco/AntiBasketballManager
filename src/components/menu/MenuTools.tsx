import { Database, Settings, UserCog } from 'lucide-react';
import React from 'react';
import { CareerSave } from '../../types';

interface MenuToolsProps {
  setMode: React.Dispatch<React.SetStateAction<"home" | "new" | "rtg" | "quick_match" | "load" | "editor">>;
  latestCareer: CareerSave | null;
  setAppearanceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSettingsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

/** Strumenti: editor, tesserino e impostazioni. */
export const MenuTools: React.FC<MenuToolsProps> = ({
  setMode,
  latestCareer,
  setAppearanceModalOpen,
  setSettingsModalOpen,
}) => {
  return (
    <div className="pt-2.5 border-t border-white/10 space-y-1.5">
      <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-400 px-1">
        Strumenti
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => setMode('editor')}
          className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white/[0.04] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-400/45 transition-all cursor-pointer text-[11px] font-bold text-slate-200 hover:text-white"
        >
          <Database className="w-4 h-4 text-emerald-400" />
          <span>Editor DB</span>
        </button>

        <button
          onClick={() =>
            latestCareer ? setAppearanceModalOpen(true) : setMode('new')
          }
          className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/45 transition-all cursor-pointer text-[11px] font-bold text-slate-200 hover:text-white"
        >
          <UserCog className="w-4 h-4 text-orange-400" />
          <span>Tesserino Coach</span>
        </button>

        <button
          onClick={() => setSettingsModalOpen(true)}
          className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white/[0.04] hover:bg-sky-500/15 border border-white/10 hover:border-sky-400/45 transition-all cursor-pointer text-[11px] font-bold text-slate-200 hover:text-white"
        >
          <Settings className="w-4 h-4 text-sky-400" />
          <span>Impostazioni</span>
        </button>
      </div>
    </div>
  );
};
