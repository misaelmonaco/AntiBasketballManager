import React from 'react';
import { ClubBadge } from '../ClubBadge';
import { Team } from '../../types';

interface SidebarClubCardProps {
  userTeam: Team;
  leagueLabel: string;
}

/** Scheda del club allenato. */
export const SidebarClubCard: React.FC<SidebarClubCardProps> = ({ userTeam, leagueLabel }) => {
  return (
    <div className="relative overflow-hidden rounded-xl p-3 bg-[#151922] border border-[rgba(238,240,245,0.08)]">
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
    </div>
  );
};
