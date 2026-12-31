import { create } from 'zustand';
import { LeagueId } from '../types';
import { useGameStore } from './gameStore';

/** Lega scelta in Calendario, Classifiche e Playoff: resta la stessa passando da una all'altra. */
const useBrowsedLeagueStore = create<{ owner: string; leagueId: LeagueId | null }>(() => ({
  owner: '',
  leagueId: null,
}));

export function useBrowsedLeague(): [LeagueId, (leagueId: LeagueId) => void] {
  const career = useGameStore((s) => s.career);
  const browsed = useBrowsedLeagueStore();
  const userLeagueId: LeagueId =
    career?.teams.find((t) => t.id === career.userTeamId)?.leagueId ?? 'ITA_LBA';
  // Cambiando carriera, club, categoria o stagione si riparte dalla propria lega
  const owner = [career?.slotId, career?.userTeamId, userLeagueId, career?.seasonYear].join('|');
  return [
    browsed.owner === owner && browsed.leagueId ? browsed.leagueId : userLeagueId,
    (leagueId) => useBrowsedLeagueStore.setState({ owner, leagueId }),
  ];
}
