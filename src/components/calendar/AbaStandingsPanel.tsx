import React from 'react';
import { AbaPool, getAbaPools } from '../../engine/abaLeagueFormat';
import { LeagueConfig, ScheduledGame, StandingRow } from '../../types';
import { CalendarStandingsPanel } from './CalendarStandingsPanel';

interface AbaStandingsPanelProps {
  standings: StandingRow[];
  schedule: ScheduledGame[];
  userTeamId: string;
  leagueCfg: LeagueConfig;
  onOpenTeamProfile: (teamId: string) => void;
}

const TABLES: Record<AbaPool, { title: string; qualified: number; legend: string }> = {
  A: { title: 'Girone A', qualified: 4, legend: 'Top 8 (1°–4°) • Le altre al Play-Out' },
  B: { title: 'Girone B', qualified: 4, legend: 'Top 8 (1°–4°) • Le altre al Play-Out' },
  TOP8: { title: 'Top 8', qualified: 6, legend: 'Quarti di finale (1°–6°) • 7° e 8° al Play-In' },
  PLAYOUT: { title: 'Play-Out', qualified: 2, legend: 'Play-In (1° e 2°)' },
};

/** Classifiche della ABA: i due gironi, poi Top 8 e Play-Out con i punti già conquistati. */
export const AbaStandingsPanel: React.FC<AbaStandingsPanelProps> = ({
  standings,
  schedule,
  userTeamId,
  leagueCfg,
  onOpenTeamProfile,
}) => {
  const pools = getAbaPools(schedule);
  const shown: AbaPool[] = pools.TOP8.size > 0 ? ['TOP8', 'PLAYOUT'] : ['A', 'B'];
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
      {shown.map((pool) => {
        const { title, qualified, legend } = TABLES[pool];
        return (
          <CalendarStandingsPanel
            key={pool}
            title={title}
            playoffLegend={legend}
            standings={standings.filter((r) => pools[pool].has(r.teamId))}
            userTeamId={userTeamId}
            leagueCfg={{ ...leagueCfg, playoffTeams: qualified }}
            onOpenTeamProfile={onOpenTeamProfile}
          />
        );
      })}
    </div>
  );
};
