import React, { useLayoutEffect, useRef } from 'react';
import { Trophy } from 'lucide-react';
import { LEAGUES } from '../../data/teams';
import { useGameStore } from '../../store/gameStore';
import { StandingRow, Team } from '../../types';

interface OfficeStandingsCardProps {
  userTeam: Team;
  standings: StandingRow[];
  className?: string;
}

/** Classifica del campionato, già scorsa alla riga dell'utente. */
export const OfficeStandingsCard: React.FC<OfficeStandingsCardProps> = ({
  userTeam,
  standings,
  className = '',
}) => {
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const listRef = useRef<HTMLDivElement>(null);
  const userRowRef = useRef<HTMLTableRowElement>(null);
  const userIndex = standings.findIndex((s) => s.teamId === userTeam.id);
  const leagueLabel = LEAGUES.find((l) => l.id === userTeam.leagueId)?.name ?? 'Serie A LBA';

  useLayoutEffect(() => {
    const list = listRef.current;
    const row = userRowRef.current;
    if (list && row) list.scrollTop = row.offsetTop - list.clientHeight / 2;
  }, [userIndex]);

  return (
    <div className={`fm-card rounded-2xl overflow-hidden flex flex-col ${className}`}>
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          {leagueLabel}
        </h2>
        <button
          onClick={() => setActiveTab('standings')}
          className="text-xs font-bold text-orange-400 hover:text-orange-300 cursor-pointer"
        >
          Classifica →
        </button>
      </div>
      <div ref={listRef} className="flex-1 min-h-0 max-lg:max-h-96 overflow-y-auto relative">
        <table className="w-full table-fixed text-xs">
          <thead className="fm-table-head sticky top-0 z-10 bg-[#151922]">
            <tr>
              <th className="w-10 py-2.5 pl-4 pr-1 text-left">#</th>
              <th className="py-2.5 px-2 text-left">Club</th>
              <th className="hidden xl:table-cell w-11 py-2.5 px-1.5 text-center whitespace-nowrap">G</th>
              <th className="w-11 py-2.5 px-1.5 text-center whitespace-nowrap">V-P</th>
              <th className="w-12 py-2.5 pl-1.5 pr-4 text-right">PT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {standings.map((row, idx) => {
              const isUser = row.teamId === userTeam.id;
              return (
                <tr
                  key={row.teamId}
                  ref={isUser ? userRowRef : undefined}
                  className={
                    isUser
                      ? 'bg-orange-500/15 text-orange-200 font-bold'
                      : 'text-slate-300 hover:bg-white/[0.03]'
                  }
                >
                  <td className="py-2.5 pl-4 pr-1 font-mono font-bold text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/20"
                        style={{ backgroundColor: row.primaryColor }}
                      />
                      <span className="truncate font-semibold">{row.teamName}</span>
                    </div>
                  </td>
                  <td className="hidden xl:table-cell py-2.5 px-1.5 text-center whitespace-nowrap font-mono text-slate-400">
                    {row.played}
                  </td>
                  <td className="py-2.5 px-1.5 text-center whitespace-nowrap font-mono">
                    {row.wins}-{row.losses}
                  </td>
                  <td className="py-2.5 pl-1.5 pr-4 text-right font-mono font-extrabold text-white">
                    {row.leaguePoints}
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
