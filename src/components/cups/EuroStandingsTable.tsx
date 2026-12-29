import React from 'react';
import { Flame, Shield } from 'lucide-react';
import { EuroStandingRow, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { CountryFlag } from '../CountryFlag';

interface EuroStandingsTableProps {
  rows: EuroStandingRow[];
  title: string;
  directPlayoffCutoff: number;
  playInCutoff: number;
  accent: 'orange' | 'emerald';
  userTeamId: string;
  teamMap: Map<string, Team>;
}

export const EuroStandingsTable: React.FC<EuroStandingsTableProps> = ({
  rows,
  title,
  directPlayoffCutoff,
  playInCutoff,
  accent,
  userTeamId,
  teamMap,
}) => {
  return (
    <div
      className={`fm-card rounded-2xl overflow-hidden border ${
        accent === 'orange' ? 'border-orange-500/25' : 'border-emerald-500/25'
      }`}
    >
      <div
        className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
          accent === 'orange'
            ? 'bg-orange-950/25 border-orange-500/20'
            : 'bg-emerald-950/25 border-emerald-500/20'
        }`}
      >
        <div
          className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 ${
            accent === 'orange' ? 'text-orange-300' : 'text-emerald-300'
          }`}
        >
          {accent === 'orange' ? (
            <Flame className="w-3.5 h-3.5" />
          ) : (
            <Shield className="w-3.5 h-3.5" />
          )}
          {title}
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Top {directPlayoffCutoff} Playoff
          </span>
          {playInCutoff > directPlayoffCutoff && (
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              {directPlayoffCutoff + 1}–{playInCutoff}{' '}
              {accent === 'orange' ? 'Play-In' : 'Ottavi'}
            </span>
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head">
            <tr>
              <th className="py-2.5 px-3 text-center">#</th>
              <th className="py-2.5 px-3">Club</th>
              <th className="py-2.5 px-2 text-center">PG</th>
              <th className="py-2.5 px-2 text-center">V</th>
              <th className="py-2.5 px-2 text-center">P</th>
              <th className="py-2.5 px-2 text-center">PF</th>
              <th className="py-2.5 px-2 text-center">PS</th>
              <th className="py-2.5 px-3 text-center">Diff</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 tabular-nums">
            {rows.map((row, idx) => {
              const rank = idx + 1;
              const club = teamMap.get(row.teamId);
              const isUser = row.teamId === userTeamId;
              const diff = row.pointsFor - row.pointsAgainst;
              const zoneBorder =
                rank <= directPlayoffCutoff
                  ? 'border-l-2 border-l-emerald-400'
                  : rank <= playInCutoff
                  ? 'border-l-2 border-l-amber-400'
                  : 'border-l-2 border-l-transparent';

              return (
                <tr
                  key={row.teamId}
                  className={`${zoneBorder} ${
                    isUser ? 'bg-orange-500/12' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <td className="py-2 px-3 text-center font-bold text-slate-400">
                    {rank}
                  </td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-2">
                      {club && (
                        <ClubBadge
                          shortName={club.shortName}
                          primaryColor={club.primaryColor}
                          secondaryColor={club.secondaryColor}
                          size="sm"
                        />
                      )}
                      <CountryFlag nationality={row.country} size="sm" />
                      <span
                        className={`font-bold truncate ${
                          isUser ? 'text-orange-300' : 'text-slate-100'
                        }`}
                      >
                        {row.teamName}
                      </span>
                    </div>
                  </td>
                  <td className="py-2 px-2 text-center text-slate-300">
                    {row.played}
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-emerald-400">
                    {row.wins}
                  </td>
                  <td className="py-2 px-2 text-center text-rose-400">
                    {row.losses}
                  </td>
                  <td className="py-2 px-2 text-center text-slate-300">
                    {row.pointsFor}
                  </td>
                  <td className="py-2 px-2 text-center text-slate-400">
                    {row.pointsAgainst}
                  </td>
                  <td
                    className={`py-2 px-3 text-center font-bold ${
                      diff > 0
                        ? 'text-emerald-400'
                        : diff < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {diff > 0 ? `+${diff}` : diff}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
