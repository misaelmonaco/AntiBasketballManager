import React, { useState } from 'react';
import { LEAGUES } from '../data/teams';
import { useGameStore } from '../store/gameStore';
import { LeagueId } from '../types';
import { PlayoffBracketPanel } from './calendar/PlayoffBracketPanel';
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
    selectedLeagueId === 'ITA_B2';

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Post-Season & Trofei"
        title="Tabellone Playoff"
        subtitle="Albero interattivo delle serie Playoff al meglio delle 5 gare e proiezione accoppiamenti"
        right={
          <select
            value={selectedLeagueId}
            onChange={(e) => setSelectedLeagueId(e.target.value as LeagueId)}
            className="px-3.5 py-2 rounded-xl bg-slate-950/90 border border-white/12 text-xs font-bold text-slate-100 focus:outline-none focus:border-orange-500 cursor-pointer"
          >
            {LEAGUES.map((lg) => (
              <option key={lg.id} value={lg.id}>
                {lg.name} ({lg.tier})
              </option>
            ))}
          </select>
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
                : 'Tabellone Playoff Promozione al meglio delle 5 gare per conquistare il salto nella categoria superiore.'
            }
          />
        )}
        <PlayoffBracketPanel leagueId={selectedLeagueId} />
      </div>
    </div>
  );
};
