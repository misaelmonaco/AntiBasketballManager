import { LeagueId, Player, Position, Team } from '../types';
import { isPlayerLocalForLeague } from './ratings';

/** Stile di mercato di un club CPU: stabile nel tempo, orienta chi compra e quanto cambia la rosa. */
export type ClubMarketStyle = 'youth' | 'veterans' | 'win_now' | 'bargain' | 'loyal';

const STYLES: ClubMarketStyle[] = ['youth', 'veterans', 'win_now', 'bargain', 'loyal'];

/** Numero stabile tra 0 e 1 ricavato da un testo: stesso testo, stesso risultato. */
export function stableUnit(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function getClubMarketStyle(team: Pick<Team, 'id'>): ClubMarketStyle {
  return STYLES[Math.floor(stableUnit(`style_${team.id}`) * STYLES.length)];
}

/**
 * Quanto è facile che un giocatore cambi squadra (5-95).
 * Gli stranieri girano molto più dei locali, le bandiere quasi mai.
 */
export function getPlayerMobility(player: Player, leagueId: Team['leagueId']): number {
  let score = isPlayerLocalForLeague(player, leagueId) ? 30 : 62;

  if (player.personality === 'Fedele alla maglia') score -= 30;
  else if (player.personality === 'Leader') score -= 14;
  else if (player.personality === 'Uomo spogliatoio') score -= 6;
  else if (player.personality === 'Mercenario') score += 18;
  else if (player.personality === 'Giovane ambizioso') score += 8;

  if (player.shortTermGoal === 'stabilita_familiare') score -= 12;
  else if (player.shortTermGoal === 'massimizzare_ingaggio') score += 10;
  else if (player.shortTermGoal === 'salto_categoria') score += 10;

  if (player.morale < 58) score += 18;
  else if (player.morale >= 82) score -= 8;

  return Math.max(5, Math.min(95, score));
}

/** Partenze estive a cui punta un club CPU, prima dei limiti di contratto e di rosa minima. */
export function getSummerTurnoverTarget(team: Pick<Team, 'id'>, changedLeague: boolean): number {
  const [min, max] = {
    loyal: [3, 4],
    youth: [4, 6],
    win_now: [5, 6],
    veterans: [5, 7],
    bargain: [5, 7],
  }[getClubMarketStyle(team)];
  const target = min + Math.floor(Math.random() * (max - min + 1));
  return changedLeague ? Math.max(5, target) : target;
}

/**
 * Livello medio dei primi 10 giocatori con i roster reali di partenza, prestigio medio della lega
 * e punti OVR per ogni punto di prestigio. È il riferimento che impedisce alle categorie di gonfiarsi.
 */
const LEAGUE_LEVELS: Partial<Record<LeagueId, [level: number, prestige: number, slope: number]>> = {
  ITA_LBA: [76.5, 80, 0.22],
  ITA_A2: [70, 63, 0.15],
  ITA_B: [65, 54, 0.15],
  ITA_B2: [65, 54, 0.15],
  GRE_GBL: [74, 77, 0.45],
  GRE_A2: [65.5, 60, 0.4],
  FRA_LNB: [75, 76, 0.35],
  FRA_PROB: [69, 69, 0.5],
  TUR_BSL: [75.5, 78, 0.45],
  TUR_TBL: [65.5, 61, 0.4],
  ESP_ACB: [75.5, 80, 0.45],
  ESP_FEB1: [68.5, 70, 0.4],
  GER_BBL: [71, 74, 0.4],
  GER_PROA: [65.5, 63.5, 0.5],
  ADR_ABA: [74, 74, 0.5],
  ISR_WL: [69.5, 70, 0.55],
  EUR_REST: [76.5, 82, 0.45],
};
/** Gironi di Serie B2 */
const DEFAULT_LEVEL: [number, number, number] = [54.5, 47, 0.15];

/** Livello di un campionato, per capire se una chiamata arriva dall'alto. */
export function getLeagueLevel(leagueId: Team['leagueId']): number {
  return (LEAGUE_LEVELS[leagueId ?? 'ITA_LBA'] ?? DEFAULT_LEVEL)[0];
}

/** Distanza dal livello del club per ogni posto in rosa, dal più forte al dodicesimo. */
const LADDER = [4.5, 3.4, 2.3, 1.4, 0.6, -0.2, -1.1, -2.2, -3.4, -4.6, -6.5, -8];

/** Valori attesi in rosa per un club, dal migliore al dodicesimo: stelle, titolari e comprimari. */
export function getClubLadder(team: Pick<Team, 'leagueId' | 'prestige'>): number[] {
  const [level, prestige, slope] =
    LEAGUE_LEVELS[team.leagueId ?? 'ITA_LBA'] ?? DEFAULT_LEVEL;
  const offset = Math.max(-4, Math.min(11, (team.prestige - prestige) * slope));
  return LADDER.map((step) => level + offset + step);
}

/** Oltre questo valore il giocatore è fuori portata: aspetta un campionato migliore. */
export function getClubMaxOverall(team: Pick<Team, 'leagueId' | 'prestige'>): number {
  return Math.round(getClubLadder(team)[0] + 3);
}

/** True se la rosa è sotto il livello atteso e il club ha motivo di rinforzarsi. */
export function isRosterBelowLevel(
  team: Pick<Team, 'leagueId' | 'prestige'>,
  roster: Player[]
): boolean {
  const top = (values: number[]) => average([...values].sort((a, b) => b - a).slice(0, 10));
  return roster.length < 10 || top(roster.map((p) => p.overall)) < top(getClubLadder(team));
}

const average = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

const SKILLS: Array<(p: Player) => number> = [
  (p) => p.attributes.threePoint,
  (p) => (p.attributes.perimeterDef + p.attributes.postDef) / 2,
  (p) => p.attributes.rebounding,
  (p) => p.attributes.passing,
];

/**
 * Gradimento di un giocatore per un club, su scala OVR.
 * Cerca il livello che manca nella sua gerarchia (una stella, un titolare, un comprimario): ruolo scoperto, lacune della rosa, stile del club
 * e gusto personale fanno sì che club diversi scelgano giocatori diversi.
 */
export function createClubFitScorer(team: Team, roster: Player[]): (player: Player) => number {
  const style = getClubMarketStyle(team);
  const counts = new Map<Position, number>();
  for (const p of roster) counts.set(p.primaryPosition, (counts.get(p.primaryPosition) ?? 0) + 1);

  const core = [...roster].sort((a, b) => b.overall - a.overall).slice(0, 8);
  const levels = SKILLS.map((skill) => average(core.map(skill)));
  const weakestSkill = SKILLS[levels.indexOf(Math.min(...levels))];
  const weakestLevel = Math.min(...levels);

  // Primo posto della gerarchia non coperto a dovere: è il livello da cercare sul mercato
  const ladder = getClubLadder(team);
  const values = roster.map((p) => p.overall).sort((a, b) => b - a);
  const wanted = ladder.find((level, idx) => (values[idx] ?? 0) < level - 1) ?? ladder[8];

  return (player) => {
    const excess = Math.max(0, player.overall - (wanted + 1));
    let score = player.overall - excess * 2.2;
    const cover = counts.get(player.primaryPosition) ?? 0;
    if (cover < 2) score += 5;
    else if (cover >= 4) score -= 5;
    score += Math.max(0, Math.min(4, (weakestSkill(player) - weakestLevel) / 5));

    if (style === 'youth') score += player.age <= 23 ? 6 : player.age >= 31 ? -5 : 0;
    else if (style === 'veterans') score += player.age >= 30 ? 5 : player.age <= 21 ? -4 : 0;
    else if (style === 'win_now') score += player.age >= 25 && player.age <= 32 ? 3 : 0;
    else if (style === 'bargain') {
      score -= Math.min(6, (player.salary / Math.max(1, team.budget)) * 40);
    } else {
      score += isPlayerLocalForLeague(player, team.leagueId) ? 4 : 0;
      score += player.personality === 'Fedele alla maglia' ? 3 : 0;
    }
    return score + (stableUnit(`${team.id}_${player.id}`) - 0.5) * 6;
  };
}
