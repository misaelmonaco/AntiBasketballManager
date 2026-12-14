import React from 'react';
import { Team } from '../../types';
import { ClubBadge } from '../ClubBadge';

export type TeamSortMetric =
  | 'ptsFor'
  | 'ptsAgainst'
  | 'diff'
  | 'fgPct'
  | 'tpPct'
  | 'rebPg'
  | 'astPg'
  | 'pirPg';

export interface LeagueTeamAnalyticsRow {
  team: Team;
  wins: number;
  losses: number;
  ptsFor: number;
  ptsAgainst: number;
  diff: number;
  rebPg: number;
  astPg: number;
  fgPct: number;
  tpPct: number;
  ftPct: number;
  pirPg: number;
}

interface LeagueTeamRankingsPanelProps {
  teamAnalytics: LeagueTeamAnalyticsRow[];
  teamSort: TeamSortMetric;
  onChangeTeamSort: (metric: TeamSortMetric) => void;
  userTeamId: string;
  onOpenTeamProfile: (teamId: string) => void;
}

const TEAM_SORT_OPTIONS: [TeamSortMetric, string][] = [
  ['diff', 'Scarto Medio (Net)'],
  ['ptsFor', 'Miglior Attacco (PTS/G)'],
  ['ptsAgainst', 'Miglior Difesa (SUB/G)'],
  ['fgPct', 'Tiro dal Campo (FG%)'],
  ['tpPct', 'Tiro da 3 (3P%)'],
  ['rebPg', 'Rimbalzi (REB/G)'],
  ['astPg', 'Assist (AST/G)'],
  ['pirPg', 'Valutazione (PIR/G)'],
];

export const LeagueTeamRankingsPanel: React.FC<LeagueTeamRankingsPanelProps> = ({
  teamAnalytics,
  teamSort,
  onChangeTeamSort,
  userTeamId,
  onOpenTeamProfile,
}) => (
  <div className="space-y-4">
    <div className="fm-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="text-xs font-bold text-slate-300">
        Ordina squadre per indicatore di rendimento:
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {TEAM_SORT_OPTIONS.map(([mId, mLab]) => (
          <button
            key={mId}
            type="button"
            onClick={() => onChangeTeamSort(mId)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              teamSort === mId
                ? 'fm-btn-primary'
                : 'bg-slate-950/80 border border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {mLab}
          </button>
        ))}
      </div>
    </div>

    <div className="fm-card rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head">
            <tr>
              <th className="py-3 px-4">#</th>
              <th className="py-3 px-3">Squadra</th>
              <th className="py-3 px-2 text-center">V-P</th>
              <th className="py-3 px-2 text-center">PTS/G</th>
              <th className="py-3 px-2 text-center">SUB/G</th>
              <th className="py-3 px-2 text-center">DIFF</th>
              <th className="py-3 px-2 text-center">REB/G</th>
              <th className="py-3 px-2 text-center">AST/G</th>
              <th className="py-3 px-2 text-center">FG%</th>
              <th className="py-3 px-2 text-center">3P%</th>
              <th className="py-3 px-2 text-center">FT%</th>
              <th className="py-3 px-3 text-center">PIR/G</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {teamAnalytics.map((row, idx) => {
              const isUser = row.team.id === userTeamId;
              return (
                <tr
                  key={row.team.id}
                  className={
                    isUser
                      ? 'bg-orange-500/12 hover:bg-orange-500/18 font-semibold'
                      : 'hover:bg-white/[0.03]'
                  }
                >
                  <td className="py-2.5 px-4 font-mono font-bold text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => onOpenTeamProfile(row.team.id)}
                      className="inline-flex items-center gap-2.5 font-bold text-white hover:text-orange-300 cursor-pointer text-left"
                    >
                      <ClubBadge
                        shortName={row.team.shortName}
                        primaryColor={row.team.primaryColor}
                        secondaryColor={row.team.secondaryColor}
                        size="xs"
                      />
                      <span>{row.team.name}</span>
                    </button>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-300">
                    {row.wins}-{row.losses}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-bold text-orange-300">
                    {row.ptsFor.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-bold text-sky-300">
                    {row.ptsAgainst.toFixed(1)}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-center font-mono font-extrabold ${
                      row.diff >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {row.diff >= 0 ? `+${row.diff.toFixed(1)}` : row.diff.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-200">
                    {row.rebPg.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-200">
                    {row.astPg.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-200">
                    {row.fgPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-200">
                    {row.tpPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-300">
                    {row.ftPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-300">
                    {row.pirPg.toFixed(1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);
