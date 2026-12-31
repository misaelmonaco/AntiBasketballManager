import React from 'react';
import { useBrowsedLeague } from '../store/browsedLeague';
import { useGameStore } from '../store/gameStore';
import { PlayoffBracketPanel } from './calendar/PlayoffBracketPanel';
import { LeagueDropdown } from './LeagueDropdown';
import { PageHeader } from './PageHeader';

export const PlayoffsHubView: React.FC = () => {
  const { career } = useGameStore();
  const [selectedLeagueId, setSelectedLeagueId] = useBrowsedLeague();

  if (!career) return null;

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        tab="playoffs_hub"
        subtitle="Clicca una serie per vedere gare, palazzetti e protagonisti"
        right={<LeagueDropdown value={selectedLeagueId} onChange={setSelectedLeagueId} />}
      />
      <PlayoffBracketPanel leagueId={selectedLeagueId} />
    </div>
  );
};
