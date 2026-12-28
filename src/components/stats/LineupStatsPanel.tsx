import React, { useMemo, useState } from 'react';
import { Layers, TrendingDown, TrendingUp } from 'lucide-react';
import { LineupStintStat, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';

interface LineupStatsPanelProps {
  teams: Team[];
  defaultTeamId: string;
  compact?: boolean;
  onOpenPlayerProfile?: (playerId: string) => void;
}

type LineupSortKey = 'minutes' | 'plusMinus' | 'netRating' | 'pointsFor';

function computeNetRating(st: LineupStintStat): number {
  if (st.possessions <= 0) return 0;
  return ((st.pointsFor - st.pointsAgainst) / st.possessions) * 100;
}

export const LineupStatsPanel: React.FC<LineupStatsPanelProps> = ({
  teams,
  defaultTeamId,
  compact = false,
  onOpenPlayerProfile,
}) => {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(defaultTeamId);
  const [sortBy, setSortBy] = useState<LineupSortKey>('plusMinus');

  const activeTeam =
    teams.find((t) => t.id === selectedTeamId) ??
    teams.find((t) => t.id === defaultTeamId) ??
    teams[0];

  const rows = useMemo(() => {
    const raw = activeTeam?.lineupStats ?? [];
    return [...raw]
      .filter((s) => s.secondsPlayed > 0 && s.playerIds.length === 5)
      .sort((a, b) => {
        if (sortBy === 'minutes') return b.secondsPlayed - a.secondsPlayed;
        if (sortBy === 'pointsFor') return b.pointsFor - a.pointsFor;
        if (sortBy === 'netRating') return computeNetRating(b) - computeNetRating(a);
        return b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst);
      })
      .slice(0, compact ? 6 : 18);
  }, [activeTeam, sortBy, compact]);

  if (!activeTeam) return null;

  return (
    <div className="fm-card rounded-2xl overflow-hidden">
      <div className="px-5 py-3.5 bg-slate-950/75 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ClubBadge
            shortName={activeTeam.shortName}
            primaryColor={activeTeam.primaryColor}
            secondaryColor={activeTeam.secondaryColor}
            size="sm"
          />
          <div>
            <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-orange-400" />
              Rendimento Quintetti a 5 ({activeTeam.shortName})
            </div>
            <div className="text-[11px] text-slate-400">
              Minuti insieme, punti fatti/subiti, +/- e Net Rating per 100 possessi
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact && teams.length > 1 && (
            <select
              value={activeTeam.id}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-100 cursor-pointer"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}

          <div className="fm-tabs">
            {(
              [
                ['plusMinus', '+/-'],
                ['netRating', 'Net Rtg'],
                ['minutes', 'Minuti'],
                ['pointsFor', 'Punti'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSortBy(k)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  sortBy === k ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400">
          Nessun dato quintetto registrato per {activeTeam.name}. Disputa o simula almeno una gara ufficiale per visualizzare il +/- dei quintetti.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="fm-table-head">
              <tr>
                <th className="py-2.5 px-4">#</th>
                <th className="py-2.5 px-3">Quintetto (5 in campo)</th>
                <th className="py-2.5 px-2 text-center">MIN</th>
                <th className="py-2.5 px-2 text-center">POSS</th>
                <th className="py-2.5 px-2 text-center">PF</th>
                <th className="py-2.5 px-2 text-center">PA</th>
                <th className="py-2.5 px-3 text-center">+/-</th>
                <th className="py-2.5 px-4 text-right">Net Rtg</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {rows.map((st, idx) => {
                const mins = st.secondsPlayed / 60;
                const diff = st.pointsFor - st.pointsAgainst;
                const netRtg = computeNetRating(st);
                return (
                  <tr key={st.lineupKey} className="hover:bg-slate-800/35">
                    <td className="py-2.5 px-4 font-mono text-slate-500 font-bold">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1">
                        {st.playerNames.map((nm, pIdx) => {
                          const pid = st.playerIds[pIdx];
                          return onOpenPlayerProfile && pid ? (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => onOpenPlayerProfile(pid)}
                              className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] font-semibold text-slate-200 hover:text-orange-300 cursor-pointer"
                            >
                              {nm}
                            </button>
                          ) : (
                            <span
                              key={`${st.lineupKey}_${pIdx}`}
                              className="px-2 py-0.5 rounded-md bg-slate-900 border border-white/10 text-[11px] font-semibold text-slate-200"
                            >
                              {nm}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-300">
                      {mins.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-400">
                      {st.possessions}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-emerald-300">
                      {st.pointsFor}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-rose-300">
                      {st.pointsAgainst}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-black">
                      <span
                        className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded ${
                          diff > 0
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : diff < 0
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {diff > 0 ? `+${diff}` : diff}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-extrabold">
                      <span
                        className={`inline-flex items-center justify-end gap-1 ${
                          netRtg > 0
                            ? 'text-emerald-400'
                            : netRtg < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {netRtg > 0 ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : netRtg < 0 ? (
                          <TrendingDown className="w-3 h-3" />
                        ) : null}
                        {netRtg > 0 ? `+${netRtg.toFixed(1)}` : netRtg.toFixed(1)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
