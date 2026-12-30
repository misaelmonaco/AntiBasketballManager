import { computeAssistantTactics } from '../../engine/assistantCoachTactics';
import { applyWeeklyTrainingAndRecovery } from '../../engine/clubEngine';
import { updateClubHistoryAfterMatch } from '../../engine/clubHistoryEngine';
import { runCpuInSeasonMarket } from '../../engine/cpuMarketEngine';
import { simulateFullMatch } from '../../engine/matchSimulator';
import { initializeNationalCupsIfReady, syncLegacyCoppaItalia } from '../../engine/nationalCupEngine';
import { getDetailLeagueId } from '../../engine/saveCompaction';
import {
  applyMatchStatsToTeams,
  checkAndAdvancePlayoffs,
  generateRoundNews,
  getNextPlayoffGameTeams,
} from '../../engine/seasonEngine';
import {
  appendGameToSeries,
  closeRegularSeason,
  computePostseasonStandings,
  createIncomingOfferNews,
  getGamesDueForRound,
  markGamePlayed,
  openAbaSecondStage,
} from '../../engine/seasonRoundEngine';
import { generateIncomingTransferOffer } from '../../engine/transferEvaluationEngine';
import { MatchState, PlayoffSeries, Team } from '../../types';
import { creditUserHomeMatchdayRevenue } from '../../engine/dailyProgression';
import { didTeamWin } from '../../engine/liveMatch/userMatchEffects';
import {
  applyMoraleAfterMatch,
  DayState,
  findUserTeam,
  prependNews,
  updateUserTeam,
} from './dayState';

function findNextOpponent({ career, schedule, teams }: DayState, userTeam: Team): Team | undefined {
  let opponentId: string | undefined;
  if (career.phase === 'regular') {
    const game = schedule.find(
      (g) =>
        g.round === career.currentRound &&
        !g.played &&
        (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
    );
    opponentId = game?.homeTeamId === userTeam.id ? game.awayTeamId : game?.homeTeamId;
  } else if (career.phase === 'playoffs') {
    const series = career.playoffs.find(
      (s) =>
        !s.winnerId && (s.higherSeedId === userTeam.id || s.lowerSeedId === userTeam.id)
    );
    opponentId = series?.higherSeedId === userTeam.id ? series.lowerSeedId : series?.higherSeedId;
  }
  return teams.find((t) => t.id === opponentId);
}

/** Se l'utente ha delegato le tattiche, il vice prepara la partita sull'avversario di oggi. */
export function applyDelegatedTactics(day: DayState): void {
  const userTeam = findUserTeam(day);
  if (day.isObserver || !userTeam?.tactics.delegateToAssistant) return;
  const { tactics } = computeAssistantTactics(userTeam, findNextOpponent(day, userTeam));
  updateUserTeam(day, (t) => ({ ...t, tactics }));
}

/** Statistiche, morale, storico del club e incasso di una partita di campionato o playoff. */
function recordLeagueMatch(
  day: DayState,
  match: MatchState,
  home: Team,
  away: Team,
  roundLabel: string
): boolean | undefined {
  const { career, currentDate } = day;
  day.teams = applyMatchStatsToTeams(day.teams, match);
  applyMoraleAfterMatch(day, match);
  if (home.id !== career.userTeamId && away.id !== career.userTeamId) return undefined;

  const userIsHome = home.id === career.userTeamId;
  updateUserTeam(day, (t) => updateClubHistoryAfterMatch(t, match, currentDate));
  if (userIsHome) {
    day.teams = creditUserHomeMatchdayRevenue({
      teams: day.teams,
      schedule: day.schedule,
      userTeamId: career.userTeamId,
      date: currentDate,
      seasonYear: career.seasonYear,
    });
  }
  const userWon = didTeamWin(match, career.userTeamId);
  day.userMatch = {
    date: currentDate,
    roundLabel,
    homeName: home.shortName,
    awayName: away.shortName,
    homeScore: match.home.score,
    awayScore: match.away.score,
    userWon,
    userIsHome,
  };
  return userWon;
}

function playRoundGames(day: DayState, round: number): void {
  const teamMap = new Map(day.teams.map((t) => [t.id, t]));
  const results = new Map<string, MatchState>();
  for (const g of getGamesDueForRound(day.schedule, round, day.totalRounds)) {
    const home = teamMap.get(g.homeTeamId)!;
    const away = teamMap.get(g.awayTeamId)!;
    const match = simulateFullMatch(g.id, g.round, home, away, false);
    results.set(g.id, match);
    const userWon = recordLeagueMatch(day, match, home, away, `Giornata ${round}`);
    if (userWon !== undefined) day.regularWon = userWon;
  }

  const trainingOutcome = applyWeeklyTrainingAndRecovery(
    day.teams,
    round,
    day.career.userTeamId,
    day.career.managerProfile?.attributes.youthDev ?? 10
  );
  day.teams = trainingOutcome.teams;

  const detailLeagueId = getDetailLeagueId(
    day.career.teams,
    day.career.userTeamId,
    day.isObserver
  );
  day.schedule = day.schedule.map((g) => {
    const match = results.get(g.id);
    return match ? markGamePlayed(g, match, detailLeagueId) : g;
  });
  const abaStage = openAbaSecondStage(day.teams, day.schedule, round);
  day.schedule = abaStage.schedule;
  prependNews(day, [
    ...abaStage.news,
    ...trainingOutcome.news,
    ...generateRoundNews(
      round,
      day.teams,
      day.schedule.filter((g) => g.round === round)
    ),
  ]);
}

/** Forma i tabelloni delle Coppe Nazionali appena le classifiche lo permettono. */
export function openNationalCupsIfReady(day: DayState, currentDate: string): void {
  const opening = initializeNationalCupsIfReady({
    nationalCups: day.nationalCups,
    teams: day.teams,
    schedule: day.schedule,
    currentDate,
    seasonYear: day.career.seasonYear,
    userTeamId: day.userTeamId,
    observerMode: day.isObserver,
  });
  day.nationalCups = opening.nationalCups;
  day.coppaItalia = syncLegacyCoppaItalia(day.nationalCups, day.career.seasonYear);
  prependNews(day, opening.news);
  day.messages.push(...opening.messages);
}

/** Mercato dei club CPU e possibile offerta per un giocatore dell'utente. */
function runRoundMarket(day: DayState, round: number): void {
  const market = runCpuInSeasonMarket(day.teams, day.freeAgents, day.career.userTeamId, round);
  day.teams = market.teams;
  day.freeAgents = market.freeAgents;
  prependNews(day, market.news);

  const userTeam = findUserTeam(day);
  if (day.isObserver || !userTeam) return;
  const offer = generateIncomingTransferOffer(day.teams, userTeam, round, day.incomingOffers);
  if (!offer) return;
  day.incomingOffers = [offer, ...day.incomingOffers].slice(0, 10);
  if (userTeam.roster.find((p) => p.id === offer.playerId)?.rosterSlot === 'starter') {
    day.starterBuyoutOffer = true;
  }
  prependNews(day, [createIncomingOfferNews(offer, day.round)]);
}

/** Giornata di regular season; dopo l'ultima si aprono i playoff. */
export function playRegularRound(day: DayState): void {
  const round = day.career.currentRound;
  playRoundGames(day, round);
  openNationalCupsIfReady(day, day.currentDate);

  day.round = round + 1;
  if (round >= day.totalRounds) {
    day.round = day.totalRounds + 1;
    const closing = closeRegularSeason({
      teams: day.teams,
      schedule: day.schedule,
      leagueId: day.userLeagueId,
      nextRound: day.round,
    });
    day.teams = closing.teams;
    day.schedule = closing.schedule;
    day.phase = 'playoffs';
    day.playoffs = closing.playoffs;
    day.lbaPlayout = closing.lbaPlayout;
    prependNews(day, [closing.news]);
  }
  runRoundMarket(day, round);
}

/** Una gara per ogni serie ancora aperta, playout compreso. */
export function playPlayoffRound(day: DayState): void {
  const { career, currentDate } = day;
  const teamMap = new Map(day.teams.map((t) => [t.id, t]));
  const standings = computePostseasonStandings(day.teams, day.schedule, day.userLeagueId);

  const playSeriesGame = (series: PlayoffSeries): PlayoffSeries => {
    if (series.winnerId) return series;
    const { homeTeamId, awayTeamId } = getNextPlayoffGameTeams(series);
    const home = teamMap.get(homeTeamId)!;
    const away = teamMap.get(awayTeamId)!;
    const gameNumber = series.games.length + 1;
    const match = simulateFullMatch(
      `${series.id}_g${gameNumber}`,
      career.currentRound,
      home,
      away,
      true,
      series.id
    );
    const roundLabel =
      series.stage === 'Playout'
        ? `Playout G${gameNumber}`
        : series.stage === 'Play-In'
        ? 'Play-In'
        : `Playoff ${series.stage}${series.bestOf === 1 ? '' : ` G${gameNumber}`}`;
    const userWon = recordLeagueMatch(day, match, home, away, roundLabel);
    if (userWon !== undefined) day.playoffWon = userWon;
    return appendGameToSeries(series, match, match.gameId, currentDate);
  };

  const playoffs = day.playoffs.map(playSeriesGame);
  if (day.lbaPlayout) day.lbaPlayout = playSeriesGame(day.lbaPlayout);

  const bracket = checkAndAdvancePlayoffs(playoffs, standings);
  day.playoffs = bracket.playoffs;
  if (bracket.championTeamId) {
    day.championTeamId = bracket.championTeamId;
    // La stagione finisce solo quando è deciso anche il playout
    if (!day.lbaPlayout || day.lbaPlayout.winnerId) day.phase = 'finished';
  }
  day.round = career.currentRound + 1;
}
