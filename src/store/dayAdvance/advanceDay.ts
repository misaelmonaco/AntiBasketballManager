import { getRoundDate, isWeekendDate } from '../../engine/calendarUtils';
import { compactTeamDetails } from '../../engine/saveCompaction';
import { CareerSave } from '../../types';
import {
  evaluateBoard,
  playEuropeanGames,
  playNationalCups,
  playYouthLeague,
  raiseLockerRoomIssues,
  runTradeDeadline,
  trainIndividually,
  updateCoachProfile,
  writeDailyMessages,
} from './dailyEvents';
import { buildDayAlert } from './dayAlert';
import { DayOutcome } from './dayOutcome';
import { checkUserRoster, createDayState, DayState } from './dayState';
import { applyDelegatedTactics, playPlayoffRound, playRegularRound } from './matchday';
import { advanceOffseasonDay } from './offseasonDay';

function buildNextCareer(day: DayState): CareerSave {
  const { career, scouting } = day;
  return {
    ...career,
    userTeamId: day.userTeamId,
    boardObjective: day.boardObjective,
    managerProfile: day.managerProfile,
    teams: compactTeamDetails(day.teams, day.userTeamId, career.observerMode),
    freeAgents: day.freeAgents,
    schedule: day.schedule,
    playoffs: day.playoffs,
    lbaPlayout: day.lbaPlayout,
    coppaItalia: day.coppaItalia,
    nationalCups: day.nationalCups,
    euroLeagues: day.euroLeagues,
    youthLeague: day.youthLeague,
    currentRound: day.round,
    currentDate: day.nextDate,
    phase: day.phase,
    championTeamId: day.championTeamId,
    boardConfidence: day.boardConfidence,
    scoutedPlayerIds: scouting.nextScouted,
    activeScouting: scouting.remainingScouting,
    competitionScouting: scouting.nextCompetitionScouting,
    scoutAttributeSearches: scouting.nextAttributeSearches,
    lastDilemmaRound: day.lastDilemmaRound,
    incomingOffers: day.incomingOffers,
    incomingTradeProposals: day.tradeProposals,
    tradeDeadlineHandledSeasonYear: day.handledDeadlineYear,
    news: day.news,
    messages: [...day.messages, ...(career.messages ?? [])].slice(0, 60),
  };
}

/**
 * Porta la carriera al giorno dopo. L'ordine delle fasi conta: consumano numeri casuali e ognuna
 * legge ciò che ha lasciato la precedente (lo verifica `behaviourSnapshot.test.ts`).
 */
export function advanceDay(career: CareerSave, isFastSim: boolean): DayOutcome {
  const day = createDayState(career, isFastSim);
  if (career.phase === 'offseason') return advanceOffseasonDay(day);

  // Partite di campionato o playoff di oggi
  const roundDate = getRoundDate(career.seasonYear, career.currentRound, day.totalRounds);
  const isMatchDay = day.currentDate >= roundDate && isWeekendDate(day.currentDate);
  if (isMatchDay) {
    applyDelegatedTactics(day);
    const alert = checkUserRoster(day, (ruleLabel) => ({
      title: `Violazione ${ruleLabel}`,
      advice: 'Adegua il roster alle regole del campionato prima della partita.',
    }));
    if (alert) {
      return {
        patch: { rosterComplianceModalOpen: true },
        result: { advanced: false, newDate: day.currentDate, alert },
      };
    }
    if (career.phase === 'regular') playRegularRound(day);
    else playPlayoffRound(day);
  }

  // Conseguenze e vita del club
  evaluateBoard(day);
  const completedDrills = trainIndividually(day);
  writeDailyMessages(day);
  if (isMatchDay) raiseLockerRoomIssues(day);

  // Coppe, settore giovanile e scadenze di mercato
  playNationalCups(day);
  updateCoachProfile(day, completedDrills);
  playEuropeanGames(day);
  playYouthLeague(day);
  runTradeDeadline(day);

  return {
    patch: {
      career: buildNextCareer(day),
      ...(day.firingContext ? { firingContext: day.firingContext, fastSimTarget: null } : {}),
    },
    result: {
      advanced: true,
      newDate: day.nextDate,
      userMatchPlayed: day.userMatch,
      alert: buildDayAlert(day, isMatchDay),
      phaseChangedTo: day.phase !== career.phase ? day.phase : undefined,
    },
  };
}
