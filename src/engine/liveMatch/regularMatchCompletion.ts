import { CareerSave, InboxMessage, MatchState, NewsItem, Team } from '../../types';
import { addDays, daysBetween, getRoundDate } from '../calendarUtils';
import { evaluateUserConfidenceAndFiring } from '../careerEvents';
import { applyWeeklyTrainingAndRecovery, updateMoraleAndChemistryAfterMatch } from '../clubEngine';
import { recordMatchResultInCoachHistory } from '../coachHistoryEngine';
import { getUserLeagueTotalRounds, simulateEuroMatchesForDate } from '../competitionsEngine';
import { runCpuInSeasonMarket } from '../cpuMarketEngine';
import {
  buildScoutingInboxMessages,
  creditUserHomeMatchdayRevenue,
  maybeCreateMatchdayDilemma,
  stepScoutingAssignments,
} from '../dailyProgression';
import { awardManagerExperience } from '../managerEngine';
import { COACH_XP_SOURCES, computeCoachTreeBonuses } from '../managerSkillTree';
import { simulateFullMatch } from '../matchSimulator';
import { initializeNationalCupsIfReady, syncLegacyCoppaItalia } from '../nationalCupEngine';
import { getDetailLeagueId } from '../saveCompaction';
import { applyMatchStatsToTeams, generateRoundNews } from '../seasonEngine';
import {
  closeRegularSeason,
  createIncomingOfferNews,
  getGamesDueForRound,
  markGamePlayed,
  openAbaSecondStage,
} from '../seasonRoundEngine';
import { advanceDailyIndividualTrainingPrograms } from '../trainingProgramEngine';
import { generateIncomingTransferOffer } from '../transferEvaluationEngine';
import {
  applyCoachedMorale,
  CompletedMatch,
  didTeamWin,
  getCoachProfile,
  getEuroCompetitionName,
  involvesTeam,
  recordClubHistory,
  recordEuroResult,
  recordPlayUsage,
  syncPersonalPlaybook,
} from './userMatchEffects';

/** Stato di lavoro della giornata: ogni fase legge ciò che ha lasciato la precedente. */
interface RoundState {
  readonly career: CareerSave;
  readonly match: MatchState;
  readonly round: number;
  readonly totalRounds: number;
  readonly currentDate: string;
  teams: Team[];
  schedule: CareerSave['schedule'];
  freeAgents: CareerSave['freeAgents'];
  nextRound: number;
  phase: CareerSave['phase'];
  playoffs: CareerSave['playoffs'];
  lbaPlayout: CareerSave['lbaPlayout'];
  euroLeagues: CareerSave['euroLeagues'];
  incomingOffers: CareerSave['incomingOffers'];
  /** Solo le notizie nuove, le più recenti in testa */
  news: NewsItem[];
}

/** Statistiche della partita live, altre gare del turno, morale e allenamento settimanale. */
function playRound(state: RoundState): void {
  const { career, match, round } = state;
  const { userTeamId, managerProfile } = career;
  state.teams = recordPlayUsage(applyMatchStatsToTeams(state.teams, match), userTeamId, match);

  const lineups = new Map(state.teams.map((t) => [t.id, t]));
  const results = new Map([[match.gameId, match]]);
  for (const g of getGamesDueForRound(career.schedule, round, state.totalRounds)) {
    if (g.id === match.gameId) continue;
    const home = lineups.get(g.homeTeamId)!;
    const away = lineups.get(g.awayTeamId)!;
    const result = simulateFullMatch(g.id, g.round, home, away, false);
    results.set(g.id, result);
    state.teams = updateMoraleAndChemistryAfterMatch(
      applyMatchStatsToTeams(state.teams, result),
      result
    );
  }
  const training = applyWeeklyTrainingAndRecovery(
    applyCoachedMorale(state.teams, match, userTeamId, managerProfile),
    round,
    userTeamId,
    managerProfile?.attributes.youthDev ?? 10
  );
  state.teams = training.teams;

  const detailLeagueId = getDetailLeagueId(career.teams, userTeamId, career.observerMode);
  state.schedule = career.schedule.map((g) => {
    const result = results.get(g.id);
    return result ? markGamePlayed(g, result, detailLeagueId) : g;
  });
  const abaStage = openAbaSecondStage(state.teams, state.schedule, round);
  state.schedule = abaStage.schedule;
  state.news = [
    ...abaStage.news,
    ...training.news,
    ...generateRoundNews(
      round,
      state.teams,
      state.schedule.filter((g) => g.round === round)
    ),
  ];
}

/** Partite europee in programma oggi. Restituisce quelle dell'utente. */
function playEuropeanGames(state: RoundState): MatchState[] {
  const { career, currentDate } = state;
  if (!state.euroLeagues) return [];
  const step = simulateEuroMatchesForDate(
    state.euroLeagues,
    state.teams,
    currentDate,
    career.seasonYear
  );
  state.euroLeagues = step.euroLeagues;
  state.teams = step.teams;
  state.news.unshift(...step.news);
  return step.matchStates.filter((m) => involvesTeam(m, career.userTeamId));
}

/** Tabelloni di coppa e, dopo l'ultima giornata, playoff. */
function openNewCompetitions(state: RoundState) {
  const { career, round, totalRounds } = state;
  const cups = initializeNationalCupsIfReady({
    nationalCups: career.nationalCups,
    teams: state.teams,
    schedule: state.schedule,
    currentDate: state.currentDate,
    seasonYear: career.seasonYear,
    userTeamId: career.userTeamId,
    observerMode: career.observerMode,
  });
  state.news.unshift(...cups.news);

  if (round >= totalRounds) {
    state.nextRound = totalRounds + 1;
    const closing = closeRegularSeason({
      teams: state.teams,
      schedule: state.schedule,
      leagueId: state.teams.find((t) => t.id === career.userTeamId)?.leagueId ?? 'ITA_LBA',
      nextRound: state.nextRound,
    });
    state.teams = closing.teams;
    state.schedule = closing.schedule;
    state.phase = 'playoffs';
    state.playoffs = closing.playoffs;
    state.lbaPlayout = closing.lbaPlayout;
    state.news.unshift(closing.news);
  }
  return cups;
}

function runCpuMarket(state: RoundState): void {
  const { career, round } = state;
  const market = runCpuInSeasonMarket(state.teams, state.freeAgents, career.userTeamId, round);
  state.teams = market.teams;
  state.freeAgents = market.freeAgents;
  state.news.unshift(...market.news);
}

function receiveTransferOffer(state: RoundState): void {
  const userTeam = state.teams.find((t) => t.id === state.career.userTeamId)!;
  const offer = generateIncomingTransferOffer(
    state.teams,
    userTeam,
    state.round,
    state.incomingOffers
  );
  if (!offer) return;
  state.incomingOffers = [offer, ...state.incomingOffers].slice(0, 10);
  state.news.unshift(createIncomingOfferNews(offer, state.nextRound));
}

/** Allenamenti individuali di tutti i giorni fino alla prossima giornata. */
function trainUntilNextRound(state: RoundState, elapsedDays: number): InboxMessage[] {
  const { managerProfile, userTeamId } = state.career;
  const { drillEffectivenessPct } = computeCoachTreeBonuses(managerProfile);
  const messages: InboxMessage[] = [];
  for (let d = 1; d <= elapsedDays; d++) {
    const step = advanceDailyIndividualTrainingPrograms({
      teams: state.teams,
      userTeamId,
      currentDate: addDays(state.currentDate, d),
      round: state.nextRound,
      managerYouthDev: managerProfile?.attributes.youthDev ?? 10,
      drillEffectivenessPct,
    });
    state.teams = step.teams;
    state.news.unshift(...step.news);
    messages.push(...step.messages);
  }
  return messages;
}

/** Esperienza dell'allenatore e risultati nel suo storico, Europa compresa. */
function rewardCoach(state: RoundState, userWon: boolean, euroMatches: MatchState[]) {
  const { career, match } = state;
  const { userTeamId, seasonYear } = career;
  const club = state.teams.find((t) => t.id === userTeamId);
  const awayBonus = match.home.teamId !== userTeamId ? COACH_XP_SOURCES.awayWinBonus : 0;
  let profile = recordMatchResultInCoachHistory(
    awardManagerExperience({
      profile: syncPersonalPlaybook(getCoachProfile(career), club),
      xpGain: userWon ? COACH_XP_SOURCES.regularWin + awayBonus : 10,
      wonGame: userWon,
      lostGame: !userWon,
    }).profile,
    club,
    seasonYear,
    userWon,
    'regular'
  );
  for (const m of euroMatches) {
    const won = didTeamWin(m, userTeamId);
    profile = recordEuroResult(profile, club, seasonYear, won, getEuroCompetitionName(club));
  }
  return profile;
}

/**
 * Chiude la giornata di regular season dopo la partita live e salta alla data della prossima.
 * L'ordine delle fasi conta: consumano numeri casuali (`liveMatchMarketSnapshot.test.ts`).
 */
export function completeRegularMatch(career: CareerSave, match: MatchState): CompletedMatch {
  const { userTeamId, seasonYear } = career;
  const { round } = match;
  const totalRounds = getUserLeagueTotalRounds(career.teams, userTeamId);
  const state: RoundState = {
    career,
    match,
    round,
    totalRounds,
    currentDate: career.currentDate ?? getRoundDate(seasonYear, round, totalRounds),
    teams: career.teams,
    schedule: career.schedule,
    freeAgents: career.freeAgents,
    nextRound: round + 1,
    phase: career.phase,
    playoffs: career.playoffs,
    lbaPlayout: career.lbaPlayout,
    euroLeagues: career.euroLeagues,
    incomingOffers: career.incomingOffers,
    news: [],
  };

  playRound(state);
  const euroMatches = playEuropeanGames(state);
  const cups = openNewCompetitions(state);
  runCpuMarket(state);

  // Giorni fino alla prossima giornata: osservatori, offerte e allenamenti
  const { currentDate, nextRound } = state;
  const targetDate = getRoundDate(seasonYear, nextRound, totalRounds);
  const nextDate = targetDate > currentDate ? targetDate : addDays(currentDate, 1);
  const elapsedDays = Math.max(1, daysBetween(currentDate, nextDate));
  const scouting = stepScoutingAssignments({
    activeScouting: career.activeScouting,
    competitionScouting: career.competitionScouting ?? [],
    scoutAttributeSearches: career.scoutAttributeSearches ?? [],
    scoutedPlayerIds: career.scoutedPlayerIds,
    teams: state.teams,
    freeAgents: state.freeAgents,
    userTeamId,
    days: elapsedDays,
    clearAllIndividual: true,
  });
  state.teams = recordClubHistory(state.teams, userTeamId, match, currentDate);
  receiveTransferOffer(state);
  const trainingMessages = trainUntilNextRound(state, elapsedDays);
  if (match.home.teamId === userTeamId) {
    state.teams = creditUserHomeMatchdayRevenue({
      teams: state.teams,
      schedule: state.schedule,
      userTeamId,
      date: currentDate,
      seasonYear,
    });
  }

  // Dirigenza e spogliatoio
  const userWon = didTeamWin(match, userTeamId);
  const verdict = evaluateUserConfidenceAndFiring({
    career,
    teams: state.teams,
    schedule: state.schedule,
    userWonLastGame: userWon,
    dateStr: nextDate,
    round: nextRound,
  });
  if (verdict.firingNews) state.news.unshift(verdict.firingNews);

  const messages = [
    ...buildScoutingInboxMessages({
      individualUnlockedIds: [],
      compUnlockedIds: scouting.compUnlockedIds,
      completedAttributeReports: scouting.completedAttributeReports,
      teams: state.teams,
      freeAgents: state.freeAgents,
      date: nextDate,
      round: nextRound,
    }),
    ...trainingMessages,
    ...(career.messages ?? []),
  ];
  let lastDilemmaRound = career.lastDilemmaRound ?? 0;
  if (!verdict.fired) {
    const dilemma = maybeCreateMatchdayDilemma({
      teams: state.teams,
      schedule: state.schedule,
      userTeam: state.teams.find((t) => t.id === verdict.nextUserTeamId)!,
      round: nextRound,
      lastDilemmaRound,
      date: nextDate,
      boardConfidence: verdict.nextConfidence,
      boardObjective: verdict.nextBoardObjective,
      existingMessages: messages,
    });
    if (dilemma.dilemmaMessage) messages.unshift(dilemma.dilemmaMessage);
    lastDilemmaRound = dilemma.nextLastDilemmaRound;
  }

  return {
    career: {
      ...career,
      userTeamId: verdict.nextUserTeamId,
      boardObjective: verdict.nextBoardObjective,
      boardConfidence: verdict.nextConfidence,
      managerProfile: rewardCoach(state, userWon, euroMatches),
      teams: state.teams,
      freeAgents: state.freeAgents,
      schedule: state.schedule,
      currentRound: nextRound,
      currentDate: nextDate,
      phase: state.phase,
      playoffs: state.playoffs,
      lbaPlayout: state.lbaPlayout,
      coppaItalia: syncLegacyCoppaItalia(cups.nationalCups, seasonYear),
      nationalCups: cups.nationalCups,
      euroLeagues: state.euroLeagues,
      scoutedPlayerIds: scouting.nextScouted,
      activeScouting: [],
      competitionScouting: scouting.nextCompetitionScouting,
      scoutAttributeSearches: scouting.nextAttributeSearches,
      lastDilemmaRound,
      incomingOffers: state.incomingOffers,
      news: [...state.news, ...career.news].slice(0, 40),
      messages: [
        ...(verdict.firingMessage ? [verdict.firingMessage] : []),
        ...cups.messages,
        ...messages,
      ].slice(0, 60),
    },
    activeTab: 'office',
    ...(verdict.fired && verdict.firingContext
      ? {
          firingContext: verdict.firingContext,
          toast: `Esonerato da ${verdict.oldClubName}! Scegli una nuova squadra da allenare.`,
        }
      : {}),
  };
}
