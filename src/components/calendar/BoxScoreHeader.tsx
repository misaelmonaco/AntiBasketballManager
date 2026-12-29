import React from 'react';
import { ScheduledGame, Team } from '../../types';

interface BoxScoreHeaderProps {
  homeTeam: Team;
  game: ScheduledGame;
  awayTeam: Team;
  quarterCount: number;
  homeQuarters: number[];
  awayQuarters: number[];
}

/** Punteggio e parziali. */
export const BoxScoreHeader: React.FC<BoxScoreHeaderProps> = ({
  homeTeam,
  game,
  awayTeam,
  quarterCount,
  homeQuarters,
  awayQuarters,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center bg-slate-950/70 border border-slate-800 rounded-xl p-4">
      <div className="flex items-center justify-between lg:col-span-2 gap-4">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            className="w-3 h-8 rounded-full shrink-0"
            style={{ backgroundColor: homeTeam.primaryColor }}
          />
          <div className="min-w-0">
            <div className="text-xs text-slate-400 uppercase font-bold">Casa</div>
            <div className="text-base font-extrabold text-white truncate">{homeTeam.name}</div>
          </div>
        </div>

        <div className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-center shrink-0">
          <div className="text-2xl font-black text-orange-400 font-mono">
            {game.homeScore ?? 0} - {game.awayScore ?? 0}
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            Finale
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 min-w-0 flex-1 text-right">
          <div className="min-w-0">
            <div className="text-xs text-slate-400 uppercase font-bold">Ospite</div>
            <div className="text-base font-extrabold text-white truncate">{awayTeam.name}</div>
          </div>
          <span
            className="w-3 h-8 rounded-full shrink-0"
            style={{ backgroundColor: awayTeam.primaryColor }}
          />
        </div>
      </div>

      {quarterCount > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-center border-collapse">
            <thead>
              <tr className="text-slate-400 border-b border-slate-800">
                <th className="py-1 text-left font-bold">Sq.</th>
                {Array.from({ length: quarterCount }, (_, i) => (
                  <th key={i} className="py-1 px-1.5 font-bold">
                    {i < 4 ? `Q${i + 1}` : `OT${i - 3}`}
                  </th>
                ))}
                <th className="py-1 pl-2 font-extrabold text-orange-400">TOT</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-800/60 text-slate-200">
                <td className="py-1 text-left font-bold">{homeTeam.shortName}</td>
                {Array.from({ length: quarterCount }, (_, i) => (
                  <td key={i} className="py-1 px-1.5 font-mono">
                    {homeQuarters[i] ?? 0}
                  </td>
                ))}
                <td className="py-1 pl-2 font-mono font-extrabold text-white">
                  {game.homeScore ?? 0}
                </td>
              </tr>
              <tr className="text-slate-200">
                <td className="py-1 text-left font-bold">{awayTeam.shortName}</td>
                {Array.from({ length: quarterCount }, (_, i) => (
                  <td key={i} className="py-1 px-1.5 font-mono">
                    {awayQuarters[i] ?? 0}
                  </td>
                ))}
                <td className="py-1 pl-2 font-mono font-extrabold text-white">
                  {game.awayScore ?? 0}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
