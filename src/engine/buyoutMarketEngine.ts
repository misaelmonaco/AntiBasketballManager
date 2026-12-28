import { LeagueId, Player, Position, Team } from '../types';
import {
  getAttributeEstimate,
  getPlayerBuyoutClause,
  getSalaryEstimate,
} from './scoutingEngine';

/** Sotto questa soglia un club non può liberare altri giocatori. */
export const MIN_SELLER_ROSTER = 10;

export interface ValueRange {
  min: number;
  max: number;
}

export type BuyoutAffordability =
  | { status: 'ok' }
  /** Lo stipendio attuale supera lo spazio salariale */
  | { status: 'wage'; missing: number }
  /** Cassa e margine ingaggi non coprono la clausola */
  | { status: 'funds'; missing: number }
  /** Il club venditore ha il roster al minimo */
  | { status: 'locked' };

export interface BuyoutTarget {
  player: Player;
  team: Team;
  price: number;
  isScouted: boolean;
  /** Valori come li vede l'utente: esatti solo se il giocatore è stato osservato */
  overall: ValueRange;
  salary: ValueRange;
  affordability: BuyoutAffordability;
}

export type BuyoutSortKey =
  | 'name'
  | 'team'
  | 'position'
  | 'age'
  | 'overall'
  | 'salary'
  | 'price';

export interface BuyoutFilters {
  query: string;
  leagueId: 'ALL' | LeagueId;
  teamId: 'ALL' | string;
  position: 'ALL' | Position;
  minOverall: number;
  maxPrice: number;
  onlyAffordable: boolean;
}

const POSITION_ORDER: Record<Position, number> = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };

const midpoint = (range: ValueRange) => (range.min + range.max) / 2;
const exact = (value: number): ValueRange => ({ min: value, max: value });
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Prezzo realmente pagato, con lo sconto dell'albero abilità del coach. */
export function getBuyoutPrice(player: Player, discountPct = 0): number {
  return Math.round(getPlayerBuyoutClause(player) * (1 - discountPct / 100));
}

/**
 * Stessa regola usata al momento del pagamento: lo stipendio deve stare nel budget ingaggi,
 * poi cassa e margine residuo devono coprire la clausola.
 */
export function evaluateBuyoutAffordability(params: {
  price: number;
  salary: number;
  freeCap: number;
  cash: number;
  sellerRosterSize?: number;
}): BuyoutAffordability {
  const { price, salary, freeCap, cash, sellerRosterSize } = params;
  if (sellerRosterSize !== undefined && sellerRosterSize <= MIN_SELLER_ROSTER) return { status: 'locked' };
  const remainingCap = freeCap - salary;
  if (remainingCap < 0) return { status: 'wage', missing: Math.round(-remainingCap) };
  const missing = price - (cash + remainingCap);
  return missing > 0 ? { status: 'funds', missing: Math.round(missing) } : { status: 'ok' };
}

export function buildBuyoutTargets(params: {
  teams: Team[];
  userTeamId: string;
  scoutedIds: string[];
  scoutRating: number;
  discountPct: number;
  freeCap: number;
  cash: number;
}): BuyoutTarget[] {
  const { teams, userTeamId, scoutRating, discountPct, freeCap, cash } = params;
  const scouted = new Set(params.scoutedIds);
  return teams
    .filter((team) => team.id !== userTeamId)
    .flatMap((team) =>
      team.roster.map((player) => {
        const isScouted = scouted.has(player.id);
        const price = getBuyoutPrice(player, discountPct);
        const salary = isScouted
          ? exact(player.salary)
          : getSalaryEstimate(player.salary, player.id, scoutRating);
        return {
          player,
          team,
          price,
          isScouted,
          overall: isScouted
            ? exact(player.overall)
            : getAttributeEstimate(player.overall, player.id, 'ovr', scoutRating),
          salary,
          affordability: evaluateBuyoutAffordability({
            price,
            salary: midpoint(salary),
            freeCap,
            cash,
            sellerRosterSize: team.roster.length,
          }),
        };
      })
    );
}

/** Filtra sui valori visibili all'utente, così la ricerca non rivela dati non ancora osservati. */
export function filterBuyoutTargets(
  targets: BuyoutTarget[],
  filters: BuyoutFilters
): BuyoutTarget[] {
  const query = normalize(filters.query.trim());
  return targets.filter(({ player, team, price, overall, affordability }) => {
    if (filters.leagueId !== 'ALL' && (team.leagueId ?? 'ITA_LBA') !== filters.leagueId) {
      return false;
    }
    if (filters.teamId !== 'ALL' && team.id !== filters.teamId) return false;
    if (
      filters.position !== 'ALL' &&
      player.primaryPosition !== filters.position &&
      player.secondaryPosition !== filters.position
    ) {
      return false;
    }
    if (filters.minOverall > 0 && midpoint(overall) < filters.minOverall) return false;
    if (filters.maxPrice > 0 && price > filters.maxPrice) return false;
    if (filters.onlyAffordable && affordability.status !== 'ok') return false;
    return (
      !query || normalize(`${player.firstName} ${player.lastName} ${team.name}`).includes(query)
    );
  });
}

export function sortBuyoutTargets(
  targets: BuyoutTarget[],
  key: BuyoutSortKey,
  dir: 'asc' | 'desc'
): BuyoutTarget[] {
  const byName = (a: BuyoutTarget, b: BuyoutTarget) =>
    `${a.player.lastName} ${a.player.firstName}`.localeCompare(
      `${b.player.lastName} ${b.player.firstName}`
    );
  const compare: Record<BuyoutSortKey, (a: BuyoutTarget, b: BuyoutTarget) => number> = {
    name: byName,
    team: (a, b) => a.team.name.localeCompare(b.team.name),
    position: (a, b) =>
      POSITION_ORDER[a.player.primaryPosition] - POSITION_ORDER[b.player.primaryPosition],
    age: (a, b) => a.player.age - b.player.age,
    overall: (a, b) => midpoint(a.overall) - midpoint(b.overall),
    salary: (a, b) => midpoint(a.salary) - midpoint(b.salary),
    price: (a, b) => a.price - b.price,
  };
  const sign = dir === 'asc' ? 1 : -1;
  return [...targets].sort((a, b) => sign * compare[key](a, b) || byName(a, b));
}
