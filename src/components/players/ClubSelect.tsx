import React from 'react';
import { LEAGUES } from '../../data/teams';
import { LeagueId, Team } from '../../types';
import { MARKET_FIELD } from '../market/MarketTableCells';

/** Scelta del club, divisa per campionato. */
export const ClubSelect: React.FC<{
  teams: Team[];
  leagueId: 'ALL' | LeagueId;
  value: string;
  onChange: (teamId: string) => void;
}> = ({ teams, leagueId, value, onChange }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    aria-label="Club"
    className={`${MARKET_FIELD} max-w-[220px]`}
  >
    <option value="ALL">Tutti i club</option>
    {LEAGUES.filter((league) => leagueId === 'ALL' || league.id === leagueId)
      .map((league) => ({
        league,
        clubs: teams
          .filter((t) => (t.leagueId ?? 'ITA_LBA') === league.id)
          .sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter(({ clubs }) => clubs.length > 0)
      .map(({ league, clubs }) => (
        <optgroup key={league.id} label={league.name}>
          {clubs.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      ))}
  </select>
);
