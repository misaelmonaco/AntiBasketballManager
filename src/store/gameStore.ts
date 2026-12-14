import { create } from 'zustand';
import { CareerSave, ManagerProfile } from '../types';
import { getRoundDate } from '../engine/calendarUtils';
import { createInitialCareerMessages } from '../engine/messagesEngine';
import {
  createDefaultManagerProfile,
  getTeamBoardObjective,
  MANAGER_PHILOSOPHIES,
} from '../engine/managerEngine';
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
import { autoBalanceRotationMinutes } from '../engine/ratings';
import { buildCustomRoadToGloryTeam } from '../engine/customClubEngine';
import {
  createInitialCoppaItalia,
  createInitialEuroCompetitions,
} from '../engine/competitionsEngine';
import { migrateCareerSave } from '../engine/saveMigration';
import {
  deleteSaveSlot,
  listSaveSlots,
  loadCareerFromSlot,
  saveCareerToSlot,
} from '../services/saveService';
import {
  DashboardTab,
  FastSimTarget,
  GameStore,
  ScreenMode,
  StepDayResult,
} from './storeTypes';
import { createRosterSlice } from './slices/rosterSlice';
import { createTacticsAndTrainingSlice } from './slices/tacticsAndTrainingSlice';
import { createMarketSlice } from './slices/marketSlice';
import { createScoutingSlice } from './slices/scoutingSlice';
import { createClubSlice } from './slices/clubSlice';
import { createInboxSlice } from './slices/inboxSlice';
import { createLiveMatchSlice } from './slices/liveMatchSlice';
import { createCalendarAdvanceSlice } from './slices/calendarAdvanceSlice';

export type {
  DashboardTab,
  FastSimTarget,
  GameStore,
  ScreenMode,
  StepDayResult,
};

export const useGameStore = create<GameStore>((set, get) => ({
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
  setActiveTab: (tab) => set({ activeTab: tab }),
  setAutoSubUser: (val) => set({ autoSubUser: val }),
  openPlayerProfile: (playerId) => set({ inspectedPlayerId: playerId }),
  closePlayerProfile: () => set({ inspectedPlayerId: null }),
  openTeamProfile: (teamId) => set({ inspectedTeamId: teamId, activeTab: 'opponents' }),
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

    void saveCareerToSlot(nextCareer).catch(() => {});
    set({
      career: nextCareer,
      coachCardModalOpen: false,
      toast: applyPhilosophyTactics
        ? `Tesserino Coach aggiornato e filosofia "${philDef?.title}" applicata alla squadra!`
        : 'Tesserino e attributi allenatore aggiornati!',
    });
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
    void saveCareerToSlot(nextCareer).catch(() => {});
    set({ career: nextCareer, toast: res.message });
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
    void saveCareerToSlot(nextCareer).catch(() => {});
    set({ career: nextCareer, toast: res.message });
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

    const teams = generateLeagueTeams().map((t) => ({
      ...t,
      tactics: t.id === teamId && philDef ? { ...philDef.tactics } : t.tactics,
      roster: autoBalanceRotationMinutes(t.roster),
    }));
    const freeAgents = generateFreeAgents(140);
    const staffMarket = generateStaffMarket(4);
    const schedule = generateSchedule(teams, teamId);
    const userTeam = teams.find((t) => t.id === teamId) ?? teams[0];
    const news = generateInitialNews(userTeam);
    const startDate = getRoundDate(2026, 1);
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
      version: 1,
      slotId,
      slotName: slotName.trim() || `${userTeam.shortName} - Carriera`,
      savedAt: new Date().toISOString(),
      managerName: fullName,
      managerProfile: profile,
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
      schedule,
      playoffs: [],
      coppaItalia: createInitialCoppaItalia(2026),
      euroLeagues: createInitialEuroCompetitions(teams, 2026),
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
    const b2Teams = baseTeams.filter((t) => t.leagueId === 'ITA_B_INT');
    const replacedTeam =
      b2Teams.find((t) => t.id === config.replaceTeamId) ??
      b2Teams[b2Teams.length - 1] ??
      baseTeams[0];

    const customTeam = buildCustomRoadToGloryTeam({
      config,
      templateB2Team: replacedTeam,
      tactics: philDef?.tactics,
    });

    const teams = baseTeams.map((t) =>
      t.id === replacedTeam.id
        ? customTeam
        : { ...t, roster: autoBalanceRotationMinutes(t.roster) }
    );
    const freeAgents = generateFreeAgents(140);
    const staffMarket = generateStaffMarket(4);
    const schedule = generateSchedule(teams, customTeam.id);
    const startDate = getRoundDate(2026, 1);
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
      version: 1,
      slotId,
      slotName: slotName.trim() || `${customTeam.shortName} - Road to Glory`,
      savedAt: new Date().toISOString(),
      managerName: fullName,
      managerProfile: profile,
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
      pendingFreeAgentOffers: [],
      recentFreeAgentOutcomes: [],
      schedule,
      playoffs: [],
      coppaItalia: createInitialCoppaItalia(2026),
      euroLeagues: createInitialEuroCompetitions(teams, 2026),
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
    const slotId = `slot_obs_${Date.now()}`;
    const newCareer: CareerSave = {
      version: 1,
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
      schedule,
      playoffs: [],
      coppaItalia: createInitialCoppaItalia(2026),
      euroLeagues: createInitialEuroCompetitions(teams, 2026),
      news: [
        {
          id: `news_obs_${Date.now()}`,
          round: 1,
          category: 'Lega',
          title: 'Modalità Simulazione avviata (14 leghe • 237 club)',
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
    const managerProfile =
      career.managerProfile ?? createDefaultManagerProfile('Coach');
    set({
      career: {
        ...career,
        observerMode: false,
        userTeamId: club.id,
        managerName:
          career.managerName && career.managerName !== 'Osservatore'
            ? career.managerName
            : `${managerProfile.firstName} ${managerProfile.lastName}`.trim() || 'Coach',
        managerProfile,
        allowFiring: true,
        ignoreFastSimAlerts: false,
        boardObjective,
        boardConfidence: 75,
      },
      activeTab: 'office',
      inspectedTeamId: null,
      toast: `Hai assunto la guida di ${club.name}!`,
    });
  },

  loadCareer: async (slotId) => {
    const loaded = await loadCareerFromSlot(slotId);
    if (!loaded) {
      set({ toast: 'Impossibile caricare il salvataggio selezionato.' });
      return;
    }
    const migrated = migrateCareerSave(loaded);
    set({
      career: migrated,
      screen: 'dashboard',
      activeTab: migrated.observerMode ? 'calendar' : 'office',
      inspectedTeamId: null,
      firingContext: null,
      activeChatModal: null,
      toast: `Carriera "${migrated.slotName}" caricata.`,
    });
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

  saveCurrentCareer: async () => {
    const { career } = get();
    if (!career) return;
    await saveCareerToSlot(career);
    const slots = await listSaveSlots();
    set({ saveSlots: slots, toast: 'Partita salvata su disco (.json).' });
  },

  deleteSlot: async (slotId) => {
    await deleteSaveSlot(slotId);
    const slots = await listSaveSlots();
    set({ saveSlots: slots, toast: 'Salvataggio eliminato.' });
  },

  exitToMenu: () =>
    set({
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
}));
