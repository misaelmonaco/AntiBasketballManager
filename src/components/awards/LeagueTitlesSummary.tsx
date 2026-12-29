import { Crown, Medal } from 'lucide-react';
import React from 'react';

interface LeagueTitlesSummaryProps {
  activeLeagueName: string;
  championTallies: [string, number][];
  mvpTallies: { label: string; count: number; playerId?: string; }[];
  activePlayerIds: Set<string>;
  onOpenPlayer: (playerId: string) => void;
}

/** Club più vincenti della lega. */
export const LeagueTitlesSummary: React.FC<LeagueTitlesSummaryProps> = ({
  activeLeagueName,
  championTallies,
  mvpTallies,
  activePlayerIds,
  onOpenPlayer,
}) => {
  return (
    <div className="p-4 bg-slate-950/40 grid grid-cols-1 md:grid-cols-2 gap-3">
      <div className="fm-subcard rounded-xl p-3.5 space-y-2">
        <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <Crown className="w-3.5 h-3.5" />
          Palmarès Campioni — {activeLeagueName}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {championTallies.map(([club, count]) => (
            <span
              key={club}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs font-bold text-amber-200"
            >
              {club}
              <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-[10px] font-black text-amber-300">
                ×{count}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="fm-subcard rounded-xl p-3.5 space-y-2">
        <div className="text-[10px] font-extrabold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
          <Medal className="w-3.5 h-3.5" />
          Albo MVP — {activeLeagueName}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {mvpTallies.map((item) => (
            <span
              key={`${item.label}_${item.playerId ?? ''}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-500/10 border border-orange-500/25 text-xs font-bold text-orange-200"
            >
              {item.playerId && activePlayerIds.has(item.playerId) ? (
                <button
                  onClick={() => onOpenPlayer(item.playerId!)}
                  className="hover:underline cursor-pointer"
                >
                  {item.label}
                </button>
              ) : (
                item.label
              )}
              {item.count > 1 && (
                <span className="px-1.5 py-0.5 rounded bg-orange-500/25 text-[10px] font-black text-orange-300">
                  ×{item.count}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
