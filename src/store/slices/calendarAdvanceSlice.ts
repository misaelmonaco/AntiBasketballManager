import {
  appendGameToSeries,
  closeRegularSeason,
  computePostseasonStandings,
  createIncomingOfferNews,
  getGamesDueForRound,
  markGamePlayed,
} from '../../engine/seasonRoundEngine';
import { getDetailLeagueId } from '../../engine/saveCompaction';
import {
  FastSimAlert,
  FastSimMatchSummary,
  FiringOfferContext,
  InboxMessage,
  MatchState,
  NewsItem,
  SeasonPhase,
  Team,
} from '../../types';
import {
  getLeagueConfig,
} from '../../data/teams';
import {
  addDays,
  getRoundDate,
  getSeasonStartDate,
  getTradeDeadlineDate,
  isWeekendDate,
  leagueUsesTradeDeadline,
} from '../../engine/calendarUtils';
import { computeAssistantTactics } from '../../engine/assistantCoachTactics';
import { updateClubHistoryAfterMatch } from '../../engine/clubHistoryEngine';
import { runTradeDeadlineDayEvent } from '../../engine/tradeDeadlineEngine';
import { simulateYouthLeagueRound } from '../../engine/youthLeagueEngine';
import {
  createClubTakeoverMessages,
  createIncomingOfferMessage,
  createInjuryAlertMessage,
  createPlayerUnhappyMessage,
} from '../../engine/messagesEngine';
import {
  closeStintOnClubChange,
  recordMatchResultInCoachHistory,
} from '../../engine/coachHistoryEngine';
import {
  awardManagerExperience,
  createDefaultManagerProfile,
  getTeamBoardObjective,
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
import { autoFixRosterLineup, validateRoster6Plus6 } from '../../engine/ratings';
import {
  getUserLeagueTotalRounds,
  simulateEuroMatchesForDate,
} from '../../engine/competitionsEngine';
import {
  createInitialNationalCups,
  initializeNationalCupsIfReady,
  simulateNationalCupMatchesForDate,
  syncLegacyCoppaItalia,
} from '../../engine/nationalCupEngine';
import {
  runCpuInSeasonMarket,
  runCpuOffseasonWave,
} from '../../engine/cpuMarketEngine';
import { advancePendingFreeAgentOffersOneDay } from '../../engine/freeAgencyEngine';
import { simulateFullMatch } from '../../engine/matchSimulator';
import {
  applyMatchStatsToTeams,
  checkAndAdvancePlayoffs,
  generateRoundNews,
  getNextPlayoffGameTeams,
} from '../../engine/seasonEngine';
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

type CalendarAdvanceSliceKeys =
  | 'acceptCoachingJobAfterFiring'
  | 'startRegularSeasonFromOffseason'
  | 'scheduleFriendlyMatch'
  | 'cancelFriendlyMatch'
  | 'advanceOneDay';

export function createCalendarAdvanceSlice(
  set: StoreSet,
  get: StoreGet
): Pick<GameStore, CalendarAdvanceSliceKeys> {
  return {
    acceptCoachingJobAfterFiring: (newTeamId) => {
      const { career, firingContext } = get();
      if (!career) return;
      if (firingContext && newTeamId === firingContext.oldClubId) return;
      const newClub = career.teams.find((t) => t.id === newTeamId);
      if (!newClub) return;

      const newObjective = getTeamBoardObjective(newClub.prestige);
      const leagueCfg = getLeagueConfig(newClub.leagueId);
      const dateStr =
        firingContext?.dateStr ??
        career.currentDate ??
        getRoundDate(career.seasonYear, career.currentRound);
      const round = firingContext?.round ?? career.currentRound;
      const oldClub = career.teams.find((t) => t.id === career.userTeamId);
      const welcomeMsgs = createClubTakeoverMessages({
        team: newClub,
        managerName: career.managerName,
        boardObjective: newObjective,
        leagueName: leagueCfg.name,
        seasonYear: career.seasonYear,
        date: dateStr,
        round,
        previousClubName: oldClub?.name,
      });

      const hireNews: NewsItem = {
        id: `news_hire_${Date.now()}`,
        round,
        category: 'Lega',
        title: `UFFICIALE: ${newClub.shortName} affida la panchina a Coach ${career.managerName}`,
        body: `Dopo la fine della precedente esperienza, Coach ${career.managerName} riparte subito da ${newClub.name} in ${leagueCfg.name}. Obiettivo dichiarato: "${newObjective}".`,
      };

      const coachPlays = career.managerProfile?.personalPlaybook ?? [];
      const teamsWithPlaybook =
        coachPlays.length > 0
          ? career.teams.map((t) =>
              t.id === newClub.id
                ? {
                    ...t,
                    tactics: {
                      ...t.tactics,
                      customPlays: coachPlays.map((cp) => ({ ...cp })),
                    },
                  }
                : t
            )
          : career.teams;

      const updatedManagerOnHire = closeStintOnClubChange({
        profile: career.managerProfile,
        oldTeam: oldClub,
        newTeam: newClub,
        seasonYear: career.seasonYear,
        outcome: 'esonerato',
      });

      set({
        career: {
          ...career,
          userTeamId: newClub.id,
          managerProfile: updatedManagerOnHire,
          teams: teamsWithPlaybook,
          boardObjective: newObjective,
          boardConfidence: 70,
          regulationAlert: undefined,
          incomingOffers: [],
          messages: welcomeMsgs,
          news: [hireNews, ...career.news].slice(0, 40),
        },
        firingContext: null,
        activeChatModal: null,
        fastSimTarget: null,
        rosterComplianceModalOpen: false,
        inspectedTeamId: null,
        screen: 'dashboard',
        activeTab: 'office',
        toast: `Nuova avventura sulla panchina di ${newClub.name}!`,
      });
    },

    startRegularSeasonFromOffseason: () => {
      const { career } = get();
      if (!career) return { ok: false, error: 'Nessuna carriera attiva.' };
      if (career.phase !== 'offseason') {
        return { ok: false, error: 'Non sei in Offseason.' };
      }
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      if (!userTeam) return { ok: false, error: 'Squadra utente non trovata.' };

      const validation = validateRoster6Plus6(
        userTeam.roster,
        userTeam.leagueId,
        userTeam.lbaRosterFormat
      );
      if (!validation.valid) {
        set({ rosterComplianceModalOpen: true });
        return { ok: false, error: validation.errors[0] };
      }

      const seasonStart = getSeasonStartDate(career.seasonYear);
      const currentDate = career.currentDate ?? seasonStart;
      const nextDate = currentDate < seasonStart ? seasonStart : currentDate;

      const resolvedFa = advancePendingFreeAgentOffersOneDay({
        career,
        teams: career.teams,
        freeAgents: career.freeAgents,
        nextDate,
        forceResolve: true,
      });

      set({
        career: {
          ...career,
          teams: resolvedFa.teams,
          freeAgents: resolvedFa.freeAgents,
          pendingFreeAgentOffers: [],
          recentFreeAgentOutcomes: [
            ...resolvedFa.outcomes,
            ...(career.recentFreeAgentOutcomes ?? []),
          ].slice(0, 12),
          scoutedPlayerIds: resolvedFa.scoutedPlayerIds,
          phase: 'regular',
          currentRound: 1,
          currentDate: nextDate,
          news: [...resolvedFa.news, ...career.news].slice(0, 40),
          messages: [...resolvedFa.messages, ...(career.messages ?? [])].slice(0, 60),
        },
        ...(resolvedFa.outcomes.length > 0
          ? { freeAgencyOutcomeModal: resolvedFa.outcomes }
          : {}),
        rosterComplianceModalOpen: false,
        toast: `Regular Season ${career.seasonYear}/${String(
          career.seasonYear + 1
        ).slice(-2)} avviata!`,
      });
      return { ok: true };
    },

    scheduleFriendlyMatch: (opponentTeamId, date, isHome) => {
      const { career } = get();
      if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
      if (career.phase !== 'offseason') {
        return {
          ok: false,
          message: 'Le amichevoli possono essere organizzate solo prima dell’inizio della stagione.',
        };
      }
      const userTeam = career.teams.find((t) => t.id === career.userTeamId);
      const opponent = career.teams.find((t) => t.id === opponentTeamId);
      if (!userTeam || !opponent || opponent.id === userTeam.id) {
        return { ok: false, message: 'Avversario non valido.' };
      }
      const currentDate = career.currentDate ?? `${career.seasonYear}-07-01`;
      const seasonStart = getSeasonStartDate(career.seasonYear);
      if (date <= currentDate || date >= seasonStart) {
        return {
          ok: false,
          message: `Scegli una data compresa tra domani e il giorno prima del campionato (${seasonStart}).`,
        };
      }
      const existing = career.friendlies ?? [];
      if (existing.length >= 6) {
        return { ok: false, message: 'Limite massimo di 6 amichevoli pre-stagionali raggiunto.' };
      }
      if (existing.some((f) => f.date === date)) {
        return { ok: false, message: 'Hai già un’amichevole programmata in questa data.' };
      }

      const newFriendly = {
        id: `friendly_${date}_${Date.now().toString(36)}`,
        date,
        homeTeamId: isHome ? userTeam.id : opponent.id,
        awayTeamId: isHome ? opponent.id : userTeam.id,
        played: false,
      };
      const updated = [...existing, newFriendly].sort((a, b) => a.date.localeCompare(b.date));
      set({
        career: { ...career, friendlies: updated },
        toast: `Amichevole fissata contro ${opponent.shortName} per il ${date}.`,
      });
      return { ok: true, message: `Amichevole fissata contro ${opponent.name}!` };
    },

    cancelFriendlyMatch: (friendlyId) => {
      const { career } = get();
      if (!career) return;
      const filtered = (career.friendlies ?? []).filter(
        (f) => !(f.id === friendlyId && !f.played)
      );
      set({
        career: { ...career, friendlies: filtered },
        toast: 'Amichevole annullata.',
      });
    },

    advanceOneDay: (isFastSim = false) => {
      const { career, firingContext } = get();
      if (!career) {
        return { advanced: false, newDate: '' };
      }
      const currentDate =
        career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound);

      if (firingContext) {
        return {
          advanced: false,
          newDate: currentDate,
          alert: {
            reason: 'coach_fired',
            title: `Esonero da ${firingContext.oldClubName}`,
            message:
              'Scegli una nuova panchina tra le squadre disponibili per continuare la carriera.',
            date: currentDate,
          },
        };
      }

      if (career.phase === 'finished') {
        return {
          advanced: false,
          newDate: currentDate,
          alert: {
            reason: 'season_finished',
            title: 'Stagione Conclusa',
            message:
              'La stagione è terminata. Consulta il tabellone finale o inizia una nuova carriera.',
            date: currentDate,
          },
        };
      }

      const ignoreAlerts = Boolean(career.ignoreFastSimAlerts);
      let updatedTeams = career.teams;
      let updatedFreeAgents = career.freeAgents;
      let updatedSchedule = career.schedule;
      let updatedPlayoffs = career.playoffs;
      let updatedLbaPlayout = career.lbaPlayout;
      let nextRound = career.currentRound;
      let nextPhase: SeasonPhase = career.phase;
      let championTeamId = career.championTeamId;
      let newNews = [...career.news];
      let nextIncomingOffers = [...career.incomingOffers];
      let userMatchPlayed: FastSimMatchSummary | undefined;
      let userRegularWon: boolean | null = null;
      let userPlayoffWon: boolean | null = null;
      const userCupOutcomes: boolean[] = [];
      let newStarterBuyoutOffer = false;

      const isObserver = Boolean(career.observerMode);
      const prevUserTeam = updatedTeams.find((t) => t.id === career.userTeamId);
      const prevInjuredIds = new Set(
        (prevUserTeam?.roster ?? []).filter((p) => p.injuryWeeks > 0).map((p) => p.id)
      );

      const scoutStep = stepScoutingAssignments({
        activeScouting: career.activeScouting,
        competitionScouting: career.competitionScouting ?? [],
        scoutAttributeSearches: career.scoutAttributeSearches ?? [],
        scoutedPlayerIds: career.scoutedPlayerIds,
        teams: updatedTeams,
        freeAgents: updatedFreeAgents,
        userTeamId: career.userTeamId,
        days: 1,
      });
      const remainingScouting = scoutStep.remainingScouting;
      const nextCompetitionScouting = scoutStep.nextCompetitionScouting;
      const nextAttributeSearches = scoutStep.nextAttributeSearches;
      const completedAttributeReports = scoutStep.completedAttributeReports;
      const unlockedIds = scoutStep.individualUnlockedIds;
      const compUnlockedIds = scoutStep.compUnlockedIds;
      const nextScouted = scoutStep.nextScouted;

      let nextEuroLeagues = career.euroLeagues;
      let nextNationalCups =
        career.nationalCups ?? createInitialNationalCups(career.seasonYear);
      let nextCoppaItalia = syncLegacyCoppaItalia(
        nextNationalCups,
        career.seasonYear
      );
      let userWonCupMatch = false;
      let userWonCupTrophy = false;
      const cupMessages: InboxMessage[] = [];
      const totalRounds = getUserLeagueTotalRounds(updatedTeams, career.userTeamId);
      const userLeagueId = prevUserTeam?.leagueId ?? 'ITA_LBA';

      if (career.phase === 'offseason') {
        const nextDate = addDays(currentDate, 1);
        const seasonStart = getSeasonStartDate(career.seasonYear);
        if (nextDate >= seasonStart) {
          const userTeamNow = updatedTeams.find((t) => t.id === career.userTeamId);
          let validation =
            !isObserver && userTeamNow
              ? validateRoster6Plus6(
                  userTeamNow.roster,
                  userTeamNow.leagueId,
                  userTeamNow.lbaRosterFormat
                )
              : { valid: true, errors: [], warnings: [], activeCount: 12, itaCount: 6, foreignCount: 6, minIta: 6, maxForeign: 6, minActive: 7, maxActive: 12, ruleLabel: '' };
          if (!isObserver && userTeamNow && !validation.valid && isFastSim && ignoreAlerts) {
            updatedTeams = updatedTeams.map((t) =>
              t.id === career.userTeamId
                ? {
                    ...t,
                    roster: autoFixRosterLineup(
                      t.roster,
                      t.leagueId,
                      t.lbaRosterFormat ?? '6+6'
                    ),
                  }
                : t
            );
            const fixedUserTeam = updatedTeams.find(
              (t) => t.id === career.userTeamId
            )!;
            validation = validateRoster6Plus6(
              fixedUserTeam.roster,
              fixedUserTeam.leagueId,
              fixedUserTeam.lbaRosterFormat
            );
          }
          if (!isObserver && !validation.valid) {
            set({ rosterComplianceModalOpen: true });
            return {
              advanced: false,
              newDate: currentDate,
              alert: {
                reason: 'rule_6_6',
                title: `Roster Non Conforme (${validation.ruleLabel})`,
                message: `${validation.errors[0]} Adegua la squadra alle regole del campionato per iniziare la Regular Season.`,
                date: currentDate,
              },
            };
          }
          const dailyTrain = advanceDailyIndividualTrainingPrograms({
            teams: updatedTeams,
            userTeamId: career.userTeamId,
            currentDate: seasonStart,
            round: 1,
            managerYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
          });
          updatedTeams = dailyTrain.teams;

          const resolvedFa = advancePendingFreeAgentOffersOneDay({
            career,
            teams: updatedTeams,
            freeAgents: updatedFreeAgents,
            nextDate: seasonStart,
            forceResolve: true,
          });
          updatedTeams = resolvedFa.teams;
          updatedFreeAgents = resolvedFa.freeAgents;

          set({
            career: {
              ...career,
              teams: updatedTeams,
              freeAgents: updatedFreeAgents,
              pendingFreeAgentOffers: [],
              recentFreeAgentOutcomes: [
                ...resolvedFa.outcomes,
                ...(career.recentFreeAgentOutcomes ?? []),
              ].slice(0, 12),
              activeScouting: remainingScouting,
              competitionScouting: nextCompetitionScouting,
              scoutAttributeSearches: nextAttributeSearches,
              scoutedPlayerIds: Array.from(
                new Set([...nextScouted, ...resolvedFa.scoutedPlayerIds])
              ),
              phase: 'regular',
              currentRound: 1,
              currentDate: seasonStart,
              news: [...resolvedFa.news, ...dailyTrain.news, ...career.news].slice(0, 40),
              messages: [
                ...resolvedFa.messages,
                ...dailyTrain.messages,
                ...(career.messages ?? []),
              ].slice(0, 60),
            },
            rosterComplianceModalOpen: false,
          });
          return {
            advanced: true,
            newDate: seasonStart,
            phaseChangedTo: 'regular',
          };
        }

        const dailyTrain = advanceDailyIndividualTrainingPrograms({
          teams: updatedTeams,
          userTeamId: career.userTeamId,
          currentDate: nextDate,
          round: career.currentRound,
          managerYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
        });
        updatedTeams = dailyTrain.teams;

        // Simula eventuale amichevole pre-stagionale fissata per nextDate
        const scheduledFriendly = (career.friendlies ?? []).find(
          (f) => !f.played && f.date === nextDate
        );
        let nextFriendlies = career.friendlies ?? [];
        const friendlyNews: NewsItem[] = [];
        let friendlyToast: string | undefined;

        // Ondata periodica di mercato estivo CPU (giorni 1, 8, 15, 22 del mese)
        // Protegge eventuali Free Agent in trattativa pendente dell'utente
        const pendingBidPlayerIds = new Set(
          (career.pendingFreeAgentOffers ?? []).map((o) => o.playerId)
        );
        const dayOfMonth = Number(nextDate.slice(8, 10)) || 1;
        if (dayOfMonth === 1 || dayOfMonth === 8 || dayOfMonth === 15 || dayOfMonth === 22) {
          const protectedFa = updatedFreeAgents.filter((p) =>
            pendingBidPlayerIds.has(p.id)
          );
          const wavePool = updatedFreeAgents.filter(
            (p) => !pendingBidPlayerIds.has(p.id)
          );
          const wave = runCpuOffseasonWave({
            teams: updatedTeams,
            freeAgents: wavePool,
            userTeamId: career.userTeamId,
            currentDate: nextDate,
          });
          updatedTeams = wave.teams;
          updatedFreeAgents = [...protectedFa, ...wave.freeAgents];
          if (wave.news.length > 0) {
            friendlyNews.push(...wave.news);
          }
        }

        // Avanza di 1 giorno tutte le trattative Free Agency aperte (stile NBA 2K)
        const faStep = advancePendingFreeAgentOffersOneDay({
          career,
          teams: updatedTeams,
          freeAgents: updatedFreeAgents,
          nextDate,
        });
        updatedTeams = faStep.teams;
        updatedFreeAgents = faStep.freeAgents;
        if (faStep.news.length > 0) {
          friendlyNews.push(...faStep.news);
        }
        if (faStep.toast && !friendlyToast) {
          friendlyToast = faStep.toast;
        }

        if (scheduledFriendly) {
          const homeT = updatedTeams.find((t) => t.id === scheduledFriendly.homeTeamId);
          const awayT = updatedTeams.find((t) => t.id === scheduledFriendly.awayTeamId);
          if (homeT && awayT) {
            const simFriendly = simulateFullMatch(
              scheduledFriendly.id,
              0,
              homeT,
              awayT,
              false
            );
            const applied = applyFriendlyResultToCareer(
              career,
              scheduledFriendly.id,
              simFriendly,
              updatedTeams
            );
            nextFriendlies = applied.friendlies;
            updatedTeams = applied.teams;
            friendlyNews.push(applied.newsItem);
            friendlyToast = `Amichevole: ${homeT.shortName} ${simFriendly.home.score} - ${simFriendly.away.score} ${awayT.shortName}`;
          }
        }

        set({
          career: {
            ...career,
            teams: updatedTeams,
            freeAgents: updatedFreeAgents,
            pendingFreeAgentOffers: faStep.pendingOffers,
            recentFreeAgentOutcomes: [
              ...faStep.outcomes,
              ...(career.recentFreeAgentOutcomes ?? []),
            ].slice(0, 12),
            friendlies: nextFriendlies,
            activeScouting: remainingScouting,
            competitionScouting: nextCompetitionScouting,
            scoutAttributeSearches: nextAttributeSearches,
            scoutedPlayerIds: Array.from(
              new Set([...nextScouted, ...faStep.scoutedPlayerIds])
            ),
            currentDate: nextDate,
            news: [...friendlyNews, ...dailyTrain.news, ...career.news].slice(0, 40),
            messages: [
              ...faStep.messages,
              ...dailyTrain.messages,
              ...(career.messages ?? []),
            ].slice(0, 60),
          },
          ...(faStep.outcomes.length > 0 && !isFastSim
            ? { freeAgencyOutcomeModal: faStep.outcomes }
            : {}),
          ...(friendlyToast && !isFastSim ? { toast: friendlyToast } : {}),
        });
        return { advanced: true, newDate: nextDate };
      }

      const roundDate = getRoundDate(career.seasonYear, career.currentRound, totalRounds);
      const isMatchDay = currentDate >= roundDate && isWeekendDate(currentDate);

      if (isMatchDay) {
        let userTeamBeforeMatch = updatedTeams.find(
          (t) => t.id === career.userTeamId
        );
        if (!isObserver && userTeamBeforeMatch?.tactics.delegateToAssistant) {
          let oppTeam: Team | undefined;
          if (career.phase === 'regular') {
            const userGame = updatedSchedule.find(
              (g) =>
                g.round === career.currentRound &&
                !g.played &&
                (g.homeTeamId === userTeamBeforeMatch!.id ||
                  g.awayTeamId === userTeamBeforeMatch!.id)
            );
            if (userGame) {
              const oppId =
                userGame.homeTeamId === userTeamBeforeMatch.id
                  ? userGame.awayTeamId
                  : userGame.homeTeamId;
              oppTeam = updatedTeams.find((t) => t.id === oppId);
            }
          } else if (career.phase === 'playoffs') {
            const series = career.playoffs.find(
              (s) =>
                !s.winnerId &&
                (s.higherSeedId === userTeamBeforeMatch!.id ||
                  s.lowerSeedId === userTeamBeforeMatch!.id)
            );
            if (series) {
              const oppId =
                series.higherSeedId === userTeamBeforeMatch.id
                  ? series.lowerSeedId
                  : series.higherSeedId;
              oppTeam = updatedTeams.find((t) => t.id === oppId);
            }
          }
          const { tactics } = computeAssistantTactics(userTeamBeforeMatch, oppTeam);
          updatedTeams = updatedTeams.map((t) =>
            t.id === career.userTeamId ? { ...t, tactics } : t
          );
          userTeamBeforeMatch = updatedTeams.find((t) => t.id === career.userTeamId);
        }
        let validation =
          !isObserver && userTeamBeforeMatch
            ? validateRoster6Plus6(
                userTeamBeforeMatch.roster,
                userTeamBeforeMatch.leagueId,
                userTeamBeforeMatch.lbaRosterFormat
              )
            : { valid: true, errors: [], warnings: [], activeCount: 12, itaCount: 6, foreignCount: 6, minIta: 6, maxForeign: 6, minActive: 7, maxActive: 12, ruleLabel: '' };

        if (!isObserver && userTeamBeforeMatch && !validation.valid) {
          if (isFastSim && ignoreAlerts) {
            updatedTeams = updatedTeams.map((t) =>
              t.id === career.userTeamId
                ? {
                    ...t,
                    roster: autoFixRosterLineup(
                      t.roster,
                      t.leagueId,
                      t.lbaRosterFormat ?? '6+6'
                    ),
                  }
                : t
            );
            const recheckedTeam = updatedTeams.find(
              (t) => t.id === career.userTeamId
            )!;
            validation = validateRoster6Plus6(
              recheckedTeam.roster,
              recheckedTeam.leagueId,
              recheckedTeam.lbaRosterFormat
            );
          }

          if (!validation.valid) {
            set({ rosterComplianceModalOpen: true });
            return {
              advanced: false,
              newDate: currentDate,
              alert: {
                reason: 'rule_6_6',
                title: `Violazione ${validation.ruleLabel}`,
                message: `${validation.errors[0]} Adegua il roster alle regole del campionato prima della partita.`,
                date: currentDate,
              },
            };
          }
        }

        if (career.phase === 'regular') {
          const round = career.currentRound;
          const roundGames = getGamesDueForRound(updatedSchedule, round, totalRounds);
          const teamMap = new Map(updatedTeams.map((t) => [t.id, t]));
          const simResults = new Map<string, MatchState>();

          for (const g of roundGames) {
            const ht = teamMap.get(g.homeTeamId)!;
            const at = teamMap.get(g.awayTeamId)!;
            const res = simulateFullMatch(g.id, g.round, ht, at, false);
            simResults.set(g.id, res);
            updatedTeams = applyMatchStatsToTeams(updatedTeams, res);
            const treeBonusesMorale = computeCoachTreeBonuses(career.managerProfile);
            updatedTeams = updateMoraleAndChemistryAfterMatch(
              updatedTeams,
              res,
              career.userTeamId,
              career.managerProfile?.attributes.lockerRoom ?? 10,
              career.managerProfile?.reputation ?? 60,
              treeBonusesMorale.moraleLossReductionPct,
              treeBonusesMorale.chemistryStabilityPct
            );

            if (ht.id === career.userTeamId || at.id === career.userTeamId) {
              const userIsHome = ht.id === career.userTeamId;
              updatedTeams = updatedTeams.map((t) =>
                t.id === career.userTeamId
                  ? updateClubHistoryAfterMatch(t, res, currentDate)
                  : t
              );
              if (userIsHome) {
                updatedTeams = creditUserHomeMatchdayRevenue({
                  teams: updatedTeams,
                  schedule: updatedSchedule,
                  userTeamId: career.userTeamId,
                  date: currentDate,
                  seasonYear: career.seasonYear,
                });
              }
              const userWon = userIsHome
                ? res.home.score > res.away.score
                : res.away.score > res.home.score;
              userRegularWon = userWon;
              userMatchPlayed = {
                date: currentDate,
                roundLabel: `Giornata ${round}`,
                homeName: ht.shortName,
                awayName: at.shortName,
                homeScore: res.home.score,
                awayScore: res.away.score,
                userWon,
                userIsHome,
              };
            }
          }

          const trainingOutcome = applyWeeklyTrainingAndRecovery(
            updatedTeams,
            round,
            career.userTeamId,
            career.managerProfile?.attributes.youthDev ?? 10
          );
          updatedTeams = trainingOutcome.teams;

          updatedSchedule = updatedSchedule.map((g) => {
            const res = simResults.get(g.id);
            if (!res) return g;
            return markGamePlayed(
              g,
              res,
              getDetailLeagueId(career.teams, career.userTeamId, isObserver)
            );
          });

          const playedRoundGames = updatedSchedule.filter((g) => g.round === round);
          newNews = [
            ...trainingOutcome.news,
            ...generateRoundNews(round, updatedTeams, playedRoundGames),
            ...newNews,
          ].slice(0, 40);

          const initCupRes = initializeNationalCupsIfReady({
            nationalCups: nextNationalCups,
            teams: updatedTeams,
            schedule: updatedSchedule,
            currentDate,
            seasonYear: career.seasonYear,
            userTeamId: career.userTeamId,
            observerMode: isObserver,
          });
          nextNationalCups = initCupRes.nationalCups;
          nextCoppaItalia = syncLegacyCoppaItalia(nextNationalCups, career.seasonYear);
          if (initCupRes.news.length > 0) {
            newNews = [...initCupRes.news, ...newNews].slice(0, 40);
          }
          if (initCupRes.messages.length > 0) {
            cupMessages.push(...initCupRes.messages);
          }

          nextRound = round + 1;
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
            updatedPlayoffs = closing.playoffs;
            updatedLbaPlayout = closing.lbaPlayout;
            newNews = [closing.news, ...newNews].slice(0, 40);
          }

          const cpuMarket = runCpuInSeasonMarket(
            updatedTeams,
            updatedFreeAgents,
            career.userTeamId,
            round
          );
          updatedTeams = cpuMarket.teams;
          updatedFreeAgents = cpuMarket.freeAgents;
          if (cpuMarket.news.length > 0) {
            newNews = [...cpuMarket.news, ...newNews].slice(0, 40);
          }

          const updatedUserTeam = updatedTeams.find((t) => t.id === career.userTeamId);
          const incoming =
            !isObserver && updatedUserTeam
              ? generateIncomingTransferOffer(
                  updatedTeams,
                  updatedUserTeam,
                  round,
                  nextIncomingOffers
                )
              : null;
          if (incoming && updatedUserTeam) {
            nextIncomingOffers = [incoming, ...nextIncomingOffers].slice(0, 10);
            const offeredPlayer = updatedUserTeam.roster.find(
              (p) => p.id === incoming.playerId
            );
            if (offeredPlayer?.rosterSlot === 'starter') {
              newStarterBuyoutOffer = true;
            }
            newNews = [createIncomingOfferNews(incoming, nextRound), ...newNews].slice(0, 40);
          }
        } else if (career.phase === 'playoffs') {
          const teamMap = new Map(updatedTeams.map((t) => [t.id, t]));
          const standings = computePostseasonStandings(updatedTeams, updatedSchedule, userLeagueId);

          const stepSeriesCpu = (s: NonNullable<typeof updatedLbaPlayout>) => {
            if (s.winnerId) return s;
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
            updatedTeams = applyMatchStatsToTeams(updatedTeams, res);
            const treeBonusesMorale = computeCoachTreeBonuses(career.managerProfile);
            updatedTeams = updateMoraleAndChemistryAfterMatch(
              updatedTeams,
              res,
              career.userTeamId,
              career.managerProfile?.attributes.lockerRoom ?? 10,
              career.managerProfile?.reputation ?? 60,
              treeBonusesMorale.moraleLossReductionPct,
              treeBonusesMorale.chemistryStabilityPct
            );

            if (ht.id === career.userTeamId || at.id === career.userTeamId) {
              const userIsHome = ht.id === career.userTeamId;
              updatedTeams = updatedTeams.map((t) =>
                t.id === career.userTeamId
                  ? updateClubHistoryAfterMatch(t, res, currentDate)
                  : t
              );
              if (userIsHome) {
                updatedTeams = creditUserHomeMatchdayRevenue({
                  teams: updatedTeams,
                  schedule: updatedSchedule,
                  userTeamId: career.userTeamId,
                  date: currentDate,
                  seasonYear: career.seasonYear,
                });
              }
              const userWon = userIsHome
                ? res.home.score > res.away.score
                : res.away.score > res.home.score;
              userPlayoffWon = userWon;
              userMatchPlayed = {
                date: currentDate,
                roundLabel: `${s.stage === 'Playout' ? 'Playout' : `Playoff ${s.stage}`} G${s.games.length + 1}`,
                homeName: ht.shortName,
                awayName: at.shortName,
                homeScore: res.home.score,
                awayScore: res.away.score,
                userWon,
                userIsHome,
              };
            }

            return appendGameToSeries(s, res, res.gameId, currentDate);
          };

          updatedPlayoffs = updatedPlayoffs.map(stepSeriesCpu);
          if (updatedLbaPlayout) {
            updatedLbaPlayout = stepSeriesCpu(updatedLbaPlayout);
          }

          const advanced = checkAndAdvancePlayoffs(updatedPlayoffs, standings);
          updatedPlayoffs = advanced.playoffs;
          const playoutDone = !updatedLbaPlayout || Boolean(updatedLbaPlayout.winnerId);
          if (advanced.championTeamId && playoutDone) {
            nextPhase = 'finished';
            championTeamId = advanced.championTeamId;
          } else if (advanced.championTeamId) {
            championTeamId = advanced.championTeamId;
          }
          nextRound = career.currentRound + 1;
        }
      }

      const nextDate = addDays(currentDate, 1);
      let nextConfidence = career.boardConfidence ?? 75;
      let nextUserTeamId = career.userTeamId;
      let nextBoardObjective = career.boardObjective;
      let firedContext: FiringOfferContext | undefined;
      const generatedMessages: InboxMessage[] = [...cupMessages];

      if (userMatchPlayed && career.phase === 'regular') {
        const confEval = evaluateUserConfidenceAndFiring({
          career,
          teams: updatedTeams,
          schedule: updatedSchedule,
          userWonLastGame: userMatchPlayed.userWon,
          dateStr: nextDate,
          round: nextRound,
        });
        nextConfidence = confEval.nextConfidence;
        nextUserTeamId = confEval.nextUserTeamId;
        nextBoardObjective = confEval.nextBoardObjective;
        if (confEval.firingMessage) generatedMessages.push(confEval.firingMessage);
        if (confEval.firingNews) {
          newNews = [confEval.firingNews, ...newNews].slice(0, 40);
        }
        if (confEval.fired && confEval.firingContext) {
          firedContext = confEval.firingContext;
        }
      }
      const treeBonuses = computeCoachTreeBonuses(career.managerProfile);
      const dailyTrain = advanceDailyIndividualTrainingPrograms({
        teams: updatedTeams,
        userTeamId: nextUserTeamId,
        currentDate: nextDate,
        round: nextRound,
        managerYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
        drillEffectivenessPct: treeBonuses.drillEffectivenessPct,
      });
      updatedTeams = dailyTrain.teams;
      if (dailyTrain.messages.length > 0) {
        generatedMessages.push(...dailyTrain.messages);
      }
      if (dailyTrain.news.length > 0) {
        newNews = [...dailyTrain.news, ...newNews].slice(0, 40);
      }

      const userTeamFinal = updatedTeams.find((t) => t.id === nextUserTeamId);

      generatedMessages.push(
        ...buildScoutingInboxMessages({
          individualUnlockedIds: unlockedIds,
          compUnlockedIds,
          completedAttributeReports,
          teams: updatedTeams,
          freeAgents: updatedFreeAgents,
          date: nextDate,
          round: nextRound,
        })
      );

      for (const p of userTeamFinal?.roster ?? []) {
        if (!prevInjuredIds.has(p.id) && p.injuryWeeks > 0) {
          generatedMessages.push(
            createInjuryAlertMessage({
              player: p,
              date: nextDate,
              round: nextRound,
              isStarter: p.rosterSlot === 'starter',
            })
          );
        }
      }

      if (nextIncomingOffers.length > career.incomingOffers.length) {
        const existingOfferIds = new Set(career.incomingOffers.map((o) => o.id));
        for (const off of nextIncomingOffers) {
          if (!existingOfferIds.has(off.id)) {
            generatedMessages.push(
              createIncomingOfferMessage({
                offer: off,
                date: nextDate,
                round: nextRound,
              })
            );
          }
        }
      }

      let nextLastDilemmaRound = career.lastDilemmaRound ?? 0;
      if (isMatchDay && !isObserver && userTeamFinal) {
        const existingMsgs = career.messages ?? [];
        const unhappy = userTeamFinal.roster.find(
          (p) =>
            (p.rosterSlot === 'starter' ||
              p.promisedRole === 'Stella della squadra') &&
            p.morale < 45 &&
            !existingMsgs.some(
              (m) => m.playerId === p.id && m.choices && !m.resolvedChoiceId
            )
        );
        if (unhappy) {
          generatedMessages.push(
            createPlayerUnhappyMessage({
              player: unhappy,
              date: nextDate,
              round: nextRound,
            })
          );
        }

        if (career.phase === 'regular' && !firedContext) {
          const dilemmaStep = maybeCreateMatchdayDilemma({
            teams: updatedTeams,
            schedule: updatedSchedule,
            userTeam: userTeamFinal,
            round: nextRound,
            lastDilemmaRound: nextLastDilemmaRound,
            date: nextDate,
            boardConfidence: nextConfidence,
            boardObjective: nextBoardObjective,
            existingMessages: [...generatedMessages, ...existingMsgs],
          });
          if (dilemmaStep.dilemmaMessage) {
            generatedMessages.unshift(dilemmaStep.dilemmaMessage);
          }
          nextLastDilemmaRound = dilemmaStep.nextLastDilemmaRound;
        }
      }

      // Coppe Nazionali (Quarti Mar, Semifinali Gio, Finale Dom nella settimana di sosta)
      if (career.phase === 'regular' || career.phase === 'playoffs') {
        const initCupDay = initializeNationalCupsIfReady({
          nationalCups: nextNationalCups,
          teams: updatedTeams,
          schedule: updatedSchedule,
          currentDate: nextDate,
          seasonYear: career.seasonYear,
          userTeamId: nextUserTeamId,
          observerMode: isObserver,
        });
        nextNationalCups = initCupDay.nationalCups;
        if (initCupDay.news.length > 0) {
          newNews = [...initCupDay.news, ...newNews].slice(0, 40);
        }
        if (initCupDay.messages.length > 0) {
          generatedMessages.push(...initCupDay.messages);
        }

        const simCupDay = simulateNationalCupMatchesForDate({
          nationalCups: nextNationalCups,
          teams: updatedTeams,
          currentDate: nextDate,
          userTeamId: nextUserTeamId,
          observerMode: isObserver,
        });
        nextNationalCups = simCupDay.nationalCups;
        updatedTeams = simCupDay.teams;
        nextCoppaItalia = syncLegacyCoppaItalia(nextNationalCups, career.seasonYear);
        if (simCupDay.news.length > 0) {
          newNews = [...simCupDay.news, ...newNews].slice(0, 40);
        }
        if (simCupDay.userCupMatchStates.length > 0) {
          const treeBonusesCup = computeCoachTreeBonuses(career.managerProfile);
          for (const cupMs of simCupDay.userCupMatchStates) {
            updatedTeams = updateMoraleAndChemistryAfterMatch(
              updatedTeams,
              cupMs,
              nextUserTeamId,
              career.managerProfile?.attributes.lockerRoom ?? 10,
              career.managerProfile?.reputation ?? 60,
              treeBonusesCup.moraleLossReductionPct,
              treeBonusesCup.chemistryStabilityPct
            );
            updatedTeams = updatedTeams.map((t) =>
              t.id === nextUserTeamId
                ? updateClubHistoryAfterMatch(t, cupMs, nextDate)
                : t
            );
            const wonCupGame =
              cupMs.home.teamId === nextUserTeamId
                ? cupMs.home.score > cupMs.away.score
                : cupMs.away.score > cupMs.home.score;
            userCupOutcomes.push(wonCupGame);
          }
        }
        if (simCupDay.userCupMatch && !userMatchPlayed) {
          userMatchPlayed = simCupDay.userCupMatch;
        }
        if (simCupDay.userWonMatch) userWonCupMatch = true;
        if (simCupDay.userWonTrophy) userWonCupTrophy = true;
      }

      const wonTitleToday =
        nextPhase === 'finished' && championTeamId === nextUserTeamId;
      const drillXp =
        dailyTrain.completedSummaries.length * COACH_XP_SOURCES.trainingProgramCompleted;
      const matchXp = userMatchPlayed
        ? userMatchPlayed.userWon
          ? userWonCupMatch
            ? COACH_XP_SOURCES.coppaItaliaWin
            : career.phase === 'playoffs'
            ? COACH_XP_SOURCES.playoffWin
            : COACH_XP_SOURCES.regularWin
          : 10
        : 0;
      const trophyXp =
        (wonTitleToday ? COACH_XP_SOURCES.leagueTrophy : 0) +
        (userWonCupTrophy ? COACH_XP_SOURCES.coppaItaliaTrophy : 0);
      const totalXpGain = matchXp + trophyXp + drillXp;

      let nextManagerProfile =
        userMatchPlayed || wonTitleToday || userWonCupTrophy || drillXp > 0
          ? awardManagerExperience({
              profile:
                career.managerProfile ?? createDefaultManagerProfile(career.managerName),
              xpGain: totalXpGain,
              wonGame: userMatchPlayed?.userWon,
              lostGame: userMatchPlayed ? !userMatchPlayed.userWon : false,
              wonTrophy: wonTitleToday || userWonCupTrophy,
            }).profile
          : career.managerProfile;

      const userClubForHistory = updatedTeams.find((t) => t.id === nextUserTeamId);
      if (!isObserver && userClubForHistory) {
        if (userRegularWon !== null) {
          nextManagerProfile = recordMatchResultInCoachHistory(
            nextManagerProfile,
            userClubForHistory,
            career.seasonYear,
            userRegularWon,
            'regular'
          );
        }
        if (userPlayoffWon !== null) {
          nextManagerProfile = recordMatchResultInCoachHistory(
            nextManagerProfile,
            userClubForHistory,
            career.seasonYear,
            userPlayoffWon,
            'playoff'
          );
        }
        for (const cupWon of userCupOutcomes) {
          nextManagerProfile = recordMatchResultInCoachHistory(
            nextManagerProfile,
            userClubForHistory,
            career.seasonYear,
            cupWon,
            'national_cup'
          );
        }
      }

      // Partite Europee infrasettimanali (Martedì/Mercoledì/Giovedì) con motore completo simulateFullMatch
      if (nextEuroLeagues && (career.phase === 'regular' || career.phase === 'playoffs')) {
        const euroStep = simulateEuroMatchesForDate(
          nextEuroLeagues,
          updatedTeams,
          nextDate,
          career.seasonYear
        );
        nextEuroLeagues = euroStep.euroLeagues;
        updatedTeams = euroStep.teams;
        if (euroStep.news.length > 0) {
          newNews = [...euroStep.news, ...newNews].slice(0, 40);
        }
        if (!isObserver && nextUserTeamId) {
          const userClubEuroSim = updatedTeams.find((t) => t.id === nextUserTeamId);
          const euroCompLabel =
            userClubEuroSim?.euroCup === 'EL' ? 'EuroLega' : 'EuroCup';
          for (const em of euroStep.matchStates) {
            if (
              em.home.teamId !== nextUserTeamId &&
              em.away.teamId !== nextUserTeamId
            ) {
              continue;
            }
            // Come nella partita dal vivo: anche l'Europa muove morale e intesa
            const treeBonusesEuro = computeCoachTreeBonuses(career.managerProfile);
            updatedTeams = updateMoraleAndChemistryAfterMatch(
              updatedTeams,
              em,
              nextUserTeamId,
              career.managerProfile?.attributes.lockerRoom ?? 10,
              career.managerProfile?.reputation ?? 60,
              treeBonusesEuro.moraleLossReductionPct,
              treeBonusesEuro.chemistryStabilityPct
            );
            const wonEm =
              em.home.teamId === nextUserTeamId
                ? em.home.score > em.away.score
                : em.away.score > em.home.score;
            const profBase =
              nextManagerProfile ?? createDefaultManagerProfile(career.managerName);
            nextManagerProfile = awardManagerExperience({
              profile: profBase,
              xpGain: wonEm ? COACH_XP_SOURCES.regularWin + 12 : 12,
              wonGame: wonEm,
              lostGame: !wonEm,
            }).profile;
            nextManagerProfile = recordMatchResultInCoachHistory(
              nextManagerProfile,
              userClubEuroSim,
              career.seasonYear,
              wonEm,
              'euro_cup',
              euroCompLabel
            );
          }
        }
      }

      // Campionato Giovanile NextGen Cup U19 (1 giornata ogni 7 giorni in Regular Season)
      let nextYouthLeague = career.youthLeague;
      if (nextPhase === 'regular') {
        const uLeagueId =
          updatedTeams.find((t) => t.id === nextUserTeamId)?.leagueId ?? 'ITA_LBA';
        const youthStep = simulateYouthLeagueRound({
          youthLeague: nextYouthLeague,
          teams: updatedTeams,
          userTeamId: nextUserTeamId,
          userLeagueId: uLeagueId,
          seasonYear: career.seasonYear,
          currentDate: nextDate,
        });
        nextYouthLeague = youthStep.youthLeague;
        updatedTeams = youthStep.teams;
      }

      // Evento Trade Deadline Day (solo per leghe con Trade Deadline, es. futura NBA)
      let nextIncomingTradeProposals = career.incomingTradeProposals ?? [];
      let nextHandledDeadlineYear = career.tradeDeadlineHandledSeasonYear;
      let triggeredTradeDeadlineToday = false;
      const activeUserLeagueId = updatedTeams.find(
        (t) => t.id === nextUserTeamId
      )?.leagueId;
      if (
        leagueUsesTradeDeadline(activeUserLeagueId) &&
        nextPhase === 'regular' &&
        nextDate >= getTradeDeadlineDate(career.seasonYear) &&
        nextHandledDeadlineYear !== career.seasonYear
      ) {
        triggeredTradeDeadlineToday = true;
        nextHandledDeadlineYear = career.seasonYear;
        const deadlineRes = runTradeDeadlineDayEvent({
          career: {
            ...career,
            teams: updatedTeams,
            incomingOffers: nextIncomingOffers,
            incomingTradeProposals: nextIncomingTradeProposals,
            currentRound: nextRound,
            userTeamId: nextUserTeamId,
          },
          currentDate: nextDate,
        });
        updatedTeams = deadlineRes.teams;
        nextIncomingTradeProposals = deadlineRes.incomingTradeProposals;
        nextIncomingOffers = deadlineRes.incomingOffers;
        if (deadlineRes.news.length > 0) {
          newNews = [...deadlineRes.news, ...newNews].slice(0, 40);
        }
        if (deadlineRes.messages.length > 0) {
          generatedMessages.unshift(...deadlineRes.messages);
        }
      }

      set({
        career: {
          ...career,
          userTeamId: nextUserTeamId,
          boardObjective: nextBoardObjective,
          managerProfile: nextManagerProfile,
          teams: updatedTeams,
          freeAgents: updatedFreeAgents,
          schedule: updatedSchedule,
          playoffs: updatedPlayoffs,
          lbaPlayout: updatedLbaPlayout,
          coppaItalia: nextCoppaItalia,
          nationalCups: nextNationalCups,
          euroLeagues: nextEuroLeagues,
          youthLeague: nextYouthLeague,
          currentRound: nextRound,
          currentDate: nextDate,
          phase: nextPhase,
          championTeamId,
          boardConfidence: nextConfidence,
          scoutedPlayerIds: nextScouted,
          activeScouting: remainingScouting,
          competitionScouting: nextCompetitionScouting,
          scoutAttributeSearches: nextAttributeSearches,
          lastDilemmaRound: nextLastDilemmaRound,
          incomingOffers: nextIncomingOffers,
          incomingTradeProposals: nextIncomingTradeProposals,
          tradeDeadlineHandledSeasonYear: nextHandledDeadlineYear,
          news: newNews,
          messages: [...generatedMessages, ...(career.messages ?? [])].slice(0, 60),
        },
        ...(firedContext
          ? { firingContext: firedContext, fastSimTarget: null }
          : {}),
      });

      let alert: FastSimAlert | undefined;
      if (firedContext) {
        alert = {
          reason: 'coach_fired',
          title: `Esonero da ${firedContext.oldClubName}`,
          message:
            'La dirigenza ti ha esonerato per i risultati sotto le attese. Scegli la tua prossima squadra per continuare la carriera.',
          date: nextDate,
        };
      } else if (nextPhase === 'finished') {
        const champName =
          updatedTeams.find((t) => t.id === championTeamId)?.name ?? 'Campione';
        alert = {
          reason: 'season_finished',
          title: 'Stagione Conclusa!',
          message: `I Playoff Scudetto sono terminati. Campione d'Italia: ${champName}.`,
          date: nextDate,
        };
      } else if (isFastSim && !ignoreAlerts) {
        if (career.phase === 'regular' && nextPhase === 'playoffs') {
          alert = {
            reason: 'playoffs_start',
            title: 'Iniziano i Playoff Scudetto!',
            message:
              'La Regular Season è conclusa. Controlla il tabellone dei Playoff e prepara la squadra.',
            date: nextDate,
          };
        } else {
          const userTeamAfter = updatedTeams.find(
            (t) => t.id === career.userTeamId
          )!;
          const severeNewInjury = userTeamAfter.roster.find(
            (p) =>
              !prevInjuredIds.has(p.id) &&
              p.injuryWeeks >= 2 &&
              (p.rosterSlot === 'starter' || p.minutePriority !== 'Bassa')
          );
          if (severeNewInjury) {
            alert = {
              reason: 'injury',
              title: 'Infortunio Grave in Rotazione',
              message: `${severeNewInjury.firstName} ${
                severeNewInjury.lastName
              } ha subito un infortunio (${
                severeNewInjury.injuryWeeks * 7
              } giorni di stop).`,
              date: nextDate,
            };
          } else if (triggeredTradeDeadlineToday && !isObserver) {
            alert = {
              reason: 'buyout_offer',
              title: 'Trade Deadline Day (15 Febbraio)!',
              message:
                nextIncomingTradeProposals.length > 0
                  ? `Ultimo giorno di mercato invernale: hai ${nextIncomingTradeProposals.length} proposte di scambio sul tavolo!`
                  : 'Oggi alle 23:59 chiude il mercato invernale (scambi, prestiti e buyout).',
              date: nextDate,
            };
          } else if (newStarterBuyoutOffer) {
            const latestOffer = nextIncomingOffers[0];
            alert = {
              reason: 'buyout_offer',
              title: 'Offerta di Buyout per un Titolare',
              message: `${
                latestOffer.fromTeamName
              } ha presentato un'offerta di buyout (€${latestOffer.buyoutAmount.toLocaleString(
                'it-IT'
              )}) per ${latestOffer.playerName}.`,
              date: nextDate,
            };
          } else if (isMatchDay) {
            const unhappyStarter = userTeamAfter.roster.find(
              (p) =>
                (p.rosterSlot === 'starter' ||
                  p.promisedRole === 'Stella della squadra') &&
                p.morale < 45
            );
            if (unhappyStarter) {
              alert = {
                reason: 'morale_warning',
                title: 'Richiesta Chiarimento sul Minutaggio',
                message: `${unhappyStarter.firstName} ${unhappyStarter.lastName} ha il morale molto basso (${unhappyStarter.morale}/100) e chiede garanzie sul ruolo/minutaggio.`,
                date: nextDate,
              };
            }
          }
        }
      }

      return {
        advanced: true,
        newDate: nextDate,
        userMatchPlayed,
        alert,
        phaseChangedTo: nextPhase !== career.phase ? nextPhase : undefined,
      };
    },
  };
}
