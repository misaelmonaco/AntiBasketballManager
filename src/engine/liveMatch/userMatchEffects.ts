import { CareerSave, FiringOfferContext, ManagerProfile, MatchState, Team } from '../../types';
import { updateMoraleAndChemistryAfterMatch } from '../clubEngine';
import { updateClubHistoryAfterMatch } from '../clubHistoryEngine';
import { recordMatchResultInCoachHistory } from '../coachHistoryEngine';
import { awardManagerExperience, createDefaultManagerProfile } from '../managerEngine';
import { COACH_XP_SOURCES, computeCoachTreeBonuses } from '../managerSkillTree';

/** Cosa cambia dopo una partita giocata dal vivo dall'utente. */
export interface CompletedMatch {
  career: CareerSave;
  activeTab: 'calendar' | 'office' | 'playoffs_hub';
  toast?: string;
  firingContext?: FiringOfferContext;
  /** Le partite di coppa si salvano subito */
  saveNow?: boolean;
}

export function formatResult({ home, away }: MatchState): string {
  return `${home.shortName} ${home.score} - ${away.score} ${away.shortName}`;
}

export function didTeamWin(match: MatchState, teamId: string): boolean {
  return match.home.teamId === teamId
    ? match.home.score > match.away.score
    : match.away.score > match.home.score;
}

export function involvesTeam(match: MatchState, teamId: string): boolean {
  return match.home.teamId === teamId || match.away.teamId === teamId;
}

export function getCoachProfile(career: CareerSave): ManagerProfile {
  return career.managerProfile ?? createDefaultManagerProfile(career.managerName);
}

/** Morale e intesa dopo una partita, con spogliatoio, reputazione e albero abilità del coach. */
export function applyCoachedMorale(
  teams: Team[],
  match: MatchState,
  userTeamId: string,
  profile: ManagerProfile | undefined
): Team[] {
  const bonuses = computeCoachTreeBonuses(profile);
  return updateMoraleAndChemistryAfterMatch(
    teams,
    match,
    userTeamId,
    profile?.attributes.lockerRoom ?? 10,
    profile?.reputation ?? 60,
    bonuses.moraleLossReductionPct,
    bonuses.chemistryStabilityPct
  );
}

/** Somma alle statistiche degli schemi personali quelle raccolte nella partita. */
export function recordPlayUsage(teams: Team[], userTeamId: string, match: MatchState): Team[] {
  const side = match.home.teamId === userTeamId ? match.home : match.away;
  const usage = side.customPlayUsage;
  if (!usage || Object.keys(usage).length === 0) return teams;
  return teams.map((t) => {
    if (t.id !== userTeamId) return t;
    const customPlays = (t.tactics.customPlays ?? []).map((play) => {
      const delta = usage[play.id];
      if (!delta) return play;
      const prev = play.stats ?? { possessions: 0, scoringPossessions: 0, points: 0 };
      return {
        ...play,
        stats: {
          possessions: prev.possessions + delta.possessions,
          scoringPossessions: prev.scoringPossessions + delta.scoringPossessions,
          points: prev.points + delta.points,
        },
      };
    });
    return { ...t, tactics: { ...t.tactics, customPlays } };
  });
}

export function recordClubHistory(
  teams: Team[],
  userTeamId: string,
  match: MatchState,
  date: string
): Team[] {
  return teams.map((t) =>
    t.id === userTeamId ? updateClubHistoryAfterMatch(t, match, date) : t
  );
}

/** Una partita di coppa porta il calendario alla sua data, mai indietro. */
export function getDateAfterCupMatch(career: CareerSave, matchDate?: string): string | undefined {
  const today = career.currentDate ?? '';
  return matchDate && matchDate > today ? matchDate : today || matchDate;
}

export function getEuroCompetitionName(club: Team | undefined): string {
  return club?.euroCup === 'EL' ? 'EuroLega' : 'EuroCup';
}

/** Esperienza e storico dell'allenatore dopo una partita europea. */
export function recordEuroResult(
  profile: ManagerProfile | undefined,
  club: Team | undefined,
  seasonYear: number,
  won: boolean,
  competitionName: string
): ManagerProfile | undefined {
  const rewarded =
    profile &&
    awardManagerExperience({
      profile,
      xpGain: won ? COACH_XP_SOURCES.regularWin + 12 : 12,
      wonGame: won,
      lostGame: !won,
    }).profile;
  return recordMatchResultInCoachHistory(
    rewarded,
    club,
    seasonYear,
    won,
    'euro_cup',
    competitionName
  );
}

/** Gli schemi disegnati per la squadra restano anche nel quaderno personale dell'allenatore. */
export function syncPersonalPlaybook(
  profile: ManagerProfile,
  club: Team | undefined
): ManagerProfile {
  return {
    ...profile,
    personalPlaybook: club?.tactics.customPlays ?? profile.personalPlaybook,
  };
}
