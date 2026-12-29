import { Trophy } from 'lucide-react';
import React from 'react';

/** Marchio e campionati sopra lo sfondo. */
export const MenuHudOverlay: React.FC = () => {
  return (
    <div className="relative z-10 p-7 hidden md:flex flex-col justify-between pointer-events-none">
      <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#070b15]/80 border border-white/15 backdrop-blur-xl shadow-2xl w-fit">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-md shadow-orange-500/30">
          <Trophy className="w-4 h-4 text-slate-950 stroke-[2.5]" />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-display text-sm font-extrabold tracking-wider uppercase text-white">
              ANTIBM
            </span>
            <span className="text-[11px] font-mono font-black px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/35">
              27
            </span>
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Italian Pro Basketball Sim
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            'Serie A LBA',
            'Serie A2 & B',
            'Liga Endesa ACB',
            'BSL Turchia',
            'Betclic Élite',
            'GBL Grecia',
          ].map((lg) => (
            <span
              key={lg}
              className="px-2.5 py-1 rounded-lg bg-[#070b15]/80 border border-white/10 backdrop-blur-md text-[11px] font-bold uppercase tracking-wider text-slate-200"
            >
              {lg}
            </span>
          ))}
        </div>
        <div className="text-[11px] text-slate-400/90 font-mono">
          331 Club Reali • 20 Leghe/Gironi • Regolamenti Nazionali &amp; Lavagna 2D Live
        </div>
      </div>
    </div>
  );
};
