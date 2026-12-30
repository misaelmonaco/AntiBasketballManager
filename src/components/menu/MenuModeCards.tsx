import { ChevronRight, Eye, FolderOpen, PlusCircle, Swords, Trophy } from 'lucide-react';
import React from 'react';
import { SaveSlotMeta } from '../../types';

interface MenuModeCardsProps {
  setMode: React.Dispatch<React.SetStateAction<"home" | "new" | "rtg" | "quick_match" | "load" | "editor">>;
  startObserverCareer: (slotName?: string) => Promise<void>;
  saveSlots: SaveSlotMeta[];
}

/** Modalità di gioco. */
export const MenuModeCards: React.FC<MenuModeCardsProps> = ({ setMode, startObserverCareer, saveSlots }) => {
  return (
    <div className="space-y-2 pt-0.5">
      <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-400 px-1">
        Modalità di Gioco
      </div>

      {/* Blocco 1: Nuova Carriera & Crea Club affiancati */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => setMode('new')}
          className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/50 transition-all duration-150 cursor-pointer flex items-center gap-2.5"
        >
          <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 group-hover:bg-orange-500 group-hover:text-slate-950 transition-colors shrink-0">
            <PlusCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-orange-200 transition-colors leading-tight">
              Nuova Carriera
            </div>
            <div className="text-[11px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
              373 club • 23 leghe e gironi
            </div>
          </div>
        </button>

        <button
          onClick={() => setMode('rtg')}
          className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/50 transition-all duration-150 cursor-pointer flex items-center gap-2.5"
        >
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:bg-amber-400 group-hover:text-slate-950 transition-colors shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-amber-200 transition-colors leading-tight">
              Crea Club
            </div>
            <div className="text-[11px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
              Road to Glory • B2
            </div>
          </div>
        </button>
      </div>

      {/* Blocco 2: Partita Rapida & Modalità Simulazione affiancati */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => setMode('quick_match')}
          className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/50 transition-all duration-150 cursor-pointer flex items-center gap-2.5"
        >
          <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 group-hover:bg-rose-500 group-hover:text-slate-950 transition-colors shrink-0">
            <Swords className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-rose-200 transition-colors leading-tight">
              Partita Rapida
            </div>
            <div className="text-[11px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
              Esibizione singola
            </div>
          </div>
        </button>

        <button
          onClick={() => startObserverCareer()}
          className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-purple-500/15 border border-white/10 hover:border-purple-400/50 transition-all duration-150 cursor-pointer flex items-center gap-2.5"
        >
          <div className="w-8 h-8 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-300 group-hover:bg-purple-400 group-hover:text-slate-950 transition-colors shrink-0">
            <Eye className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-purple-200 transition-colors leading-tight">
              Simulazione
            </div>
            <div className="text-[11px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
              Modalità osservatore
            </div>
          </div>
        </button>
      </div>

      {/* Blocco 3: Carica Partita */}
      <button
        onClick={() => setMode('load')}
        className="group w-full text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-sky-500/12 border border-white/10 hover:border-sky-400/45 transition-all duration-150 cursor-pointer flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 group-hover:bg-sky-400 group-hover:text-slate-950 transition-colors shrink-0">
            <FolderOpen className="w-4 h-4" />
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-tight text-white group-hover:text-sky-200 transition-colors leading-tight">
              Carica Partita
            </div>
            <div className="text-[11.5px] text-slate-400 group-hover:text-slate-300 mt-0.5">
              {saveSlots.length > 0
                ? `${saveSlots.length} salvataggi locali pronti da caricare`
                : 'Gestisci gli slot salvati o importa file .json'}
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-sky-300 group-hover:translate-x-1 transition-all shrink-0" />
      </button>
    </div>
  );
};
