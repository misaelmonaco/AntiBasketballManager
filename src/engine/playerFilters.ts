import {
  CareerSave,
  LeagueId,
  Nationality,
  Player,
  PlayerAttributes,
  PlayerPersonality,
  Position,
} from '../types';
import { getEffectivePotential, getPotentialEstimate } from './playerProgressionEngine';
import { isPlayerLocalForLeague } from './ratings';
import {
  getAttributeEstimate,
  getPlayerBuyoutClause,
  getPlayerTraitBadges,
  getSalaryEstimate,
  PlayerTraitId,
} from './scoutingEngine';

/**
 * Filtri e ordinamento dei giocatori, comuni a Ricerca Avanzata, Free Agent e Mercato.
 * Per chi non è stato osservato contano i valori stimati (il centro dell'intervallo mostrato),
 * così la ricerca non rivela dati che l'utente non conosce.
 */

/** Attributi del giocatore più due medie comode per la ricerca. */
export type FilterAttribute = keyof PlayerAttributes | 'defense' | 'playmaking';

export interface AttributeCondition {
  attribute: FilterAttribute;
  min: number;
}

/** `null` significa nessun limite. */
export interface PlayerFilters {
  query: string;
  positions: Position[];
  /** Considera anche il secondo ruolo */
  includeSecondary: boolean;
  origin: 'ALL' | 'LOCAL' | 'FOREIGN';
  nationality: 'ALL' | Nationality;
  personality: 'ALL' | PlayerPersonality;
  trait: 'ALL' | PlayerTraitId;
  minAge: number | null;
  maxAge: number | null;
  minHeight: number | null;
  maxHeight: number | null;
  minOverall: number | null;
  maxOverall: number | null;
  minPotential: number | null;
  /** Punti di crescita tra potenziale e valore attuale */
  minGrowth: number | null;
  attributes: AttributeCondition[];
  minSalary: number | null;
  maxSalary: number | null;
  maxBuyout: number | null;
  contract: 'ALL' | 'EXPIRING' | 'MULTI' | 'LOAN';
  minGames: number | null;
  minPoints: number | null;
  minRebounds: number | null;
  minAssists: number | null;
  minPir: number | null;
  onlyHealthy: boolean;
  scouting: 'ALL' | 'KNOWN' | 'UNKNOWN';
  onlyShortlist: boolean;
}

export const EMPTY_PLAYER_FILTERS: PlayerFilters = {
  query: '',
  positions: [],
  includeSecondary: true,
  origin: 'ALL',
  nationality: 'ALL',
  personality: 'ALL',
  trait: 'ALL',
  minAge: null,
  maxAge: null,
  minHeight: null,
  maxHeight: null,
  minOverall: null,
  maxOverall: null,
  minPotential: null,
  minGrowth: null,
  attributes: [],
  minSalary: null,
  maxSalary: null,
  maxBuyout: null,
  contract: 'ALL',
  minGames: null,
  minPoints: null,
  minRebounds: null,
  minAssists: null,
  minPir: null,
  onlyHealthy: false,
  scouting: 'ALL',
  onlyShortlist: false,
};

export const MAX_ATTRIBUTE_CONDITIONS = 4;

export interface IndexedPlayer {
  player: Player;
  /** `null` per gli svincolati */
  clubId: string | null;
  clubName: string;
  leagueId: LeagueId | null;
  isUserClub: boolean;
  /** Gioca nel settore giovanile del club */
  isYouth?: boolean;
}

export interface PlayerFilterContext {
  scoutRating: number;
  scoutedIds: ReadonlySet<string>;
  shortlistIds: ReadonlySet<string>;
  /** Campionato dell'utente: decide chi è di formazione locale */
  leagueId?: LeagueId;
  /** Sconto sulle clausole dall'albero abilità del coach */
  buyoutDiscountPct?: number;
}

export type PlayerSortKey =
  | 'name'
  | 'team'
  | 'nationality'
  | 'position'
  | 'age'
  | 'height'
  | 'overall'
  | 'potential'
  | 'threePoint'
  | 'defense'
  | 'rebounding'
  | 'salary'
  | 'contract'
  | 'points'
  | 'reboundsPerGame'
  | 'assists'
  | 'pir';

/** Colonne che al primo clic partono dal valore più alto. */
export const DESC_SORT_KEYS: readonly PlayerSortKey[] = [
  'height',
  'overall',
  'potential',
  'threePoint',
  'defense',
  'rebounding',
  'salary',
  'points',
  'reboundsPerGame',
  'assists',
  'pir',
];

export interface ValueRange {
  min: number;
  max: number;
}

/** Tutti i giocatori sotto contratto, giovanili comprese, seguiti dagli svincolati. */
export function indexPlayers(career: Pick<CareerSave, 'teams' | 'freeAgents' | 'userTeamId'>): IndexedPlayer[] {
  return [
    ...career.teams.flatMap((team) => {
      const toItem = (player: Player, isYouth: boolean): IndexedPlayer => ({
        player,
        clubId: team.id,
        clubName: team.name,
        leagueId: team.leagueId ?? 'ITA_LBA',
        isUserClub: team.id === career.userTeamId,
        isYouth,
      });
      return [
        ...team.roster.map((p) => toItem(p, false)),
        ...(team.youthRoster ?? []).map((p) => toItem(p, true)),
      ];
    }),
    ...career.freeAgents.map(indexFreeAgent),
  ];
}

export const indexFreeAgent = (player: Player): IndexedPlayer => ({
  player,
  clubId: null,
  clubName: 'Free Agent',
  leagueId: null,
  isUserClub: false,
});

/** Dove cercare: chi, in quale campionato e club, prima squadra o giovanili. */
export interface PlayerSearchScope {
  who: 'ALL' | 'MINE' | 'OTHERS' | 'FREE_AGENTS';
  /** Contano solo per chi ha un club, quindi non con MINE e FREE_AGENTS */
  leagueId: 'ALL' | LeagueId;
  clubId: string;
  squad: 'ALL' | 'FIRST' | 'YOUTH';
}

export const EMPTY_SEARCH_SCOPE: PlayerSearchScope = {
  who: 'ALL',
  leagueId: 'ALL',
  clubId: 'ALL',
  squad: 'ALL',
};

export function matchesSearchScope(item: IndexedPlayer, scope: PlayerSearchScope): boolean {
  if (scope.squad !== 'ALL' && Boolean(item.isYouth) !== (scope.squad === 'YOUTH')) return false;
  if (scope.who === 'FREE_AGENTS') return item.clubId === null;
  if (scope.who === 'MINE') return item.isUserClub;
  if (scope.who === 'OTHERS' && (item.isUserClub || item.clubId === null)) return false;
  if (scope.clubId !== 'ALL') return item.clubId === scope.clubId;
  return scope.leagueId === 'ALL' || item.leagueId === scope.leagueId;
}

const POSITION_ORDER: Record<Position, number> = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };
/** Le tabelle stimano questi valori con una chiave propria: va usata la stessa. */
const ESTIMATE_KEYS: Partial<Record<FilterAttribute, string>> = {
  threePoint: '3pt',
  rebounding: 'reb',
  defense: 'def',
};

const exact = (value: number): ValueRange => ({ min: value, max: value });
export const midpoint = (range: ValueRange) => (range.min + range.max) / 2;

/** Minuscole e senza accenti, così "Sarunas" trova "Šarūnas". */
export const normalizeSearchText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/ł/gi, 'l')
    .replace(/ı/g, 'i')
    .replace(/ø/gi, 'o')
    .replace(/æ/gi, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/’/g, "'")
    .toLowerCase();

const withoutPunctuation = (text: string) => text.replace(/[.'-]/g, '');

/** Ogni parola deve comparire in nome, cognome o club, in qualunque ordine ("Rossi Mario Milano"). */
function matchesQuery(item: IndexedPlayer, rawQuery: string): boolean {
  const words = normalizeSearchText(rawQuery).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const { firstName, lastName } = item.player;
  const text = normalizeSearchText(`${firstName} ${lastName} ${item.clubName}`);
  const plain = withoutPunctuation(text);
  return words.every((word) => text.includes(word) || plain.includes(withoutPunctuation(word)));
}

export function isPlayerKnown(item: IndexedPlayer, ctx: PlayerFilterContext): boolean {
  return item.isUserClub || ctx.scoutedIds.has(item.player.id);
}

function getTrueAttribute({ attributes: a }: Player, key: FilterAttribute): number {
  if (key === 'defense') return Math.round((a.perimeterDef + a.postDef) / 2);
  if (key === 'playmaking') return Math.round((a.passing + a.ballHandling) / 2);
  return a[key];
}

export function getVisibleAttribute(
  item: IndexedPlayer,
  key: FilterAttribute,
  ctx: PlayerFilterContext
): ValueRange {
  const value = getTrueAttribute(item.player, key);
  return isPlayerKnown(item, ctx)
    ? exact(value)
    : getAttributeEstimate(value, item.player.id, ESTIMATE_KEYS[key] ?? key, ctx.scoutRating);
}

export function getVisibleOverall(item: IndexedPlayer, ctx: PlayerFilterContext): ValueRange {
  const { player } = item;
  return isPlayerKnown(item, ctx)
    ? exact(player.overall)
    : getAttributeEstimate(player.overall, player.id, 'ovr', ctx.scoutRating);
}

export function getVisiblePotential(item: IndexedPlayer, ctx: PlayerFilterContext): ValueRange {
  return isPlayerKnown(item, ctx)
    ? exact(getEffectivePotential(item.player))
    : getPotentialEstimate(item.player, ctx.scoutRating);
}

export function getVisibleSalary(item: IndexedPlayer, ctx: PlayerFilterContext): ValueRange {
  const { player } = item;
  return isPlayerKnown(item, ctx)
    ? exact(player.salary)
    : getSalaryEstimate(player.salary, player.id, ctx.scoutRating);
}

export type SeasonAverage = 'points' | 'rebounds' | 'assists' | 'pir';

/** Media a partita nella stagione in corso; 0 se non ha ancora giocato. */
export function getSeasonAverage({ seasonStats }: Player, stat: SeasonAverage): number {
  return seasonStats.gamesPlayed > 0 ? seasonStats[stat] / seasonStats.gamesPlayed : 0;
}

const within = (value: number, min: number | null, max: number | null) =>
  (min === null || value >= min) && (max === null || value <= max);

export function matchesPlayerFilters(
  item: IndexedPlayer,
  filters: PlayerFilters,
  ctx: PlayerFilterContext
): boolean {
  const { player: p, clubId } = item;
  const f = filters;

  // Prima i controlli immediati, per ultime le stime
  if (f.onlyShortlist && !ctx.shortlistIds.has(p.id)) return false;
  if (f.scouting !== 'ALL' && isPlayerKnown(item, ctx) !== (f.scouting === 'KNOWN')) return false;
  if (f.onlyHealthy && p.injuryWeeks > 0) return false;
  if (
    f.positions.length > 0 &&
    !f.positions.includes(p.primaryPosition) &&
    !(f.includeSecondary && p.secondaryPosition && f.positions.includes(p.secondaryPosition))
  ) {
    return false;
  }
  if (f.origin !== 'ALL' && isPlayerLocalForLeague(p, ctx.leagueId) !== (f.origin === 'LOCAL')) {
    return false;
  }
  if (
    f.nationality !== 'ALL' &&
    p.nationality !== f.nationality &&
    p.naturalizedNationality !== f.nationality
  ) {
    return false;
  }
  if (f.personality !== 'ALL' && p.personality !== f.personality) return false;
  if (!within(p.age, f.minAge, f.maxAge)) return false;
  if (!within(p.heightCm, f.minHeight, f.maxHeight)) return false;

  const isFreeAgent = clubId === null;
  if (f.contract === 'EXPIRING' && !isFreeAgent && p.contractYears > 1) return false;
  if (f.contract === 'MULTI' && (isFreeAgent || p.contractYears < 2)) return false;
  if (f.contract === 'LOAN' && !p.loanedFromTeamId) return false;
  if (f.maxBuyout !== null && !isFreeAgent) {
    const price = getPlayerBuyoutClause(p) * (1 - (ctx.buyoutDiscountPct ?? 0) / 100);
    if (Math.round(price) > f.maxBuyout) return false;
  }

  if (f.minGames !== null && p.seasonStats.gamesPlayed < f.minGames) return false;
  if (f.minPoints !== null && getSeasonAverage(p, 'points') < f.minPoints) return false;
  if (f.minRebounds !== null && getSeasonAverage(p, 'rebounds') < f.minRebounds) return false;
  if (f.minAssists !== null && getSeasonAverage(p, 'assists') < f.minAssists) return false;
  if (f.minPir !== null && getSeasonAverage(p, 'pir') < f.minPir) return false;

  if (!matchesQuery(item, f.query)) return false;

  if (f.minOverall !== null || f.maxOverall !== null) {
    if (!within(midpoint(getVisibleOverall(item, ctx)), f.minOverall, f.maxOverall)) return false;
  }
  if (f.minSalary !== null || f.maxSalary !== null) {
    if (!within(midpoint(getVisibleSalary(item, ctx)), f.minSalary, f.maxSalary)) return false;
  }
  if (f.minPotential !== null || f.minGrowth !== null) {
    const potential = midpoint(getVisiblePotential(item, ctx));
    if (f.minPotential !== null && potential < f.minPotential) return false;
    if (
      f.minGrowth !== null &&
      potential - midpoint(getVisibleOverall(item, ctx)) < f.minGrowth
    ) {
      return false;
    }
  }
  if (
    f.attributes.some(
      ({ attribute, min }) => midpoint(getVisibleAttribute(item, attribute, ctx)) < min
    )
  ) {
    return false;
  }
  return (
    f.trait === 'ALL' ||
    getPlayerTraitBadges(p, isPlayerKnown(item, ctx), ctx.scoutRating).some((b) => b.id === f.trait)
  );
}

function getSortValue(
  item: IndexedPlayer,
  key: PlayerSortKey,
  ctx: PlayerFilterContext
): number | string {
  const { player: p } = item;
  switch (key) {
    case 'name':
      return `${p.lastName} ${p.firstName}`;
    case 'team':
      return item.clubName;
    case 'nationality':
      return `${isPlayerLocalForLeague(p, ctx.leagueId) ? 0 : 1}${p.nationality}`;
    case 'position':
      return POSITION_ORDER[p.primaryPosition];
    case 'age':
      return p.age;
    case 'height':
      return p.heightCm;
    case 'overall':
      return midpoint(getVisibleOverall(item, ctx));
    case 'potential':
      return midpoint(getVisiblePotential(item, ctx));
    case 'threePoint':
    case 'defense':
    case 'rebounding':
      return midpoint(getVisibleAttribute(item, key, ctx));
    case 'salary':
      return midpoint(getVisibleSalary(item, ctx));
    case 'contract':
      return item.clubId ? p.contractYears : 0;
    case 'reboundsPerGame':
      return getSeasonAverage(p, 'rebounds');
    default:
      return getSeasonAverage(p, key);
  }
}

/** Ordina per i valori visibili; a parità viene prima chi ha l'OVR (visibile) più alto. */
export function sortIndexedPlayers<T extends IndexedPlayer>(
  items: T[],
  key: PlayerSortKey,
  dir: 'asc' | 'desc',
  ctx: PlayerFilterContext
): T[] {
  const sign = dir === 'asc' ? 1 : -1;
  return items
    .map((item) => ({
      item,
      value: getSortValue(item, key, ctx),
      overall: midpoint(getVisibleOverall(item, ctx)),
    }))
    .sort((a, b) => {
      const cmp =
        typeof a.value === 'string'
          ? a.value.localeCompare(String(b.value))
          : a.value - Number(b.value);
      return cmp * sign || b.overall - a.overall;
    })
    .map(({ item }) => item);
}
