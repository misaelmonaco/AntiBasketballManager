import { CareerSave, MatchState } from '../../types';
import { recordMatchResultInCoachHistory } from '../coachHistoryEngine';
import { commitUserEuroMatchResult } from '../competitionsEngine';
import { awardManagerExperience } from '../managerEngine';
import { COACH_XP_SOURCES } from '../managerSkillTree';
import {
  commitUserNationalCupMatchResult,
  createInitialNationalCups,
  syncLegacyCoppaItalia,
} from '../nationalCupEngine';
import {
  applyCoachedMorale,
  CompletedMatch,
  didTeamWin,
  formatResult,
  getCoachProfile,
  getDateAfterCupMatch,
  recordClubHistory,
  recordEuroResult,
  recordPlayUsage,
} from './userMatchEffects';

export function completeNationalCupMatch(
  career: CareerSave,
  match: MatchState,
  cupId: NonNullable<MatchState['nationalCupId']>,
  matchId: string
): CompletedMatch {
  const { userTeamId, seasonYear } = career;
  const committed = commitUserNationalCupMatchResult({
    nationalCups: career.nationalCups ?? createInitialNationalCups(seasonYear),
    teams: applyCoachedMorale(
      recordPlayUsage(career.teams, userTeamId, match),
      match,
      userTeamId,
      career.managerProfile
    ),
    cupId,
    matchId,
    liveMatch: match,
    userTeamId,
    seasonYear,
  });
  const { userWon, wonTrophy, cupName, nationalCups } = committed;
  const currentDate = getDateAfterCupMatch(career, committed.matchDate);
  const teams = recordClubHistory(committed.teams, userTeamId, match, currentDate ?? '');

  const { profile } = awardManagerExperience({
    profile: getCoachProfile(career),
    xpGain:
      (userWon ? COACH_XP_SOURCES.coppaItaliaWin : 15) +
      (wonTrophy ? COACH_XP_SOURCES.coppaItaliaTrophy : 0),
    wonGame: userWon,
    lostGame: !userWon,
    wonTrophy,
  });

  return {
    career: {
      ...career,
      managerProfile: recordMatchResultInCoachHistory(
        profile,
        teams.find((t) => t.id === userTeamId),
        seasonYear,
        userWon,
        'national_cup'
      ),
      teams,
      nationalCups,
      coppaItalia: syncLegacyCoppaItalia(nationalCups, seasonYear),
      currentDate,
      news: [...committed.news, ...career.news].slice(0, 40),
    },
    activeTab: 'office',
    toast: wonTrophy
      ? `CAMPIONI! ${cupName} conquistata: ${formatResult(match)}!`
      : `${cupName} (${match.nationalCupStage ?? ''}): ${formatResult(match)}`,
    saveNow: true,
  };
}

export function completeEuroMatch(
  career: CareerSave,
  match: MatchState,
  euroLeagues: NonNullable<CareerSave['euroLeagues']>,
  compId: NonNullable<MatchState['euroCupId']>,
  matchId: string
): CompletedMatch {
  const { userTeamId, seasonYear } = career;
  const committed = commitUserEuroMatchResult({
    euroLeagues,
    teams: applyCoachedMorale(
      recordPlayUsage(career.teams, userTeamId, match),
      match,
      userTeamId,
      career.managerProfile
    ),
    compId,
    matchId,
    liveMatch: match,
    seasonYear,
  });
  const currentDate = getDateAfterCupMatch(career, committed.matchDate);
  const teams = recordClubHistory(committed.teams, userTeamId, match, currentDate ?? '');

  return {
    career: {
      ...career,
      managerProfile: recordEuroResult(
        getCoachProfile(career),
        teams.find((t) => t.id === userTeamId),
        seasonYear,
        didTeamWin(match, userTeamId),
        compId === 'EL' ? 'EuroLega' : 'EuroCup'
      ),
      teams,
      euroLeagues: committed.euroLeagues,
      currentDate,
      news: [...committed.news, ...career.news].slice(0, 40),
    },
    activeTab: 'office',
    toast: `${compId === 'EL' ? 'EuroLega' : 'BKT EuroCup'} conclusa: ${formatResult(match)}`,
    saveNow: true,
  };
}
