import {
  ActiveChatModalState,
  CareerSave,
  ChatChannel,
  ChatTone,
  ClutchSettings,
  CompetitionScoutFocus,
  CompetitionScoutTarget,
  ContractClausesInput,
  ContractRole,
  FacilityUpgradeKey,
  FastSimAlert,
  FastSimMatchSummary,
  FiringOfferContext,
  FreeAgentDecisionOutcome,
  IndividualTrainingDuration,
  IndividualTrainingFocus,
  LbaRosterFormat,
  LeagueId,
  LocalSponsorDeal,
  ManagerProfile,
  MatchState,
  MinutePriority,
  Position,
  RosterSlot,
  SaveSlotMeta,
  ScoutAttributeCriterion,
  SeasonPhase,
  StaffRole,
  Tactics,
  Team,
  TicketPricingStrategy,
  TrainingPlan,
} from '../types';
import { TimeoutTacticalPlan } from '../engine/matchSimulator';
import type { AssistantRotationDepth } from '../engine/assistantRotationEngine';

export type ScreenMode = 'menu' | 'dashboard' | 'match';

export type DashboardTab =
  | 'office'
  | 'messages'
  | 'roster'
  | 'rotations'
  | 'tactics'
  | 'training'
  | 'staff'
  | 'market'
  | 'free_agents'
  | 'search'
  | 'opponents'
  | 'calendar'
  | 'standings'
  | 'stats_center'
  | 'playoffs_hub'
  | 'euro_cups'
  | 'awards'
  | 'finances'
  | 'facilities';

export type FastSimTarget =
  | { type: 'days'; days: number; label: string }
  | { type: 'end_regular'; label: string }
  | { type: 'until_date'; targetDate: string; label: string };

export interface StepDayResult {
  advanced: boolean;
  newDate: string;
  userMatchPlayed?: FastSimMatchSummary;
  alert?: FastSimAlert;
  phaseChangedTo?: SeasonPhase;
}

export interface SeasonRecapModalData {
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

export interface GameStore {
  screen: ScreenMode;
  activeTab: DashboardTab;
  career: CareerSave | null;
  liveMatch: MatchState | null;
  autoSubUser: boolean;
  saveSlots: SaveSlotMeta[];
  toast: string | null;
  inspectedPlayerId: string | null;
  inspectedTeamId: string | null;
  fastSimTarget: FastSimTarget | null;
  seasonRecapModalData: SeasonRecapModalData | null;
  endOfSeasonContractsModalOpen: boolean;
  rosterComplianceModalOpen: boolean;
  preMatchModalOpen: boolean;
  coachCardModalOpen: boolean;
  firingContext: FiringOfferContext | null;
  activeChatModal: ActiveChatModalState | null;
  freeAgencyOutcomeModal: FreeAgentDecisionOutcome[] | null;

  clearToast: () => void;
  setToast: (msg: string) => void;
  setActiveTab: (tab: DashboardTab) => void;
  setAutoSubUser: (val: boolean) => void;
  openPlayerProfile: (playerId: string) => void;
  closePlayerProfile: () => void;
  openTeamProfile: (teamId: string) => void;
  openRosterComplianceModal: () => void;
  closeRosterComplianceModal: () => void;
  proceedFromSeasonRecapToRosterModal: () => void;
  openPreMatchModal: () => void;
  closePreMatchModal: () => void;
  openCoachCardModal: () => void;
  closeCoachCardModal: () => void;
  closeFreeAgencyOutcomeModal: () => void;
  closeEndOfSeasonContractsModal: () => void;
  requestStartNextSeason: () => Promise<void>;
  updateManagerProfile: (updated: ManagerProfile, applyPhilosophyTactics?: boolean) => void;
  importCoachPersonalPlaybookToTeam: () => void;
  callLiveSidelinePlay: (playId: string | null) => void;
  autoFixUserRoster: () => void;
  acceptCoachingJobAfterFiring: (newTeamId: string) => void;
  startRegularSeasonFromOffseason: () => { ok: boolean; error?: string };
  setIgnoreFastSimAlerts: (val: boolean) => void;
  requestFastSim: (target: FastSimTarget) => void;
  clearFastSimTarget: () => void;
  advanceOneDay: (isFastSim?: boolean) => StepDayResult;
  scheduleFriendlyMatch: (
    opponentTeamId: string,
    date: string,
    isHome: boolean
  ) => { ok: boolean; message: string };
  cancelFriendlyMatch: (friendlyId: string) => void;
  startFriendlyMatch: (friendlyId: string) => { ok: boolean; error?: string };

  refreshSaveSlots: () => Promise<void>;
  startNewCareer: (
    teamId: string,
    managerInput: string | ManagerProfile,
    slotName: string
  ) => Promise<void>;
  startRoadToGloryCareer: (
    config: import('../engine/customClubEngine').RoadToGloryClubConfig,
    managerInput: string | ManagerProfile,
    slotName: string
  ) => Promise<void>;
  startObserverCareer: (slotName?: string) => Promise<void>;
  takeOverTeamFromObserver: (teamId: string) => void;
  applyForClubJob: (
    teamId: string,
    rng?: () => number
  ) => { ok: boolean; accepted: boolean; chancePct: number; message: string };
  resignToObserver: () => { ok: boolean; message: string };
  loadCareer: (slotId: string) => Promise<void>;
  loadCareerObject: (career: CareerSave) => void;
  saveCurrentCareer: () => Promise<void>;
  deleteSlot: (slotId: string) => Promise<void>;
  exitToMenu: () => void;

  getUserTeam: () => Team | undefined;
  updatePlayerSlot: (playerId: string, slot: RosterSlot) => void;
  updatePlayerMinutePriority: (playerId: string, priority: MinutePriority) => void;
  togglePlayerMatchdaySquad: (playerId: string) => { ok: boolean; message?: string };
  swapRotationPlayers: (playerIdA: string, playerIdB: string) => void;
  assignPlayerToStarterSlot: (playerId: string, pos: Position) => void;
  moveBenchPlayerOrder: (playerId: string, direction: 'up' | 'down') => void;
  updatePlayerTargetMinutes: (playerId: string, minutes: number) => void;
  togglePlayerRotationLock: (playerId: string) => void;
  autoBalanceMinutes: () => void;
  applyAssistantRotation: (rotationSize: AssistantRotationDepth) => void;
  autoAdjustForInjuries: () => void;
  zeroAllMinutes: () => void;
  saveRotationPreset: (slotIndex: 0 | 1 | 2, customName?: string) => void;
  loadRotationPreset: (slotIndex: 0 | 1 | 2) => void;
  deleteRotationPreset: (slotIndex: 0 | 1 | 2) => void;
  callUpYouthItalianPlayer: () => void;
  promoteYouthPlayer: (playerId: string) => void;
  demoteToYouthRoster: (playerId: string) => void;
  loanOutYouthPlayer: (
    playerId: string,
    destinationTeamId: string,
    guaranteedMinutes: number,
    salarySharePct: 50 | 75 | 100
  ) => { ok: boolean; message: string };
  updateTactics: (patch: Partial<Tactics>) => void;
  applyAssistantTacticsNow: () => void;
  setDelegateTacticsToAssistant: (enabled: boolean) => void;
  updateTrainingPlan: (patch: Partial<TrainingPlan>) => void;
  updatePlayerIndividualFocus: (playerId: string, focus: IndividualTrainingFocus) => void;
  startPlayerTrainingProgram: (params: {
    playerId: string;
    focus: Exclude<IndividualTrainingFocus, 'Nessuno'>;
    intensity: TrainingPlan['intensity'];
    duration: IndividualTrainingDuration;
    targetPosition?: Position;
  }) => { ok: boolean; message: string };
  cancelPlayerTrainingProgram: (playerId: string) => void;
  openChatModal: (target: ActiveChatModalState) => void;
  closeChatModal: () => void;
  sendChatInteraction: (params: {
    channel: ChatChannel;
    playerId?: string;
    topicId: string;
    tone: ChatTone;
  }) => { ok: boolean; message: string; effects?: string[] };
  hireStaffMember: (staffId: string) => void;
  fireStaffMember: (role: StaffRole) => void;
  cutPlayer: (playerId: string) => { ok: boolean; message: string };
  negotiateFreeAgent: (
    playerId: string,
    offeredSalary: number,
    contractYears: 1 | 2 | 3,
    promisedRole: ContractRole,
    signingBonus?: number,
    sixMonthExitClause?: boolean,
    clauses?: ContractClausesInput
  ) => { accepted: boolean; pending?: boolean; message: string };
  withdrawFreeAgentOffer: (playerId: string) => void;
  renewPlayerContract: (
    playerId: string,
    offeredSalary: number,
    contractYears: 1 | 2 | 3,
    promisedRole: ContractRole,
    signingBonus?: number,
    sixMonthExitClause?: boolean,
    clauses?: ContractClausesInput
  ) => { accepted: boolean; message: string };
  buyoutRivalPlayer: (
    fromTeamId: string,
    playerId: string,
    offeredSalary: number,
    contractYears: 1 | 2 | 3,
    promisedRole: ContractRole,
    signingBonus?: number,
    sixMonthExitClause?: boolean,
    clauses?: ContractClausesInput
  ) => { accepted: boolean; message: string };
  exerciseSixMonthExitClause: (playerId: string) => { ok: boolean; message: string };
  requestPlayerLoan: (
    fromTeamId: string,
    playerId: string,
    salarySharePct: number,
    buyoutOption?: number
  ) => { accepted: boolean; message: string };
  exerciseLoanBuyout: (playerId: string) => { ok: boolean; message: string };
  startScoutingPlayer: (playerId: string, playerName: string, originLabel: string) => void;
  assignCompetitionScout: (
    target: CompetitionScoutTarget,
    focus: CompetitionScoutFocus
  ) => void;
  removeCompetitionScout: (assignmentId: string) => void;
  advanceScoutingDays: (days: number) => void;
  togglePlayerLoanList: (playerId: string) => void;
  respondToIncomingOffer: (offerId: string, accept: boolean) => void;
  counterIncomingOffer: (
    offerId: string,
    requestedAmount: number
  ) => {
    status: 'accepted' | 'countered' | 'final_offer' | 'withdrawn' | 'error';
    newOfferAmount?: number;
    message: string;
  };
  togglePlayerTransferList: (playerId: string) => void;

  startUserMatch: () => { ok: boolean; error?: string };
  stepLiveMatch: () => void;
  simulateNextQuarter: () => void;
  simulateLiveMatchToEnd: () => void;
  userCallTimeout: () => void;
  userApplyTimeoutTactics: (plan: TimeoutTacticalPlan) => void;
  userSubstitute: (outPlayerId: string, inPlayerId: string) => void;
  updateLiveClutchSettings: (patch: Partial<ClutchSettings>) => void;
  setUserLbaRosterFormat: (format: LbaRosterFormat) => void;
  completeLiveMatchAndAdvance: () => void;
  startNextSeason: (options?: {
    retainFirstTeamIds?: string[];
    retainYouthIds?: string[];
  }) => Promise<void>;
  dismissRegulationAlert: () => void;
  markMessageRead: (messageId: string) => void;
  markAllMessagesRead: () => void;
  deleteMessage: (messageId: string) => void;
  resolveMessageChoice: (messageId: string, choiceId: string) => void;
  toggleShortlistPlayer: (playerId: string) => void;
  startAttributeScoutSearch: (params: {
    position: Position | 'ALL';
    pool: 'ALL' | 'FREE_AGENTS' | 'LOCAL_ONLY';
    maxAge: number | null;
    maxSalary: number | null;
    criteria: ScoutAttributeCriterion[];
  }) => { ok: boolean; message: string };
  removeAttributeScoutSearch: (searchId: string) => void;
  proposePlayerTrade: (
    rivalTeamId: string,
    offeredPlayerId: string,
    requestedPlayerId: string,
    cashAdjustment: number
  ) => { accepted: boolean; message: string };
  respondToIncomingTradeProposal: (
    proposalId: string,
    accept: boolean
  ) => { ok: boolean; message: string };
  retireClubJersey: (playerId: string) => { ok: boolean; message: string };
  upgradeFacility: (facility: FacilityUpgradeKey) => {
    ok: boolean;
    message: string;
  };
  expandArena: () => { ok: boolean; message: string };
  updateTicketPricing: (
    ticketPrice: number,
    pricingStrategy: TicketPricingStrategy
  ) => void;
  renameClubArena: (newArenaName: string) => void;
  updateClubIdentity: (patch: {
    name?: string;
    shortName?: string;
    city?: string;
    arena?: string;
    primaryColor?: string;
    secondaryColor?: string;
  }) => void;
  selectSeasonSponsor: (sponsorName: string, annualBonus: number) => void;
  signLocalSponsor: (deal: LocalSponsorDeal) => { ok: boolean; message: string };
  requestBoardExtraBudget: () => { ok: boolean; message: string };
  adjustBudgetAllocation: (deltaToWageBudget: number) => void;
  unlockCoachSkillNode: (nodeId: string) => { ok: boolean; message: string };
  respecCoachSkillTree: () => { ok: boolean; message: string };
}

export type StoreSet = (
  partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)
) => void;

export type StoreGet = () => GameStore;
