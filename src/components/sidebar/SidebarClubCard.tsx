import { Eye } from 'lucide-react';
import React from 'react';
import { ClubBadge } from '../ClubBadge';
import { Team } from '../../types';

interface SidebarClubCardProps {
  userTeam: Team;
  leagueLabel: string;
  setConfirmResignOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

/** Scheda del club allenato. */
export const SidebarClubCard: React.FC<SidebarClubCardProps> = ({ userTeam, leagueLabel, setConfirmResignOpen }) => {
  return (
    <div className="relative overflow-hidden rounded-xl p-3 bg-[#151922] border border-[rgba(238,240,245,0.08)] space-y-2.5">
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-0.5"
        style={{ backgroundColor: userTeam.primaryColor }}
      />
      <div className="flex items-center gap-3 pl-1">
        <ClubBadge
          shortName={userTeam.shortName}
          primaryColor={userTeam.primaryColor}
          secondaryColor={userTeam.secondaryColor}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="font-display text-xs font-semibold text-[#eef0f5] truncate">
            {userTeam.name}
          </div>
          <div className="text-[11px] text-[#7a8296] truncate mt-0.5">
            {leagueLabel}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setConfirmResignOpen(true)}
        className="w-full flex items-center justify-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/70 hover:bg-rose-950/50 border border-white/[0.06] hover:border-rose-500/30 text-[10.5px] font-semibold text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
        title="Dimettiti e passa in Modalità Osservatore per candidarti ad altre panchine"
      >
        <Eye className="w-3 h-3" />
        Dimettiti (Osservatore)
      </button>
    </div>
  );
};
