import {
  appendGameToSeries,
  closeRegularSeason,
  computePostseasonStandings,
  createIncomingOfferNews,
  getGamesDueForRound,
  markGamePlayed,
} from '../../engine/seasonRoundEngine';
import { getDetailLeagueId } from '../../engine/saveCompaction';
import { CustomPlayUsageStats, MatchState, Team } from '../../types';
import { addDays, daysBetween, getRoundDate } from '../../engine/calendarUtils';
import { computeAssistantTactics } from '../../engine/assistantCoachTactics';
import {
  awardManagerExperience,
  createDefaultManagerProfile,
} from '../../engine/managerEngine';
import {
  COACH_XP_SOURCES,
  computeCoachTreeBonuses,
} from '../../engine/managerSkillTree';
import { generateIncomingTransferOffer } from '../../engine/transferEvaluationEngine';
import { recordMatchResultInCoachHistory } from '../../engine/coachHistoryEngine';
import {
  applyWeeklyTrainingAndRecovery,
  updateMoraleAndChemistryAfterMatch,
} from '../../engine/clubEngine';
import { updateClubHistoryAfterMatch } from '../../engine/clubHistoryEngine';
import { advanceDailyIndividualTrainingPrograms } from '../../engine/trainingProgramEngine';
import { validateRoster6Plus6 } from '../../engine/ratings';
import {
  buildUnrestrictedEuroTeam,
  commitUserEuroMatchResult,
  getNextUserEuroMatch,
  getUserLeagueTotalRounds,
  simulateEuroMatchesForDate,
} from '../../engine/competitionsEngine';
import {
  commitUserNationalCupMatchResult,
  createInitialNationalCups,
  getNextUserNationalCupMatch,
  initializeNationalCupsIfReady,
  syncLegacyCoppaItalia,
} from '../../engine/nationalCupEngine';
import { advanceCareerToNextSeason } from '../../engine/seasonTransition';
import { runCpuInSeasonMarket } from '../../engine/cpuMarketEngine';
import {
  applyTimeoutTactics,
  callTimeout,
  initMatchState,
  AiCoachSides,
  simulateFullMatch,
  simulateNextPossession,
  substitutePlayer,
} from '../../engine/matchSimulator';
import {
  applyMatchStatsToTeams,
  checkAndAdvancePlayoffs,
  generateRoundNews,
  getNextPlayoffGameTeams,
} from '../../engine/seasonEngine';
import { saveCareerToSlot } from '../../services/saveService';
import {
  applyFriendlyResultToCareer,
  evaluateUserConfidenceAndFiring,
} from '../storeHelpers';
import {
  buildScoutingInboxMessages,
  creditUserHomeMatchdayRevenue,
  maybeCreateMatchdayDilemma,
  stepScoutingAssignments,
} from '../progressionHelpers';
import { GameStore, StoreGet, StoreSet } from '../storeTypes';

type LiveMatchSliceKeys =
  | 'startUserMatch'
  | 'startFriendlyMatch'
  | 'stepLiveMatch'
  | 'simulateNextQuarter'
  | 'simulateLiveMatchToEnd'
  | 'userCallTimeout'
  | 'userApplyTimeoutTactics'
  | 'callLiveSidelinePlay'
  | 'userSubstitute'
  | 'updateLiveClutchSettings'
  | 'startNextSeason'
  | 'completeLiveMatchAndAdvance';

function mergePlayUsageIntoTeams(
  teams: Team[],
  userTeamId: string,
  usage?: Record<string, CustomPlayUsageStats>
): Team[] {
  if (!usage || Object.keys(usage).length === 0) return teams;
  return teams.map((t) => {
    if (t.id !== userTeamId) return t;
    const nextPlays = (t.tactics.customPlays ?? []).map((cp) => {
      const delta = usage[cp.id];
      if (!delta) return cp;
      const prev = cp.stats ?? { possessions: 0, scoringPossessions: 0, points: 0 };
      return {
        ...cp,
        stats: {
          possessions: prev.possessions + delta.possessions,
          scoringPossessions: prev.scoringPossessions + delta.scoringPossessions,
          points: prev.points + delta.points,
        },
      };
    });
    return {
      ...t,
      tactics: {
        ...t.tactics,
        customPlays: nextPlays,
      },
    };
  });
}

/**
 * Argomenti panchina per `simulateNextPossession`: gli auto-cambi seguono la scelta dell'utente
 * (in casa e in trasferta) e l'IA non modifica mai le tattiche della squadra dell'utente.
 */
function getUserBenchControl(
  userIsHome: boolean,
  autoSubUser: boolean
): [autoSubHome: boolean, autoSubAway: boolean, aiCoach: AiCoachSides] {
  return [
    userIsHome ? autoSubUser : true,
    userIsHome ? true : autoSubUser,
    { home: !userIsHome, away: userIsHome },
  ];
}

export function createLiveMatchSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, LiveMatchSliceKeys> {
  return {
    startUserMatch: () => {
      const { career } = get();
      if (!career) return { ok: false, error: 'Nessuna carriera attiva.' };
      if (career.phase === 'offseason') {
        set({ rosterComplianceModalOpen: true });
        return {
          ok: false,
          error:
            'Sei in Offseason: completa il mercato e avvia la Regular Season prima di giocare.',
        };
      }
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, error: 'Squadra utente non trovata.' };

      // 1. Controlla la prossima partita infrasettimanale (Coppa Nazionale o Coppa Europea) prima del campionato
      const nextCup = getNextUserNationalCupMatch(career);
      const nextEuro = getNextUserEuroMatch(career);
      const playCupFirst =
        Boolean(nextCup) &&
        (!nextEuro || (nextCup!.match.date ?? '') <= (nextEuro.match.date ?? ''));

      if (playCupFirst && nextCup) {
        // Le Coppe Nazionali usano le stesse regole di referto del campionato domestico
        const cupValidation = validateRoster6Plus6(
          userTeam.roster,
          userTeam.leagueId,
          userTeam.lbaRosterFormat
        );
        if (!cupValidation.valid) {
          set({ rosterComplianceModalOpen: true });
          return {
            ok: false,
            error: cupValidation.errors[0],
          };
        }
        let homeTeam = career.teams.find((t) => t.id === nextCup.match.homeTeamId);
        let awayTeam = career.teams.find((t) => t.id === nextCup.match.awayTeamId);
        if (!homeTeam || !awayTeam) {
          return { ok: false, error: 'Squadre della partita di Coppa Nazionale non trovate.' };
        }
        let nextTeams = career.teams;
        let delegateMsg: string | undefined;
        if (userTeam.tactics.delegateToAssistant) {
          const opp = homeTeam.id === userTeam.id ? awayTeam : homeTeam;
          const { tactics, summary } = computeAssistantTactics(userTeam, opp);
          delegateMsg = summary;
          nextTeams = career.teams.map((t) =>
            t.id === userTeam.id ? { ...t, tactics } : t
          );
          homeTeam = nextTeams.find((t) => t.id === nextCup.match.homeTeamId)!;
          awayTeam = nextTeams.find((t) => t.id === nextCup.match.awayTeamId)!;
        }
        const match = {
          ...initMatchState(
            nextCup.match.id,
            career.currentRound,
            homeTeam,
            awayTeam,
            false
          ),
          nationalCupId: nextCup.cupId,
          nationalCupMatchId: nextCup.match.id,
          nationalCupMatchDate: nextCup.match.date,
          nationalCupName: nextCup.cupName,
          nationalCupStage: nextCup.match.stage,
        };
        set({
          career: nextTeams !== career.teams ? { ...career, teams: nextTeams } : career,
          liveMatch: match,
          screen: 'match',
          ...(delegateMsg ? { toast: delegateMsg } : {}),
        });
        return { ok: true };
      }

      if (nextEuro) {
        const euroValidation = validateRoster6Plus6(userTeam.roster, 'EUR_REST', '6+6');
        if (!euroValidation.valid) {
          set({ rosterComplianceModalOpen: true });
          return {
            ok: false,
            error: euroValidation.errors[0],
          };
        }
        const rawHome = career.teams.find((t) => t.id === nextEuro.match.homeTeamId);
        const rawAway = career.teams.find((t) => t.id === nextEuro.match.awayTeamId);
        if (!rawHome || !rawAway) {
          return { ok: false, error: 'Squadre della partita europea non trovate.' };
        }
        let nextTeams = career.teams;
        let delegateMsg: string | undefined;
        let userTeamReady = userTeam;
        if (userTeam.tactics.delegateToAssistant) {
          const opp = rawHome.id === userTeam.id ? rawAway : rawHome;
          const { tactics, summary } = computeAssistantTactics(userTeam, opp);
          delegateMsg = summary;
          nextTeams = career.teams.map((t) =>
            t.id === userTeam.id ? { ...t, tactics } : t
          );
          userTeamReady = nextTeams.find((t) => t.id === userTeam.id)!;
        }
        const homeTeam =
          rawHome.id === userTeam.id ? userTeamReady : buildUnrestrictedEuroTeam(rawHome);
        const awayTeam =
          rawAway.id === userTeam.id ? userTeamReady : buildUnrestrictedEuroTeam(rawAway);

        const match = {
          ...initMatchState(nextEuro.match.id, nextEuro.match.round, homeTeam, awayTeam, false),
          euroCupId: nextEuro.compId,
          euroMatchId: nextEuro.match.id,
          euroMatchDate: nextEuro.match.date,
        };
        set({
          career: nextTeams !== career.teams ? { ...career, teams: nextTeams } : career,
          liveMatch: match,
          screen: 'match',
          ...(delegateMsg ? { toast: delegateMsg } : {}),
        });
        return { ok: true };
      }

      const validation = validateRoster6Plus6(
        userTeam.roster,
        userTeam.leagueId,
        userTeam.lbaRosterFormat
      );
      if (!validation.valid) {
        set({ rosterComplianceModalOpen: true });
        return {
          ok: false,
          error: validation.errors[0],
        };
      }

      if (career.phase === 'regular') {
        const game = career.schedule.find(
          (g) =>
            g.round === career.currentRound &&
            !g.played &&
            (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
        );
        if (!game) {
          return { ok: false, error: 'Nessuna partita trovata per questa giornata.' };
        }
        let homeTeam = career.teams.find((t) => t.id === game.homeTeamId)!;
        let awayTeam = career.teams.find((t) => t.id === game.awayTeamId)!;
        let nextTeams = career.teams;
        let delegateMsg: string | undefined;
        if (userTeam.tactics.delegateToAssistant) {
          const opp = homeTeam.id === userTeam.id ? awayTeam : homeTeam;
          const { tactics, summary } = computeAssistantTactics(userTeam, opp);
          delegateMsg = summary;
          nextTeams = career.teams.map((t) =>
            t.id === userTeam.id ? { ...t, tactics } : t
          );
          homeTeam = nextTeams.find((t) => t.id === game.homeTeamId)!;
          awayTeam = nextTeams.find((t) => t.id === game.awayTeamId)!;
        }
        const match = initMatchState(game.id, game.round, homeTeam, awayTeam, false);
        set({
          career:
            nextTeams !== career.teams ? { ...career, teams: nextTeams } : career,
          liveMatch: match,
          screen: 'match',
          ...(delegateMsg ? { toast: delegateMsg } : {}),
        });
        return { ok: true };
      }

      if (career.phase === 'playoffs') {
        const activeSeries =
          career.playoffs.find(
            (s) =>
              !s.winnerId &&
              (s.higherSeedId === userTeam.id || s.lowerSeedId === userTeam.id)
          ) ??
          (career.lbaPlayout &&
          !career.lbaPlayout.winnerId &&
          (career.lbaPlayout.higherSeedId === userTeam.id ||
            career.lbaPlayout.lowerSeedId === userTeam.id)
            ? career.lbaPlayout
            : undefined);
        if (!activeSeries) {
          return { ok: false, error: 'La tua squadra non ha serie playoff/playout attive.' };
        }
        const { homeTeamId, awayTeamId } = getNextPlayoffGameTeams(activeSeries);
        let homeTeam = career.teams.find((t) => t.id === homeTeamId)!;
        let awayTeam = career.teams.find((t) => t.id === awayTeamId)!;
        let nextTeams = career.teams;
        let delegateMsg: string | undefined;
        if (userTeam.tactics.delegateToAssistant) {
          const opp = homeTeam.id === userTeam.id ? awayTeam : homeTeam;
          const { tactics, summary } = computeAssistantTactics(userTeam, opp);
          delegateMsg = summary;
          nextTeams = career.teams.map((t) =>
            t.id === userTeam.id ? { ...t, tactics } : t
          );
          homeTeam = nextTeams.find((t) => t.id === homeTeamId)!;
          awayTeam = nextTeams.find((t) => t.id === awayTeamId)!;
        }
        const match = initMatchState(
          `${activeSeries.id}_g${activeSeries.games.length + 1}`,
          career.currentRound,
          homeTeam,
          awayTeam,
          true,
          activeSeries.id
        );
        set({
          career:
            nextTeams !== career.teams ? { ...career, teams: nextTeams } : career,
          liveMatch: match,
          screen: 'match',
          ...(delegateMsg ? { toast: delegateMsg } : {}),
        });
        return { ok: true };
      }

      return { ok: false, error: 'La stagione è conclusa.' };
    },

    stepLiveMatch: () => {
      const { liveMatch, career, autoSubUser } = get();
      if (!liveMatch || !career || liveMatch.finished) return;
      const homeTeam = career.teams.find((t) => t.id === liveMatch.home.teamId)!;
      const awayTeam = career.teams.find((t) => t.id === liveMatch.away.teamId)!;
      const userIsHome = homeTeam.id === career.userTeamId;
      const updated = simulateNextPossession(
        liveMatch,
        homeTeam,
        awayTeam,
        ...getUserBenchControl(userIsHome, autoSubUser)
      );
      set({ liveMatch: { ...updated } });
    },

    simulateNextQuarter: () => {
      const { liveMatch, career, autoSubUser } = get();
      if (!liveMatch || !career || liveMatch.finished) return;
      const homeTeam = career.teams.find((t) => t.id === liveMatch.home.teamId)!;
      const awayTeam = career.teams.find((t) => t.id === liveMatch.away.teamId)!;
      const userIsHome = homeTeam.id === career.userTeamId;
      const startQuarter = liveMatch.quarter;
      const startHomeScore = liveMatch.home.score;
      const startAwayScore = liveMatch.away.score;
      let safety = 0;
      while (!liveMatch.finished && liveMatch.quarter === startQuarter && safety < 220) {
        simulateNextPossession(
          liveMatch,
          homeTeam,
          awayTeam,
          ...getUserBenchControl(userIsHome, autoSubUser)
        );
        safety += 1;
      }
      const qLabel =
        startQuarter <= 4 ? `${startQuarter}° Quarto` : `${startQuarter - 4}° OT`;
      const qHome = liveMatch.home.score - startHomeScore;
      const qAway = liveMatch.away.score - startAwayScore;
      set({
        liveMatch: { ...liveMatch },
        toast: liveMatch.finished
          ? `Sirena finale! ${liveMatch.home.shortName} ${liveMatch.home.score} - ${liveMatch.away.score} ${liveMatch.away.shortName}`
          : `Fine ${qLabel} (parziale ${qHome}-${qAway}) • Totale ${liveMatch.home.shortName} ${liveMatch.home.score} - ${liveMatch.away.score} ${liveMatch.away.shortName}`,
      });
    },

    simulateLiveMatchToEnd: () => {
      const { liveMatch, career, autoSubUser } = get();
      if (!liveMatch || !career || liveMatch.finished) return;
      const homeTeam = career.teams.find((t) => t.id === liveMatch.home.teamId)!;
      const awayTeam = career.teams.find((t) => t.id === liveMatch.away.teamId)!;
      const benchControl = getUserBenchControl(homeTeam.id === career.userTeamId, autoSubUser);
      let safety = 0;
      while (!liveMatch.finished && safety < 500) {
        simulateNextPossession(liveMatch, homeTeam, awayTeam, ...benchControl);
        safety += 1;
      }
      set({ liveMatch: { ...liveMatch } });
    },

    userCallTimeout: () => {
      const { liveMatch, career } = get();
      if (!liveMatch || !career || liveMatch.finished) return;
      const side = liveMatch.home.teamId === career.userTeamId ? 'home' : 'away';
      const updated = callTimeout(liveMatch, side);
      set({ liveMatch: { ...updated } });
    },

    userApplyTimeoutTactics: (plan) => {
      const { liveMatch, career } = get();
      if (!liveMatch || !career || liveMatch.finished) return;
      const side = liveMatch.home.teamId === career.userTeamId ? 'home' : 'away';
      const updated = applyTimeoutTactics(liveMatch, side, plan);
      set({ liveMatch: { ...updated } });
    },

    startFriendlyMatch: (friendlyId) => {
      const { career } = get();
      if (!career) return { ok: false, error: 'Nessuna carriera attiva.' };
      if (career.phase !== 'offseason') {
        return { ok: false, error: 'Le amichevoli si giocano solo in pre-stagione.' };
      }
      const friendly = (career.friendlies ?? []).find(
        (f) => f.id === friendlyId && !f.played
      );
      if (!friendly) {
        return { ok: false, error: 'Amichevole non trovata o già disputata.' };
      }
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, error: 'Squadra utente non trovata.' };
      const healthyCount = userTeam.roster.filter((p) => p.injuryWeeks === 0).length;
      if (healthyCount < 5) {
        return { ok: false, error: 'Servono almeno 5 giocatori sani per disputare un’amichevole.' };
      }
      const homeTeam = career.teams.find((t) => t.id === friendly.homeTeamId)!;
      const awayTeam = career.teams.find((t) => t.id === friendly.awayTeamId)!;
      const match = initMatchState(friendly.id, 0, homeTeam, awayTeam, false);
      set({
        liveMatch: { ...match, isFriendly: true },
        screen: 'match',
      });
      return { ok: true };
    },

    callLiveSidelinePlay: (playId) => {
      const { liveMatch, career } = get();
      if (!liveMatch || !career || liveMatch.finished) return;
      const isHome = liveMatch.home.teamId === career.userTeamId;
      const teamSide = isHome ? liveMatch.home : liveMatch.away;
      const playObj = playId
        ? teamSide.tactics.customPlays?.find((p) => p.id === playId)
        : undefined;
      const nextTeam = { ...teamSide, nextAtoPlayId: playId };
      set({
        liveMatch: {
          ...liveMatch,
          home: isHome ? nextTeam : liveMatch.home,
          away: isHome ? liveMatch.away : nextTeam,
        },
        toast: playObj
          ? `Schema "${playObj.name}" chiamato dalla panchina per il prossimo possesso offensivo!`
          : 'Chiamata schema annullata: attacco libero.',
      });
    },

    userSubstitute: (outPlayerId, inPlayerId) => {
      const { liveMatch, career } = get();
      if (!liveMatch || !career) return;
      const side = liveMatch.home.teamId === career.userTeamId ? 'home' : 'away';
      const updated = substitutePlayer(liveMatch, side, outPlayerId, inPlayerId);
      set({ liveMatch: { ...updated } });
    },

    updateLiveClutchSettings: (patch) => {
      const { liveMatch, career } = get();
      if (!liveMatch || !career || liveMatch.finished) return;
      const isHome = liveMatch.home.teamId === career.userTeamId;
      const sideState = isHome ? liveMatch.home : liveMatch.away;
      const nextClutch = {
        intentionalFoul: sideState.clutchSettings?.intentionalFoul ?? false,
        defendThree: sideState.clutchSettings?.defendThree ?? false,
        useClock: sideState.clutchSettings?.useClock ?? false,
        ...patch,
      };
      const updatedSide = { ...sideState, clutchSettings: nextClutch };
      set({
        liveMatch: {
          ...liveMatch,
          home: isHome ? updatedSide : liveMatch.home,
          away: isHome ? liveMatch.away : updatedSide,
        },
      });
    },

    startNextSeason: async (options) => {
      const { career } = get();
      if (!career) return;
      const prevUserTeam = career.teams.find((t) => t.id === career.userTeamId);
      const userLeagueId = prevUserTeam?.leagueId ?? 'ITA_LBA';
      const { nextCareer, movements, releasedUserPlayers } =
        advanceCareerToNextSeason(
          career,
          options
            ? {
                userRetainPlayerIds: options.retainFirstTeamIds
                  ? new Set(options.retainFirstTeamIds)
                  : undefined,
                userRetainYouthIds: options.retainYouthIds
                  ? new Set(options.retainYouthIds)
                  : undefined,
              }
            : undefined
        );
      try {
        await saveCareerToSlot(nextCareer);
      } catch (err) {
        console.error('Errore salvataggio nuova stagione:', err);
      }
      const latestAward = nextCareer.awardsHistory?.[0];
      const promoted =
        movements.promotedToLba.some((t) => t.id === career.userTeamId) ||
        movements.promotedToA2.some((t) => t.id === career.userTeamId) ||
        movements.promotedToB.some((t) => t.id === career.userTeamId);
      const relegated =
        movements.relegatedFromLba.some((t) => t.id === career.userTeamId) ||
        movements.relegatedFromA2.some((t) => t.id === career.userTeamId) ||
        movements.relegatedFromB.some((t) => t.id === career.userTeamId);

      set({
        career: nextCareer,
        activeTab: nextCareer.observerMode ? 'calendar' : 'office',
        firingContext: null,
        endOfSeasonContractsModalOpen: false,
        rosterComplianceModalOpen: false,
        seasonRecapModalData: {
          seasonLabel:
            latestAward?.seasonLabel ??
            `${career.seasonYear}/${String(career.seasonYear + 1).slice(-2)}`,
          nextSeasonLabel: `${nextCareer.seasonYear}/${String(
            nextCareer.seasonYear + 1
          ).slice(-2)}`,
          leagueName: latestAward?.leagueName ?? userLeagueId,
          userLeagueId,
          championTeamName: latestAward?.championTeamName ?? '-',
          mvpName: latestAward?.mvpName ?? '-',
          bestYoungName: latestAward?.bestYoungName ?? '-',
          sixthManName: latestAward?.sixthManName ?? '-',
          coachOfTheYearName: latestAward?.coachOfTheYearName ?? '-',
          releasedUserPlayers,
          promoted,
          relegated,
        },
        toast: `Offseason & Mercato Estivo ${nextCareer.seasonYear}/${String(
          nextCareer.seasonYear + 1
        ).slice(-2)} avviati!`,
      });
    },

    completeLiveMatchAndAdvance: () => {
      const { liveMatch, career } = get();
      if (!liveMatch || !career || !liveMatch.finished) return;

      if (liveMatch.isFriendly) {
        const applied = applyFriendlyResultToCareer(career, liveMatch.gameId, liveMatch);
        set({
          career: {
            ...career,
            friendlies: applied.friendlies,
            teams: applied.teams,
            news: [applied.newsItem, ...career.news].slice(0, 40),
          },
          liveMatch: null,
          screen: 'dashboard',
          activeTab: 'calendar',
          toast: `Amichevole conclusa: ${liveMatch.home.name} ${liveMatch.home.score} - ${liveMatch.away.score} ${liveMatch.away.name}`,
        });
        return;
      }

      if (liveMatch.nationalCupId && liveMatch.nationalCupMatchId) {
        const userSideCup =
          liveMatch.home.teamId === career.userTeamId ? liveMatch.home : liveMatch.away;
        let cupTeams = mergePlayUsageIntoTeams(
          career.teams,
          career.userTeamId,
          userSideCup.customPlayUsage
        );
        const treeBonusesCup = computeCoachTreeBonuses(career.managerProfile);
        cupTeams = updateMoraleAndChemistryAfterMatch(
          cupTeams,
          liveMatch,
          career.userTeamId,
          career.managerProfile?.attributes.lockerRoom ?? 10,
          career.managerProfile?.reputation ?? 60,
          treeBonusesCup.moraleLossReductionPct,
          treeBonusesCup.chemistryStabilityPct
        );
        const baseNationalCups =
          career.nationalCups ?? createInitialNationalCups(career.seasonYear);
        const committedCup = commitUserNationalCupMatchResult({
          nationalCups: baseNationalCups,
          teams: cupTeams,
          cupId: liveMatch.nationalCupId,
          matchId: liveMatch.nationalCupMatchId,
          liveMatch,
          userTeamId: career.userTeamId,
          seasonYear: career.seasonYear,
        });
        const curDate = career.currentDate ?? '';
        const nextDate =
          committedCup.matchDate && committedCup.matchDate > curDate
            ? committedCup.matchDate
            : curDate || committedCup.matchDate;
        const cupTeamsWithHistory = committedCup.teams.map((t) =>
          t.id === career.userTeamId
            ? updateClubHistoryAfterMatch(t, liveMatch, nextDate || curDate)
            : t
        );
        const cupBaseProf =
          career.managerProfile ?? createDefaultManagerProfile(career.managerName);
        const cupXpGain =
          (committedCup.userWon ? COACH_XP_SOURCES.coppaItaliaWin : 15) +
          (committedCup.wonTrophy ? COACH_XP_SOURCES.coppaItaliaTrophy : 0);
        const nextManagerProfileCupRaw = awardManagerExperience({
          profile: cupBaseProf,
          xpGain: cupXpGain,
          wonGame: committedCup.userWon,
          lostGame: !committedCup.userWon,
          wonTrophy: committedCup.wonTrophy,
        }).profile;
        const userClubCup = cupTeamsWithHistory.find((t) => t.id === career.userTeamId);
        const nextManagerProfileCup = recordMatchResultInCoachHistory(
          nextManagerProfileCupRaw,
          userClubCup,
          career.seasonYear,
          committedCup.userWon,
          'national_cup'
        );

        const nextCareer = {
          ...career,
          managerProfile: nextManagerProfileCup,
          teams: cupTeamsWithHistory,
          nationalCups: committedCup.nationalCups,
          coppaItalia: syncLegacyCoppaItalia(
            committedCup.nationalCups,
            career.seasonYear
          ),
          currentDate: nextDate,
          news: [...committedCup.news, ...career.news].slice(0, 40),
        };
        set({
          career: nextCareer,
          liveMatch: null,
          screen: 'dashboard',
          activeTab: 'office',
          toast: committedCup.wonTrophy
            ? `CAMPIONI! ${committedCup.cupName} conquistata: ${liveMatch.home.shortName} ${liveMatch.home.score} - ${liveMatch.away.score} ${liveMatch.away.shortName}!`
            : `${committedCup.cupName} (${liveMatch.nationalCupStage ?? ''}): ${liveMatch.home.shortName} ${liveMatch.home.score} - ${liveMatch.away.score} ${liveMatch.away.shortName}`,
        });
        void saveCareerToSlot(nextCareer);
        return;
      }

      if (liveMatch.euroCupId && liveMatch.euroMatchId && career.euroLeagues) {
        const userSideEuro =
          liveMatch.home.teamId === career.userTeamId ? liveMatch.home : liveMatch.away;
        let euroTeams = mergePlayUsageIntoTeams(
          career.teams,
          career.userTeamId,
          userSideEuro.customPlayUsage
        );
        const treeBonusesEuro = computeCoachTreeBonuses(career.managerProfile);
        euroTeams = updateMoraleAndChemistryAfterMatch(
          euroTeams,
          liveMatch,
          career.userTeamId,
          career.managerProfile?.attributes.lockerRoom ?? 10,
          career.managerProfile?.reputation ?? 60,
          treeBonusesEuro.moraleLossReductionPct,
          treeBonusesEuro.chemistryStabilityPct
        );
        const committed = commitUserEuroMatchResult({
          euroLeagues: career.euroLeagues,
          teams: euroTeams,
          compId: liveMatch.euroCupId,
          matchId: liveMatch.euroMatchId,
          liveMatch,
          seasonYear: career.seasonYear,
        });
        const curDate = career.currentDate ?? '';
        const nextDate =
          committed.matchDate && committed.matchDate > curDate
            ? committed.matchDate
            : curDate || committed.matchDate;
        const euroTeamsWithHistory = committed.teams.map((t) =>
          t.id === career.userTeamId
            ? updateClubHistoryAfterMatch(t, liveMatch, nextDate || curDate)
            : t
        );
        const userWonEuro =
          liveMatch.home.teamId === career.userTeamId
            ? liveMatch.home.score > liveMatch.away.score
            : liveMatch.away.score > liveMatch.home.score;
        const euroCompName = liveMatch.euroCupId === 'EL' ? 'EuroLega' : 'EuroCup';
        const euroBaseProf =
          career.managerProfile ?? createDefaultManagerProfile(career.managerName);
        const euroXpRes = awardManagerExperience({
          profile: euroBaseProf,
          xpGain: userWonEuro ? COACH_XP_SOURCES.regularWin + 12 : 12,
          wonGame: userWonEuro,
          lostGame: !userWonEuro,
        });
        const userClubEuro = euroTeamsWithHistory.find(
          (t) => t.id === career.userTeamId
        );
        const nextManagerProfileEuro = recordMatchResultInCoachHistory(
          euroXpRes.profile,
          userClubEuro,
          career.seasonYear,
          userWonEuro,
          'euro_cup',
          euroCompName
        );

        const nextCareer = {
          ...career,
          managerProfile: nextManagerProfileEuro,
          teams: euroTeamsWithHistory,
          euroLeagues: committed.euroLeagues,
          currentDate: nextDate,
          news: [...committed.news, ...career.news].slice(0, 40),
        };
        set({
          career: nextCareer,
          liveMatch: null,
          screen: 'dashboard',
          activeTab: 'office',
          toast: `${liveMatch.euroCupId === 'EL' ? 'EuroLega' : 'BKT EuroCup'} conclusa: ${liveMatch.home.shortName} ${liveMatch.home.score} - ${liveMatch.away.score} ${liveMatch.away.shortName}`,
        });
        void saveCareerToSlot(nextCareer);
        return;
      }

      const userSideTeam =
        liveMatch.home.teamId === career.userTeamId ? liveMatch.home : liveMatch.away;
      let updatedTeams = mergePlayUsageIntoTeams(
        applyMatchStatsToTeams(career.teams, liveMatch),
        career.userTeamId,
        userSideTeam.customPlayUsage
      );
      const teamMap = new Map(updatedTeams.map((t) => [t.id, t]));

      if (!liveMatch.isPlayoff) {
        const round = liveMatch.round;
        const totalRounds = getUserLeagueTotalRounds(updatedTeams, career.userTeamId);
        const otherGames = getGamesDueForRound(career.schedule, round, totalRounds).filter(
          (g) => g.id !== liveMatch.gameId
        );

        const simResults = new Map<string, MatchState>();
        simResults.set(liveMatch.gameId, liveMatch);

        for (const g of otherGames) {
          const ht = teamMap.get(g.homeTeamId)!;
          const at = teamMap.get(g.awayTeamId)!;
          const res = simulateFullMatch(g.id, g.round, ht, at, false);
          simResults.set(g.id, res);
          updatedTeams = applyMatchStatsToTeams(updatedTeams, res);
          updatedTeams = updateMoraleAndChemistryAfterMatch(updatedTeams, res);
        }
        const treeBonusesLiveMorale = computeCoachTreeBonuses(career.managerProfile);
        updatedTeams = updateMoraleAndChemistryAfterMatch(
          updatedTeams,
          liveMatch,
          career.userTeamId,
          career.managerProfile?.attributes.lockerRoom ?? 10,
          career.managerProfile?.reputation ?? 60,
          treeBonusesLiveMorale.moraleLossReductionPct,
          treeBonusesLiveMorale.chemistryStabilityPct
        );

        const trainingOutcome = applyWeeklyTrainingAndRecovery(
          updatedTeams,
          round,
          career.userTeamId,
          career.managerProfile?.attributes.youthDev ?? 10
        );
        updatedTeams = trainingOutcome.teams;

        let updatedSchedule = career.schedule.map((g) => {
          const res = simResults.get(g.id);
          if (!res) return g;
          return markGamePlayed(
            g,
            res,
            getDetailLeagueId(career.teams, career.userTeamId, career.observerMode)
          );
        });

        const roundGames = updatedSchedule.filter((g) => g.round === round);
        const newNews = [
          ...trainingOutcome.news,
          ...generateRoundNews(round, updatedTeams, roundGames),
        ];

        let nextPhase = career.phase;
        let nextRound = round + 1;
        let playoffs = career.playoffs;
        let lbaPlayout = career.lbaPlayout;
        const userLeagueId =
          updatedTeams.find((t) => t.id === career.userTeamId)?.leagueId ?? 'ITA_LBA';

        const nextEuroStep = career.euroLeagues
          ? simulateEuroMatchesForDate(
              career.euroLeagues,
              updatedTeams,
              career.currentDate ?? getRoundDate(career.seasonYear, round, totalRounds),
              career.seasonYear
            )
          : undefined;
        const nextEuroLeagues = nextEuroStep?.euroLeagues;
        if (nextEuroStep?.teams) updatedTeams = nextEuroStep.teams;
        if (nextEuroStep?.news?.length) newNews.unshift(...nextEuroStep.news);
        const initCupRes = initializeNationalCupsIfReady({
          nationalCups: career.nationalCups,
          teams: updatedTeams,
          schedule: updatedSchedule,
          currentDate:
            career.currentDate ?? getRoundDate(career.seasonYear, round, totalRounds),
          seasonYear: career.seasonYear,
          userTeamId: career.userTeamId,
          observerMode: career.observerMode,
        });
        if (initCupRes.news.length > 0) newNews.unshift(...initCupRes.news);

        if (round >= totalRounds) {
          nextRound = totalRounds + 1;
          const closing = closeRegularSeason({
            teams: updatedTeams,
            schedule: updatedSchedule,
            leagueId: userLeagueId,
            nextRound,
          });
          updatedTeams = closing.teams;
          updatedSchedule = closing.schedule;
          nextPhase = 'playoffs';
          playoffs = closing.playoffs;
          lbaPlayout = closing.lbaPlayout;
          newNews.unshift(closing.news);
        }

        const cpuMarket = runCpuInSeasonMarket(
          updatedTeams,
          career.freeAgents,
          career.userTeamId,
          round
        );
        updatedTeams = cpuMarket.teams;
        if (cpuMarket.news.length > 0) {
          newNews.unshift(...cpuMarket.news);
        }

        const currentDate =
          career.currentDate ??
          getRoundDate(career.seasonYear, career.currentRound, totalRounds);
        const targetNextDate = getRoundDate(career.seasonYear, nextRound, totalRounds);
        const nextDate =
          targetNextDate > currentDate ? targetNextDate : addDays(currentDate, 1);
        const elapsedDays = Math.max(1, daysBetween(currentDate, nextDate));

        const scoutStep = stepScoutingAssignments({
          activeScouting: career.activeScouting,
          competitionScouting: career.competitionScouting ?? [],
          scoutAttributeSearches: career.scoutAttributeSearches ?? [],
          scoutedPlayerIds: career.scoutedPlayerIds,
          teams: updatedTeams,
          freeAgents: cpuMarket.freeAgents,
          userTeamId: career.userTeamId,
          days: elapsedDays,
          clearAllIndividual: true,
        });
        const nextScouted = scoutStep.nextScouted;
        const updatedUserTeam = updatedTeams.find((t) => t.id === career.userTeamId)!;
        updatedTeams = updatedTeams.map((t) =>
          t.id === career.userTeamId
            ? updateClubHistoryAfterMatch(t, liveMatch, currentDate)
            : t
        );
        const incoming = generateIncomingTransferOffer(
          updatedTeams,
          updatedUserTeam,
          round,
          career.incomingOffers
        );
        const nextIncomingOffers = incoming
          ? [incoming, ...career.incomingOffers].slice(0, 10)
          : career.incomingOffers;

        if (incoming) {
          newNews.unshift(createIncomingOfferNews(incoming, nextRound));
        }

        const dailyTrainMessages: NonNullable<typeof career.messages> = [];
        const drillEffPct = computeCoachTreeBonuses(career.managerProfile).drillEffectivenessPct;
        for (let d = 1; d <= elapsedDays; d++) {
          const stepDate = addDays(currentDate, d);
          const dailyTrain = advanceDailyIndividualTrainingPrograms({
            teams: updatedTeams,
            userTeamId: career.userTeamId,
            currentDate: stepDate,
            round: nextRound,
            managerYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
            drillEffectivenessPct: drillEffPct,
          });
          updatedTeams = dailyTrain.teams;
          if (dailyTrain.news.length > 0) newNews.unshift(...dailyTrain.news);
          if (dailyTrain.messages.length > 0) {
            dailyTrainMessages.push(...dailyTrain.messages);
          }
        }

        if (liveMatch.home.teamId === career.userTeamId) {
          updatedTeams = creditUserHomeMatchdayRevenue({
            teams: updatedTeams,
            schedule: updatedSchedule,
            userTeamId: career.userTeamId,
            date: currentDate,
            seasonYear: career.seasonYear,
          });
        }
        const userWonLive =
          liveMatch.home.teamId === career.userTeamId
            ? liveMatch.home.score > liveMatch.away.score
            : liveMatch.away.score > liveMatch.home.score;
        const confEval = evaluateUserConfidenceAndFiring({
          career,
          teams: updatedTeams,
          schedule: updatedSchedule,
          userWonLastGame: userWonLive,
          dateStr: nextDate,
          round: nextRound,
        });
        if (confEval.firingNews) newNews.unshift(confEval.firingNews);

        const extraLiveMsgs = buildScoutingInboxMessages({
          individualUnlockedIds: [],
          compUnlockedIds: scoutStep.compUnlockedIds,
          completedAttributeReports: scoutStep.completedAttributeReports,
          teams: updatedTeams,
          freeAgents: cpuMarket.freeAgents,
          date: nextDate,
          round: nextRound,
        });

        let nextLastDilemmaRound = career.lastDilemmaRound ?? 0;
        if (!confEval.fired) {
          const currentUserTeam = updatedTeams.find(
            (t) => t.id === confEval.nextUserTeamId
          )!;
          const dilemmaStep = maybeCreateMatchdayDilemma({
            teams: updatedTeams,
            schedule: updatedSchedule,
            userTeam: currentUserTeam,
            round: nextRound,
            lastDilemmaRound: nextLastDilemmaRound,
            date: nextDate,
            boardConfidence: confEval.nextConfidence,
            boardObjective: confEval.nextBoardObjective,
            existingMessages: [
              ...extraLiveMsgs,
              ...dailyTrainMessages,
              ...(career.messages ?? []),
            ],
          });
          if (dilemmaStep.dilemmaMessage) {
            extraLiveMsgs.unshift(dilemmaStep.dilemmaMessage);
          }
          nextLastDilemmaRound = dilemmaStep.nextLastDilemmaRound;
        }

        const liveMessages = [
          ...(confEval.firingMessage ? [confEval.firingMessage] : []),
          ...initCupRes.messages,
          ...extraLiveMsgs,
          ...dailyTrainMessages,
          ...(career.messages ?? []),
        ].slice(0, 60);

        const baseProf =
          career.managerProfile ?? createDefaultManagerProfile(career.managerName);
        const syncedTeamPlays =
          updatedTeams.find((t) => t.id === confEval.nextUserTeamId)?.tactics
            .customPlays ?? baseProf.personalPlaybook;
        const xpOutcome = awardManagerExperience({
          profile: { ...baseProf, personalPlaybook: syncedTeamPlays },
          xpGain: userWonLive
            ? COACH_XP_SOURCES.regularWin +
              (liveMatch.home.teamId !== career.userTeamId
                ? COACH_XP_SOURCES.awayWinBonus
                : 0)
            : 10,
          wonGame: userWonLive,
          lostGame: !userWonLive,
        });
        const regClubForHistory = updatedTeams.find((t) => t.id === career.userTeamId);
        let nextProfReg = recordMatchResultInCoachHistory(
          xpOutcome.profile,
          regClubForHistory,
          career.seasonYear,
          userWonLive,
          'regular'
        );
        if (nextEuroStep?.matchStates && regClubForHistory) {
          const euroCompLabel =
            regClubForHistory.euroCup === 'EL' ? 'EuroLega' : 'EuroCup';
          for (const em of nextEuroStep.matchStates) {
            if (
              em.home.teamId !== career.userTeamId &&
              em.away.teamId !== career.userTeamId
            ) {
              continue;
            }
            const wonEm =
              em.home.teamId === career.userTeamId
                ? em.home.score > em.away.score
                : em.away.score > em.home.score;
            if (nextProfReg) {
              nextProfReg = awardManagerExperience({
                profile: nextProfReg,
                xpGain: wonEm ? COACH_XP_SOURCES.regularWin + 12 : 12,
                wonGame: wonEm,
                lostGame: !wonEm,
              }).profile;
            }
            nextProfReg = recordMatchResultInCoachHistory(
              nextProfReg,
              regClubForHistory,
              career.seasonYear,
              wonEm,
              'euro_cup',
              euroCompLabel
            );
          }
        }

        set({
          career: {
            ...career,
            userTeamId: confEval.nextUserTeamId,
            boardObjective: confEval.nextBoardObjective,
            boardConfidence: confEval.nextConfidence,
            managerProfile: nextProfReg,
            teams: updatedTeams,
            freeAgents: cpuMarket.freeAgents,
            schedule: updatedSchedule,
            currentRound: nextRound,
            currentDate: nextDate,
            phase: nextPhase,
            playoffs,
            lbaPlayout,
            coppaItalia: syncLegacyCoppaItalia(
              initCupRes.nationalCups,
              career.seasonYear
            ),
            nationalCups: initCupRes.nationalCups,
            euroLeagues: nextEuroLeagues ?? career.euroLeagues,
            scoutedPlayerIds: nextScouted,
            activeScouting: [],
            competitionScouting: scoutStep.nextCompetitionScouting,
            scoutAttributeSearches: scoutStep.nextAttributeSearches,
            lastDilemmaRound: nextLastDilemmaRound,
            incomingOffers: nextIncomingOffers,
            news: [...newNews, ...career.news].slice(0, 40),
            messages: liveMessages,
          },
          liveMatch: null,
          screen: 'dashboard',
          activeTab: 'office',
          ...(confEval.fired && confEval.firingContext
            ? {
                firingContext: confEval.firingContext,
                fastSimTarget: null,
                toast: `Esonerato da ${confEval.oldClubName}! Scegli una nuova squadra da allenare.`,
              }
            : {}),
        });
      } else {
        updatedTeams = updatedTeams.map((t) =>
          t.id === career.userTeamId
            ? updateClubHistoryAfterMatch(
                t,
                liveMatch,
                career.currentDate ??
                  getRoundDate(career.seasonYear, career.currentRound)
              )
            : t
        );
        const seriesId = liveMatch.playoffSeriesId!;
        const userLeagueIdPo =
          updatedTeams.find((t) => t.id === career.userTeamId)?.leagueId ?? 'ITA_LBA';
        const standings = computePostseasonStandings(updatedTeams, career.schedule, userLeagueIdPo);

        const stepSeriesWithLiveOrSim = (s: NonNullable<typeof career.lbaPlayout>) => {
          const gameId = `${s.id}_g${s.games.length + 1}`;
          if (s.id === seriesId) {
            return appendGameToSeries(s, liveMatch, gameId, career.currentDate);
          }
          if (s.winnerId) return s;

          const { homeTeamId, awayTeamId } = getNextPlayoffGameTeams(s);
          const res = simulateFullMatch(
            gameId,
            career.currentRound,
            teamMap.get(homeTeamId)!,
            teamMap.get(awayTeamId)!,
            true,
            s.id
          );
          updatedTeams = applyMatchStatsToTeams(updatedTeams, res);
          updatedTeams = updateMoraleAndChemistryAfterMatch(updatedTeams, res);
          return appendGameToSeries(s, res, gameId, career.currentDate);
        };
        const treeBonusesPo = computeCoachTreeBonuses(career.managerProfile);
        updatedTeams = updateMoraleAndChemistryAfterMatch(
          updatedTeams,
          liveMatch,
          career.userTeamId,
          career.managerProfile?.attributes.lockerRoom ?? 10,
          career.managerProfile?.reputation ?? 60,
          treeBonusesPo.moraleLossReductionPct,
          treeBonusesPo.chemistryStabilityPct
        );

        let updatedPlayoffs = career.playoffs.map(stepSeriesWithLiveOrSim);
        const updatedLbaPlayout = career.lbaPlayout
          ? stepSeriesWithLiveOrSim(career.lbaPlayout)
          : undefined;

        const advanced = checkAndAdvancePlayoffs(updatedPlayoffs, standings);
        updatedPlayoffs = advanced.playoffs;
        const playoutResolved = !updatedLbaPlayout || Boolean(updatedLbaPlayout.winnerId);
        const postSeasonFinished = Boolean(advanced.championTeamId) && playoutResolved;

        const totalRoundsPo = getUserLeagueTotalRounds(updatedTeams, career.userTeamId);
        const currentPoDate =
          career.currentDate ??
          getRoundDate(career.seasonYear, career.currentRound, totalRoundsPo);
        const nextPoRound = career.currentRound + 1;
        const targetPoDate = getRoundDate(career.seasonYear, nextPoRound, totalRoundsPo);
        const nextPlayoffDate =
          targetPoDate > currentPoDate ? targetPoDate : addDays(currentPoDate, 3);
        const elapsedPoDays = Math.max(1, daysBetween(currentPoDate, nextPlayoffDate));
        if (liveMatch.home.teamId === career.userTeamId) {
          updatedTeams = creditUserHomeMatchdayRevenue({
            teams: updatedTeams,
            schedule: career.schedule,
            userTeamId: career.userTeamId,
            date: currentPoDate,
            seasonYear: career.seasonYear,
          });
        }
        let nextEuroPo = career.euroLeagues;
        const userEuroResultsPo: boolean[] = [];
        const dailyTrainPoNews: typeof career.news = [];
        const dailyTrainPoMessages: NonNullable<typeof career.messages> = [];
        for (let d = 1; d <= elapsedPoDays; d++) {
          const stepDate = addDays(currentPoDate, d);
          const dailyTrainPo = advanceDailyIndividualTrainingPrograms({
            teams: updatedTeams,
            userTeamId: career.userTeamId,
            currentDate: stepDate,
            round: nextPoRound,
            managerYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
          });
          updatedTeams = dailyTrainPo.teams;
          if (nextEuroPo) {
            // Le fasi finali europee proseguono anche nei giorni tra una gara e l'altra
            const euroStep = simulateEuroMatchesForDate(
              nextEuroPo,
              updatedTeams,
              stepDate,
              career.seasonYear
            );
            nextEuroPo = euroStep.euroLeagues;
            updatedTeams = euroStep.teams;
            dailyTrainPoNews.unshift(...euroStep.news);
            for (const em of euroStep.matchStates) {
              const isHome = em.home.teamId === career.userTeamId;
              if (!isHome && em.away.teamId !== career.userTeamId) continue;
              userEuroResultsPo.push(
                isHome ? em.home.score > em.away.score : em.away.score > em.home.score
              );
            }
          }
          if (dailyTrainPo.news.length > 0) dailyTrainPoNews.push(...dailyTrainPo.news);
          if (dailyTrainPo.messages.length > 0) {
            dailyTrainPoMessages.push(...dailyTrainPo.messages);
          }
        }

        const userWonPo =
          liveMatch.home.teamId === career.userTeamId
            ? liveMatch.home.score > liveMatch.away.score
            : liveMatch.away.score > liveMatch.home.score;
        const wonChampionship = advanced.championTeamId === career.userTeamId;
        const baseProfPo =
          career.managerProfile ?? createDefaultManagerProfile(career.managerName);
        const syncedPoPlays =
          updatedTeams.find((t) => t.id === career.userTeamId)?.tactics.customPlays ??
          baseProfPo.personalPlaybook;
        const xpOutcomePo = awardManagerExperience({
          profile: { ...baseProfPo, personalPlaybook: syncedPoPlays },
          xpGain:
            (userWonPo ? COACH_XP_SOURCES.playoffWin : 14) +
            (wonChampionship ? COACH_XP_SOURCES.leagueTrophy : 0),
          wonGame: userWonPo,
          lostGame: !userWonPo,
          wonTrophy: wonChampionship,
        });
        const poClubForHistory = updatedTeams.find((t) => t.id === career.userTeamId);
        let nextProfPo = recordMatchResultInCoachHistory(
          xpOutcomePo.profile,
          poClubForHistory,
          career.seasonYear,
          userWonPo,
          'playoff'
        );
        for (const wonEm of userEuroResultsPo) {
          nextProfPo = recordMatchResultInCoachHistory(
            awardManagerExperience({
              profile: nextProfPo ?? xpOutcomePo.profile,
              xpGain: wonEm ? COACH_XP_SOURCES.regularWin + 12 : 12,
              wonGame: wonEm,
              lostGame: !wonEm,
            }).profile,
            poClubForHistory,
            career.seasonYear,
            wonEm,
            'euro_cup',
            poClubForHistory?.euroCup === 'EL' ? 'EuroLega' : 'EuroCup'
          );
        }

        set({
          career: {
            ...career,
            managerProfile: nextProfPo,
            teams: updatedTeams,
            playoffs: updatedPlayoffs,
            lbaPlayout: updatedLbaPlayout,
            euroLeagues: nextEuroPo,
            phase: postSeasonFinished ? 'finished' : 'playoffs',
            championTeamId: advanced.championTeamId,
            currentRound: career.currentRound + 1,
            currentDate: nextPlayoffDate,
            news: [...dailyTrainPoNews, ...career.news].slice(0, 40),
            messages: [...dailyTrainPoMessages, ...(career.messages ?? [])].slice(
              0,
              60
            ),
          },
          liveMatch: null,
          screen: 'dashboard',
          activeTab: 'playoffs_hub',
        });
      }
    },
  };
}
