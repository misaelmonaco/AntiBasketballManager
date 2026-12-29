import { getLeagueConfig } from '../../data/teams';
import { CareerSave, LeagueId, StandingRow } from '../../types';
import { finalizeSeasonInCoachHistory } from '../coachHistoryEngine';
import { awardManagerExperience, getTeamBoardObjective, isBoardObjectiveMet } from '../managerEngine';
import { COACH_XP_SOURCES } from '../managerSkillTree';
import { SeasonContext } from './seasonContext';
import { SeasonResults } from './seasonResults';

function listUserTrophies(
  { career, userLeagueId }: SeasonContext,
  { nationalCups, euro, userWonLeague }: SeasonResults
): string[] {
  const trophies: string[] = [];
  if (userWonLeague) trophies.push(`Campione ${getLeagueConfig(userLeagueId).name}`);
  for (const cup of Object.values(nationalCups)) {
    if (cup?.winnerId === career.userTeamId) trophies.push(cup.name);
  }
  if (euro.EL.championTeamId === career.userTeamId) trophies.push('EuroLega');
  if (euro.EC.championTeamId === career.userTeamId) trophies.push('EuroCup');
  return trophies;
}

/** Esperienza per l'obiettivo della dirigenza e chiusura della stagione nello storico allenatore. */
export function closeCoachSeason(
  ctx: SeasonContext,
  results: SeasonResults,
  userLeagueStandings: StandingRow[],
  nextUserLeagueId: LeagueId
): CareerSave['managerProfile'] {
  const { career, userTeam, promotedIds, relegatedIds, nextSeasonYear } = ctx;
  const finalRank = userLeagueStandings.findIndex((s) => s.teamId === career.userTeamId) + 1;
  const objective = career.boardObjective ?? getTeamBoardObjective(userTeam?.prestige ?? 72);
  const profile =
    career.managerProfile && isBoardObjectiveMet(objective, finalRank, results.userWonLeague)
      ? awardManagerExperience({
          profile: career.managerProfile,
          xpGain: COACH_XP_SOURCES.boardObjectiveMet,
        }).profile
      : career.managerProfile;
  if (career.observerMode) return profile;

  return finalizeSeasonInCoachHistory({
    profile,
    team: userTeam,
    nextTeamLeagueId: nextUserLeagueId,
    finishedSeasonYear: career.seasonYear,
    nextSeasonYear,
    finalRank: finalRank > 0 ? finalRank : undefined,
    trophies: listUserTrophies(ctx, results),
    promoted: promotedIds.has(career.userTeamId),
    relegated: relegatedIds.has(career.userTeamId),
  });
}
