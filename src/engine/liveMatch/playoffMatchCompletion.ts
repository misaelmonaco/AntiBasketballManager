import { CareerSave, InboxMessage, MatchState, NewsItem, PlayoffSeries } from '../../types';
import { addDays, daysBetween, getRoundDate } from '../calendarUtils';
import { updateMoraleAndChemistryAfterMatch } from '../clubEngine';
import { recordMatchResultInCoachHistory } from '../coachHistoryEngine';
import { getUserLeagueTotalRounds, simulateEuroMatchesForDate } from '../competitionsEngine';
import { creditUserHomeMatchdayRevenue } from '../dailyProgression';
import { awardManagerExperience } from '../managerEngine';
import { COACH_XP_SOURCES } from '../managerSkillTree';
import { simulateFullMatch } from '../matchSimulator';
import {
  applyMatchStatsToTeams,
  checkAndAdvancePlayoffs,
  getNextPlayoffGameTeams,
} from '../seasonEngine';
import { appendGameToSeries, computePostseasonStandings } from '../seasonRoundEngine';
import { advanceDailyIndividualTrainingPrograms } from '../trainingProgramEngine';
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

/** Chiude una gara di playoff o playout: gioca le altre serie e salta alla prossima gara. */
export function completePlayoffMatch(career: CareerSave, match: MatchState): CompletedMatch {
  const { userTeamId, seasonYear, managerProfile } = career;
  let teams = recordPlayUsage(applyMatchStatsToTeams(career.teams, match), userTeamId, match);
  const lineups = new Map(teams.map((t) => [t.id, t]));
  teams = recordClubHistory(
    teams,
    userTeamId,
    match,
    career.currentDate ?? getRoundDate(seasonYear, career.currentRound)
  );
  const standings = computePostseasonStandings(
    teams,
    career.schedule,
    teams.find((t) => t.id === userTeamId)?.leagueId ?? 'ITA_LBA'
  );
  teams = applyCoachedMorale(teams, match, userTeamId, managerProfile);

  // Una gara per ogni serie ancora aperta: quella dell'utente è la partita live
  const playSeriesGame = (series: PlayoffSeries): PlayoffSeries => {
    const gameId = `${series.id}_g${series.games.length + 1}`;
    if (series.id === match.playoffSeriesId) {
      return appendGameToSeries(series, match, gameId, career.currentDate);
    }
    if (series.winnerId) return series;
    const { homeTeamId, awayTeamId } = getNextPlayoffGameTeams(series);
    const result = simulateFullMatch(
      gameId,
      career.currentRound,
      lineups.get(homeTeamId)!,
      lineups.get(awayTeamId)!,
      true,
      series.id
    );
    teams = updateMoraleAndChemistryAfterMatch(applyMatchStatsToTeams(teams, result), result);
    return appendGameToSeries(series, result, gameId, career.currentDate);
  };
  const playedSeries = career.playoffs.map(playSeriesGame);
  const lbaPlayout = career.lbaPlayout && playSeriesGame(career.lbaPlayout);
  const { playoffs, championTeamId } = checkAndAdvancePlayoffs(playedSeries, standings);
  // La stagione finisce solo quando è deciso anche il playout
  const finished = Boolean(championTeamId) && (!lbaPlayout || Boolean(lbaPlayout.winnerId));

  const totalRounds = getUserLeagueTotalRounds(teams, userTeamId);
  const currentDate =
    career.currentDate ?? getRoundDate(seasonYear, career.currentRound, totalRounds);
  const nextRound = career.currentRound + 1;
  const targetDate = getRoundDate(seasonYear, nextRound, totalRounds);
  const nextDate = targetDate > currentDate ? targetDate : addDays(currentDate, 3);
  if (match.home.teamId === userTeamId) {
    teams = creditUserHomeMatchdayRevenue({
      teams,
      schedule: career.schedule,
      userTeamId,
      date: currentDate,
      seasonYear,
    });
  }

  // Giorni fino alla prossima gara: allenamenti e fasi finali europee
  let { euroLeagues } = career;
  const euroResults: boolean[] = [];
  const news: NewsItem[] = [];
  const messages: InboxMessage[] = [];
  const elapsedDays = Math.max(1, daysBetween(currentDate, nextDate));
  for (let d = 1; d <= elapsedDays; d++) {
    const date = addDays(currentDate, d);
    const training = advanceDailyIndividualTrainingPrograms({
      teams,
      userTeamId,
      currentDate: date,
      round: nextRound,
      managerYouthDev: managerProfile?.attributes.youthDev ?? 10,
    });
    teams = training.teams;
    if (euroLeagues) {
      const euroStep = simulateEuroMatchesForDate(euroLeagues, teams, date, seasonYear);
      euroLeagues = euroStep.euroLeagues;
      teams = euroStep.teams;
      news.unshift(...euroStep.news);
      for (const m of euroStep.matchStates) {
        if (involvesTeam(m, userTeamId)) euroResults.push(didTeamWin(m, userTeamId));
      }
    }
    news.push(...training.news);
    messages.push(...training.messages);
  }

  const club = teams.find((t) => t.id === userTeamId);
  const userWon = didTeamWin(match, userTeamId);
  const wonTitle = championTeamId === userTeamId;
  let profile = recordMatchResultInCoachHistory(
    awardManagerExperience({
      profile: syncPersonalPlaybook(getCoachProfile(career), club),
      xpGain:
        (userWon ? COACH_XP_SOURCES.playoffWin : 14) +
        (wonTitle ? COACH_XP_SOURCES.leagueTrophy : 0),
      wonGame: userWon,
      lostGame: !userWon,
      wonTrophy: wonTitle,
    }).profile,
    club,
    seasonYear,
    userWon,
    'playoff'
  );
  for (const won of euroResults) {
    profile = recordEuroResult(profile, club, seasonYear, won, getEuroCompetitionName(club));
  }

  return {
    career: {
      ...career,
      managerProfile: profile,
      teams,
      playoffs,
      lbaPlayout,
      euroLeagues,
      phase: finished ? 'finished' : 'playoffs',
      championTeamId,
      currentRound: nextRound,
      currentDate: nextDate,
      news: [...news, ...career.news].slice(0, 40),
      messages: [...messages, ...(career.messages ?? [])].slice(0, 60),
    },
    activeTab: 'playoffs_hub',
  };
}
