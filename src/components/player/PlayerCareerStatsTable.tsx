import React from 'react';
import {
  CareerRowAverages,
  computePlayerCareerSummary,
  computePlayerSeasonHighs,
  createEmptySeasonStats,
  getCombinedSeasonStats,
  getHistoryEntryAverages,
} from '../../engine/careerStatsUtils';
import { CareerHistoryEntry, Player, PlayerSeasonStats, Team } from '../../types';

interface PlayerCareerStatsTableProps {
  player: Player;
  seasonYear: number;
  ownerTeam: Team | null;
}

function fmtAvg(val: number | null): string {
  return val === null ? '-' : val.toFixed(1);
}

function fmtPct(val: number | null): string {
  return val === null ? '-' : `${val}%`;
}

function fmtInt(val: number | null): string {
  return val === null ? '-' : String(val);
}

function seasonStatsToAverages(s: PlayerSeasonStats): CareerRowAverages {
  const gp = s.gamesPlayed;
  if (gp <= 0) {
    return {
      gp: 0,
      gs: s.gamesStarted ?? 0,
      ppg: null,
      mpg: null,
      drpg: null,
      orpg: null,
      rpg: null,
      apg: null,
      fgPct: null,
      tpPct: null,
      ftPct: null,
      spg: null,
      tpg: null,
      bpg: null,
      pirPg: null,
    };
  }
  return {
    gp,
    gs: s.gamesStarted ?? 0,
    ppg: s.points / gp,
    mpg: s.minutes / gp,
    drpg: (s.dreb ?? 0) / gp,
    orpg: (s.oreb ?? 0) / gp,
    rpg: s.rebounds / gp,
    apg: s.assists / gp,
    fgPct: s.fga > 0 ? Math.round((s.fgm / s.fga) * 100) : null,
    tpPct: s.tpa > 0 ? Math.round((s.tpm / s.tpa) * 100) : null,
    ftPct: s.fta > 0 ? Math.round((s.ftm / s.fta) * 100) : null,
    spg: s.steals / gp,
    tpg: s.turnovers / gp,
    bpg: s.blocks / gp,
    pirPg: s.pir / gp,
  };
}

function groupHistoryBySeason(history: CareerHistoryEntry[]): Array<{
  seasonLabel: string;
  entries: CareerHistoryEntry[];
}> {
  const groups: Array<{ seasonLabel: string; entries: CareerHistoryEntry[] }> = [];
  const byLabel = new Map<string, CareerHistoryEntry[]>();
  for (const h of history) {
    let bucket = byLabel.get(h.seasonLabel);
    if (!bucket) {
      bucket = [];
      byLabel.set(h.seasonLabel, bucket);
      groups.push({ seasonLabel: h.seasonLabel, entries: bucket });
    }
    bucket.push(h);
  }
  return groups;
}

export const PlayerCareerStatsTable: React.FC<PlayerCareerStatsTableProps> = ({
  player,
  seasonYear,
  ownerTeam,
}) => {
  const currentSeasonLabel = `${seasonYear}/${String(seasonYear + 1).slice(-2)}`;
  const previousStints = [...(player.seasonStints ?? [])]
    .filter((st) => st.stats.gamesPlayed > 0)
    .reverse();
  const hasCurrentGames = player.seasonStats.gamesPlayed > 0;
  const combinedCurrentStats = getCombinedSeasonStats(player);
  const teamsPlayedCurrentSeason =
    (hasCurrentGames ? 1 : 0) + previousStints.length;

  const currentSeasonTeamRows: Array<{
    key: string;
    teamName: string;
    league?: string;
    stats: PlayerSeasonStats;
    isCurrentClub: boolean;
  }> = [];

  if (ownerTeam) {
    currentSeasonTeamRows.push({
      key: `cur-${ownerTeam.id}`,
      teamName: ownerTeam.name,
      stats: player.seasonStats,
      isCurrentClub: true,
    });
  } else if (previousStints.length === 0 || hasCurrentGames) {
    currentSeasonTeamRows.push({
      key: 'cur-fa',
      teamName: 'Free Agent',
      stats: player.seasonStats,
      isCurrentClub: true,
    });
  }

  for (let i = 0; i < previousStints.length; i++) {
    const stint = previousStints[i];
    currentSeasonTeamRows.push({
      key: `stint-${stint.teamId}-${i}`,
      teamName: stint.teamName,
      league: stint.league,
      stats: stint.stats,
      isCurrentClub: false,
    });
  }

  const summary = computePlayerCareerSummary(
    player.seasonStats,
    player.careerHistory,
    player.seasonStints
  );
  const historyGroups = groupHistoryBySeason(summary.history);
  const highs = computePlayerSeasonHighs(player.gameLog);

  const renderStatCells = (
    row: CareerRowAverages,
    ptsClass = 'text-orange-300',
    pirClass = 'text-emerald-400'
  ) => (
    <>
      <td className="py-1.5 px-1.5">
        {row.gs !== null ? `${row.gp} (${row.gs})` : row.gp}
      </td>
      <td className={`py-1.5 px-1.5 ${ptsClass}`}>{fmtAvg(row.ppg)}</td>
      <td className="py-1.5 px-1.5">{fmtAvg(row.mpg)}</td>
      <td className="py-1.5 px-1.5">{fmtAvg(row.drpg)}</td>
      <td className="py-1.5 px-1.5">{fmtAvg(row.orpg)}</td>
      <td className="py-1.5 px-1.5">{fmtAvg(row.rpg)}</td>
      <td className="py-1.5 px-1.5">{fmtAvg(row.apg)}</td>
      <td className="py-1.5 px-1.5">{fmtPct(row.fgPct)}</td>
      <td className="py-1.5 px-1.5">{fmtPct(row.tpPct)}</td>
      <td className="py-1.5 px-1.5">{fmtPct(row.ftPct)}</td>
      <td className="py-1.5 px-1.5">{fmtAvg(row.spg)}</td>
      <td className="py-1.5 px-1.5">{fmtAvg(row.tpg)}</td>
      <td className="py-1.5 px-1.5">{fmtAvg(row.bpg)}</td>
      <td className={`py-1.5 px-1.5 ${pirClass}`}>{fmtAvg(row.pirPg)}</td>
    </>
  );

  return (
    <div className="fm-card rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3 gap-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-orange-400">
          Statistiche Stagione &amp; Storico Carriera
        </h3>
        <span className="text-[11px] text-slate-400">
          Medie per partita (gare ufficiali simulate)
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
        <table className="w-full text-[11px] text-center border-collapse">
          <thead className="fm-table-head">
            <tr>
              <th className="py-2 px-2 text-left">Anno</th>
              <th className="py-2 px-2 text-left">Squadra</th>
              <th className="py-2 px-1.5">PG (GS)</th>
              <th className="py-2 px-1.5 text-orange-400">Pts</th>
              <th className="py-2 px-1.5">Min</th>
              <th className="py-2 px-1.5">DR</th>
              <th className="py-2 px-1.5">OR</th>
              <th className="py-2 px-1.5">R</th>
              <th className="py-2 px-1.5">A</th>
              <th className="py-2 px-1.5">FG%</th>
              <th className="py-2 px-1.5">3P%</th>
              <th className="py-2 px-1.5">FT%</th>
              <th className="py-2 px-1.5">ST</th>
              <th className="py-2 px-1.5">TO</th>
              <th className="py-2 px-1.5">B</th>
              <th className="py-2 px-1.5 text-emerald-400">PIR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {/* Stagione Corrente: riga TOT se 2+ squadre con gare simulate */}
            {teamsPlayedCurrentSeason >= 2 && (
              <tr className="bg-slate-900/70 font-bold text-white">
                <td className="py-2 px-2 text-left text-orange-300">
                  {currentSeasonLabel}
                </td>
                <td className="py-2 px-2 text-left">
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 text-[10px] font-extrabold uppercase tracking-wider">
                    TOT
                  </span>
                  <span className="ml-1.5 text-[10px] text-slate-400 font-normal">
                    ({teamsPlayedCurrentSeason} squadre)
                  </span>
                </td>
                {renderStatCells(
                  seasonStatsToAverages(combinedCurrentStats),
                  'text-orange-400 font-bold',
                  'text-emerald-400 font-bold'
                )}
              </tr>
            )}

            {/* Righe per singola squadra nella stagione corrente */}
            {currentSeasonTeamRows.map((entry) => (
              <tr
                key={entry.key}
                className={
                  entry.isCurrentClub
                    ? 'bg-slate-950/40 font-semibold text-slate-100'
                    : 'bg-slate-950/20 text-slate-300'
                }
              >
                <td className="py-2 px-2 text-left text-orange-300">
                  {currentSeasonLabel}
                </td>
                <td className="py-2 px-2 text-left">
                  <span>{entry.teamName}</span>
                  {entry.league && entry.league !== '-' && entry.league !== 'Campionato' && (
                    <span className="ml-1.5 text-[10px] text-slate-500">
                      ({entry.league})
                    </span>
                  )}
                </td>
                {renderStatCells(
                  seasonStatsToAverages(entry.stats),
                  entry.isCurrentClub ? 'text-orange-400 font-bold' : 'text-orange-300',
                  entry.isCurrentClub ? 'text-emerald-400 font-bold' : 'text-emerald-400'
                )}
              </tr>
            ))}

            {/* Stagioni Precedenti Simulate */}
            {historyGroups.length === 0 ? (
              <tr>
                <td
                  colSpan={16}
                  className="py-2.5 px-2 text-center text-[11px] text-slate-500 italic"
                >
                  Nessuna stagione precedente simulata — lo storico si aggiorna al termine di ogni stagione.
                </td>
              </tr>
            ) : (
              historyGroups.map((group) => {
                const isSplitSeason = group.entries.length >= 2;
                const totSummary = isSplitSeason
                  ? computePlayerCareerSummary(createEmptySeasonStats(), group.entries)
                  : null;
                return (
                  <React.Fragment key={`hist-group-${group.seasonLabel}`}>
                    {isSplitSeason && totSummary && (
                      <tr className="bg-slate-900/50 font-semibold text-slate-100">
                        <td className="py-1.5 px-2 text-left">{group.seasonLabel}</td>
                        <td className="py-1.5 px-2 text-left">
                          <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 text-[10px] font-extrabold uppercase tracking-wider">
                            TOT
                          </span>
                          <span className="ml-1.5 text-[10px] text-slate-400 font-normal">
                            ({group.entries.length} squadre)
                          </span>
                        </td>
                        {renderStatCells({
                          gp: totSummary.totalGp,
                          gs: totSummary.totalGs,
                          ppg: totSummary.ppg,
                          mpg: totSummary.mpg,
                          drpg: totSummary.drpg,
                          orpg: totSummary.orpg,
                          rpg: totSummary.rpg,
                          apg: totSummary.apg,
                          fgPct: totSummary.fgPct,
                          tpPct: totSummary.tpPct,
                          ftPct: totSummary.ftPct,
                          spg: totSummary.spg,
                          tpg: totSummary.tpg,
                          bpg: totSummary.bpg,
                          pirPg: totSummary.pirPg,
                        })}
                      </tr>
                    )}
                    {group.entries.map((h, idx) => {
                      const row = getHistoryEntryAverages(h);
                      return (
                        <tr
                          key={`${h.seasonLabel}-${h.teamName}-${idx}`}
                          className="text-slate-300"
                        >
                          <td className="py-1.5 px-2 text-left">{h.seasonLabel}</td>
                          <td className="py-1.5 px-2 text-left">
                            <span>{h.teamName}</span>
                            {h.league && h.league !== '-' && h.league !== 'Campionato' && (
                              <span className="ml-1.5 text-[10px] text-slate-500">
                                ({h.league})
                              </span>
                            )}
                          </td>
                          {renderStatCells(row)}
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
          <tfoot className="bg-slate-950/90 border-t border-slate-700 text-[11px]">
            <tr className="font-bold text-slate-200">
              <td colSpan={2} className="py-2 px-2 text-left">
                Medie Carriera ({summary.totalPts} pts totali)
              </td>
              <td className="py-2 px-1.5">
                {summary.totalGs !== null
                  ? `${summary.totalGp} (${summary.totalGs})`
                  : summary.totalGp}
              </td>
              <td className="py-2 px-1.5 text-orange-400">{fmtAvg(summary.ppg)}</td>
              <td className="py-2 px-1.5">{fmtAvg(summary.mpg)}</td>
              <td className="py-2 px-1.5">{fmtAvg(summary.drpg)}</td>
              <td className="py-2 px-1.5">{fmtAvg(summary.orpg)}</td>
              <td className="py-2 px-1.5">{fmtAvg(summary.rpg)}</td>
              <td className="py-2 px-1.5">{fmtAvg(summary.apg)}</td>
              <td className="py-2 px-1.5">{fmtPct(summary.fgPct)}</td>
              <td className="py-2 px-1.5">{fmtPct(summary.tpPct)}</td>
              <td className="py-2 px-1.5">{fmtPct(summary.ftPct)}</td>
              <td className="py-2 px-1.5">{fmtAvg(summary.spg)}</td>
              <td className="py-2 px-1.5">{fmtAvg(summary.tpg)}</td>
              <td className="py-2 px-1.5">{fmtAvg(summary.bpg)}</td>
              <td className="py-2 px-1.5 text-emerald-400">{fmtAvg(summary.pirPg)}</td>
            </tr>
            <tr className="text-slate-400">
              <td colSpan={2} className="py-1.5 px-2 text-left">
                Massimi in stagione (Season Highs)
              </td>
              <td className="py-1.5 px-1.5">-</td>
              <td className="py-1.5 px-1.5 text-red-400 font-bold">{fmtInt(highs.points)}</td>
              <td className="py-1.5 px-1.5">{fmtInt(highs.minutes)}</td>
              <td className="py-1.5 px-1.5">{fmtInt(highs.dreb)}</td>
              <td className="py-1.5 px-1.5">{fmtInt(highs.oreb)}</td>
              <td className="py-1.5 px-1.5">{fmtInt(highs.rebounds)}</td>
              <td className="py-1.5 px-1.5">{fmtInt(highs.assists)}</td>
              <td className="py-1.5 px-1.5">{fmtPct(highs.fgPct)}</td>
              <td className="py-1.5 px-1.5">{fmtPct(highs.tpPct)}</td>
              <td className="py-1.5 px-1.5">{fmtPct(highs.ftPct)}</td>
              <td className="py-1.5 px-1.5">{fmtInt(highs.steals)}</td>
              <td className="py-1.5 px-1.5">{fmtInt(highs.turnovers)}</td>
              <td className="py-1.5 px-1.5">{fmtInt(highs.blocks)}</td>
              <td className="py-1.5 px-1.5 text-emerald-300 font-bold">{fmtInt(highs.pir)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
