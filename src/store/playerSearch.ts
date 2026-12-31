import { create } from 'zustand';
import {
  EMPTY_PLAYER_FILTERS,
  EMPTY_SEARCH_SCOPE,
  PlayerFilters,
  PlayerSearchScope,
  PlayerSortKey,
} from '../engine/playerFilters';
import { useGameStore } from './gameStore';

export interface PlayerSearchState {
  filters: PlayerFilters;
  scope: PlayerSearchScope;
  onlyAffordable: boolean;
  sortKey: PlayerSortKey;
  sortDir: 'asc' | 'desc';
}

const INITIAL: PlayerSearchState = {
  filters: EMPTY_PLAYER_FILTERS,
  scope: EMPTY_SEARCH_SCOPE,
  onlyAffordable: false,
  sortKey: 'overall',
  sortDir: 'desc',
};

const usePlayerSearchStore = create<{ owner: string; search: PlayerSearchState }>(() => ({
  owner: '',
  search: INITIAL,
}));

/** Ultima ricerca giocatori: resta impostata cambiando schermata, riparte da capo cambiando club. */
export function usePlayerSearch(): [
  PlayerSearchState,
  (patch: Partial<PlayerSearchState>) => void
] {
  const owner = useGameStore((s) => `${s.career?.slotId}|${s.career?.userTeamId}`);
  const stored = usePlayerSearchStore();
  const current = stored.owner === owner ? stored.search : INITIAL;
  return [
    current,
    (patch) =>
      usePlayerSearchStore.setState((s) => ({
        owner,
        search: { ...(s.owner === owner ? s.search : INITIAL), ...patch },
      })),
  ];
}
