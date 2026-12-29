import { isPlayerLocalForLeague } from '../../engine/ratings';
import { CareerSave, LeagueId, Position } from '../../types';
import { SortDir } from '../SortableHeader';
import { SearchAgeFilter, SearchContractFilter, SearchSourceFilter } from './PlayerSearchFilters';
import { IndexedPlayer, SearchSortKey } from './PlayerSearchTable';

const POS_ORDER: Record<Position, number> = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };

export interface PlayerSearchCriteria {
  excludeUserTeam: boolean;
  sourceFilter: SearchSourceFilter;
  posFilter: 'ALL' | Position;
  natFilter: 'ALL' | 'ITA' | 'FOREIGN';
  ageFilter: SearchAgeFilter;
  contractFilter: SearchContractFilter;
  minOvr: number;
  min3pt: number;
  minDef: number;
  minPlay: number;
  minReb: number;
  maxSalary: number;
  onlyScouted: boolean;
  onlyShortlist: boolean;
  searchQuery: string;
}

/** Tutti i giocatori sotto contratto, seguiti dagli svincolati. */
export function indexPlayers(career: CareerSave): IndexedPlayer[] {
  const teamEntries: IndexedPlayer[] = career.teams.flatMap((t) =>
    t.roster.map((p) => ({
      player: p,
      clubId: t.id,
      clubName: t.name,
      leagueId: (t.leagueId ?? 'ITA_LBA') as LeagueId,
      isUserClub: t.id === career.userTeamId,
    }))
  );
  const faEntries: IndexedPlayer[] = career.freeAgents.map((p) => ({
    player: p,
    clubId: null,
    clubName: 'Free Agent',
    leagueId: null,
    isUserClub: false,
  }));
  return [...teamEntries, ...faEntries];
}

/** Giocatori che rispettano i filtri, nell'ordine scelto. */
export function searchPlayers(
  allIndexed: IndexedPlayer[],
  criteria: PlayerSearchCriteria,
  { sortKey, sortDir }: { sortKey: SearchSortKey; sortDir: SortDir },
  scope: { scoutedIds: string[]; shortlistIds: string[]; leagueId?: LeagueId }
): IndexedPlayer[] {
  const {
    excludeUserTeam,
    sourceFilter,
    posFilter,
    natFilter,
    ageFilter,
    contractFilter,
    minOvr,
    min3pt,
    minDef,
    minPlay,
    minReb,
    maxSalary,
    onlyScouted,
    onlyShortlist,
    searchQuery,
  } = criteria;
  const scoutSet = new Set(scope.scoutedIds);
  const shortlistSet = new Set(scope.shortlistIds);
  const q = searchQuery.trim().toLowerCase();

  const filtered = allIndexed.filter((item) => {
    const p = item.player;
    if (excludeUserTeam && item.isUserClub) return false;
    if (sourceFilter === 'FREE_AGENTS' && item.clubId !== null) return false;
    if (sourceFilter === 'CONTRACTED' && item.clubId === null) return false;
    if (
      sourceFilter !== 'ALL' &&
      sourceFilter !== 'FREE_AGENTS' &&
      sourceFilter !== 'CONTRACTED' &&
      item.leagueId !== sourceFilter
    ) {
      return false;
    }
    if (
      posFilter !== 'ALL' &&
      p.primaryPosition !== posFilter &&
      p.secondaryPosition !== posFilter
    ) {
      return false;
    }
    const isLocal = isPlayerLocalForLeague(p, scope.leagueId);
    if (natFilter === 'ITA' && !isLocal) return false;
    if (natFilter === 'FOREIGN' && isLocal) return false;
    if (ageFilter === 'U20' && p.age > 20) return false;
    if (ageFilter === 'U22' && p.age > 22) return false;
    if (ageFilter === '23_27' && (p.age < 23 || p.age > 27)) return false;
    if (ageFilter === '28_32' && (p.age < 28 || p.age > 32)) return false;
    if (ageFilter === '33_PLUS' && p.age < 33) return false;
    if (contractFilter === 'EXPIRING' && item.clubId !== null && p.contractYears > 1) return false;
    if (contractFilter === 'MULTI' && (item.clubId === null || p.contractYears < 2)) return false;

    if (minOvr > 0 && p.overall < minOvr) return false;
    if (p.attributes.threePoint < min3pt) return false;
    const avgDef = (p.attributes.perimeterDef + p.attributes.postDef) / 2;
    if (avgDef < minDef) return false;
    const avgPlay = (p.attributes.passing + p.attributes.ballHandling) / 2;
    if (avgPlay < minPlay) return false;
    if (p.attributes.rebounding < minReb) return false;
    if (maxSalary > 0 && p.salary > maxSalary) return false;

    if (onlyScouted && !item.isUserClub && !scoutSet.has(p.id)) return false;
    if (onlyShortlist && !shortlistSet.has(p.id)) return false;

    if (q) {
      const hay = `${p.firstName} ${p.lastName} ${item.clubName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case 'name':
        cmp = `${a.player.lastName} ${a.player.firstName}`.localeCompare(
          `${b.player.lastName} ${b.player.firstName}`
        );
        break;
      case 'team':
        cmp = a.clubName.localeCompare(b.clubName);
        break;
      case 'nationality':
        cmp =
          Number(isPlayerLocalForLeague(b.player, scope.leagueId)) -
            Number(isPlayerLocalForLeague(a.player, scope.leagueId)) ||
          a.player.nationality.localeCompare(b.player.nationality);
        break;
      case 'position':
        cmp = POS_ORDER[a.player.primaryPosition] - POS_ORDER[b.player.primaryPosition];
        break;
      case 'age':
        cmp = a.player.age - b.player.age;
        break;
      case 'overall':
        cmp = a.player.overall - b.player.overall;
        break;
      case 'threePoint':
        cmp = a.player.attributes.threePoint - b.player.attributes.threePoint;
        break;
      case 'defense': {
        const defA = (a.player.attributes.perimeterDef + a.player.attributes.postDef) / 2;
        const defB = (b.player.attributes.perimeterDef + b.player.attributes.postDef) / 2;
        cmp = defA - defB;
        break;
      }
      case 'rebounding':
        cmp = a.player.attributes.rebounding - b.player.attributes.rebounding;
        break;
      case 'salary':
        cmp = a.player.salary - b.player.salary;
        break;
      case 'contract':
        cmp =
          (a.clubId ? a.player.contractYears : 0) -
          (b.clubId ? b.player.contractYears : 0);
        break;
    }
    if (cmp !== 0) return cmp * dir;
    return b.player.overall - a.player.overall;
  });
}
