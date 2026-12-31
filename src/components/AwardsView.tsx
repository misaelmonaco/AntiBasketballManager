import React, { useMemo, useState } from 'react';
import { LEAGUES } from '../data/teams';
import { useGameStore } from '../store/gameStore';
import { LeagueId } from '../types';
import { HallOfFameSection } from './awards/HallOfFameSection';
import { LeagueDropdown } from './LeagueDropdown';
import { PageHeader } from './PageHeader';
import { ClubTrophyCabinet } from './TrophyShowcase';

/** Solo trofei, premi e storico: le classifiche in corso stanno nel Centro Statistiche. */
export const AwardsView: React.FC = () => {
  const { career, openPlayerProfile } = useGameStore();
  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const [selectedLeagueId, setSelectedLeagueId] = useState<LeagueId>(
    userTeam?.leagueId ?? 'ITA_LBA'
  );

  const activePlayerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const t of career?.teams ?? []) {
      for (const p of t.roster) ids.add(p.id);
      for (const yp of t.youthRoster ?? []) ids.add(yp.id);
    }
    for (const fa of career?.freeAgents ?? []) ids.add(fa.id);
    return ids;
  }, [career?.teams, career?.freeAgents]);

  if (!career) return null;

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        tab="awards"
        subtitle="Campioni, coppe e premi di ogni stagione"
        right={
          <LeagueDropdown size="sm" value={selectedLeagueId} onChange={setSelectedLeagueId} />
        }
      />
      <ClubTrophyCabinet career={career} />
      <HallOfFameSection
        awards={career.awardsHistory ?? []}
        selectedLeagueId={selectedLeagueId}
        activeLeagueName={
          LEAGUES.find((l) => l.id === selectedLeagueId)?.name ?? 'Serie A LBA'
        }
        activePlayerIds={activePlayerIds}
        onOpenPlayer={openPlayerProfile}
      />
    </div>
  );
};
