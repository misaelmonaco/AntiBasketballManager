import React from 'react';
import { isSerieB2League } from '../../data/teams';
import { LeagueConfig, StandingRow } from '../../types';

interface CalendarStandingsPanelProps {
  standings: StandingRow[];
  userTeamId: string;
  leagueCfg: LeagueConfig;
  onOpenTeamProfile: (teamId: string) => void;
  /** Per le leghe a gironi: nome della tabella e significato della zona verde */
  title?: string;
  playoffLegend?: string;
}

export const CalendarStandingsPanel: React.FC<CalendarStandingsPanelProps> = ({
  standings,
  userTeamId,
  leagueCfg,
  onOpenTeamProfile,
  title,
  playoffLegend,
}) => {
  const directPromoCount = leagueCfg.directPromotionSpots ?? 0;
  const playoffStartIdx = (leagueCfg.playoffStartRank ?? 1) - 1;
  const playInStartIdx = playoffStartIdx + leagueCfg.playoffTeams;
  const playInCount = leagueCfg.playInTeams ?? 0;
  const playoutCount = leagueCfg.playoutTeams ?? 0;

  return (
    <div className="fm-card rounded-2xl overflow-hidden">
      {title && (
        <h2 className="px-4 py-3 font-display text-sm font-bold text-white uppercase tracking-wider">
          {title}
        </h2>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head">
            <tr>
              <th className="py-3 px-4">#</th>
              <th className="py-3 px-3">Squadra</th>
              <th className="py-3 px-2 text-center">G</th>
              <th className="py-3 px-2 text-center">V</th>
              <th className="py-3 px-2 text-center">P</th>
              <th className="py-3 px-2 text-center font-bold text-white">PT</th>
              <th className="py-3 px-2 text-center">PF</th>
              <th className="py-3 px-2 text-center">PS</th>
              <th className="py-3 px-2 text-center">Diff</th>
              <th className="py-3 px-3 text-center">Striscia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {standings.map((row, idx) => {
              const diff = row.pointsFor - row.pointsAgainst;
              const isUser = row.teamId === userTeamId;
              const isDirectPromotion = idx < directPromoCount;
              const isPlayoffZone =
                leagueCfg.playoffTeams > 0 &&
                idx >= playoffStartIdx &&
                idx < playoffStartIdx + leagueCfg.playoffTeams;
              const isPlayInZone = idx >= playInStartIdx && idx < playInStartIdx + playInCount;
              const isRelegation =
                leagueCfg.relegationSpots > 0 &&
                idx >= standings.length - leagueCfg.relegationSpots;
              const isPlayoutZone =
                playoutCount > 0 &&
                !isRelegation &&
                idx >= standings.length - leagueCfg.relegationSpots - playoutCount;

              return (
                <tr
                  key={row.teamId}
                  className={
                    isUser
                      ? 'bg-orange-500/10 text-orange-200 font-bold'
                      : 'hover:bg-slate-800/40 text-slate-200'
                  }
                >
                  <td className="py-2.5 px-4">
                    <span
                      className={`inline-block w-6 text-center py-0.5 rounded font-bold ${
                        isDirectPromotion
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : isPlayoffZone
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : isPlayInZone
                          ? 'bg-violet-500/20 text-violet-300'
                          : isPlayoutZone
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : isRelegation
                          ? 'bg-red-500/15 text-red-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: row.primaryColor }}
                    />
                    {isUser ? (
                      <span>{row.teamName}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenTeamProfile(row.teamId)}
                        className="text-left hover:text-orange-400 hover:underline cursor-pointer"
                        title="Ispeziona squadra avversaria"
                      >
                        {row.teamName}
                      </button>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-center">{row.played}</td>
                  <td className="py-2.5 px-2 text-center text-emerald-400">{row.wins}</td>
                  <td className="py-2.5 px-2 text-center text-red-400">{row.losses}</td>
                  <td className="py-2.5 px-2 text-center font-extrabold text-white">
                    {row.leaguePoints}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-400">{row.pointsFor}</td>
                  <td className="py-2.5 px-2 text-center text-slate-400">{row.pointsAgainst}</td>
                  <td
                    className={`py-2.5 px-2 text-center font-semibold ${
                      diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-red-400' : 'text-slate-400'
                    }`}
                  >
                    {diff > 0 ? `+${diff}` : diff}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {row.streak !== 0 ? (
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          row.streak > 0
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-red-500/15 text-red-300'
                        }`}
                      >
                        {row.streak > 0 ? `V${row.streak}` : `P${Math.abs(row.streak)}`}
                      </span>
                    ) : (
                      '-'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-2.5 bg-slate-950/70 border-t border-slate-800 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
        {directPromoCount > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-sky-500/40 border border-sky-400" />
            Promozione diretta in LBA (1°)
          </span>
        )}
        {leagueCfg.playoffTeams > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-emerald-500/40" />
            {playoffLegend ??
              `Playoff (${leagueCfg.playoffStartRank ?? 1}°–${
                (leagueCfg.playoffStartRank ?? 1) + leagueCfg.playoffTeams - 1
              }°)`}
            {leagueCfg.id === 'ITA_A2'
              ? ' • Vincente sale in LBA'
              : leagueCfg.id === 'ITA_B' || leagueCfg.id === 'ITA_B2'
              ? ' • Vincente sale in A2'
              : isSerieB2League(leagueCfg.id)
              ? ' • Incrocio Conference Bo3 (3+1 promozioni in Serie B)'
              : ''}
          </span>
        )}
        {playInCount > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-violet-500/40" />
            {`Play-In (${playInStartIdx + 1}°–${playInStartIdx + playInCount}°)`}
          </span>
        )}
        {playoutCount > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-amber-500/40 border border-amber-400" />
            Playout Salvezza (14ª vs 15ª • Perdente in A2)
          </span>
        )}
        {leagueCfg.relegationSpots > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-red-500/40" />
            {leagueCfg.id === 'ITA_LBA'
              ? 'Retrocessione diretta in A2 (16ª)'
              : leagueCfg.id === 'ITA_A2'
              ? 'Retrocessione diretta in Serie B (19ª e 20ª)'
              : 'Retrocessione diretta in Serie B2 (ultime 2)'}
          </span>
        )}
      </div>
    </div>
  );
};
