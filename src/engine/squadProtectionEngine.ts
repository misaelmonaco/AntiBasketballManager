import { Player, Team } from '../types';
import {
  createClubFitScorer,
  getClubMaxOverall,
  getLeagueLevel,
  getPlayerMobility,
  stableUnit,
} from './clubIdentityEngine';
import { getLeagueConfig } from '../data/teams';
import {
  calculateWageBill,
  getForeignLimitForLeague,
  isPlayerForeignForLeague,
} from './ratings';

/** Regole con cui un club CPU difende la rosa: i migliori si vendono di rado, gli stranieri si sostituiscono. */

/** I primi giocatori per valore: il nucleo che un club cerca di non perdere. */
const KEY_PLAYERS = 3;
/** Quanto deve essere più forte un campionato perché valga come chiamata dall'alto. */
const HIGHER_LEAGUE_GAP = 2;
/** Da questo tetto in su la rosa è libera e non c'è una quota di stranieri da coprire. */
const OPEN_ROSTER_LIMIT = 12;
/** A stagione in corso uno svincolato accetta fino al 35% in meno pur di giocare. */
const IN_SEASON_DISCOUNT = 0.65;

/** Cessioni già fatte da un club nella stagione in corso. */
export interface SeasonSales {
  foreign: number;
  key: number;
}

export function countForeigners(team: Pick<Team, 'leagueId'>, roster: Player[]): number {
  return roster.filter((p) => isPlayerForeignForLeague(p, team.leagueId)).length;
}

/** Stranieri che un club CPU vuole sempre in rosa: il massimo a referto, zero dove la rosa è libera. */
export function getForeignQuota(team: Pick<Team, 'leagueId' | 'lbaRosterFormat'>): number {
  const { maxForeign } = getForeignLimitForLeague(
    team.leagueId ?? 'ITA_LBA',
    team.lbaRosterFormat ?? '6+6'
  );
  return maxForeign >= OPEN_ROSTER_LIMIT ? 0 : maxForeign;
}

/** Valore minimo di uno straniero utile: vicino alla media della lega, o almeno il decimo uomo del club. */
export function getMinForeignOverall(team: Pick<Team, 'leagueId'>, roster: Player[]): number {
  const tenth = roster.map((p) => p.overall).sort((a, b) => b - a)[9] ?? 0;
  return Math.min(getLeagueConfig(team.leagueId ?? 'ITA_LBA').avgOverall - 3, tenth);
}

export function isKeyPlayer(player: Player, roster: Player[]): boolean {
  return roster.filter((p) => p.overall > player.overall).length < KEY_PLAYERS;
}

/**
 * Un club cede un suo big solo davanti alla clausola pagata da un campionato superiore, e non
 * sempre: dipende da quanto il giocatore è disposto a muoversi quell'anno.
 */
export function acceptsKeyPlayerSale(player: Player, seller: Team, buyer: Team): boolean {
  if (getLeagueLevel(buyer.leagueId) < getLeagueLevel(seller.leagueId) + HIGHER_LEAGUE_GAP) {
    return false;
  }
  const willingness = (getPlayerMobility(player, seller.leagueId) / 100) * 0.6;
  return stableUnit(`${player.id}_${player.age}_addio`) < willingness;
}

/** Ricava le cessioni della stagione dalle tappe dei giocatori, senza campi in più nei salvataggi. */
export function countSeasonSales(teams: Team[]): Map<string, SeasonSales> {
  const byId = new Map(teams.map((t) => [t.id, t]));
  const sales = new Map<string, SeasonSales>();
  for (const club of teams) {
    for (const player of club.roster) {
      for (const stint of player.seasonStints ?? []) {
        const seller = byId.get(stint.teamId);
        if (!seller || seller.id === club.id) continue;
        const current = sales.get(seller.id) ?? { foreign: 0, key: 0 };
        sales.set(seller.id, {
          foreign: current.foreign + (isPlayerForeignForLeague(player, seller.leagueId) ? 1 : 0),
          key: current.key + (isKeyPlayer(player, seller.roster) ? 1 : 0),
        });
      }
    }
  }
  return sales;
}

/** Svincolato che può prendere subito il posto di uno straniero in partenza, già all'ingaggio concordato. */
export function findForeignReplacement(
  seller: Team,
  leaving: Player,
  freeAgents: Player[]
): Player | null {
  const roster = seller.roster.filter((p) => p.id !== leaving.id);
  const freeCap = seller.budget - calculateWageBill(roster);
  const minOverall = Math.max(
    getMinForeignOverall(seller, seller.roster),
    leaving.overall - 5
  );
  const maxOverall = getClubMaxOverall(seller);
  const fit = createClubFitScorer(seller, roster);
  let best: Player | null = null;
  let bestScore = -Infinity;
  for (const agent of freeAgents) {
    if (
      agent.injuryWeeks > 0 ||
      agent.overall < minOverall ||
      agent.overall > maxOverall ||
      agent.salary * IN_SEASON_DISCOUNT > freeCap ||
      !isPlayerForeignForLeague(agent, seller.leagueId)
    ) {
      continue;
    }
    const score = fit(agent) + (agent.primaryPosition === leaving.primaryPosition ? 4 : 0);
    if (score > bestScore) {
      best = agent;
      bestScore = score;
    }
  }
  return best && { ...best, salary: Math.min(best.salary, Math.floor(freeCap / 500) * 500) };
}
