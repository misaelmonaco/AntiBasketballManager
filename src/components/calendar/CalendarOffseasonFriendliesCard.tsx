import React from 'react';
import { CalendarPlus, Play, Trash2 } from 'lucide-react';
import { formatItalianDate } from '../../engine/calendarUtils';
import { FriendlyMatch, Team } from '../../types';

interface CalendarOffseasonFriendliesCardProps {
  friendlies: FriendlyMatch[];
  teamMap: Map<string, Team>;
  userTeamId: string;
  onOpenScheduler: () => void;
  onSelectBoxScore: (gameId: string) => void;
  onStartFriendly: (friendlyId: string) => void;
  onCancelFriendly: (friendlyId: string) => void;
}

export const CalendarOffseasonFriendliesCard: React.FC<
  CalendarOffseasonFriendliesCardProps
> = ({
  friendlies,
  teamMap,
  userTeamId,
  onOpenScheduler,
  onSelectBoxScore,
  onStartFriendly,
  onCancelFriendly,
}) => (
  <div className="fm-card rounded-2xl p-4 space-y-3 border border-emerald-500/25">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
          Pre-Stagione
        </div>
        <h3 className="text-sm font-bold text-white">
          Amichevoli Pre-Stagione ({friendlies.length}/6)
        </h3>
      </div>
      <button
        type="button"
        onClick={onOpenScheduler}
        className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
      >
        <CalendarPlus className="w-3.5 h-3.5" />
        Nuova Amichevole
      </button>
    </div>
    {friendlies.length === 0 ? (
      <div className="text-xs text-slate-400">
        Nessuna amichevole organizzata. Fissa dei test amichevoli per rodare la squadra prima del campionato.
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {friendlies.map((f) => {
          const home = teamMap.get(f.homeTeamId);
          const away = teamMap.get(f.awayTeamId);
          const isUserHome = f.homeTeamId === userTeamId;
          const opp = isUserHome ? away : home;
          return (
            <div
              key={f.id}
              className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-slate-400">
                  {formatItalianDate(f.date)} • {isUserHome ? 'Casa' : 'Trasferta'}
                </div>
                <div className="text-xs font-bold text-white truncate">
                  vs {opp?.name ?? 'Avversario'}
                </div>
                {f.played && (
                  <div className="text-xs font-extrabold text-emerald-400 mt-0.5">
                    {home?.shortName} {f.homeScore} - {f.awayScore} {away?.shortName}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {f.played ? (
                  <button
                    type="button"
                    onClick={() => onSelectBoxScore(f.id)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    Tabellino
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartFriendly(f.id)}
                      title="Gioca Amichevole Live"
                      className="px-2.5 py-1 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Gioca
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelFriendly(f.id)}
                      title="Annulla amichevole"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-950/60 text-slate-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);
