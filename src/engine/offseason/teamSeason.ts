import { getLeagueConfig } from '../../data/teams';
import { LbaRosterFormat, LeagueId, Team } from '../../types';
import { computeNextSeasonPrestige } from '../clubPrestigeEngine';
import { computeCoachTreeBonuses } from '../managerSkillTree';
import { resetPlayerForNewSeason, SeasonArchiveMeta } from './playerSeasonReset';
import { SeasonContext } from './seasonContext';
import { SeasonResults } from './seasonResults';

/** Tutto ciò che serve per portare un singolo club nella stagione nuova. */
export interface TeamSeason {
  ctx: SeasonContext;
  results: SeasonResults;
  team: Team;
  isUser: boolean;
  isPromoted: boolean;
  isRelegated: boolean;
  nextLeagueId: LeagueId;
  nextLbaFormat?: LbaRosterFormat;
  nextPrestige: number;
  archiveMeta: SeasonArchiveMeta;
  treeBonuses?: ReturnType<typeof computeCoachTreeBonuses>;
  /** Strutture e staff che influenzano la crescita dei giocatori */
  development: NonNullable<Parameters<typeof resetPlayerForNewSeason>[3]>;
}

export function createTeamSeason(
  ctx: SeasonContext,
  results: SeasonResults,
  team: Team
): TeamSeason {
  const { career, finishedSeasonLabel, movements, promotedIds, relegatedIds } = ctx;
  const nextLeagueId = movements.leagueChanges.get(team.id) ?? team.leagueId ?? 'ITA_LBA';
  const isPromoted = promotedIds.has(team.id);
  const isRelegated = relegatedIds.has(team.id);
  const isUser = team.id === career.userTeamId;
  const nextLbaFormat =
    nextLeagueId === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : undefined;
  const nextPrestige = computeNextSeasonPrestige({
    prestige: team.prestige,
    isPromoted,
    isRelegated,
    finalRank: results.finalRankByTeam.get(team.id)?.rank,
    totalTeams: results.finalRankByTeam.get(team.id)?.total,
    expectedRank: results.expectedRankByTeam.get(team.id),
    wonLeague: results.leagueChampionIds.has(team.id),
    nationalCupsWon: Object.values(results.nationalCups).filter(
      (cup) => cup?.winnerId === team.id
    ).length,
    wonEuroLeague: results.euro.EL.championTeamId === team.id,
    wonEuroCup: results.euro.EC.championTeamId === team.id,
  });
  const treeBonuses = isUser ? computeCoachTreeBonuses(career.managerProfile) : undefined;

  return {
    ctx,
    results,
    team,
    isUser,
    isPromoted,
    isRelegated,
    nextLeagueId,
    nextLbaFormat,
    nextPrestige,
    archiveMeta: {
      seasonLabel: finishedSeasonLabel,
      teamName: team.name,
      league: getLeagueConfig(team.leagueId).name,
    },
    treeBonuses,
    development: {
      trainingLevel: team.facilities?.trainingLevel ?? 2,
      medicalLevel: team.facilities?.medicalLevel ?? 2,
      fitnessRating: team.staff?.fitness_coach?.rating ?? 65,
      scoutRating: team.staff?.scout_director?.rating ?? 65,
      managerYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
      isUserTeam: isUser,
    },
  };
}
