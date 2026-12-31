import {
  CompetitionScoutingAssignment,
  CoppaItaliaState,
  EuroCompetitionState,
  EuropeanCupId,
  FacilityUpgradeKey,
  IncomingTradeProposal,
  LeagueId,
  NationalCupId,
  NationalCupState,
  ScoutAttributeSearchAssignment,
  ScoutingAssignment,
  SeasonAwardRecord,
  StaffMember,
  Team,
  TransferOffer,
} from './club';
import { FriendlyMatch, PlayoffSeries, ScheduledGame } from './match';
import {
  ContractOptionType,
  ContractRole,
  Nationality,
  Player,
  Position,
} from './player';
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

export type ManagerHairStyle =
  | 'short'
  | 'classic'
  | 'curly'
  | 'receding'
  | 'bald'
  | 'buzz'
  | 'slicked'
  | 'long';
export type ManagerBeardStyle = 'none' | 'stubble' | 'full' | 'mustache' | 'goatee';
export type ManagerOutfit = 'suit' | 'blazer' | 'polo' | 'tracksuit' | 'sweater';
export type ManagerFaceShape = 'oval' | 'round' | 'square';

export interface ManagerAvatarConfig {
  skinTone: string;
  hairStyle: ManagerHairStyle;
  hairColor: string;
  beardStyle: ManagerBeardStyle;
  glasses: boolean;
  outfit: ManagerOutfit;
  /** Assente nei salvataggi precedenti: vale 'oval'. */
  faceShape?: ManagerFaceShape;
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

/** Attributi del coach utente che entrano nella simulazione della partita (1-20). */
export interface CoachMatchSkills {
  offense: number;
  defense: number;
  live: number;
  /** Bonus dell'Albero Abilità, presenti solo se sbloccati (percentuali). */
  playQualityPct?: number;
  timeoutShotPct?: number;
  clutchShotPct?: number;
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

export type CoachCareerStintOutcome =
  | 'in_corso'
  | 'confermato'
  | 'promosso'
  | 'retrocesso'
  | 'esonerato'
  | 'cambio_club'
  | 'dimissioni';

export type CoachMatchCompetition =
  | 'regular'
  | 'playoff'
  | 'national_cup'
  | 'euro_cup';

export interface CoachCompRecord {
  wins: number;
  losses: number;
}

export interface CoachCareerStint {
  id: string;
  teamId: string;
  teamName: string;
  teamShort: string;
  primaryColor: string;
  leagueId: LeagueId;
  leagueName: string;
  seasonLabel: string;
  seasonYear: number;
  wins: number;
  losses: number;
  regularRecord?: CoachCompRecord;
  playoffRecord?: CoachCompRecord;
  nationalCupRecord?: CoachCompRecord;
  euroCupRecord?: CoachCompRecord;
  euroCupName?: string;
  finalRank?: number;
  trophies: string[];
  outcome: CoachCareerStintOutcome;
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
  careerHistory?: CoachCareerStint[];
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
  contractOption?: ContractOptionType;
  promotionBonus?: number;
  titleBonus?: number;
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

export interface YouthLeagueStandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  leagueId: LeagueId;
  played: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
}

export interface YouthLeagueMatchResult {
  id: string;
  round: number;
  date: string;
  homeTeamId: string;
  homeShort: string;
  awayTeamId: string;
  awayShort: string;
  homeScore: number;
  awayScore: number;
  mvpName: string;
  mvpPir: number;
}

export interface YouthLeagueState {
  seasonYear: number;
  leagueName: string;
  roundsPlayed: number;
  totalRounds: number;
  lastSimulatedDate?: string;
  standings: YouthLeagueStandingRow[];
  recentMatches: YouthLeagueMatchResult[];
}

/** `transfer` è un movimento ricostruito da un vecchio salvataggio, di cui non si sa la formula. */
export type TransferKind =
  | 'buyout'
  | 'free'
  | 'loan'
  | 'loan_return'
  | 'swap'
  | 'released'
  | 'transfer';

/** Movimento di mercato con i dati del giocatore al momento del passaggio. */
export interface TransferRecord {
  playerId: string;
  name: string;
  nationality: Nationality;
  position: Position;
  age: number;
  overall: number;
  kind: TransferKind;
  /** Assente se arriva dagli svincolati */
  fromTeamId?: string;
  /** Assente se resta svincolato */
  toTeamId?: string;
  fee?: number;
  seasonYear: number;
  date?: string;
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
  /** True se il coach si è dimesso ed è attualmente svincolato in modalità osservatore */
  unemployedCoach?: boolean;
  /** Cooldown candidature per club: teamId -> data ISO YYYY-MM-DD fino alla quale non ci si può ricandidare */
  jobApplicationCooldowns?: Record<string, string>;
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
  incomingTradeProposals?: IncomingTradeProposal[];
  tradeDeadlineHandledSeasonYear?: number;
  pendingFreeAgentOffers?: PendingFreeAgentOffer[];
  recentFreeAgentOutcomes?: FreeAgentDecisionOutcome[];
  youthLeague?: YouthLeagueState;
  schedule: ScheduledGame[];
  friendlies?: FriendlyMatch[];
  playoffs: PlayoffSeries[];
  lbaPlayout?: PlayoffSeries;
  coppaItalia?: CoppaItaliaState;
  nationalCups?: Partial<Record<NationalCupId, NationalCupState>>;
  euroLeagues?: Record<EuropeanCupId, EuroCompetitionState>;
  /** Movimenti di mercato della stagione in corso e della precedente, dal più recente */
  transferLog?: TransferRecord[];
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
  /** Esiste la versione precedente, recuperabile dal menu */
  hasBackup?: boolean;
  /** Né il salvataggio né la copia di riserva sono leggibili */
  damaged?: boolean;
}
