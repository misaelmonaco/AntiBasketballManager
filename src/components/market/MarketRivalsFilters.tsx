import React, { useMemo } from 'react';
import { LEAGUES } from '../../data/teams';
import { BuyoutFilters } from '../../engine/buyoutMarketEngine';
import { IndexedPlayer } from '../../engine/playerFilters';
import { LeagueId, Team } from '../../types';
import { LeagueDropdown } from '../LeagueDropdown';
import { FilterToggle } from '../players/FilterFields';
import { ExtraActiveFilter, PlayerFiltersPanel } from '../players/PlayerFiltersPanel';
import { MARKET_FIELD as FIELD } from './MarketTableCells';

interface MarketRivalsFiltersProps {
  rivalTeams: Team[];
  filters: BuyoutFilters;
  players: IndexedPlayer[];
  userLeagueId: LeagueId;
  shortlistCount: number;
  onChange: (patch: Partial<BuyoutFilters>) => void;
  onReset: () => void;
}

export const MarketRivalsFilters: React.FC<MarketRivalsFiltersProps> = ({
  rivalTeams,
  filters,
  players,
  userLeagueId,
  shortlistCount,
  onChange,
  onReset,
}) => {
  const leagueCounts = useMemo(() => {
    const counts: Partial<Record<LeagueId, number>> = {};
    for (const t of rivalTeams) {
      const lid = t.leagueId ?? 'ITA_LBA';
      counts[lid] = (counts[lid] ?? 0) + 1;
    }
    return counts;
  }, [rivalTeams]);

  const clubGroups = LEAGUES.filter(
    (league) => filters.leagueId === 'ALL' || league.id === filters.leagueId
  )
    .map((league) => ({
      league,
      teams: rivalTeams.filter((t) => (t.leagueId ?? 'ITA_LBA') === league.id),
    }))
    .filter((group) => group.teams.length > 0);

  const extraActive: ExtraActiveFilter[] = [];
  if (filters.leagueId !== 'ALL' && filters.leagueId !== userLeagueId) {
    extraActive.push({
      id: 'league',
      label: LEAGUES.find((l) => l.id === filters.leagueId)?.name ?? filters.leagueId,
      onRemove: () => onChange({ leagueId: 'ALL', teamId: 'ALL' }),
    });
  }
  if (filters.teamId !== 'ALL') {
    extraActive.push({
      id: 'team',
      label: rivalTeams.find((t) => t.id === filters.teamId)?.name ?? 'Club',
      onRemove: () => onChange({ teamId: 'ALL' }),
    });
  }
  if (filters.onlyAffordable) {
    extraActive.push({
      id: 'affordable',
      label: 'Alla mia portata',
      onRemove: () => onChange({ onlyAffordable: false }),
    });
  }

  return (
    <PlayerFiltersPanel
      filters={filters.player}
      onChange={(patch) => onChange({ player: { ...filters.player, ...patch } })}
      onReset={onReset}
      players={players}
      userLeagueId={userLeagueId}
      shortlistCount={shortlistCount}
      extraActive={extraActive}
      leading={
        <>
        <LeagueDropdown<'ALL' | LeagueId>
          value={filters.leagueId}
          onChange={(leagueId) => onChange({ leagueId, teamId: 'ALL' })}
          extraOptions={[
            { value: 'ALL', label: `Tutti i Campionati (${rivalTeams.length})` },
          ]}
          leagueCounts={leagueCounts}
          hideEmptyLeagues
          ariaLabel="Campionato"
        />
        <select
          value={filters.teamId}
          onChange={(e) => onChange({ teamId: e.target.value })}
          aria-label="Club"
          className={`${FIELD} max-w-[220px]`}
        >
          <option value="ALL">Tutti i club</option>
          {clubGroups.map(({ league, teams }) => (
            <optgroup key={league.id} label={league.name}>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        </>
      }
      toggles={
        <FilterToggle
          active={filters.onlyAffordable}
          onClick={() => onChange({ onlyAffordable: !filters.onlyAffordable })}
        >
          Alla mia portata
        </FilterToggle>
      }
    />
  );
};
