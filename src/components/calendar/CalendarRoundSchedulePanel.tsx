import React from 'react';
import { BarChart3, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { ScheduledGame, Team } from '../../types';

interface CalendarRoundSchedulePanelProps {
  round: number;
  totalRounds: number;
  roundGames: ScheduledGame[];
  teamMap: Map<string, Team>;
  userTeamId: string;
  onPrevRound: () => void;
  onNextRound: () => void;
  onSelectGame: (gameId: string) => void;
}

export const CalendarRoundSchedulePanel: React.FC<CalendarRoundSchedulePanelProps> = ({
  round,
  totalRounds,
  roundGames,
  teamMap,
  userTeamId,
  onPrevRound,
  onNextRound,
  onSelectGame,
}) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between fm-card rounded-2xl p-3.5">
      <button
        onClick={onPrevRound}
        aria-label="Giornata precedente"
        disabled={round <= 1}
        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <div className="flex items-center gap-2 text-sm font-bold text-white">
        <Calendar className="w-4 h-4 text-orange-400" />
        Giornata {round} / {totalRounds}
      </div>
      <button
        onClick={onNextRound}
        aria-label="Giornata successiva"
        disabled={round >= totalRounds}
        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {roundGames.map((g) => {
        const home = teamMap.get(g.homeTeamId);
        const away = teamMap.get(g.awayTeamId);
        if (!home || !away) return null;
        const isUserGame = home.id === userTeamId || away.id === userTeamId;
        return (
          <div
            key={g.id}
            className={`p-4 rounded-xl border ${
              isUserGame
                ? 'bg-orange-500/10 border-orange-500/40'
                : 'bg-slate-900 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 font-bold text-white w-2/5 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: home.primaryColor }}
                />
                <span className="truncate">{home.name}</span>
              </div>

              <div className="shrink-0 whitespace-nowrap px-3 py-1 rounded-lg bg-slate-950 border border-slate-800 font-extrabold text-sm text-orange-400">
                {g.played ? `${g.homeScore} - ${g.awayScore}` : 'VS'}
              </div>

              <div className="flex items-center justify-end gap-2 font-bold text-white w-2/5 truncate">
                <span className="truncate">{away.name}</span>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: away.primaryColor }}
                />
              </div>
            </div>
            {g.played && g.summary && (
              <div className="mt-2 pt-2 border-t border-slate-800/70 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="truncate">
                  {g.summary.homeTopScorer.name} ({g.summary.homeTopScorer.points} pt)
                </span>
                <button
                  onClick={() => onSelectGame(g.id)}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold cursor-pointer"
                >
                  <BarChart3 className="w-3 h-3 text-orange-400" />
                  Tabellino
                </button>
                <span className="truncate text-right">
                  {g.summary.awayTopScorer.name} ({g.summary.awayTopScorer.points} pt)
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  </div>
);
