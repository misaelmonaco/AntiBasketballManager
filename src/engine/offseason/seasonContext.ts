import { CareerSave, LeagueId, Player, Team } from '../../types';
import { computeSeasonMovements, SeasonMovementSummary } from './seasonMovements';

export interface SeasonTransitionOptions {
  /** ID giocatori prima squadra utente in scadenza confermati (rinnovati 1 anno) */
  userRetainPlayerIds?: Set<string>;
  /** ID giocatori giovanili utente in scadenza confermati (rinnovati 1 anno) */
  userRetainYouthIds?: Set<string>;
}

/** Dati della stagione appena finita, condivisi in sola lettura da tutte le fasi. */
export interface SeasonContext {
  career: CareerSave;
  options?: SeasonTransitionOptions;
  finishedSeasonLabel: string;
  nextSeasonYear: number;
  userTeam: Team;
  userLeagueId: LeagueId;
  movements: SeasonMovementSummary;
  promotedIds: Set<string>;
  relegatedIds: Set<string>;
}

export interface RetiredPlayer {
  player: Player;
  leagueId: LeagueId;
  teamName: string;
  isUserTeam: boolean;
}

/** Chi lascia i club durante l'estate: le fasi sui club lo riempiono, quelle successive lo leggono. */
export interface SeasonDepartures {
  freeAgents: Player[];
  retired: RetiredPlayer[];
  /** Nomi dei giocatori lasciati liberi dal club dell'utente */
  releasedUserPlayers: string[];
  /** Per club CPU: chi è stato liberato e non può essere ripreso subito */
  releasedByTeam: Map<string, Set<string>>;
  userOptionEvents: string[];
  userPaidClausesCash: number;
}

export function createSeasonContext(
  career: CareerSave,
  options?: SeasonTransitionOptions
): SeasonContext {
  const finishedSeasonLabel = `${career.seasonYear}/${String(career.seasonYear + 1).slice(-2)}`;
  const userTeam = career.teams.find((t) => t.id === career.userTeamId) ?? career.teams[0];
  const userLeagueId: LeagueId = userTeam?.leagueId ?? 'ITA_LBA';
  const movements = computeSeasonMovements(
    career.teams,
    career.schedule,
    userLeagueId,
    career.championTeamId,
    career.lbaPlayout,
    career.playoffs
  );

  const promotedIds = new Set([
    ...movements.promotedToLba.map((t) => t.id),
    ...movements.promotedToA2.map((t) => t.id),
    ...movements.promotedToB.map((t) => t.id),
  ]);
  const relegatedIds = new Set([
    ...movements.relegatedFromLba.map((t) => t.id),
    ...movements.relegatedFromA2.map((t) => t.id),
    ...movements.relegatedFromB.map((t) => t.id),
  ]);

  return {
    career,
    options,
    finishedSeasonLabel,
    nextSeasonYear: career.seasonYear + 1,
    userTeam,
    userLeagueId,
    movements,
    promotedIds,
    relegatedIds,
  };
}

export function createSeasonDepartures(): SeasonDepartures {
  return {
    freeAgents: [],
    retired: [],
    releasedUserPlayers: [],
    releasedByTeam: new Map(),
    userOptionEvents: [],
    userPaidClausesCash: 0,
  };
}

export function shortPlayerName(player: Pick<Player, 'firstName' | 'lastName'>): string {
  return `${player.firstName[0]}. ${player.lastName}`;
}
