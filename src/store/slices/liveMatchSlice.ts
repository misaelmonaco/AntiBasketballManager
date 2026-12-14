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
import {
  applyWeeklyTrainingAndRecovery,
  updateMoraleAndChemistryAfterMatch,
} from '../../engine/clubEngine';
import { advanceDailyIndividualTrainingPrograms } from '../../engine/trainingProgramEngine';
import { validateRoster6Plus6 } from '../../engine/ratings';
import {
  advanceCoppaItaliaIfReady,
  buildUnrestrictedEuroTeam,
  commitUserEuroMatchResult,
  getNextUserEuroMatch,
  getUserLeagueTotalRounds,
  simulateEuroMatchesForDate,
} from '../../engine/competitionsEngine';
import { advanceCareerToNextSeason } from '../../engine/seasonTransition';
import { runCpuInSeasonMarket } from '../../engine/cpuMarketEngine';
import {
  applyTimeoutTactics,
  callTimeout,
  initMatchState,
  simulateFullMatch,
  simulateNextPossession,
  substitutePlayer,
} from '../../engine/matchSimulator';
import {
  applyMatchStatsToTeams,
  checkAndAdvancePlayoffs,
  computeStandings,
  createLbaPlayoutSeries,
  createPlayoffQuarterfinals,
  generateRoundNews,
  getNextPlayoffGameTeams,
} from '../../engine/seasonEngine';
import { saveCareerToSlot } from '../../services/saveService';
import {
  applyFriendlyResultToCareer,
  buildGameSummaryBox,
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

      // 1. Se la prossima partita cronologica è di EuroLega o EuroCup (infrasettimanale), avviala LIVE con rosa libera
      const nextEuro = getNextUserEuroMatch(career);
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
        userIsHome ? autoSubUser : true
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
          userIsHome ? autoSubUser : true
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
      const { liveMatch, career } = get();
      if (!liveMatch || !career || liveMatch.finished) return;
      const homeTeam = career.teams.find((t) => t.id === liveMatch.home.teamId)!;
      const awayTeam = career.teams.find((t) => t.id === liveMatch.away.teamId)!;
      let safety = 0;
      while (!liveMatch.finished && safety < 500) {
        simulateNextPossession(liveMatch, homeTeam, awayTeam, true);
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

        const nextCareer = {
          ...career,
          teams: committed.teams,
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
        const otherGames = career.schedule.filter(
          (g) => g.round === round && !g.played && g.id !== liveMatch.gameId
        );

        const simResults = new Map<string, MatchState>();
        simResults.set(liveMatch.gameId, liveMatch);

        for (const g of otherGames) {
          const ht = teamMap.get(g.homeTeamId)!;
          const at = teamMap.get(g.awayTeamId)!;
          const res = simulateFullMatch(g.id, round, ht, at, false);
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

        const updatedSchedule = career.schedule.map((g) => {
          const res = simResults.get(g.id);
          if (!res) return g;
          return {
            ...g,
            played: true,
            homeScore: res.home.score,
            awayScore: res.away.score,
            summary: buildGameSummaryBox(res),
          };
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
        const totalRounds = getUserLeagueTotalRounds(updatedTeams, career.userTeamId);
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
        const coppaRes = career.coppaItalia
          ? advanceCoppaItaliaIfReady(
              career.coppaItalia,
              updatedTeams,
              updatedSchedule,
              round
            )
          : { coppaItalia: undefined, news: undefined };
        if (coppaRes.news) newNews.unshift(coppaRes.news);

        if (round >= totalRounds) {
          nextRound = totalRounds + 1;
          const leagueTeams = updatedTeams.filter(
            (t) => (t.leagueId ?? 'ITA_LBA') === userLeagueId
          );
          const leagueSchedule = updatedSchedule.filter(
            (g) => (g.leagueId ?? 'ITA_LBA') === userLeagueId
          );
          const standings = computeStandings(leagueTeams, leagueSchedule);
          if (userLeagueId === 'ITA_B_INT') {
            nextPhase = 'finished';
            playoffs = [];
            lbaPlayout = undefined;
            newNews.unshift({
              id: `news_po_start_${Date.now()}`,
              round: nextRound,
              category: 'Lega',
              title: 'Regular Season Serie B2 Conclusa!',
              body: `Conclusa la Regular Season di Serie B2: ${
                standings[0]?.teamName ?? 'la 1ª'
              } (in B-A) e ${
                standings[1]?.teamName ?? 'la 2ª'
              } (in B-B) sono promosse direttamente in Serie B Nazionale!`,
            });
          } else {
            nextPhase = 'playoffs';
            playoffs = createPlayoffQuarterfinals(standings, userLeagueId);
            lbaPlayout =
              userLeagueId === 'ITA_LBA' ? createLbaPlayoutSeries(standings) : undefined;
            newNews.unshift({
              id: `news_po_start_${Date.now()}`,
              round: nextRound,
              category: 'Lega',
              title: 'Iniziano i Playoff!',
              body:
                userLeagueId === 'ITA_A2'
                  ? `Conclusa la Regular Season: ${
                      standings[0]?.teamName ?? 'la 1ª classificata'
                    } è promossa direttamente in Serie A LBA! I posti dal 2° al 9° si sfidano ai Playoff per la seconda promozione. Le ultime 2 retrocedono in Serie B.`
                  : userLeagueId === 'ITA_LBA'
                  ? 'Conclusa la Regular Season: le prime 8 si sfidano ai Playoff (al meglio delle 5 gare). La 16ª retrocede in A2; 14ª vs 15ª al Playout salvezza!'
                  : 'Conclusa la Regular Season: le prime 8 squadre si sfidano ai Playoff per la promozione in Serie A2. L\'ultima classificata retrocede in Serie B2.',
            });
          }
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
          newNews.unshift({
            id: `news_offer_${Date.now()}`,
            round: nextRound,
            category: 'Mercato',
            title:
              incoming.offerType === 'loan'
                ? `Richiesta di Prestito per ${incoming.playerName}`
                : `Offerta di Buyout per ${incoming.playerName}`,
            body:
              incoming.offerType === 'loan'
                ? `${incoming.fromTeamName} chiede ${incoming.playerName} in prestito (copertura ingaggio ${
                    incoming.loanSalarySharePct ?? 75
                  }%). Controlla il Mercato.`
                : `${incoming.fromTeamName} offre €${incoming.buyoutAmount.toLocaleString(
                    'it-IT'
                  )} per attivare la clausola di ${incoming.playerName}. Controlla il Mercato.`,
          });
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

        set({
          career: {
            ...career,
            userTeamId: confEval.nextUserTeamId,
            boardObjective: confEval.nextBoardObjective,
            boardConfidence: confEval.nextConfidence,
            managerProfile: xpOutcome.profile,
            teams: updatedTeams,
            freeAgents: cpuMarket.freeAgents,
            schedule: updatedSchedule,
            currentRound: nextRound,
            currentDate: nextDate,
            phase: nextPhase,
            playoffs,
            lbaPlayout,
            coppaItalia: coppaRes.coppaItalia ?? career.coppaItalia,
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
        const seriesId = liveMatch.playoffSeriesId!;
        const standings = computeStandings(updatedTeams, career.schedule);

        const stepSeriesWithLiveOrSim = (s: NonNullable<typeof career.lbaPlayout>) => {
          if (s.id === seriesId) {
            const homeWon = liveMatch.home.score > liveMatch.away.score;
            const winnerTeamId = homeWon
              ? liveMatch.home.teamId
              : liveMatch.away.teamId;
            const hiWins =
              s.higherSeedWins + (winnerTeamId === s.higherSeedId ? 1 : 0);
            const loWins = s.lowerSeedWins + (winnerTeamId === s.lowerSeedId ? 1 : 0);
            const needed = Math.ceil(s.bestOf / 2);
            return {
              ...s,
              higherSeedWins: hiWins,
              lowerSeedWins: loWins,
              winnerId:
                hiWins >= needed
                  ? s.higherSeedId
                  : loWins >= needed
                  ? s.lowerSeedId
                  : undefined,
              games: [
                ...s.games,
                {
                  id: `${s.id}_g${s.games.length + 1}`,
                  date: career.currentDate,
                  homeTeamId: liveMatch.home.teamId,
                  awayTeamId: liveMatch.away.teamId,
                  homeScore: liveMatch.home.score,
                  awayScore: liveMatch.away.score,
                  summary: buildGameSummaryBox(liveMatch),
                },
              ],
            };
          }

          if (!s.winnerId) {
            const { homeTeamId, awayTeamId } = getNextPlayoffGameTeams(s);
            const ht = teamMap.get(homeTeamId)!;
            const at = teamMap.get(awayTeamId)!;
            const res = simulateFullMatch(
              `${s.id}_g${s.games.length + 1}`,
              career.currentRound,
              ht,
              at,
              true,
              s.id
            );
            const homeWon = res.home.score > res.away.score;
            const winnerTeamId = homeWon ? res.home.teamId : res.away.teamId;
            const hiWins =
              s.higherSeedWins + (winnerTeamId === s.higherSeedId ? 1 : 0);
            const loWins = s.lowerSeedWins + (winnerTeamId === s.lowerSeedId ? 1 : 0);
            const needed = Math.ceil(s.bestOf / 2);
            return {
              ...s,
              higherSeedWins: hiWins,
              lowerSeedWins: loWins,
              winnerId:
                hiWins >= needed
                  ? s.higherSeedId
                  : loWins >= needed
                  ? s.lowerSeedId
                  : undefined,
              games: [
                ...s.games,
                {
                  id: res.gameId,
                  date: career.currentDate,
                  homeTeamId: res.home.teamId,
                  awayTeamId: res.away.teamId,
                  homeScore: res.home.score,
                  awayScore: res.away.score,
                  summary: buildGameSummaryBox(res),
                },
              ],
            };
          }

          return s;
        };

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

        set({
          career: {
            ...career,
            managerProfile: xpOutcomePo.profile,
            teams: updatedTeams,
            playoffs: updatedPlayoffs,
            lbaPlayout: updatedLbaPlayout,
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
