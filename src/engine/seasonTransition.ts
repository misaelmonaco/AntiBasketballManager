import {
  generateNcaaFreeAgents,
  generateSchedule,
} from '../data/generator';
import { trackCareerNames } from '../data/playerNames';
import { getLeagueConfig } from '../data/teams';
import { CareerSave, LeagueId } from '../types';
import { getNationalCupWeekDates, getOffseasonStartDate } from './calendarUtils';
import { createInitialEuroCompetitions } from './competitionsEngine';
import {
  generateEndOfSeasonUnhappyOffers,
  getLeagueRegulationNotice,
  runCpuSummerMarket,
} from './cpuMarketEngine';
import { recordTransfers } from './transferLogEngine';
import { trimFreeAgentPool } from './freeAgentPoolEngine';
import { getTeamBoardObjective, selectCrossLeagueJobSuitors } from './managerEngine';
import { createNewSeasonBoardMessage, createSeasonTransitionMessages } from './messagesEngine';
import { createInitialNationalCups, syncLegacyCoppaItalia } from './nationalCupEngine';
import { closeCoachSeason } from './offseason/coachSeasonClose';
import { assignEuropeanSpots } from './offseason/europeanSpots';
import { collectLoanReturns } from './offseason/loanReturns';
import {
  buildClubNotes,
  createClauseSummaryMessages,
  createJobOfferMessages,
} from './offseason/offseasonMessages';
import {
  createEuroRecapNews,
  createNcaaNews,
  createNewSeasonNews,
  createRegulationNews,
  createRetirementNews,
} from './offseason/offseasonNews';
import { buildSeasonAwards } from './offseason/seasonAwards';
import {
  createSeasonContext,
  createSeasonDepartures,
  SeasonTransitionOptions,
} from './offseason/seasonContext';
import { SeasonMovementSummary } from './offseason/seasonMovements';
import { computeSeasonResults } from './offseason/seasonResults';
import { buildFreeAgentPool, spawnRegens } from './offseason/summerPlayerPool';
import { transitionTeam } from './offseason/teamTransition';
import { buildOffseasonProgressionReportMessage } from './playerProgressionEngine';
import { initYouthLeague, resetYouthStatsForNewSeason } from './youthLeagueEngine';

export { computeSeasonMovements } from './offseason/seasonMovements';

/**
 * Passaggio alla stagione successiva. Ogni fase sta in `offseason/`:
 * 1. chiusura: movimenti fra categorie, classifiche, coppe e premi
 * 2. club: contratti, ritiri, crescita, conti e vivai
 * 3. mercato estivo: eredi dei ritirati, svincolati, acquisti dei club CPU
 * 4. stagione nuova: calendario, coppe, albo d'oro, storico allenatore, notizie e posta
 *
 * L'ordine conta: le fasi consumano numeri casuali e `behaviourSnapshot.test.ts` lo verifica.
 */
export function advanceCareerToNextSeason(
  career: CareerSave,
  options?: SeasonTransitionOptions
): {
  nextCareer: CareerSave;
  movements: SeasonMovementSummary;
  releasedUserPlayers: string[];
} {
  trackCareerNames(career);

  // 1. Chiusura della stagione finita
  const ctx = createSeasonContext(career, options);
  const { movements, promotedIds, relegatedIds, nextSeasonYear, userTeam, userLeagueId } = ctx;
  const userPromoted = promotedIds.has(career.userTeamId);
  const userRelegated = relegatedIds.has(career.userTeamId);
  const loanReturns = collectLoanReturns(ctx);
  const results = computeSeasonResults(ctx);

  // 2. Passaggio dei club
  const departures = createSeasonDepartures();
  const agedTeams = career.teams.map((team) =>
    transitionTeam(ctx, results, loanReturns, departures, team)
  );

  // 3. Mercato estivo
  const ncaaGraduates = generateNcaaFreeAgents(nextSeasonYear);
  const regens = spawnRegens(ctx, agedTeams, departures.retired);
  const summerMarket = runCpuSummerMarket({
    teams: regens.teams,
    freeAgents: buildFreeAgentPool(ctx, {
      ncaaGraduates,
      regens: regens.freeAgents,
      released: departures.freeAgents,
    }),
    userTeamId: career.userTeamId,
    promotedIds,
    relegatedIds,
    seasonYear: nextSeasonYear,
    releasedByTeam: departures.releasedByTeam,
  });
  const freeAgents = trimFreeAgentPool(
    summerMarket.freeAgents,
    new Set([
      ...(career.shortlistPlayerIds ?? []),
      ...ncaaGraduates.map((p) => p.id),
      ...(userTeam?.roster ?? []).map((p) => p.id),
    ])
  );

  // 4. Stagione nuova
  const scheduleOwnerId = career.observerMode ? undefined : career.userTeamId;
  const schedule = generateSchedule(summerMarket.teams, scheduleOwnerId, false);
  const nextUserTeam =
    summerMarket.teams.find((t) => t.id === career.userTeamId) ?? summerMarket.teams[0];
  const nextUserLeagueId: LeagueId = nextUserTeam.leagueId ?? 'ITA_LBA';
  const nextLeagueCfg = getLeagueConfig(nextUserLeagueId);
  const startDate = getOffseasonStartDate(nextSeasonYear);
  const regulationNotice =
    userPromoted || userRelegated ? getLeagueRegulationNotice(nextUserLeagueId) : undefined;
  const unhappyOffers = generateEndOfSeasonUnhappyOffers({
    teams: summerMarket.teams,
    userTeam: nextUserTeam,
    multiYearPlayerIds: new Set(
      (userTeam?.roster ?? []).filter((p) => p.contractYears >= 2).map((p) => p.id)
    ),
    userRelegated,
    seasonYear: nextSeasonYear,
  });
  const transitionMessages = createSeasonTransitionMessages({
    team: nextUserTeam,
    seasonYear: nextSeasonYear,
    date: startDate,
    promoted: userPromoted,
    relegated: userRelegated,
    regulationNotice,
    endOfSeasonOffers: unhappyOffers.offers,
  });
  const progressionReport = buildOffseasonProgressionReportMessage({
    teamName: nextUserTeam.name,
    seasonYear: nextSeasonYear,
    date: startDate,
    roster: nextUserTeam.roster,
  });
  const { awards, userLeagueStandings } = buildSeasonAwards(ctx, results);
  const suitors = selectCrossLeagueJobSuitors({
    teams: summerMarket.teams,
    userTeamId: career.userTeamId,
    currentLeagueId: userLeagueId,
    boardConfidence: career.boardConfidence ?? 75,
    profile: career.managerProfile,
  });

  const teams = resetYouthStatsForNewSeason(assignEuropeanSpots(ctx, results, summerMarket.teams));
  const boardObjective = getTeamBoardObjective(nextUserTeam.prestige);
  const boardMessage = createNewSeasonBoardMessage({
    team: nextUserTeam,
    managerName: career.managerName,
    boardObjective,
    leagueName: nextLeagueCfg.name,
    seasonYear: nextSeasonYear,
    date: startDate,
    promoted: userPromoted,
    relegated: userRelegated,
    clubNotes: buildClubNotes(
      ctx,
      nextUserTeam,
      teams.find((t) => t.id === career.userTeamId)?.euroCup
    ),
  });

  const nextCareer: CareerSave = {
    ...career,
    seasonYear: nextSeasonYear,
    currentRound: 1,
    currentDate: startDate,
    phase: 'offseason',
    championTeamId: undefined,
    regulationAlert: regulationNotice,
    teams,
    freeAgents,
    schedule,
    friendlies: [],
    playoffs: [],
    lbaPlayout: undefined,
    coppaItalia: syncLegacyCoppaItalia(createInitialNationalCups(nextSeasonYear), nextSeasonYear),
    nationalCups: createInitialNationalCups(nextSeasonYear),
    euroLeagues: createInitialEuroCompetitions(
      teams,
      nextSeasonYear,
      getNationalCupWeekDates(nextSeasonYear, nextLeagueCfg.totalRounds).cupWeekStart
    ),
    youthLeague: initYouthLeague(teams, nextUserLeagueId, nextSeasonYear, scheduleOwnerId),
    managerProfile: closeCoachSeason(ctx, results, userLeagueStandings, nextUserLeagueId),
    boardObjective,
    boardConfidence: Math.max(60, Math.min(88, career.boardConfidence ?? 75)),
    incomingOffers: career.observerMode ? [] : unhappyOffers.offers,
    incomingTradeProposals: [],
    tradeDeadlineHandledSeasonYear: undefined,
    pendingFreeAgentOffers: [],
    recentFreeAgentOutcomes: [],
    // Le mail della stagione vecchia spariscono e la prima è sempre quella della dirigenza
    messages: career.observerMode
      ? []
      : [
          boardMessage,
          ...transitionMessages,
          ...createJobOfferMessages(ctx, suitors, startDate),
          ...createClauseSummaryMessages(ctx, departures, startDate),
          ...(progressionReport ? [progressionReport] : []),
        ].slice(0, 60),
    awardsHistory: [...awards, ...(career.awardsHistory ?? [])],
    news: [
      ...createEuroRecapNews(ctx, results),
      ...createRegulationNews(ctx, nextUserLeagueId, regulationNotice),
      ...createRetirementNews(ctx, departures.retired),
      ...createNcaaNews(ctx, ncaaGraduates),
      ...unhappyOffers.news,
      ...summerMarket.news,
      createNewSeasonNews(ctx, startDate, departures.releasedUserPlayers),
      ...career.news,
    ].slice(0, 40),
  };

  return {
    nextCareer: recordTransfers(career, nextCareer, {
      summerBuyouts: summerMarket.buyoutFees,
      retiredIds: new Set(departures.retired.map((r) => r.player.id)),
    }),
    movements,
    releasedUserPlayers: departures.releasedUserPlayers,
  };
}
