import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, Trophy } from 'lucide-react';
import { YouthLeagueState } from '../../types';

interface YouthLeaguePanelProps {
  youthLeague: YouthLeagueState | undefined;
  userTeamId: string;
}

export const YouthLeaguePanel: React.FC<YouthLeaguePanelProps> = ({
  youthLeague,
  userTeamId,
}) => {
  const [expanded, setExpanded] = useState(true);

  if (!youthLeague) return null;

  const userRankIdx = youthLeague.standings.findIndex((r) => r.teamId === userTeamId);
  const userRow = userRankIdx >= 0 ? youthLeague.standings[userRankIdx] : null;
  const recentUserMatches = youthLeague.recentMatches
    .filter((m) => m.homeTeamId === userTeamId || m.awayTeamId === userTeamId)
    .slice(0, 4);
  const recentToShow =
    recentUserMatches.length > 0
      ? recentUserMatches
      : youthLeague.recentMatches.slice(0, 4);

  return (
    <div className="fm-card rounded-2xl overflow-hidden border border-emerald-500/25">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3 bg-slate-950/75 border-b border-slate-800/80 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-900/60 transition-colors"
      >
        <div className="flex items-center gap-2.5 text-left">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Trophy className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-white flex items-center gap-2">
              <span>{youthLeague.leagueName}</span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
                G.{youthLeague.roundsPlayed}/{youthLeague.totalRounds}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {userRow
                ? `Tua U19: ${userRankIdx + 1}° posto (${userRow.wins}-${userRow.losses})`
                : 'Campionato giovanile settimanale • Accumula statistiche reali U19'}
            </div>
          </div>
        </div>

        <span className="text-slate-400">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Classifica compatta */}
          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-[11px] text-left">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                  <th className="py-1.5 px-2">#</th>
                  <th className="py-1.5 px-2">Club U19</th>
                  <th className="py-1.5 px-2 text-center">PG</th>
                  <th className="py-1.5 px-2 text-center">V</th>
                  <th className="py-1.5 px-2 text-center">P</th>
                  <th className="py-1.5 px-2 text-center">Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 tabular-nums">
                {youthLeague.standings.slice(0, 10).map((row, idx) => {
                  const isUser = row.teamId === userTeamId;
                  const diff = row.pointsFor - row.pointsAgainst;
                  return (
                    <tr
                      key={row.teamId}
                      className={isUser ? 'bg-emerald-500/12 font-bold text-white' : 'text-slate-300'}
                    >
                      <td className="py-1.5 px-2 text-slate-400">{idx + 1}</td>
                      <td className="py-1.5 px-2">
                        {row.teamName}
                        {isUser && (
                          <span className="ml-1.5 text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 uppercase">
                            Tu
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-center">{row.played}</td>
                      <td className="py-1.5 px-2 text-center text-emerald-300">{row.wins}</td>
                      <td className="py-1.5 px-2 text-center text-slate-400">{row.losses}</td>
                      <td className="py-1.5 px-2 text-center font-mono">
                        {diff > 0 ? `+${diff}` : diff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Ultime partite & MVP U19 */}
          <div className="lg:col-span-5 space-y-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Ultime Gare NextGen &amp; MVP
            </div>
            {recentToShow.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400">
                Nessuna giornata ancora disputata: avanza in Regular Season per simulare le sfide U19 ogni settimana.
              </div>
            ) : (
              <div className="space-y-2">
                {recentToShow.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800/80 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        {m.homeShort} <span className="font-mono text-orange-300">{m.homeScore}</span> -{' '}
                        <span className="font-mono text-orange-300">{m.awayScore}</span> {m.awayShort}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        G.{m.round} • {m.date}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-300">
                        <Sparkles className="w-3 h-3" />
                        {m.mvpName} ({m.mvpPir} PIR)
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
