import React, { useState } from 'react';
import { isSerieB2League } from '../data/teams';
import { useGameStore } from '../store/gameStore';
import { LeagueId } from '../types';
import { PlayoffBracketPanel } from './calendar/PlayoffBracketPanel';
import { LeagueDropdown } from './LeagueDropdown';
import { PageHeader } from './PageHeader';
import { getTrophyKindForLeague, TrophyShowcaseBanner } from './TrophyShowcase';

export const PlayoffsHubView: React.FC = () => {
  const { career } = useGameStore();
  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const defaultLeague: LeagueId = userTeam?.leagueId ?? 'ITA_LBA';

  const [selectedLeagueId, setSelectedLeagueId] = useState<LeagueId>(defaultLeague);

  if (!career) return null;

  const isItalianPlayoffLeague =
    selectedLeagueId === 'ITA_LBA' ||
    selectedLeagueId === 'ITA_A2' ||
    selectedLeagueId === 'ITA_B' ||
    selectedLeagueId === 'ITA_B2' ||
    isSerieB2League(selectedLeagueId);

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Post-Season & Trofei"
        title="Tabellone Playoff"
        subtitle="Albero interattivo delle serie Playoff al meglio delle 5 gare e proiezione accoppiamenti"
        right={
          <LeagueDropdown
            value={selectedLeagueId}
            onChange={setSelectedLeagueId}
          />
        }
      />

      <div className="space-y-4">
        {isItalianPlayoffLeague && (
          <TrophyShowcaseBanner
            kind={getTrophyKindForLeague(selectedLeagueId)}
            holderLabel={
              career.championTeamId && selectedLeagueId === defaultLeague
                ? `Campione: ${career.teams.find((t) => t.id === career.championTeamId)?.name ?? ''}`
                : undefined
            }
            description={
              selectedLeagueId === 'ITA_LBA'
                ? 'Serie al meglio delle 5 gare tra le prime 8 classificate della Regular Season per cucirsi il Tricolore sul petto.'
                : isSerieB2League(selectedLeagueId)
                ? 'Tabellone Playoff di Conference a 16 squadre (Bo3 1-1-1): le 3 vincenti salgono in Serie B Nazionale + 4ª promozione tra le finaliste perdenti.'
                : 'Tabellone Playoff Promozione al meglio delle 5 gare per conquistare il salto nella categoria superiore.'
            }
          />
        )}
        <PlayoffBracketPanel leagueId={selectedLeagueId} />
      </div>
    </div>
  );
};
