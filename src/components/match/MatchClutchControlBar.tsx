import React from 'react';
import { Clock, Flame, ShieldAlert, Timer } from 'lucide-react';
import { ClutchSettings } from '../../types';

interface MatchClutchControlBarProps {
  quarter: number;
  clockRemaining: number;
  scoreDiff: number;
  settings: ClutchSettings;
  onToggle: (patch: Partial<ClutchSettings>) => void;
}

export const MatchClutchControlBar: React.FC<MatchClutchControlBarProps> = ({
  quarter,
  clockRemaining,
  scoreDiff,
  settings,
  onToggle,
}) => {
  const isFinalTwo = quarter >= 4 && clockRemaining <= 120;

  return (
    <div className="bg-gradient-to-r from-amber-950/55 via-[#090f1f]/95 to-rose-950/45 border-b border-amber-500/30 px-5 py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-[10.5px] font-extrabold uppercase tracking-wider text-amber-300">
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          Clutch Time
        </span>
        <span className="text-[11px] font-semibold text-slate-300">
          {isFinalTwo
            ? 'Ultimi 2 minuti attivi: le istruzioni clutch incidono su ogni possesso.'
            : 'Prepara le istruzioni per gli ultimi 2 minuti del finale di gara.'}
        </span>
        <span
          className={`hidden sm:inline-flex px-2 py-0.5 rounded font-mono text-[10.5px] font-bold border ${
            scoreDiff > 0
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              : scoreDiff < 0
              ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
              : 'bg-slate-800 border-white/10 text-slate-300'
          }`}
        >
          {scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onToggle({ intentionalFoul: !settings.intentionalFoul })}
          title="Commette fallo immediato quando sei sotto di 1-10 punti negli ultimi 2 minuti"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
            settings.intentionalFoul
              ? 'bg-rose-500 text-white border-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.35)]'
              : 'bg-slate-900/90 hover:bg-slate-800 border-white/10 text-slate-300'
          }`}
        >
          <Timer className="w-3.5 h-3.5" />
          Fallo Sistematico {settings.intentionalFoul ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onClick={() => onToggle({ defendThree: !settings.defendThree })}
          title="Nega la tripla negli ultimi 2 minuti accettando al limite tiri da 2"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
            settings.defendThree
              ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
              : 'bg-slate-900/90 hover:bg-slate-800 border-white/10 text-slate-300'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          Chiudi Arco 3PT {settings.defendThree ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onClick={() => onToggle({ useClock: !settings.useClock })}
          title="Allunga i possessi fino ai 24 secondi quando sei in vantaggio negli ultimi 2 minuti"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
            settings.useClock
              ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
              : 'bg-slate-900/90 hover:bg-slate-800 border-white/10 text-slate-300'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Congela Cronometro {settings.useClock ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
};
