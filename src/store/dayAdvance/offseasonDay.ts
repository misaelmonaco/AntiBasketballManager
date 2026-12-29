import { getSeasonStartDate } from '../../engine/calendarUtils';
import { runCpuOffseasonWave } from '../../engine/cpuMarketEngine';
import { advancePendingFreeAgentOffersOneDay } from '../../engine/freeAgencyEngine';
import { simulateFullMatch } from '../../engine/matchSimulator';
import { advanceDailyIndividualTrainingPrograms } from '../../engine/trainingProgramEngine';
import { CareerSave, NewsItem } from '../../types';
import { applyFriendlyResultToCareer } from '../../engine/careerEvents';
import { checkUserRoster, DayState } from './dayState';
import { DayOutcome } from './dayOutcome';

type FreeAgencyStep = ReturnType<typeof advancePendingFreeAgentOffersOneDay>;
type TrainingStep = ReturnType<typeof advanceDailyIndividualTrainingPrograms>;

function trainPlayers(day: DayState, currentDate: string, round: number): TrainingStep {
  const step = advanceDailyIndividualTrainingPrograms({
    teams: day.teams,
    userTeamId: day.career.userTeamId,
    currentDate,
    round,
    managerYouthDev: day.career.managerProfile?.attributes.youthDev ?? 10,
  });
  day.teams = step.teams;
  return step;
}

function stepFreeAgency(day: DayState, nextDate: string, forceResolve?: boolean): FreeAgencyStep {
  const step = advancePendingFreeAgentOffersOneDay({
    career: day.career,
    teams: day.teams,
    freeAgents: day.freeAgents,
    nextDate,
    forceResolve,
  });
  day.teams = step.teams;
  day.freeAgents = step.freeAgents;
  return step;
}

/** Parti della carriera aggiornate allo stesso modo in ogni giorno d'estate. */
function buildOffseasonCareer(
  day: DayState,
  training: TrainingStep,
  freeAgency: FreeAgencyStep,
  marketNews: NewsItem[]
): CareerSave {
  const { career, scouting } = day;
  return {
    ...career,
    teams: day.teams,
    freeAgents: day.freeAgents,
    recentFreeAgentOutcomes: [
      ...freeAgency.outcomes,
      ...(career.recentFreeAgentOutcomes ?? []),
    ].slice(0, 12),
    activeScouting: scouting.remainingScouting,
    competitionScouting: scouting.nextCompetitionScouting,
    scoutAttributeSearches: scouting.nextAttributeSearches,
    scoutedPlayerIds: Array.from(
      new Set([...scouting.nextScouted, ...freeAgency.scoutedPlayerIds])
    ),
    news: [...marketNews, ...training.news, ...career.news].slice(0, 40),
    messages: [
      ...freeAgency.messages,
      ...training.messages,
      ...(career.messages ?? []),
    ].slice(0, 60),
  };
}

/** Primo giorno di campionato: roster in regola, trattative chiuse, si parte. */
function startRegularSeason(day: DayState, seasonStart: string): DayOutcome {
  const alert = checkUserRoster(day, (ruleLabel) => ({
    title: `Roster Non Conforme (${ruleLabel})`,
    advice: 'Adegua la squadra alle regole del campionato per iniziare la Regular Season.',
  }));
  if (alert) {
    return {
      patch: { rosterComplianceModalOpen: true },
      result: { advanced: false, newDate: day.currentDate, alert },
    };
  }

  const training = trainPlayers(day, seasonStart, 1);
  const freeAgency = stepFreeAgency(day, seasonStart, true);
  return {
    patch: {
      career: {
        ...buildOffseasonCareer(day, training, freeAgency, freeAgency.news),
        pendingFreeAgentOffers: [],
        phase: 'regular',
        currentRound: 1,
        currentDate: seasonStart,
      },
      rosterComplianceModalOpen: false,
    },
    result: { advanced: true, newDate: seasonStart, phaseChangedTo: 'regular' },
  };
}

/**
 * Ondata periodica di mercato estivo dei club CPU (giorni 1, 8, 15 e 22 del mese).
 * Chi è in trattativa con l'utente resta fuori.
 */
function runMarketWave(day: DayState): NewsItem[] {
  const { career, nextDate } = day;
  if (![1, 8, 15, 22].includes(Number(nextDate.slice(8, 10)))) return [];
  const pendingIds = new Set((career.pendingFreeAgentOffers ?? []).map((o) => o.playerId));
  const wave = runCpuOffseasonWave({
    teams: day.teams,
    freeAgents: day.freeAgents.filter((p) => !pendingIds.has(p.id)),
    userTeamId: career.userTeamId,
    currentDate: nextDate,
  });
  day.teams = wave.teams;
  day.freeAgents = [...day.freeAgents.filter((p) => pendingIds.has(p.id)), ...wave.freeAgents];
  return wave.news;
}

/** Gioca l'eventuale amichevole fissata per domani. */
function playFriendly(day: DayState) {
  const { career } = day;
  const friendly = (career.friendlies ?? []).find((f) => !f.played && f.date === day.nextDate);
  const home = friendly && day.teams.find((t) => t.id === friendly.homeTeamId);
  const away = friendly && day.teams.find((t) => t.id === friendly.awayTeamId);
  if (!friendly || !home || !away) return undefined;

  const match = simulateFullMatch(friendly.id, 0, home, away, false);
  const applied = applyFriendlyResultToCareer(career, friendly.id, match, day.teams);
  day.teams = applied.teams;
  return {
    friendlies: applied.friendlies,
    news: applied.newsItem,
    toast: `Amichevole: ${home.shortName} ${match.home.score} - ${match.away.score} ${away.shortName}`,
  };
}

/** Un giorno d'estate: allenamenti, mercato, trattative e amichevoli. */
export function advanceOffseasonDay(day: DayState): DayOutcome {
  const { career, nextDate, isFastSim } = day;
  const seasonStart = getSeasonStartDate(career.seasonYear);
  if (nextDate >= seasonStart) return startRegularSeason(day, seasonStart);

  const training = trainPlayers(day, nextDate, career.currentRound);
  const waveNews = runMarketWave(day);
  const freeAgency = stepFreeAgency(day, nextDate);
  const friendly = playFriendly(day);
  const toast = friendly?.toast ?? freeAgency.toast;

  const news = [...waveNews, ...freeAgency.news, ...(friendly ? [friendly.news] : [])];
  return {
    patch: {
      career: {
        ...buildOffseasonCareer(day, training, freeAgency, news),
        pendingFreeAgentOffers: freeAgency.pendingOffers,
        friendlies: friendly?.friendlies ?? career.friendlies ?? [],
        currentDate: nextDate,
      },
      ...(freeAgency.outcomes.length > 0 && !isFastSim
        ? { freeAgencyOutcomeModal: freeAgency.outcomes }
        : {}),
      ...(toast && !isFastSim ? { toast } : {}),
    },
    result: { advanced: true, newDate: nextDate },
  };
}
