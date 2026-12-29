import { LEAGUES } from '../data/teams';
import { CareerSave, LeagueId } from '../types';
import { advanceCareerToNextSeason } from './seasonTransition';

/** Riepilogo mostrato a fine stagione, riferito al campionato appena giocato dall'utente. */
export interface SeasonRecap {
  seasonLabel: string;
  nextSeasonLabel: string;
  leagueName: string;
  userLeagueId: LeagueId;
  championTeamName: string;
  mvpName: string;
  bestYoungName: string;
  sixthManName: string;
  coachOfTheYearName: string;
  releasedUserPlayers: string[];
  promoted: boolean;
  relegated: boolean;
}

export const formatSeasonLabel = (year: number) => `${year}/${String(year + 1).slice(-2)}`;

export function buildSeasonRecap(
  career: CareerSave,
  transition: ReturnType<typeof advanceCareerToNextSeason>
): SeasonRecap {
  const { nextCareer, movements, releasedUserPlayers } = transition;
  const { userTeamId } = career;
  const userLeagueId = career.teams.find((t) => t.id === userTeamId)?.leagueId ?? 'ITA_LBA';
  const seasonLabel = formatSeasonLabel(career.seasonYear);
  // L'albo d'oro ha un record per ogni campionato: serve quello dell'utente, non il primo (LBA)
  const award = nextCareer.awardsHistory?.find(
    (a) => a.leagueId === userLeagueId && a.seasonLabel === seasonLabel
  );
  const isUser = (t: { id: string }) => t.id === userTeamId;

  return {
    seasonLabel,
    nextSeasonLabel: formatSeasonLabel(nextCareer.seasonYear),
    leagueName: LEAGUES.find((l) => l.id === userLeagueId)?.name ?? userLeagueId,
    userLeagueId,
    championTeamName: award?.championTeamName ?? '-',
    mvpName: award?.mvpName ?? '-',
    bestYoungName: award?.bestYoungName ?? '-',
    sixthManName: award?.sixthManName ?? '-',
    coachOfTheYearName: award?.coachOfTheYearName ?? '-',
    releasedUserPlayers,
    promoted: [movements.promotedToLba, movements.promotedToA2, movements.promotedToB].some(
      (teams) => teams.some(isUser)
    ),
    relegated: [
      movements.relegatedFromLba,
      movements.relegatedFromA2,
      movements.relegatedFromB,
    ].some((teams) => teams.some(isUser)),
  };
}
