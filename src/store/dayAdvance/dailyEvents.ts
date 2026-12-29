import { getTradeDeadlineDate, leagueUsesTradeDeadline } from '../../engine/calendarUtils';
import { updateClubHistoryAfterMatch } from '../../engine/clubHistoryEngine';
import { recordMatchResultInCoachHistory } from '../../engine/coachHistoryEngine';
import { simulateEuroMatchesForDate } from '../../engine/competitionsEngine';
import { awardManagerExperience, createDefaultManagerProfile } from '../../engine/managerEngine';
import { COACH_XP_SOURCES, computeCoachTreeBonuses } from '../../engine/managerSkillTree';
import {
  createIncomingOfferMessage,
  createInjuryAlertMessage,
  createPlayerUnhappyMessage,
} from '../../engine/messagesEngine';
import {
  simulateNationalCupMatchesForDate,
  syncLegacyCoppaItalia,
} from '../../engine/nationalCupEngine';
import { runTradeDeadlineDayEvent } from '../../engine/tradeDeadlineEngine';
import { advanceDailyIndividualTrainingPrograms } from '../../engine/trainingProgramEngine';
import { simulateYouthLeagueRound } from '../../engine/youthLeagueEngine';
import { buildScoutingInboxMessages, maybeCreateMatchdayDilemma } from '../../engine/dailyProgression';
import { evaluateUserConfidenceAndFiring } from '../../engine/careerEvents';
import { didTeamWin } from '../../engine/liveMatch/userMatchEffects';
import {
  applyMoraleAfterMatch,
  DayState,
  findUserTeam,
  prependNews,
  updateUserTeam,
} from './dayState';
import { openNationalCupsIfReady } from './matchday';

/** Fiducia della dirigenza dopo la partita di campionato, con possibile esonero. */
export function evaluateBoard(day: DayState): void {
  if (!day.userMatch || day.career.phase !== 'regular') return;
  const verdict = evaluateUserConfidenceAndFiring({
    career: day.career,
    teams: day.teams,
    schedule: day.schedule,
    userWonLastGame: day.userMatch.userWon,
    dateStr: day.nextDate,
    round: day.round,
  });
  day.boardConfidence = verdict.nextConfidence;
  day.userTeamId = verdict.nextUserTeamId;
  day.boardObjective = verdict.nextBoardObjective;
  if (verdict.firingMessage) day.messages.push(verdict.firingMessage);
  if (verdict.firingNews) prependNews(day, [verdict.firingNews]);
  if (verdict.fired) day.firingContext = verdict.firingContext;
}

/** Programmi di allenamento individuali. Restituisce quanti si sono conclusi oggi. */
export function trainIndividually(day: DayState): number {
  const { managerProfile } = day.career;
  const step = advanceDailyIndividualTrainingPrograms({
    teams: day.teams,
    userTeamId: day.userTeamId,
    currentDate: day.nextDate,
    round: day.round,
    managerYouthDev: managerProfile?.attributes.youthDev ?? 10,
    drillEffectivenessPct: computeCoachTreeBonuses(managerProfile).drillEffectivenessPct,
  });
  day.teams = step.teams;
  day.messages.push(...step.messages);
  prependNews(day, step.news);
  return step.completedSummaries.length;
}

/** Posta del giorno: scouting, nuovi infortuni e offerte ricevute. */
export function writeDailyMessages(day: DayState): void {
  const { career, scouting, nextDate: date, round } = day;
  day.messages.push(
    ...buildScoutingInboxMessages({
      individualUnlockedIds: scouting.individualUnlockedIds,
      compUnlockedIds: scouting.compUnlockedIds,
      completedAttributeReports: scouting.completedAttributeReports,
      teams: day.teams,
      freeAgents: day.freeAgents,
      date,
      round,
    })
  );
  for (const player of findUserTeam(day)?.roster ?? []) {
    if (player.injuryWeeks > 0 && !day.injuredBefore.has(player.id)) {
      const isStarter = player.rosterSlot === 'starter';
      day.messages.push(createInjuryAlertMessage({ player, date, round, isStarter }));
    }
  }
  if (day.incomingOffers.length > career.incomingOffers.length) {
    const knownIds = new Set(career.incomingOffers.map((o) => o.id));
    for (const offer of day.incomingOffers) {
      if (!knownIds.has(offer.id)) {
        day.messages.push(createIncomingOfferMessage({ offer, date, round }));
      }
    }
  }
}

/** Dopo la partita: un giocatore importante scontento e gli eventi di spogliatoio. */
export function raiseLockerRoomIssues(day: DayState): void {
  const { career, nextDate: date, round } = day;
  const userTeam = findUserTeam(day);
  if (day.isObserver || !userTeam) return;

  const existingMessages = career.messages ?? [];
  const unhappy = userTeam.roster.find(
    (p) =>
      (p.rosterSlot === 'starter' || p.promisedRole === 'Stella della squadra') &&
      p.morale < 45 &&
      !existingMessages.some((m) => m.playerId === p.id && m.choices && !m.resolvedChoiceId)
  );
  if (unhappy) day.messages.push(createPlayerUnhappyMessage({ player: unhappy, date, round }));

  if (career.phase !== 'regular' || day.firingContext) return;
  const dilemma = maybeCreateMatchdayDilemma({
    teams: day.teams,
    schedule: day.schedule,
    userTeam,
    round,
    lastDilemmaRound: day.lastDilemmaRound,
    date,
    boardConfidence: day.boardConfidence,
    boardObjective: day.boardObjective,
    existingMessages: [...day.messages, ...existingMessages],
  });
  if (dilemma.dilemmaMessage) day.messages.unshift(dilemma.dilemmaMessage);
  day.lastDilemmaRound = dilemma.nextLastDilemmaRound;
}

/** Coppe Nazionali: Quarti martedì, Semifinali giovedì, Finale domenica nella settimana di sosta. */
export function playNationalCups(day: DayState): void {
  openNationalCupsIfReady(day, day.nextDate);
  const cupDay = simulateNationalCupMatchesForDate({
    nationalCups: day.nationalCups,
    teams: day.teams,
    currentDate: day.nextDate,
    userTeamId: day.userTeamId,
    observerMode: day.isObserver,
  });
  day.nationalCups = cupDay.nationalCups;
  day.teams = cupDay.teams;
  day.coppaItalia = syncLegacyCoppaItalia(day.nationalCups, day.career.seasonYear);
  prependNews(day, cupDay.news);

  for (const match of cupDay.userCupMatchStates) {
    applyMoraleAfterMatch(day, match);
    updateUserTeam(day, (t) => updateClubHistoryAfterMatch(t, match, day.nextDate));
    day.cupOutcomes.push(didTeamWin(match, day.userTeamId));
  }
  day.userMatch ??= cupDay.userCupMatch;
  day.wonCupMatch = Boolean(cupDay.userWonMatch);
  day.wonCupTrophy = Boolean(cupDay.userWonTrophy);
}

function getMatchXp({ userMatch, wonCupMatch, career }: DayState): number {
  if (!userMatch) return 0;
  if (!userMatch.userWon) return 10;
  if (wonCupMatch) return COACH_XP_SOURCES.coppaItaliaWin;
  return career.phase === 'playoffs' ? COACH_XP_SOURCES.playoffWin : COACH_XP_SOURCES.regularWin;
}

/** Esperienza dell'allenatore e risultati nel suo storico. */
export function updateCoachProfile(day: DayState, completedDrills: number): void {
  const { career, userMatch } = day;
  const wonTitle = day.phase === 'finished' && day.championTeamId === day.userTeamId;
  const drillXp = completedDrills * COACH_XP_SOURCES.trainingProgramCompleted;
  const trophyXp =
    (wonTitle ? COACH_XP_SOURCES.leagueTrophy : 0) +
    (day.wonCupTrophy ? COACH_XP_SOURCES.coppaItaliaTrophy : 0);

  if (userMatch || wonTitle || day.wonCupTrophy || drillXp > 0) {
    day.managerProfile = awardManagerExperience({
      profile: career.managerProfile ?? createDefaultManagerProfile(career.managerName),
      xpGain: getMatchXp(day) + trophyXp + drillXp,
      wonGame: userMatch?.userWon,
      lostGame: userMatch ? !userMatch.userWon : false,
      wonTrophy: wonTitle || day.wonCupTrophy,
    }).profile;
  }

  const club = findUserTeam(day);
  if (day.isObserver || !club) return;
  const record = (
    won: boolean,
    competition: Parameters<typeof recordMatchResultInCoachHistory>[4]
  ) => {
    day.managerProfile = recordMatchResultInCoachHistory(
      day.managerProfile,
      club,
      career.seasonYear,
      won,
      competition
    );
  };
  if (day.regularWon !== null) record(day.regularWon, 'regular');
  if (day.playoffWon !== null) record(day.playoffWon, 'playoff');
  for (const won of day.cupOutcomes) record(won, 'national_cup');
}

/** Partite europee infrasettimanali: anche l'Europa muove morale, intesa ed esperienza. */
export function playEuropeanGames(day: DayState): void {
  if (!day.euroLeagues) return;
  const { career } = day;
  const euroStep = simulateEuroMatchesForDate(
    day.euroLeagues,
    day.teams,
    day.nextDate,
    career.seasonYear
  );
  day.euroLeagues = euroStep.euroLeagues;
  day.teams = euroStep.teams;
  prependNews(day, euroStep.news);
  if (day.isObserver || !day.userTeamId) return;

  const club = findUserTeam(day);
  for (const match of euroStep.matchStates) {
    if (match.home.teamId !== day.userTeamId && match.away.teamId !== day.userTeamId) continue;
    applyMoraleAfterMatch(day, match);
    const won = didTeamWin(match, day.userTeamId);
    const { profile } = awardManagerExperience({
      profile: day.managerProfile ?? createDefaultManagerProfile(career.managerName),
      xpGain: won ? COACH_XP_SOURCES.regularWin + 12 : 12,
      wonGame: won,
      lostGame: !won,
    });
    day.managerProfile = recordMatchResultInCoachHistory(
      profile,
      club,
      career.seasonYear,
      won,
      'euro_cup',
      club?.euroCup === 'EL' ? 'EuroLega' : 'EuroCup'
    );
  }
}

/** Campionato giovanile U19: una giornata ogni 7 giorni in regular season. */
export function playYouthLeague(day: DayState): void {
  if (day.phase !== 'regular') return;
  const youthStep = simulateYouthLeagueRound({
    youthLeague: day.youthLeague,
    teams: day.teams,
    userTeamId: day.userTeamId,
    userLeagueId: findUserTeam(day)?.leagueId ?? 'ITA_LBA',
    seasonYear: day.career.seasonYear,
    currentDate: day.nextDate,
  });
  day.youthLeague = youthStep.youthLeague;
  day.teams = youthStep.teams;
}

/** Trade Deadline: solo per le leghe che la prevedono (futura NBA, mai in Europa). */
export function runTradeDeadline(day: DayState): void {
  const { career, nextDate } = day;
  if (
    !leagueUsesTradeDeadline(findUserTeam(day)?.leagueId) ||
    day.phase !== 'regular' ||
    nextDate < getTradeDeadlineDate(career.seasonYear) ||
    day.handledDeadlineYear === career.seasonYear
  ) {
    return;
  }
  day.tradeDeadlineToday = true;
  day.handledDeadlineYear = career.seasonYear;
  const deadline = runTradeDeadlineDayEvent({
    career: {
      ...career,
      teams: day.teams,
      incomingOffers: day.incomingOffers,
      incomingTradeProposals: day.tradeProposals,
      currentRound: day.round,
      userTeamId: day.userTeamId,
    },
    currentDate: nextDate,
  });
  day.teams = deadline.teams;
  day.tradeProposals = deadline.incomingTradeProposals;
  day.incomingOffers = deadline.incomingOffers;
  prependNews(day, deadline.news);
  day.messages.unshift(...deadline.messages);
}
