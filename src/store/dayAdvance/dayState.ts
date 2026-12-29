import { getUserLeagueTotalRounds } from '../../engine/competitionsEngine';
import { addDays, getRoundDate } from '../../engine/calendarUtils';
import { applyCoachedMorale } from '../../engine/liveMatch/userMatchEffects';
import { createInitialNationalCups, syncLegacyCoppaItalia } from '../../engine/nationalCupEngine';
import { autoFixRosterLineup, validateRoster6Plus6 } from '../../engine/ratings';
import {
  CareerSave,
  FastSimAlert,
  FastSimMatchSummary,
  FiringOfferContext,
  InboxMessage,
  LeagueId,
  MatchState,
  NewsItem,
  Team,
} from '../../types';
import { stepScoutingAssignments } from '../../engine/dailyProgression';

/**
 * Stato di lavoro di una singola giornata: parte dalla carriera salvata (`career`, mai modificata)
 * e viene aggiornato da una fase dopo l'altra. Alla fine diventa la carriera del giorno dopo.
 */
export interface DayState {
  readonly career: CareerSave;
  readonly currentDate: string;
  readonly nextDate: string;
  readonly isObserver: boolean;
  readonly isFastSim: boolean;
  readonly ignoreAlerts: boolean;
  readonly userLeagueId: LeagueId;
  readonly totalRounds: number;
  /** Già infortunati prima di oggi: per loro non serve un nuovo avviso */
  readonly injuredBefore: ReadonlySet<string>;
  readonly scouting: ReturnType<typeof stepScoutingAssignments>;

  teams: Team[];
  freeAgents: CareerSave['freeAgents'];
  schedule: CareerSave['schedule'];
  playoffs: CareerSave['playoffs'];
  lbaPlayout: CareerSave['lbaPlayout'];
  round: number;
  phase: CareerSave['phase'];
  championTeamId: CareerSave['championTeamId'];
  nationalCups: NonNullable<CareerSave['nationalCups']>;
  coppaItalia: CareerSave['coppaItalia'];
  euroLeagues: CareerSave['euroLeagues'];
  youthLeague: CareerSave['youthLeague'];

  /** Cambia se l'allenatore viene esonerato */
  userTeamId: string;
  boardConfidence: number;
  boardObjective: CareerSave['boardObjective'];
  managerProfile: CareerSave['managerProfile'];
  firingContext?: FiringOfferContext;

  incomingOffers: CareerSave['incomingOffers'];
  tradeProposals: NonNullable<CareerSave['incomingTradeProposals']>;
  handledDeadlineYear: CareerSave['tradeDeadlineHandledSeasonYear'];
  lastDilemmaRound: number;
  news: NewsItem[];
  /** Solo i messaggi nuovi di oggi */
  messages: InboxMessage[];

  // Cosa è successo oggi al club dell'utente
  userMatch?: FastSimMatchSummary;
  regularWon: boolean | null;
  playoffWon: boolean | null;
  cupOutcomes: boolean[];
  wonCupMatch: boolean;
  wonCupTrophy: boolean;
  starterBuyoutOffer: boolean;
  tradeDeadlineToday: boolean;
}

export function getCareerDate(career: CareerSave): string {
  return career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound);
}

export function createDayState(career: CareerSave, isFastSim: boolean): DayState {
  const currentDate = getCareerDate(career);
  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const nationalCups = career.nationalCups ?? createInitialNationalCups(career.seasonYear);
  return {
    career,
    currentDate,
    nextDate: addDays(currentDate, 1),
    isObserver: Boolean(career.observerMode),
    isFastSim,
    ignoreAlerts: Boolean(career.ignoreFastSimAlerts),
    userLeagueId: userTeam?.leagueId ?? 'ITA_LBA',
    totalRounds: getUserLeagueTotalRounds(career.teams, career.userTeamId),
    injuredBefore: new Set(
      (userTeam?.roster ?? []).filter((p) => p.injuryWeeks > 0).map((p) => p.id)
    ),
    scouting: stepScoutingAssignments({
      activeScouting: career.activeScouting,
      competitionScouting: career.competitionScouting ?? [],
      scoutAttributeSearches: career.scoutAttributeSearches ?? [],
      scoutedPlayerIds: career.scoutedPlayerIds,
      teams: career.teams,
      freeAgents: career.freeAgents,
      userTeamId: career.userTeamId,
      days: 1,
    }),

    teams: career.teams,
    freeAgents: career.freeAgents,
    schedule: career.schedule,
    playoffs: career.playoffs,
    lbaPlayout: career.lbaPlayout,
    round: career.currentRound,
    phase: career.phase,
    championTeamId: career.championTeamId,
    nationalCups,
    coppaItalia: syncLegacyCoppaItalia(nationalCups, career.seasonYear),
    euroLeagues: career.euroLeagues,
    youthLeague: career.youthLeague,

    userTeamId: career.userTeamId,
    boardConfidence: career.boardConfidence ?? 75,
    boardObjective: career.boardObjective,
    managerProfile: career.managerProfile,

    incomingOffers: [...career.incomingOffers],
    tradeProposals: career.incomingTradeProposals ?? [],
    handledDeadlineYear: career.tradeDeadlineHandledSeasonYear,
    lastDilemmaRound: career.lastDilemmaRound ?? 0,
    news: [...career.news],
    messages: [],

    regularWon: null,
    playoffWon: null,
    cupOutcomes: [],
    wonCupMatch: false,
    wonCupTrophy: false,
    starterBuyoutOffer: false,
    tradeDeadlineToday: false,
  };
}

/** Le notizie nuove vanno in testa; se ne conservano 40. */
export function prependNews(day: DayState, items: NewsItem[]): void {
  if (items.length > 0) day.news = [...items, ...day.news].slice(0, 40);
}

export function findUserTeam(day: DayState): Team | undefined {
  return day.teams.find((t) => t.id === day.userTeamId);
}

export function updateUserTeam(day: DayState, update: (team: Team) => Team): void {
  day.teams = day.teams.map((t) => (t.id === day.userTeamId ? update(t) : t));
}

/** Morale e intesa dopo una partita, con spogliatoio, reputazione e albero abilità del coach. */
export function applyMoraleAfterMatch(day: DayState, match: MatchState): void {
  day.teams = applyCoachedMorale(day.teams, match, day.userTeamId, day.career.managerProfile);
}

/**
 * Controlla il roster dell'utente con le regole del campionato. In simulazione veloce senza avvisi
 * prova prima a sistemarlo da solo. Restituisce l'avviso che blocca la giornata, se serve.
 */
export function checkUserRoster(
  day: DayState,
  describe: (ruleLabel: string) => { title: string; advice: string }
): FastSimAlert | undefined {
  if (day.isObserver) return undefined;
  const validate = () => {
    const team = findUserTeam(day);
    return team && validateRoster6Plus6(team.roster, team.leagueId, team.lbaRosterFormat);
  };
  let validation = validate();
  if (validation && !validation.valid && day.isFastSim && day.ignoreAlerts) {
    updateUserTeam(day, (t) => ({
      ...t,
      roster: autoFixRosterLineup(t.roster, t.leagueId, t.lbaRosterFormat ?? '6+6'),
    }));
    validation = validate();
  }
  if (!validation || validation.valid) return undefined;
  const { title, advice } = describe(validation.ruleLabel);
  return {
    reason: 'rule_6_6',
    title,
    message: `${validation.errors[0]} ${advice}`,
    date: day.currentDate,
  };
}
