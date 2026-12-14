import {
  CompetitionScoutingAssignment,
  CoppaItaliaState,
  EuroCompetitionState,
  EuropeanCupId,
  FacilityUpgradeKey,
  LeagueId,
  ScoutAttributeSearchAssignment,
  ScoutingAssignment,
  SeasonAwardRecord,
  StaffMember,
  Team,
  TransferOffer,
} from './club';
import { FriendlyMatch, PlayoffSeries, ScheduledGame } from './match';
import { ContractRole, Nationality, Player, Position } from './player';
import { CustomPlay } from './tactics';

export type NewsCategory = 'Mercato' | 'Risultati' | 'Lega' | 'Infortunio';

export interface NewsItem {
  id: string;
  round: number;
  category: NewsCategory;
  title: string;
  body: string;
}

export type SeasonPhase = 'offseason' | 'regular' | 'playoffs' | 'finished';

export type ManagerBackground = 'euroleague_star' | 'serie_a_pro' | 'youth_grinder';
export type ManagerPhilosophy =
  | 'balkan_sergeant'
  | 'pace_and_space'
  | 'pick_and_roll_master'
  | 'player_motivator';

export type ManagerHairStyle = 'short' | 'classic' | 'curly' | 'receding' | 'bald';
export type ManagerBeardStyle = 'none' | 'stubble' | 'full' | 'mustache';
export type ManagerOutfit = 'suit' | 'blazer' | 'polo';

export interface ManagerAvatarConfig {
  skinTone: string;
  hairStyle: ManagerHairStyle;
  hairColor: string;
  beardStyle: ManagerBeardStyle;
  glasses: boolean;
  outfit: ManagerOutfit;
  customPhotoDataUrl?: string;
  coachPresetId?: string;
}

export interface ManagerAttributes {
  offenseSpacing: number; // 1-20
  defenseOrg: number; // 1-20
  lockerRoom: number; // 1-20
  youthDev: number; // 1-20
  liveTactics: number; // 1-20
  scoutingMarket: number; // 1-20
}

export type CoachBranchId = 'allenamento' | 'affari' | 'tattica';

export type CoachTitle =
  | 'Esordiente'
  | 'Emergente'
  | 'Esperto'
  | 'Maestro'
  | 'Icona'
  | 'Leggenda';

export interface CoachSkillNodeDef {
  id: string;
  branch: CoachBranchId;
  tier: 1 | 2 | 3;
  isCapstone?: boolean;
  name: string;
  description: string;
  minCoachLevel: number;
  prerequisites: string[];
  costPerRank: number;
  maxRank: number;
  valuesPerRank: number[];
  impactFormula: string;
  unit: '%' | 'slot' | 'pts' | 'weeks';
}

export interface ManagerProfile {
  firstName: string;
  lastName: string;
  age: number;
  nationality: Nationality;
  avatar: ManagerAvatarConfig;
  background: ManagerBackground;
  philosophy: ManagerPhilosophy;
  reputation: number; // 0-100
  attributes: ManagerAttributes;
  allowFiring?: boolean;
  level?: number; // 1..500
  xp?: number; // XP accumulati verso il prossimo livello
  skillPoints?: number; // Punti attributo extra guadagnati in carriera
  earnedSkillPointsTotal?: number; // Totale punti extra sbloccati in carriera
  treePointsAvailable?: number; // Punti disponibili per l'albero abilità
  treePointsSpent?: number; // Punti spesi nell'albero abilità
  unlockedNodes?: Record<string, number>; // nodeId -> rank (1..maxRank)
  lastRespecSeasonYear?: number; // Cooldown Respec: max 1 volta per stagione
  careerWins?: number;
  careerLosses?: number;
  trophiesWon?: number;
  personalPlaybook?: CustomPlay[];
}

export type BoardObjective =
  | 'Vincere lo Scudetto'
  | 'Semifinale Playoff'
  | 'Qualificazione Playoff'
  | 'Salvezza tranquilla';

export type FastSimAlertReason =
  | 'injury'
  | 'rule_6_6'
  | 'buyout_offer'
  | 'morale_warning'
  | 'coach_fired'
  | 'playoffs_start'
  | 'season_finished';

export interface FastSimAlert {
  reason: FastSimAlertReason;
  title: string;
  message: string;
  date: string;
}

export interface FastSimMatchSummary {
  date: string;
  roundLabel: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  userWon: boolean;
  userIsHome: boolean;
}

export interface FiringOfferContext {
  oldClubId: string;
  oldClubName: string;
  oldLeagueId: LeagueId;
  finalConfidence: number;
  dateStr: string;
  round: number;
  recommendedTeamIds: string[];
}

export type InboxMessageCategory =
  | 'dirigenza'
  | 'vice'
  | 'staff'
  | 'mercato'
  | 'lega'
  | 'tifosi'
  | 'sponsor';

export interface DilemmaChoiceEffects {
  budgetDelta?: number;
  confidenceDelta?: number;
  teamMoraleDelta?: number;
  targetPlayerMoraleDelta?: number;
  chemistryDelta?: number;
  teamConditionDelta?: number;
  healInjuryPlayerId?: string;
  injuryRelapseRisk?: number;
  reputationDelta?: number;
  upgradeFacility?: FacilityUpgradeKey;
  newBoardObjective?: BoardObjective;
  outcomeSummary?: string;
}

export interface InboxMessageChoice {
  id: string;
  label: string;
  effectHint: string;
  effects?: DilemmaChoiceEffects;
}

export interface InboxMessage {
  id: string;
  category: InboxMessageCategory;
  senderName: string;
  senderRole: string;
  subject: string;
  body: string;
  date: string;
  round: number;
  read: boolean;
  urgent?: boolean;
  actionTab?:
    | 'office'
    | 'roster'
    | 'rotations'
    | 'tactics'
    | 'training'
    | 'staff'
    | 'market'
    | 'calendar'
    | 'finances'
    | 'facilities';
  actionLabel?: string;
  openRosterModal?: boolean;
  playerId?: string;
  jobOfferTeamId?: string;
  choices?: InboxMessageChoice[];
  resolvedChoiceId?: string;
  resolutionNote?: string;
}

export type ChatChannel = 'player' | 'board' | 'media';
export type ChatTone = 'encouraging' | 'demanding' | 'diplomatic';

export interface ChatMessageBubble {
  id: string;
  sender: 'coach' | 'npc' | 'system';
  senderName: string;
  text: string;
  timestamp: string;
  effects?: string[];
}

export interface ChatThreadLog {
  channelKey: string;
  lastInteractionDate: string;
  messages: ChatMessageBubble[];
}

export interface ActiveChatModalState {
  channel: ChatChannel;
  playerId?: string;
}

export interface RivalFreeAgentOffer {
  teamId: string;
  teamName: string;
  teamShort: string;
  leagueId: LeagueId;
  euroCup?: EuropeanCupId;
  salary: number;
  years: 1 | 2 | 3;
  promisedRole: ContractRole;
  signingBonus: number;
  interestScore: number; // 0-100
  submittedDate: string;
}

export interface PendingFreeAgentOffer {
  id: string;
  playerId: string;
  playerName: string;
  playerPosition: Position;
  playerOverall: number;
  playerAge: number;
  offeredSalary: number;
  contractYears: 1 | 2 | 3;
  promisedRole: ContractRole;
  signingBonus: number;
  sixMonthExitClause?: boolean;
  userInterestScore: number; // 0-100
  minRequiredScore: number;
  daysRemaining: number;
  totalDays: number;
  createdDate: string;
  rivalOffers: RivalFreeAgentOffer[];
  lastUpdateNote?: string;
}

export interface FreeAgentDecisionOutcome {
  id: string;
  playerId: string;
  playerName: string;
  playerPosition: Position;
  playerOverall: number;
  outcome: 'signed_user' | 'signed_rival' | 'rejected';
  date: string;
  winnerTeamName?: string;
  winnerTeamShort?: string;
  winningSalary?: number;
  winningYears?: 1 | 2 | 3;
  userOfferedSalary: number;
  userInterestScore: number;
  winningInterestScore?: number;
  summary: string;
}

export interface CareerSave {
  version: number;
  slotId: string;
  slotName: string;
  savedAt: string;
  managerName: string;
  managerProfile?: ManagerProfile;
  allowFiring?: boolean;
  /** True se la carriera è in modalità solo simulazione / osservatore (nessuna squadra gestita dall'utente) */
  observerMode?: boolean;
  boardObjective?: BoardObjective;
  boardConfidence?: number; // 0-100
  userTeamId: string;
  seasonYear: number;
  currentRound: number; // 1..30 in regular season
  currentDate?: string; // ISO YYYY-MM-DD
  ignoreFastSimAlerts?: boolean;
  phase: SeasonPhase;
  teams: Team[];
  freeAgents: Player[];
  staffMarket: StaffMember[];
  scoutedPlayerIds: string[];
  shortlistPlayerIds?: string[];
  activeScouting: ScoutingAssignment[];
  competitionScouting?: CompetitionScoutingAssignment[];
  scoutAttributeSearches?: ScoutAttributeSearchAssignment[];
  lastDilemmaRound?: number;
  incomingOffers: TransferOffer[];
  pendingFreeAgentOffers?: PendingFreeAgentOffer[];
  recentFreeAgentOutcomes?: FreeAgentDecisionOutcome[];
  schedule: ScheduledGame[];
  friendlies?: FriendlyMatch[];
  playoffs: PlayoffSeries[];
  lbaPlayout?: PlayoffSeries;
  coppaItalia?: CoppaItaliaState;
  euroLeagues?: Record<EuropeanCupId, EuroCompetitionState>;
  news: NewsItem[];
  messages?: InboxMessage[];
  awardsHistory?: SeasonAwardRecord[];
  chatHistory?: Record<string, ChatThreadLog>;
  championTeamId?: string;
  regulationAlert?: string;
}

export interface SaveSlotMeta {
  slotId: string;
  slotName: string;
  savedAt: string;
  managerName: string;
  teamName: string;
  seasonYear: number;
  currentRound: number;
  phase: SeasonPhase;
}
