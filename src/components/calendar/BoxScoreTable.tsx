import React from 'react';
import { CompactPlayerBoxScore, Team } from '../../types';

function sumTeamStats(players: CompactPlayerBoxScore[]) {
  return players.reduce(
    (acc, p) => ({
      minutes: acc.minutes + p.minutes,
      points: acc.points + p.points,
      rebounds: acc.rebounds + p.rebounds,
      assists: acc.assists + p.assists,
      steals: acc.steals + p.steals,
      blocks: acc.blocks + p.blocks,
      turnovers: acc.turnovers + p.turnovers,
      fouls: acc.fouls + p.fouls,
      fgm: acc.fgm + p.fgm,
      fga: acc.fga + p.fga,
      tpm: acc.tpm + p.tpm,
      tpa: acc.tpa + p.tpa,
      ftm: acc.ftm + p.ftm,
      fta: acc.fta + p.fta,
      pir: acc.pir + p.pir,
    }),
    {
      minutes: 0,
      points: 0,
      rebounds: 0,
      assists: 0,
      steals: 0,
      blocks: 0,
      turnovers: 0,
      fouls: 0,
      fgm: 0,
      fga: 0,
      tpm: 0,
      tpa: 0,
      ftm: 0,
      fta: 0,
      pir: 0,
    }
  );
}

interface BoxScoreTableProps {
  activeTeam: Team;
  activePlayers: CompactPlayerBoxScore[];
  onOpenPlayerProfile: ((playerId: string) => void) | undefined;
}

/** Statistiche dei giocatori. */
export const BoxScoreTable: React.FC<BoxScoreTableProps> = ({
  activeTeam,
  activePlayers,
  onOpenPlayerProfile,
}) => {
  const totals = sumTeamStats(activePlayers);

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
      <table className="w-full text-xs text-right border-collapse">
        <thead>
          <tr className="bg-slate-950 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
            <th className="py-2.5 px-3 text-left">Giocatore ({activeTeam.shortName})</th>
            <th className="py-2.5 px-2 text-center">Pos</th>
            <th className="py-2.5 px-2">MIN</th>
            <th className="py-2.5 px-2 text-orange-400">PTS</th>
            <th className="py-2.5 px-2">REB</th>
            <th className="py-2.5 px-2">AST</th>
            <th className="py-2.5 px-2">STL</th>
            <th className="py-2.5 px-2">BLK</th>
            <th className="py-2.5 px-2">TO</th>
            <th className="py-2.5 px-2">PF</th>
            <th className="py-2.5 px-2">FG</th>
            <th className="py-2.5 px-2">3PT</th>
            <th className="py-2.5 px-2">FT</th>
            <th className="py-2.5 px-3 text-emerald-400">PIR</th>
          </tr>
        </thead>
        <tbody>
          {activePlayers.map((p) => (
            <tr
              key={p.playerId}
              className="border-b border-slate-800/60 hover:bg-slate-900/70 text-slate-200"
            >
              <td className="py-2 px-3 text-left font-semibold">
                <div className="flex items-center gap-1.5">
                  {p.isStarter && (
                    <span className="text-[11px] font-extrabold px-1 py-0.5 rounded bg-orange-500/20 text-orange-300">
                      5
                    </span>
                  )}
                  {onOpenPlayerProfile ? (
                    <button
                      onClick={() => onOpenPlayerProfile(p.playerId)}
                      className="hover:text-orange-400 hover:underline text-left cursor-pointer"
                    >
                      {p.name}
                    </button>
                  ) : (
                    <span>{p.name}</span>
                  )}
                </div>
              </td>
              <td className="py-2 px-2 text-center text-slate-400 font-bold">{p.position}</td>
              <td className="py-2 px-2 font-mono">{p.minutes}'</td>
              <td className="py-2 px-2 font-mono font-extrabold text-white">{p.points}</td>
              <td className="py-2 px-2 font-mono">{p.rebounds}</td>
              <td className="py-2 px-2 font-mono">{p.assists}</td>
              <td className="py-2 px-2 font-mono">{p.steals}</td>
              <td className="py-2 px-2 font-mono">{p.blocks}</td>
              <td className="py-2 px-2 font-mono text-slate-400">{p.turnovers}</td>
              <td className="py-2 px-2 font-mono text-slate-400">{p.fouls}</td>
              <td className="py-2 px-2 font-mono">
                {p.fgm}/{p.fga}
              </td>
              <td className="py-2 px-2 font-mono">
                {p.tpm}/{p.tpa}
              </td>
              <td className="py-2 px-2 font-mono">
                {p.ftm}/{p.fta}
              </td>
              <td className="py-2 px-3 font-mono font-bold text-emerald-400">{p.pir}</td>
            </tr>
          ))}
          <tr className="bg-slate-900 font-extrabold text-white border-t border-slate-700">
            <td className="py-2.5 px-3 text-left">TOTALI SQUADRA</td>
            <td className="py-2.5 px-2 text-center">—</td>
            <td className="py-2.5 px-2 font-mono">{totals.minutes}'</td>
            <td className="py-2.5 px-2 font-mono text-orange-400">{totals.points}</td>
            <td className="py-2.5 px-2 font-mono">{totals.rebounds}</td>
            <td className="py-2.5 px-2 font-mono">{totals.assists}</td>
            <td className="py-2.5 px-2 font-mono">{totals.steals}</td>
            <td className="py-2.5 px-2 font-mono">{totals.blocks}</td>
            <td className="py-2.5 px-2 font-mono">{totals.turnovers}</td>
            <td className="py-2.5 px-2 font-mono">{totals.fouls}</td>
            <td className="py-2.5 px-2 font-mono">
              {totals.fgm}/{totals.fga}
            </td>
            <td className="py-2.5 px-2 font-mono">
              {totals.tpm}/{totals.tpa}
            </td>
            <td className="py-2.5 px-2 font-mono">
              {totals.ftm}/{totals.fta}
            </td>
            <td className="py-2.5 px-3 font-mono text-emerald-400">{totals.pir}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};
