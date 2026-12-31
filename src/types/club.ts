import { Nationality, Player, Position, RosterSlot, TrainingPlan } from './player';
import { LbaRosterFormat, Tactics } from './tactics';
import type { GameSummaryBox } from './match';
import type { CoachMatchSkills } from './career';

export type LeagueId =
  | 'ITA_LBA'
  | 'ITA_A2'
  | 'ITA_B'
  | 'ITA_B2'
  | 'ITA_B2_A'
  | 'ITA_B2_B'
  | 'ITA_B2_C'
  | 'ITA_B2_D'
  | 'ITA_B2_E'
  | 'ITA_B2_F'
  | 'GRE_GBL'
  | 'GRE_A2'
  | 'FRA_LNB'
  | 'FRA_PROB'
  | 'TUR_BSL'
  | 'TUR_TBL'
  | 'ESP_ACB'
  | 'ESP_FEB1'
  | 'GER_BBL'
  | 'GER_PROA'
  | 'ADR_ABA'
  | 'ISR_WL'
  | 'EUR_REST';

export type EuropeanCupId = 'EL' | 'EC';

export interface LeagueConfig {
  id: LeagueId;
  name: string;
  shortName: string;
  tier: string;
  country?: string;
  avgOverall: number;
  teamsCount: number;
  totalRounds: number;
  playoffStartRank?: number;
  playoffTeams: number;
  /** Squadre subito dopo la zona playoff che si giocano gli ultimi posti nel Play-In */
  playInTeams?: number;
  directPromotionSpots?: number;
  playoutTeams?: number;
  relegationSpots: number;
  promotionSpots: number;
}

export type StaffRole =
  | 'assistant_coach'
  | 'fitness_coach'
  | 'scout_director'
  | 'scout';

export type ScoutAttrKey =
  | 'threePoint'
  | 'twoPoint'
  | 'finishing'
  | 'passing'
  | 'ballHandling'
  | 'perimeterDef'
  | 'postDef'
  | 'blocks'
  | 'steals'
  | 'rebounding'
  | 'athleticism'
  | 'basketballIQ';

export interface ScoutAttributeCriterion {
  attribute: ScoutAttrKey;
  minValue: number;
}

export interface ScoutAttributeMatch {
  playerId: string;
  playerName: string;
  teamId: string | null;
  teamName: string;
  leagueId: LeagueId | 'FREE_AGENTS';
  position: Position;
  age: number;
  nationality: Nationality;
  isItalianFormation: boolean;
  estimatedOvr: string;
  salary: number;
  matchScore: number;
  matchedSummary: string;
}

export interface ScoutAttributeSearchAssignment {
  id: string;
  position: Position | 'ALL';
  pool: 'ALL' | 'FREE_AGENTS' | 'LOCAL_ONLY';
  maxAge: number | null;
  maxSalary: number | null;
  criteria: ScoutAttributeCriterion[];
  daysRemaining: number;
  totalDays: number;
  status: 'active' | 'completed';
  results: ScoutAttributeMatch[];
}

export interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  rating: number; // 50..99
  salary: number; // annuale in €
  specialty: string;
}

export interface ScoutingAssignment {
  playerId: string;
  playerName: string;
  originLabel: string;
  daysRemaining: number;
  totalDays: number;
}

export type CompetitionScoutTarget = LeagueId | 'FREE_AGENTS';

export type CompetitionScoutFocus = 'all' | 'u23' | 'ita' | 'bargain';

export interface CompetitionScoutingAssignment {
  id: string;
  target: CompetitionScoutTarget;
  targetLabel: string;
  focus: CompetitionScoutFocus;
  daysRemaining: number;
  cycleDays: number;
  discoveredCount: number;
  lastDiscoveredNames?: string[];
}

export interface TransferOffer {
  id: string;
  offerType?: 'buyout' | 'loan';
  fromTeamId: string;
  fromTeamName: string;
  playerId: string;
  playerName: string;
  buyoutAmount: number;
  loanSalarySharePct?: 50 | 75 | 100;
  loanBuyoutOption?: number;
  round: number;
  reason?: string;
  initialBuyoutAmount?: number;
  negotiationRounds?: number;
  maxWillingAmount?: number;
  lastClubResponse?: string;
  isFinalOffer?: boolean;
}

export interface IncomingTradeProposal {
  id: string;
  fromTeamId: string;
  fromTeamName: string;
  fromTeamShort: string;
  offeredPlayerId: string;
  offeredPlayerName: string;
  offeredPlayerPosition: Position;
  offeredPlayerOverall: number;
  offeredPlayerAge: number;
  offeredPlayerSalary: number;
  requestedPlayerId: string;
  requestedPlayerName: string;
  requestedPlayerOverall: number;
  cashAdjustment: number; // positivo = ricevuto dal club utente, negativo = pagato dal club utente
  reason: string;
  createdDate: string;
  isDeadlineOffer?: boolean;
}

export interface RetiredJersey {
  jerseyNumber: number;
  playerId: string;
  playerName: string;
  position: Position;
  retiredSeasonLabel: string;
  seasonsWithClub: number;
  totalPoints: number;
  totalGames: number;
  honorsNote?: string;
}

export interface ClubAllTimeLeaderRecord {
  playerId?: string;
  playerName: string;
  value: number;
}

export interface ClubHistoryLog {
  retiredJerseys: RetiredJersey[];
  singleGameHighPoints?: {
    points: number;
    playerName: string;
    playerId?: string;
    opponentName: string;
    date: string;
  };
  biggestWin?: {
    margin: number;
    score: string;
    opponentName: string;
    date: string;
  };
  bestSeasonRecord?: {
    wins: number;
    losses: number;
    seasonLabel: string;
    leagueName: string;
  };
  allTimeLeaders?: {
    points?: ClubAllTimeLeaderRecord;
    games?: ClubAllTimeLeaderRecord;
    rebounds?: ClubAllTimeLeaderRecord;
    assists?: ClubAllTimeLeaderRecord;
  };
}

export type FacilityUpgradeKey =
  | 'arenaLevel'
  | 'trainingLevel'
  | 'youthLevel'
  | 'medicalLevel'
  | 'hospitalityLevel';

export type TicketPricingStrategy =
  | 'popolare'
  | 'equilibrata'
  | 'premium'
  | 'famiglie';

export type LocalSponsorConditionType =
  | 'fixed_cash'
  | 'playoff_bonus'
  | 'local_identity';

export interface LocalSponsorDeal {
  id: string;
  name: string;
  sector: string;
  tagline: string;
  upfrontCash: number;
  objectiveBonus: number;
  conditionType: LocalSponsorConditionType;
  conditionLabel: string;
  signedSeasonYear?: number;
}

export interface ClubFacilities {
  arenaLevel: number; // 1..5
  trainingLevel?: number; // 1..5
  youthLevel: number; // 1..5
  medicalLevel: number; // 1..5
  hospitalityLevel?: number; // 1..5
  ticketPrice?: number; // € prezzo base tagliando
  pricingStrategy?: TicketPricingStrategy;
  matchdayRevenueEarned?: number; // ricavi cumulati da botteghino in stagione
  hospitalityRevenueEarned?: number; // ricavi cumulati da store/hospitality in stagione
  sponsorName?: string;
  sponsorAnnualBonus?: number;
}

export interface SeasonAwardRecord {
  seasonLabel: string;
  leagueId?: LeagueId;
  leagueName: string;
  championTeamId?: string;
  championTeamName: string;
  runnerUpTeamName?: string;
  mvpName: string;
  mvpPlayerId?: string;
  mvpStats?: string;
  topScorerName?: string;
  topScorerPlayerId?: string;
  topScorerStats?: string;
  bestYoungName: string;
  bestYoungPlayerId?: string;
  bestYoungStats?: string;
  sixthManName: string;
  sixthManPlayerId?: string;
  sixthManStats?: string;
  bestDefenderName?: string;
  bestDefenderPlayerId?: string;
  bestDefenderStats?: string;
  coachOfTheYearName: string;
  coppaItaliaWinnerName?: string;
  nationalCupWinnerNames?: Partial<Record<NationalCupId, string>>;
  euroleagueChampionName?: string;
  eurocupChampionName?: string;
  bclChampionName?: string;
}

export type NationalCupId =
  | 'ITA_LBA_CUP'
  | 'ITA_A2_CUP'
  | 'ITA_B_CUP'
  | 'ITA_B_INT_CUP'
  | 'GRE_GBL_CUP'
  | 'GRE_A2_CUP'
  | 'FRA_LNB_CUP'
  | 'FRA_PROB_CUP'
  | 'TUR_BSL_CUP'
  | 'TUR_TBL_CUP'
  | 'ESP_ACB_CUP'
  | 'ESP_FEB1_CUP'
  | 'GER_BBL_CUP'
  | 'ISR_WL_CUP';

export interface CupMatch {
  id: string;
  stage: 'Quarti' | 'Semifinali' | 'Finale';
  date?: string;
  homeTeamId: string;
  homeTeamName: string;
  homeShort: string;
  awayTeamId: string;
  awayTeamName: string;
  awayShort: string;
  played: boolean;
  homeScore?: number;
  awayScore?: number;
  winnerId?: string;
  summary?: GameSummaryBox;
}

export interface CoppaItaliaState {
  seasonYear: number;
  started: boolean;
  finished: boolean;
  matches: CupMatch[];
  winnerId?: string;
  winnerName?: string;
}

export interface NationalCupState {
  id: NationalCupId;
  name: string;
  shortName: string;
  country: string;
  leagueIds: LeagueId[];
  halfwayRound: number;
  seasonYear: number;
  quarterfinalsDate?: string;
  semifinalsDate?: string;
  finalDate?: string;
  started: boolean;
  finished: boolean;
  matches: CupMatch[];
  winnerId?: string;
  winnerName?: string;
}

export interface EuroStandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  country: string;
  isItalian: boolean;
  played: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  rating: number;
}

export interface EuroMatch {
  id: string;
  round: number;
  date?: string;
  group?: 'A' | 'B' | 'C' | 'D';
  homeTeamId: string;
  homeTeamName: string;
  homeShort: string;
  awayTeamId: string;
  awayTeamName: string;
  awayShort: string;
  played: boolean;
  homeScore?: number;
  awayScore?: number;
  winnerId?: string;
  summary?: GameSummaryBox;
}

export interface EuroKnockoutMatch {
  id: string;
  stage: 'Play-In' | 'Ottavi' | 'Quarti' | 'Semifinali' | 'Finale';
  label: string;
  date?: string;
  bestOf: 1 | 3 | 5;
  homeTeamId: string;
  homeTeamName: string;
  homeShort: string;
  awayTeamId: string;
  awayTeamName: string;
  awayShort: string;
  homeWins: number;
  awayWins: number;
  winnerId?: string;
  winnerName?: string;
  lastScore?: string;
  summary?: GameSummaryBox;
}

export interface EuroCompetitionState {
  id: EuropeanCupId;
  name: string;
  roundsPlayed: number;
  totalRounds: number;
  phase?: 'regular' | 'playin' | 'playoffs' | 'finished';
  standings: EuroStandingRow[];
  groupAIds?: string[];
  groupBIds?: string[];
  groupCIds?: string[];
  groupDIds?: string[];
  matches?: EuroMatch[];
  knockout?: EuroKnockoutMatch[];
  cupBreakMonday?: string;
  championTeamId?: string;
  championName?: string;
  runnerUpName?: string;
  mvpName?: string;
  mvpPlayerId?: string;
  mvpStats?: string;
}

export interface OpponentCoachProfile {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  nationality: Nationality;
  /** ID ritratto in /images/coaches/ ('coach-1' .. 'coach-6') */
  portraitId: string;
  philosophy:
    | 'balkan_sergeant'
    | 'pace_and_space'
    | 'pick_and_roll_master'
    | 'player_motivator';
  styleLabel: string;
  signatureTrait: string;
  rating: number; // 55..94
  offenseRating: number; // 1..20
  defenseRating: number; // 1..20
  clutchRating: number; // 1..20
}

export interface RotationPresetEntry {
  playerId: string;
  rosterSlot: RosterSlot;
  starterSlot?: Position;
  benchOrder?: number;
  targetMinutes: number;
  rotationLocked?: boolean;
}

export interface RotationPreset {
  slotIndex: 0 | 1 | 2;
  name: string;
  savedAt: string;
  entries: RotationPresetEntry[];
}

export interface LineupStintStat {
  lineupKey: string;
  playerIds: string[];
  playerNames: string[];
  secondsPlayed: number;
  possessions: number;
  pointsFor: number;
  pointsAgainst: number;
}

export type FinancialLedgerCategory =
  | 'matchday'
  | 'sponsor'
  | 'prize'
  | 'buyout_in'
  | 'buyout_out'
  | 'facility'
  | 'signing_bonus'
  | 'board_budget'
  | 'payroll'
  | 'other';

export interface FinancialLedgerEntry {
  id: string;
  date: string;
  seasonYear: number;
  category: FinancialLedgerCategory;
  label: string;
  amount: number;
  cashAfter: number;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  city: string;
  arena: string;
  arenaCapacity: number;
  primaryColor: string;
  secondaryColor: string;
  leagueId?: LeagueId;
  lbaRosterFormat?: LbaRosterFormat;
  euroCup?: EuropeanCupId;
  /** Budget monte ingaggi annuale in Euro */
  budget: number;
  /** Cassa liquida disponibile per buyout, bonus alla firma e strutture (Euro) */
  cash?: number;
  prestige: number;
  headCoach?: OpponentCoachProfile;
  /** Solo sul club dell'utente: tenuto allineato al profilo da `syncCoachSkills`. */
  coachSkills?: CoachMatchSkills;
  facilities?: ClubFacilities;
  /** Partner & Imprenditori locali (contratti annuali legati alle prestazioni, max 3 slot) */
  localSponsors?: LocalSponsorDeal[];
  /** Ultima stagione in cui è stato richiesto un extra-budget alla proprietà */
  lastBudgetRequestSeasonYear?: number;
  tactics: Tactics;
  rotationPresets?: (RotationPreset | null)[];
  roster: Player[];
  youthRoster?: Player[];
  staff: Record<StaffRole, StaffMember | null>;
  training: TrainingPlan;
  /** Giocatore di un altro club che questa squadra CPU sta seguendo (alimenta le voci di mercato) */
  marketTargetId?: string;
  /** Chimica di spogliatoio 0-100 */
  chemistry: number;
  /** Record storici di franchigia, leader all-time e maglie ritirate */
  clubHistory?: ClubHistoryLog;
  /** Statistiche aggregate dei quintetti a 5 in stagione */
  lineupStats?: LineupStintStat[];
  /** Registro cronologico dei flussi di cassa */
  financialLedger?: FinancialLedgerEntry[];
}

export interface StandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  primaryColor: string;
  played: number;
  wins: number;
  losses: number;
  leaguePoints: number;
  pointsFor: number;
  pointsAgainst: number;
  streak: number;
}
