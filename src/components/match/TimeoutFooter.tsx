import { Play } from 'lucide-react';
import React from 'react';
import { PlayerBoxScore } from '../../types';
import { TimeoutTacticalPlan } from '../../engine/matchSimulator';

export function formatShortPlayerName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name;
  return `${parts[0][0]}. ${parts.slice(1).join(' ')}`;
}

interface TimeoutFooterProps {
  goToPlayer: PlayerBoxScore | null;
  defensiveFocusPlayer: PlayerBoxScore | null;
  onClose: () => void;
  onApply: (plan: TimeoutTacticalPlan, resumePlay: boolean) => void;
  buildPlan: () => TimeoutTacticalPlan;
}

/** Conferma del timeout. */
export const TimeoutFooter: React.FC<TimeoutFooterProps> = ({
  goToPlayer,
  defensiveFocusPlayer,
  onClose,
  onApply,
  buildPlan,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-950/90 border-t border-slate-800">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
        {goToPlayer || defensiveFocusPlayer ? (
          <>
            {goToPlayer && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-semibold">
                ★1 {formatShortPlayerName(goToPlayer.name)}
              </span>
            )}
            {defensiveFocusPlayer && (
              <span className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-300 font-semibold">
                Focus: {formatShortPlayerName(defensiveFocusPlayer.name)}
              </span>
            )}
          </>
        ) : (
          <span>I cambi effettuati sulla lavagna sono applicati subito in campo.</span>
        )}
      </div>

      <div className="flex items-center gap-2.5 ml-auto">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer transition"
        >
          Solo Pausa
        </button>
        <button
          type="button"
          onClick={() => onApply(buildPlan(), false)}
          className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 text-xs font-bold cursor-pointer transition"
        >
          Applica Tattiche
        </button>
        <button
          type="button"
          onClick={() => onApply(buildPlan(), true)}
          className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/25 cursor-pointer transition"
        >
          <Play className="w-3.5 h-3.5" />
          Applica &amp; Riprendi
        </button>
      </div>
    </div>
  );
};
