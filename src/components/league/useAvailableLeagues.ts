import { useMemo } from 'react';
import { useGameStore } from '../../store/gameStore';
import { LeagueConfig, LeagueId } from '../../types';

/** Leghe arrivate dopo: le carriere iniziate prima non le contengono e vanno nascoste. */
const ADDED_LEAGUES: LeagueId[] = ['ADR_ABA', 'ISR_WL', 'GER_PROA'];

export function useAvailableLeagues(leagues: LeagueConfig[]): LeagueConfig[] {
  // Stringa e non elenco: così lo store avvisa solo quando cambia davvero
  const hidden = useGameStore(({ career }) =>
    career === null
      ? ''
      : ADDED_LEAGUES.filter((id) => !career.teams.some((t) => t.leagueId === id)).join(',')
  );
  return useMemo(
    () => (hidden ? leagues.filter((l) => !hidden.split(',').includes(l.id)) : leagues),
    [hidden, leagues]
  );
}
