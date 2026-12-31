import { create } from 'zustand';
import { CareerSave, CustomPlay, LeagueId, ManagerProfile, NewsItem, ScheduledGame, Team } from '../types';
import { getLeagueConfig, isSerieB2League, LEAGUES } from '../data/teams';
import {
  addDays,
  formatItalianDate,
  getNationalCupWeekDates,
  getRoundDate,
  getSeasonStartDate,
} from '../engine/calendarUtils';
import {
  closeCurrentStintOnResign,
  closeStintOnClubChange,
  createCoachStint,
} from '../engine/coachHistoryEngine';
import { getTeamCash } from '../engine/facilitiesEngine';
import { appendTeamLedgerEntry } from '../engine/financialLedgerEngine';
import {
  createClubTakeoverMessages,
  createInitialCareerMessages,
} from '../engine/messagesEngine';
import {
  createDefaultManagerProfile,
  evaluateCoachJobApplication,
  getTeamBoardObjective,
  MANAGER_PHILOSOPHIES,
} from '../engine/managerEngine';
import { generateOpponentCoachForTeam } from '../engine/opponentCoachesEngine';
import { computeStandings } from '../engine/seasonEngine';
import {
  respecSkillTree,
  unlockSkillNode,
} from '../engine/managerSkillTree';
import {
  generateFreeAgents,
  generateInitialNews,
  generateLeagueTeams,
  generateSchedule,
  generateStaffMarket,
} from '../data/generator';
import { autoBalanceRotationMinutes, autoFixRosterLineup } from '../engine/ratings';
import { buildCustomRoadToGloryTeam } from '../engine/customClubEngine';
import { createInitialEuroCompetitions } from '../engine/competitionsEngine';
import {
  createInitialNationalCups,
  syncLegacyCoppaItalia,
} from '../engine/nationalCupEngine';
import { initYouthLeague } from '../engine/youthLeagueEngine';
import { CURRENT_SAVE_VERSION, migrateCareerSave } from '../engine/saveMigration';
import {
  deleteSaveSlot,
  listSaveSlots,
  loadSaveSlot,
  markCareerSaved,
  saveCareerToSlot,
} from '../services/saveService';
import {
  DashboardTab,
  FastSimTarget,
  GameStore,
  ScreenMode,
  StepDayResult,
} from './storeTypes';
import { useSaveStatus } from './saveStatus';
import { createRosterSlice } from './slices/rosterSlice';
import { createTacticsAndTrainingSlice } from './slices/tacticsAndTrainingSlice';
import { createMarketSlice } from './slices/marketSlice';
import { createScoutingSlice } from './slices/scoutingSlice';
import { createClubSlice } from './slices/clubSlice';
import { createInboxSlice } from './slices/inboxSlice';
import { createLiveMatchSlice } from './slices/liveMatchSlice';
import { withCoachSkills } from './coachSkillsSync';
import { withTransferLog } from './transferTracking';
import { withUniqueJerseys } from './uniqueJerseys';
import { createCalendarAdvanceSlice } from './slices/calendarAdvanceSlice';

export type {
  DashboardTab,
  FastSimTarget,
  GameStore,
  ScreenMode,
  StepDayResult,
};

function resolveCurrentRoundForLeague(
  schedule: ScheduledGame[],
  leagueId: LeagueId,
  fallbackRound: number
): number {
  const games = schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueId);
  if (games.length === 0) return fallbackRound;
  let minUnplayed = Infinity;
  let maxPlayed = 0;
  for (const g of games) {
    if (!g.played) {
      if (g.round < minUnplayed) minUnplayed = g.round;
    } else if (g.round > maxPlayed) {
      maxPlayed = g.round;
    }
  }
  if (minUnplayed !== Infinity) return minUnplayed;
  return maxPlayed > 0 ? maxPlayed : fallbackRound;
}

function buildTeamsAfterClubSwitch(
  teams: Team[],
  oldClubId: string | undefined,
  newClubId: string | undefined,
  personalPlaybook: CustomPlay[]
): Team[] {
  return teams.map((t) => {
    if (oldClubId && t.id === oldClubId) {
      const lid = t.leagueId ?? 'ITA_LBA';
      const normalizedRoster = autoBalanceRotationMinutes(
        autoFixRosterLineup(t.roster, lid, t.lbaRosterFormat ?? '6+6')
      );
      return {
        ...t,
        roster: normalizedRoster,
        tactics: {
          ...t.tactics,
          opponentGamePlan: undefined,
        },
        headCoach:
          t.headCoach ??
          generateOpponentCoachForTeam({
            teamId: t.id,
            prestige: t.prestige ?? 60,
            leagueId: lid,
            tactics: t.tactics,
          }),
      };
    }
    if (newClubId && t.id === newClubId && personalPlaybook.length > 0) {
      return {
        ...t,
        tactics: {
          ...t.tactics,
          customPlays: personalPlaybook.map((cp) => ({ ...cp })),
        },
      };
    }
    return t;
  });
}

export const useGameStore = create<GameStore>(withTransferLog(withUniqueJerseys(withCoachSkills((set, get) => ({
  screen: 'menu',
  activeTab: 'office',
  career: null,
  liveMatch: null,
  autoSubUser: true,
  saveSlots: [],
  toast: null,
  inspectedPlayerId: null,
  inspectedTeamId: null,
  fastSimTarget: null,
  seasonRecapModalData: null,
  endOfSeasonContractsModalOpen: false,
  rosterComplianceModalOpen: false,
  preMatchModalOpen: false,
  coachCardModalOpen: false,
  firingContext: null,
  activeChatModal: null,
  freeAgencyOutcomeModal: null,

  clearToast: () => set({ toast: null }),
  setToast: (msg) => set({ toast: msg }),
  setActiveTab: (tab) => set({ activeTab: tab, inspectedPlayerId: null }),
  setAutoSubUser: (val) => set({ autoSubUser: val }),
  openPlayerProfile: (playerId) => set({ inspectedPlayerId: playerId }),
  closePlayerProfile: () => set({ inspectedPlayerId: null }),
  openTeamProfile: (teamId) =>
    set({ inspectedTeamId: teamId, activeTab: 'opponents', inspectedPlayerId: null }),
  openRosterComplianceModal: () => set({ rosterComplianceModalOpen: true }),
  closeRosterComplianceModal: () => set({ rosterComplianceModalOpen: false }),
  proceedFromSeasonRecapToRosterModal: () =>
    set((state) => ({
      seasonRecapModalData: null,
      rosterComplianceModalOpen: state.career?.observerMode ? false : true,
    })),
  openPreMatchModal: () => set({ preMatchModalOpen: true }),
  closePreMatchModal: () => set({ preMatchModalOpen: false }),
  openCoachCardModal: () => set({ coachCardModalOpen: true }),
  closeCoachCardModal: () => set({ coachCardModalOpen: false }),
  closeFreeAgencyOutcomeModal: () => set({ freeAgencyOutcomeModal: null }),
  closeEndOfSeasonContractsModal: () =>
    set({ endOfSeasonContractsModalOpen: false }),
  requestStartNextSeason: async () => {
    const { career, startNextSeason } = get();
    if (!career) return;
    if (career.observerMode) {
      await startNextSeason();
      return;
    }
    const userTeam = career.teams.find((t) => t.id === career.userTeamId);
    const hasExpiringFirst = (userTeam?.roster ?? []).some(
      (p) => !p.loanedFromTeamId && p.contractYears <= 1
    );
    const hasExpiringYouth = (userTeam?.youthRoster ?? []).some(
      (p) => p.contractYears <= 1
    );
    if (hasExpiringFirst || hasExpiringYouth) {
      set({ endOfSeasonContractsModalOpen: true });
      return;
    }
    await startNextSeason({ retainFirstTeamIds: [], retainYouthIds: [] });
  },

  updateManagerProfile: (updated, applyPhilosophyTactics = false) => {
    const { career } = get();
    if (!career) return;
    const cleanFirst = updated.firstName.trim() || 'Coach';
    const cleanLast = updated.lastName.trim() || 'Rossi';
    const fullName = `${cleanFirst} ${cleanLast}`;
    const philDef = MANAGER_PHILOSOPHIES.find((p) => p.id === updated.philosophy);

    const teams = applyPhilosophyTactics && philDef
      ? career.teams.map((t) =>
          t.id === career.userTeamId
            ? {
                ...t,
                tactics: {
                  ...t.tactics,
                  pace: philDef.tactics.pace,
                  offensiveFocus: philDef.tactics.offensiveFocus,
                  defense: philDef.tactics.defense,
                },
              }
            : t
        )
      : career.teams;

    const nextCareer: CareerSave = {
      ...career,
      managerName: fullName,
      allowFiring: updated.allowFiring ?? career.allowFiring ?? true,
      managerProfile: {
        ...updated,
        firstName: cleanFirst,
        lastName: cleanLast,
      },
      teams,
    };

    set({
      career: nextCareer,
      coachCardModalOpen: false,
      toast: applyPhilosophyTactics
        ? `Tesserino Coach aggiornato e filosofia "${philDef?.title}" applicata alla squadra!`
        : 'Tesserino e attributi allenatore aggiornati!',
    });
    void get().saveCurrentCareer(true);
  },
  unlockCoachSkillNode: (nodeId) => {
    const { career } = get();
    if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
    const profile =
      career.managerProfile ?? createDefaultManagerProfile(career.managerName);
    const res = unlockSkillNode(profile, nodeId);
    if (!res.ok) {
      set({ toast: res.message });
      return { ok: false, message: res.message };
    }
    const nextCareer = { ...career, managerProfile: res.profile };
    set({ career: nextCareer, toast: res.message });
    void get().saveCurrentCareer(true);
    return { ok: true, message: res.message };
  },
  respecCoachSkillTree: () => {
    const { career } = get();
    if (!career) return { ok: false, message: 'Nessuna carriera attiva.' };
    const profile =
      career.managerProfile ?? createDefaultManagerProfile(career.managerName);
    const userTeam = career.teams.find((t) => t.id === career.userTeamId);
    if (!userTeam) return { ok: false, message: 'Squadra non trovata.' };
    const res = respecSkillTree({
      profile,
      seasonYear: career.seasonYear,
      clubBudget: userTeam.budget,
      isOffseason: career.phase === 'offseason',
    });
    if (!res.ok) {
      set({ toast: res.message });
      return { ok: false, message: res.message };
    }
    const nextCareer = {
      ...career,
      managerProfile: res.profile,
      teams: career.teams.map((t) =>
        t.id === userTeam.id ? { ...t, budget: Math.max(0, t.budget - res.cost) } : t
      ),
    };
    set({ career: nextCareer, toast: res.message });
    void get().saveCurrentCareer(true);
    return { ok: true, message: res.message };
  },
  setIgnoreFastSimAlerts: (val) => {
    const { career } = get();
    if (!career) return;
    set({ career: { ...career, ignoreFastSimAlerts: val } });
  },
  requestFastSim: (target) => set({ fastSimTarget: target }),
  clearFastSimTarget: () => set({ fastSimTarget: null }),

  refreshSaveSlots: async () => {
    const slots = await listSaveSlots();
    set({ saveSlots: slots });
  },

  startNewCareer: async (teamId, managerInput, slotName) => {
    const profile: ManagerProfile =
      typeof managerInput === 'string'
        ? createDefaultManagerProfile(managerInput)
        : managerInput;
    const philDef = MANAGER_PHILOSOPHIES.find((p) => p.id === profile.philosophy);
    const fullName = `${profile.firstName} ${profile.lastName}`.trim() || 'Coach';

    const teams = generateLeagueTeams().map((t) => {
      const baseTeam = {
        ...t,
        tactics: t.id === teamId && philDef ? { ...philDef.tactics } : t.tactics,
        roster: autoBalanceRotationMinutes(t.roster),
      };
      if (t.id !== teamId) return baseTeam;
      const initCash = getTeamCash(baseTeam);
      return {
        ...baseTeam,
        cash: initCash,
        financialLedger: appendTeamLedgerEntry(
          baseTeam,
          {
            date: '2026-09-01',
            seasonYear: 2026,
            category: 'board_budget',
            label: 'Fondo cassa iniziale stagione',
            amount: initCash,
          },
          initCash
        ),
      };
    });
    const freeAgents = generateFreeAgents(140);
    const staffMarket = generateStaffMarket(4);
    const schedule = generateSchedule(teams, teamId);
    const userTeam = teams.find((t) => t.id === teamId) ?? teams[0];
    const profileWithHistory: ManagerProfile = {
      ...profile,
      careerHistory: [createCoachStint({ team: userTeam, seasonYear: 2026 })],
    };
    const news = generateInitialNews(userTeam);
    const startDate = getRoundDate(2026, 1, getLeagueConfig(userTeam.leagueId ?? 'ITA_LBA').totalRounds);
    const cupWeek = getNationalCupWeekDates(
      2026,
      getLeagueConfig(userTeam.leagueId ?? 'ITA_LBA').totalRounds
    );
    const initialNationalCups = createInitialNationalCups(2026);
    const boardObjective = getTeamBoardObjective(userTeam.prestige);
    const messages = createInitialCareerMessages({
      team: userTeam,
      managerName: fullName,
      boardObjective,
      seasonYear: 2026,
      startDate,
    });

    const slotId = `slot_${Date.now()}`;
    const newCareer: CareerSave = {
      version: CURRENT_SAVE_VERSION,
      slotId,
      slotName: slotName.trim() || `${userTeam.shortName} - Carriera`,
      savedAt: new Date().toISOString(),
      managerName: fullName,
      managerProfile: profileWithHistory,
      allowFiring: profile.allowFiring ?? true,
      boardObjective,
      boardConfidence: 75,
      userTeamId: userTeam.id,
      seasonYear: 2026,
      currentRound: 1,
      currentDate: startDate,
      ignoreFastSimAlerts: false,
      phase: 'regular',
      teams,
      freeAgents,
      staffMarket,
      scoutedPlayerIds: [],
      activeScouting: [],
      incomingOffers: [],
      incomingTradeProposals: [],
      schedule,
      playoffs: [],
      coppaItalia: syncLegacyCoppaItalia(initialNationalCups, 2026),
      nationalCups: initialNationalCups,
      euroLeagues: createInitialEuroCompetitions(teams, 2026, cupWeek.cupWeekStart),
      youthLeague: initYouthLeague(
        teams,
        userTeam.leagueId ?? 'ITA_LBA',
        2026,
        userTeam.id
      ),
      news,
      messages,
    };

    let slots = get().saveSlots;
    try {
      await saveCareerToSlot(newCareer);
      slots = await listSaveSlots();
    } catch (err) {
      console.error('Errore durante il salvataggio della nuova carriera:', err);
    }
    set({
      career: newCareer,
      saveSlots: slots,
      screen: 'dashboard',
      activeTab: 'office',
      inspectedTeamId: null,
      firingContext: null,
      activeChatModal: null,
      toast: `Benvenuto alla guida di ${userTeam.name}!`,
    });
  },

  startRoadToGloryCareer: async (config, managerInput, slotName) => {
    const profile: ManagerProfile =
      typeof managerInput === 'string'
        ? createDefaultManagerProfile(managerInput)
        : managerInput;
    const philDef = MANAGER_PHILOSOPHIES.find((p) => p.id === profile.philosophy);
    const fullName = `${profile.firstName} ${profile.lastName}`.trim() || 'Coach';

    const baseTeams = generateLeagueTeams();
    const b2Teams = baseTeams.filter((t) => isSerieB2League(t.leagueId));
    const replacedTeam =
      b2Teams.find((t) => t.id === config.replaceTeamId) ??
      b2Teams.find((t) => t.leagueId === config.leagueId) ??
      b2Teams[b2Teams.length - 1] ??
      baseTeams[0];

    const customTeam = buildCustomRoadToGloryTeam({
      config,
      templateB2Team: replacedTeam,
      tactics: philDef?.tactics,
    });

    const rtgInitCash = getTeamCash(customTeam);
    const customTeamWithLedger = {
      ...customTeam,
      cash: rtgInitCash,
      financialLedger: appendTeamLedgerEntry(
        customTeam,
        {
          date: '2026-09-01',
          seasonYear: 2026,
          category: 'board_budget',
          label: 'Capitale iniziale Road to Glory',
          amount: rtgInitCash,
        },
        rtgInitCash
      ),
    };
    const rtgProfileWithHistory: ManagerProfile = {
      ...profile,
      careerHistory: [createCoachStint({ team: customTeamWithLedger, seasonYear: 2026 })],
    };

    const teams = baseTeams.map((t) =>
      t.id === replacedTeam.id
        ? customTeamWithLedger
        : { ...t, roster: autoBalanceRotationMinutes(t.roster) }
    );
    const freeAgents = generateFreeAgents(140);
    const staffMarket = generateStaffMarket(4);
    const schedule = generateSchedule(teams, customTeam.id);
    const startDate = getRoundDate(2026, 1, getLeagueConfig(customTeam.leagueId ?? 'ITA_B2_A').totalRounds);
    const rtgCupWeek = getNationalCupWeekDates(
      2026,
      getLeagueConfig(customTeam.leagueId ?? 'ITA_B2_A').totalRounds
    );
    const rtgNationalCups = createInitialNationalCups(2026);
    const boardObjective = getTeamBoardObjective(customTeam.prestige);
    const baseMessages = createInitialCareerMessages({
      team: customTeam,
      managerName: fullName,
      boardObjective,
      seasonYear: 2026,
      startDate,
    });

    const rtgWelcomeMsg = {
      id: `msg_rtg_welcome_${Date.now()}`,
      category: 'dirigenza' as const,
      senderName: `Proprietà ${customTeam.name}`,
      senderRole: 'Road to Glory — Serie B2',
      subject: `Titolo sportivo in B2 acquisito: porta ${customTeam.name} alla gloria!`,
      body: `La società ${customTeam.name} ha acquistato il titolo sportivo in Serie B2 (rilevando il posto di ${replacedTeam.name}).\n\nCoach ${fullName}, la squadra ti è stata affidata fin dal giorno zero: fai crescere il club al ${customTeam.arena}, conquista la promozione in Serie B, poi Serie A2, Serie A LBA e porta ${customTeam.city} fino alle coppe europee!`,
      date: startDate,
      round: 1,
      read: false,
      urgent: true,
      actionTab: 'roster' as const,
      actionLabel: 'Esplora la tua Rosa',
    };

    const rtgNews = {
      id: `news_rtg_start_${Date.now()}`,
      round: 1,
      category: 'Lega' as const,
      title: `ROAD TO GLORY: ${customTeam.name} acquisisce il titolo sportivo in Serie B2!`,
      body: `Nasce ufficialmente il progetto ${customTeam.name} (${customTeam.city}), che rileva il titolo di ${replacedTeam.name} in Serie B2 e affida la panchina a Coach ${fullName}.`,
    };

    const slotId = `slot_rtg_${Date.now()}`;
    const newCareer: CareerSave = {
      version: CURRENT_SAVE_VERSION,
      slotId,
      slotName: slotName.trim() || `${customTeam.shortName} - Road to Glory`,
      savedAt: new Date().toISOString(),
      managerName: fullName,
      managerProfile: rtgProfileWithHistory,
      allowFiring: profile.allowFiring ?? true,
      boardObjective,
      boardConfidence: 78,
      userTeamId: customTeam.id,
      seasonYear: 2026,
      currentRound: 1,
      currentDate: startDate,
      ignoreFastSimAlerts: false,
      phase: 'regular',
      teams,
      freeAgents,
      staffMarket,
      scoutedPlayerIds: [],
      activeScouting: [],
      incomingOffers: [],
      incomingTradeProposals: [],
      pendingFreeAgentOffers: [],
      recentFreeAgentOutcomes: [],
      schedule,
      playoffs: [],
      coppaItalia: syncLegacyCoppaItalia(rtgNationalCups, 2026),
      nationalCups: rtgNationalCups,
      euroLeagues: createInitialEuroCompetitions(teams, 2026, rtgCupWeek.cupWeekStart),
      youthLeague: initYouthLeague(
        teams,
        customTeam.leagueId ?? 'ITA_B2_A',
        2026,
        customTeam.id
      ),
      news: [rtgNews, ...generateInitialNews(customTeam)].slice(0, 40),
      messages: [rtgWelcomeMsg, ...baseMessages],
    };

    let slots = get().saveSlots;
    try {
      await saveCareerToSlot(newCareer);
      slots = await listSaveSlots();
    } catch (err) {
      console.error('Errore durante il salvataggio della carriera Road to Glory:', err);
    }
    set({
      career: newCareer,
      saveSlots: slots,
      screen: 'dashboard',
      activeTab: 'office',
      inspectedTeamId: null,
      firingContext: null,
      activeChatModal: null,
      toast: `${customTeam.name} ha acquistato il titolo in Serie B2! Buona fortuna Coach!`,
    });
  },

  startObserverCareer: async (slotName) => {
    const teams = generateLeagueTeams().map((t) => ({
      ...t,
      roster: autoBalanceRotationMinutes(t.roster),
    }));
    const freeAgents = generateFreeAgents(140);
    const staffMarket = generateStaffMarket(4);
    const schedule = generateSchedule(teams);
    const startDate = getRoundDate(2026, 1);
    const obsNationalCups = createInitialNationalCups(2026);
    const obsCupWeek = getNationalCupWeekDates(2026, 30);
    const slotId = `slot_obs_${Date.now()}`;
    const newCareer: CareerSave = {
      version: CURRENT_SAVE_VERSION,
      slotId,
      slotName: slotName?.trim() || 'Simulazione Universo 2026/27',
      savedAt: new Date().toISOString(),
      managerName: 'Osservatore',
      allowFiring: false,
      observerMode: true,
      userTeamId: '',
      seasonYear: 2026,
      currentRound: 1,
      currentDate: startDate,
      ignoreFastSimAlerts: true,
      phase: 'regular',
      teams,
      freeAgents,
      staffMarket,
      scoutedPlayerIds: [],
      activeScouting: [],
      incomingOffers: [],
      incomingTradeProposals: [],
      schedule,
      playoffs: [],
      coppaItalia: syncLegacyCoppaItalia(obsNationalCups, 2026),
      nationalCups: obsNationalCups,
      euroLeagues: createInitialEuroCompetitions(teams, 2026, obsCupWeek.cupWeekStart),
      youthLeague: initYouthLeague(teams, 'ITA_LBA', 2026),
      news: [
        {
          id: `news_obs_${Date.now()}`,
          round: 1,
          category: 'Lega',
          title: `Modalità Simulazione avviata (${LEAGUES.length} leghe e gironi • ${teams.length} club)`,
          body: 'Tutte le squadre sono gestite dalla CPU. Avanza il calendario, consulta tabellini, classifiche, coppe, trasferimenti e regen, oppure prendi una panchina in qualsiasi momento.',
        },
      ],
      messages: [],
    };

    let slots = get().saveSlots;
    try {
      await saveCareerToSlot(newCareer);
      slots = await listSaveSlots();
    } catch (err) {
      console.error('Errore durante il salvataggio della simulazione:', err);
    }
    set({
      career: newCareer,
      saveSlots: slots,
      screen: 'dashboard',
      activeTab: 'calendar',
      inspectedTeamId: null,
      firingContext: null,
      activeChatModal: null,
      toast: 'Modalità Simulazione avviata: tutte le 237 squadre sono gestite dalla CPU.',
    });
  },

  takeOverTeamFromObserver: (teamId) => {
    const { career } = get();
    if (!career) return;
    const club = career.teams.find((t) => t.id === teamId);
    if (!club) return;
    const boardObjective = getTeamBoardObjective(club.prestige);
    const baseManagerProfile =
      career.managerProfile ?? createDefaultManagerProfile('Coach');
    const managerProfile: ManagerProfile = {
      ...baseManagerProfile,
      careerHistory: [
        ...(baseManagerProfile.careerHistory ?? []),
        createCoachStint({ team: club, seasonYear: career.seasonYear }),
      ],
    };
    const leagueId: LeagueId = club.leagueId ?? 'ITA_LBA';
    const leagueTeams = career.teams.filter(
      (t) => (t.leagueId ?? 'ITA_LBA') === leagueId
    );
    const leagueSchedule = career.schedule.filter(
      (g) => (g.leagueId ?? 'ITA_LBA') === leagueId
    );
    const standings = computeStandings(leagueTeams, leagueSchedule);
    const rankIdx = standings.findIndex((r) => r.teamId === club.id);
    const row = rankIdx >= 0 ? standings[rankIdx] : undefined;
    const nextRound = resolveCurrentRoundForLeague(
      career.schedule,
      leagueId,
      career.currentRound
    );
    const resolvedName =
      career.managerName && career.managerName !== 'Osservatore'
        ? career.managerName
        : `${managerProfile.firstName} ${managerProfile.lastName}`.trim() || 'Coach';
    const currentDate = career.currentDate ?? getSeasonStartDate(career.seasonYear);
    const welcomeMsgs = createClubTakeoverMessages({
      team: club,
      managerName: resolvedName,
      boardObjective,
      leagueName: getLeagueConfig(leagueId).name,
      seasonYear: career.seasonYear,
      date: currentDate,
      round: nextRound,
      rank: rankIdx >= 0 ? rankIdx + 1 : undefined,
      totalInLeague: leagueTeams.length,
      wins: row?.wins,
      losses: row?.losses,
    });

    set({
      career: {
        ...career,
        observerMode: false,
        unemployedCoach: false,
        userTeamId: club.id,
        currentRound: nextRound,
        managerName: resolvedName,
        managerProfile,
        allowFiring: true,
        ignoreFastSimAlerts: false,
        boardObjective,
        boardConfidence: 75,
        messages: welcomeMsgs,
      },
      activeTab: 'office',
      inspectedTeamId: null,
      toast: `Hai assunto la guida di ${club.name}!`,
    });
  },

  applyForClubJob: (teamId, rng = Math.random) => {
    const { career, liveMatch } = get();
    if (!career) {
      return { ok: false, accepted: false, chancePct: 0, message: 'Nessuna carriera attiva.' };
    }
    if (liveMatch) {
      const message = 'Completa prima la partita LIVE in corso.';
      set({ toast: message });
      return { ok: false, accepted: false, chancePct: 0, message };
    }
    if (teamId === career.userTeamId && !career.observerMode) {
      return {
        ok: false,
        accepted: false,
        chancePct: 0,
        message: 'Sei già alla guida di questo club.',
      };
    }
    const targetTeam = career.teams.find((t) => t.id === teamId);
    if (!targetTeam) {
      return { ok: false, accepted: false, chancePct: 0, message: 'Club non trovato.' };
    }

    const targetLeagueId: LeagueId = targetTeam.leagueId ?? 'ITA_LBA';
    const leagueTeams = career.teams.filter(
      (t) => (t.leagueId ?? 'ITA_LBA') === targetLeagueId
    );
    const leagueSchedule = career.schedule.filter(
      (g) => (g.leagueId ?? 'ITA_LBA') === targetLeagueId
    );
    const standings = computeStandings(leagueTeams, leagueSchedule);
    const rankIdx = standings.findIndex((r) => r.teamId === targetTeam.id);
    const row = rankIdx >= 0 ? standings[rankIdx] : undefined;
    const targetRank = rankIdx >= 0 ? rankIdx + 1 : 1;
    const targetGamesPlayed = row ? row.wins + row.losses : 0;

    const oldClub =
      !career.observerMode && career.userTeamId
        ? career.teams.find((t) => t.id === career.userTeamId)
        : undefined;
    const isUnemployed = Boolean(career.observerMode);
    const currentDate = career.currentDate ?? getSeasonStartDate(career.seasonYear);
    const cooldownUntilExisting = career.jobApplicationCooldowns?.[teamId];

    const evalResult = evaluateCoachJobApplication({
      targetTeam,
      profile: career.managerProfile,
      currentTeam: oldClub,
      boardConfidence: career.boardConfidence,
      isUnemployed,
      phase: career.phase,
      targetRank,
      targetTotalInLeague: Math.max(1, leagueTeams.length),
      targetGamesPlayed,
      currentDate,
      cooldownUntil: cooldownUntilExisting,
    });

    if (evalResult.onCooldown) {
      const message =
        evalResult.reasons[0] ?? 'Devi attendere prima di ricandidarti per questo club.';
      set({ toast: message });
      return { ok: false, accepted: false, chancePct: 0, message };
    }

    const accepted = evalResult.chancePct > 0 && rng() * 100 < evalResult.chancePct;

    if (!accepted) {
      const cooldownUntil = addDays(currentDate, 45);
      const nextConfidence = isUnemployed
        ? career.boardConfidence
        : Math.max(15, (career.boardConfidence ?? 70) - 4);
      const message = isUnemployed
        ? `Candidatura respinta da ${targetTeam.name} (${evalResult.fitLabel}). Potrai riprovare dal ${formatItalianDate(cooldownUntil)}.`
        : `Candidatura respinta da ${targetTeam.name} (${evalResult.fitLabel}). Fiducia dirigenza -4 • riprova dal ${formatItalianDate(cooldownUntil)}.`;

      const rejectNews: NewsItem = {
        id: `news_job_rej_${Date.now()}`,
        round: career.currentRound,
        category: 'Lega',
        title: `Panchina ${targetTeam.shortName}: candidatura di ${career.managerName} declinata`,
        body: `La dirigenza di ${targetTeam.name} ha deciso di non affidare la panchina a Coach ${career.managerName} (${evalResult.reasons[0] ?? 'scelta tecnica'}).`,
      };

      set({
        career: {
          ...career,
          boardConfidence: nextConfidence,
          jobApplicationCooldowns: {
            ...(career.jobApplicationCooldowns ?? {}),
            [teamId]: cooldownUntil,
          },
          news: [rejectNews, ...career.news].slice(0, 40),
        },
        toast: message,
      });

      return { ok: true, accepted: false, chancePct: evalResult.chancePct, message };
    }

    const baseManagerProfile =
      career.managerProfile ?? createDefaultManagerProfile(career.managerName || 'Coach');
    const updatedManagerProfile: ManagerProfile = oldClub
      ? closeStintOnClubChange({
          profile: baseManagerProfile,
          oldTeam: oldClub,
          newTeam: targetTeam,
          seasonYear: career.seasonYear,
          outcome: 'cambio_club',
        }) ?? baseManagerProfile
      : {
          ...baseManagerProfile,
          careerHistory: [
            ...(baseManagerProfile.careerHistory ?? []),
            createCoachStint({
              team: targetTeam,
              seasonYear: career.seasonYear,
              outcome: 'in_corso',
            }),
          ],
        };

    const coachPlays = updatedManagerProfile.personalPlaybook ?? [];
    const nextTeams = buildTeamsAfterClubSwitch(
      career.teams,
      oldClub?.id,
      targetTeam.id,
      coachPlays
    );
    const nextObjective = getTeamBoardObjective(targetTeam.prestige);
    const nextRound = resolveCurrentRoundForLeague(
      career.schedule,
      targetLeagueId,
      career.currentRound
    );
    const leagueCfg = getLeagueConfig(targetLeagueId);
    const resolvedManagerName =
      career.managerName && career.managerName !== 'Osservatore'
        ? career.managerName
        : `${updatedManagerProfile.firstName} ${updatedManagerProfile.lastName}`.trim() || 'Coach';

    const nextTargetClub =
      nextTeams.find((t) => t.id === targetTeam.id) ?? targetTeam;
    const welcomeMsgs = createClubTakeoverMessages({
      team: nextTargetClub,
      managerName: resolvedManagerName,
      boardObjective: nextObjective,
      leagueName: leagueCfg.name,
      seasonYear: career.seasonYear,
      date: currentDate,
      round: nextRound,
      rank: rankIdx >= 0 ? rankIdx + 1 : undefined,
      totalInLeague: leagueTeams.length,
      wins: row?.wins,
      losses: row?.losses,
      previousClubName: oldClub?.name,
    });

    const hireNews: NewsItem = {
      id: `news_hire_apply_${Date.now()}`,
      round: nextRound,
      category: 'Lega',
      title: `UFFICIALE: ${targetTeam.shortName} sceglie Coach ${resolvedManagerName}`,
      body: oldClub
        ? `${resolvedManagerName} lascia ${oldClub.name} e assume la guida di ${targetTeam.name} in ${leagueCfg.name}.`
        : `Coach ${resolvedManagerName} torna in panchina alla guida di ${targetTeam.name} in ${leagueCfg.name}.`,
    };

    const nextCooldowns = { ...(career.jobApplicationCooldowns ?? {}) };
    delete nextCooldowns[teamId];

    const message = `Candidatura accettata! Sei il nuovo coach di ${targetTeam.name}.`;

    set({
      career: {
        ...career,
        observerMode: false,
        unemployedCoach: false,
        userTeamId: targetTeam.id,
        currentRound: nextRound,
        managerName: resolvedManagerName,
        managerProfile: updatedManagerProfile,
        allowFiring: true,
        ignoreFastSimAlerts: false,
        teams: nextTeams,
        boardObjective: nextObjective,
        boardConfidence: 75,
        incomingOffers: [],
        incomingTradeProposals: [],
        pendingFreeAgentOffers: [],
        recentFreeAgentOutcomes: [],
        regulationAlert: undefined,
        jobApplicationCooldowns: nextCooldowns,
        messages: welcomeMsgs,
        news: [hireNews, ...career.news].slice(0, 40),
      },
      firingContext: null,
      activeChatModal: null,
      fastSimTarget: null,
      rosterComplianceModalOpen: false,
      inspectedTeamId: null,
      activeTab: 'office',
      toast: message,
    });

    return { ok: true, accepted: true, chancePct: evalResult.chancePct, message };
  },

  resignToObserver: () => {
    const { career, liveMatch } = get();
    if (!career || career.observerMode) {
      return { ok: false, message: 'Non sei alla guida di una squadra.' };
    }
    if (liveMatch) {
      const message = 'Completa prima la partita LIVE in corso.';
      set({ toast: message });
      return { ok: false, message };
    }
    const oldClub = career.teams.find((t) => t.id === career.userTeamId);
    const updatedManagerProfile = closeCurrentStintOnResign({
      profile: career.managerProfile,
      oldTeam: oldClub,
      seasonYear: career.seasonYear,
    });
    const nextTeams = buildTeamsAfterClubSwitch(
      career.teams,
      oldClub?.id,
      undefined,
      []
    );
    const resignNews: NewsItem = {
      id: `news_resign_${Date.now()}`,
      round: career.currentRound,
      category: 'Lega',
      title: `DIMISSIONI: Coach ${career.managerName} lascia ${oldClub?.shortName ?? 'il club'}`,
      body: `${career.managerName} ha rassegnato le dimissioni da ${oldClub?.name ?? 'la squadra'}. Il club torna sotto gestione della società.`,
    };
    const message = `Ti sei dimesso da ${oldClub?.name ?? 'il club'}. Ora sei in Modalità Osservatore: candidati per una nuova panchina da Squadre.`;

    set({
      career: {
        ...career,
        observerMode: true,
        unemployedCoach: true,
        userTeamId: '',
        managerProfile: updatedManagerProfile,
        teams: nextTeams,
        incomingOffers: [],
        incomingTradeProposals: [],
        pendingFreeAgentOffers: [],
        recentFreeAgentOutcomes: [],
        regulationAlert: undefined,
        messages: [],
        news: [resignNews, ...career.news].slice(0, 40),
      },
      firingContext: null,
      activeChatModal: null,
      fastSimTarget: null,
      rosterComplianceModalOpen: false,
      inspectedTeamId: null,
      activeTab: 'opponents',
      toast: message,
    });

    return { ok: true, message };
  },

  loadCareer: async (slotId, version) => {
    const loaded = await loadSaveSlot(slotId, version).catch(() => null);
    if (!loaded) {
      set({ toast: 'Impossibile caricare il salvataggio selezionato.' });
      return;
    }
    const { career } = loaded;
    set({
      career,
      screen: 'dashboard',
      activeTab: career.observerMode ? 'calendar' : 'office',
      inspectedTeamId: null,
      firingContext: null,
      activeChatModal: null,
      toast:
        loaded.version === 'backup'
          ? `Carriera "${career.slotName}" ripresa dalla copia di riserva.`
          : `Carriera "${career.slotName}" caricata.`,
    });
    markCareerSaved(get().career);
  },

  loadCareerObject: (loaded) => {
    const migrated = migrateCareerSave(loaded);
    set({
      career: migrated,
      screen: 'dashboard',
      activeTab: migrated.observerMode ? 'calendar' : 'office',
      inspectedTeamId: null,
      firingContext: null,
      activeChatModal: null,
      toast: `Salvataggio "${migrated.slotName}" importato con successo.`,
    });
  },

  saveCurrentCareer: async (quiet = false) => {
    const { career } = get();
    if (!career) return false;
    try {
      await saveCareerToSlot(career);
    } catch (err) {
      console.error('Errore salvataggio carriera:', err);
      set({ toast: 'Salvataggio non riuscito: controlla lo spazio su disco e riprova.' });
      return false;
    }
    useSaveStatus.setState({ savedAt: new Date().toISOString() });
    if (!quiet) set({ toast: 'Carriera salvata.' });
    return true;
  },

  deleteSlot: async (slotId) => {
    await deleteSaveSlot(slotId);
    const slots = await listSaveSlots();
    set({ saveSlots: slots, toast: 'Salvataggio eliminato.' });
  },

  exitToMenu: () =>
    set({
      career: null,
      screen: 'menu',
      liveMatch: null,
      inspectedTeamId: null,
      firingContext: null,
      activeChatModal: null,
    }),

  ...createRosterSlice(set, get),
  ...createTacticsAndTrainingSlice(set, get),
  ...createMarketSlice(set, get),
  ...createScoutingSlice(set, get),
  ...createClubSlice(set, get),
  ...createInboxSlice(set, get),
  ...createLiveMatchSlice(set, get),
  ...createCalendarAdvanceSlice(set, get),
})))));
