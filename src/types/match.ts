import { EuropeanCupId, LeagueId, LineupStintStat, NationalCupId } from './club';
import { Position, ShotChartAttempt } from './player';
import { CustomPlayUsageStats, OpponentPlayerRule, Tactics } from './tactics';
import type { CoachMatchSkills } from './career';

export interface MatchShotAttempt extends ShotChartAttempt {
  side: 'home' | 'away';
  playerId: string;
  playerName: string;
  quarter: number;
}

export interface CompactPlayerBoxScore {
  playerId: string;
  name: string;
  position: Position;
  isStarter: boolean;
  minutes: number;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fouls: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  pir: number;
}

export interface CompactScoringPlay {
  q: number;
  clock: number;
  side: 'home' | 'away';
  pts: 1 | 2 | 3;
  scorer: string;
  hs: number;
  as: number;
}

export interface GameSummaryBox {
  homeTopScorer: { name: string; points: number };
  awayTopScorer: { name: string; points: number };
  homeQuarterScores?: number[];
  awayQuarterScores?: number[];
  homePlayers?: CompactPlayerBoxScore[];
  awayPlayers?: CompactPlayerBoxScore[];
  scoringPlays?: CompactScoringPlay[];
  shotLog?: MatchShotAttempt[];
}

export interface ScheduledGame {
  id: string;
  leagueId?: LeagueId;
  round: number;
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeScore?: number;
  awayScore?: number;
  summary?: GameSummaryBox;
}

export interface FriendlyMatch {
  id: string;
  date: string;
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeScore?: number;
  awayScore?: number;
  summary?: GameSummaryBox;
}

export type PlayoffStage = 'Play-In' | 'Ottavi' | 'Quarti' | 'Semifinali' | 'Finale' | 'Playout';

export interface PlayoffGameRecord {
  id?: string;
  date?: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  summary?: GameSummaryBox;
}

export interface PlayoffSeries {
  id: string;
  stage: PlayoffStage;
  bestOf: number;
  higherSeedId: string;
  lowerSeedId: string;
  higherSeedWins: number;
  lowerSeedWins: number;
  winnerId?: string;
  games: PlayoffGameRecord[];
  /** Lega con formula playoff propria (`playoffFormats.ts`); assente per quella comune */
  formatLeagueId?: LeagueId;
}

export type CourtActionType =
  | 'pass'
  | 'pick_and_roll'
  | 'drive'
  | 'three_shot'
  | 'two_shot'
  | 'post_up'
  | 'fastbreak'
  | 'steal'
  | 'turnover'
  | 'freethrow'
  | 'timeout';

export interface CourtVisualState {
  possessionTeamId: string;
  attackSide: 'home' | 'away';
  actionType: CourtActionType;
  ballX: number; // 0..100 (normalized court width)
  ballY: number; // 0..100 (normalized court height)
  shooterId?: string;
  passerId?: string;
  made?: boolean;
  blocked?: boolean;
  customPlayId?: string;
}

export interface PlayByPlayEvent {
  id: string;
  quarter: number;
  clockRemaining: number;
  teamId: string;
  type:
    | 'score2'
    | 'score3'
    | 'miss'
    | 'freethrow'
    | 'turnover'
    | 'steal'
    | 'block'
    | 'rebound'
    | 'foul'
    | 'timeout'
    | 'sub'
    | 'period';
  text: string;
  homeScore: number;
  awayScore: number;
  scorerId?: string;
  scorerName?: string;
  pointsScored?: 1 | 2 | 3;
  assistName?: string;
}

export interface PlayerBoxScore {
  playerId: string;
  name: string;
  position: Position;
  isItalianFormation: boolean;
  isStarter: boolean;
  onCourt: boolean;
  targetMinutes?: number;
  benchOrder?: number;
  secondsPlayed: number;
  points: number;
  rebounds: number;
  oreb: number;
  dreb: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fouls: number;
  fouledOut: boolean;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  pir: number;
  stamina: number;
}

export interface ClutchSettings {
  intentionalFoul: boolean;
  defendThree: boolean;
  useClock: boolean;
}

export interface MatchTeamState {
  teamId: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  tactics: Tactics;
  score: number;
  quarterScores: number[];
  teamFoulsThisQuarter: number;
  timeoutsRemaining: number;
  momentum: number; // -10..+10
  goToPlayerId?: string | null;
  secondaryOptionPlayerId?: string | null;
  defensiveFocusPlayerId?: string | null;
  defensiveMatchups?: Record<string, string>;
  opponentPlayerRules?: Record<string, OpponentPlayerRule>;
  nextAtoPlayId?: string | null;
  customPlayUsage?: Record<string, CustomPlayUsageStats>;
  clutchSettings?: ClutchSettings;
  coachSkills?: CoachMatchSkills;
  /** Il prossimo attacco è il primo dopo un timeout chiamato da questa squadra */
  afterTimeout?: boolean;
  lineupStats?: Record<string, LineupStintStat>;
  players: PlayerBoxScore[];
}

export type PossessionOrigin =
  | 'normal'
  | 'steal'
  | 'offensive_rebound'
  | 'sideline_foul';

export interface MatchState {
  gameId: string;
  round: number;
  isPlayoff: boolean;
  isFriendly?: boolean;
  euroCupId?: EuropeanCupId;
  euroMatchId?: string;
  euroMatchDate?: string;
  nationalCupId?: NationalCupId;
  nationalCupMatchId?: string;
  nationalCupMatchDate?: string;
  nationalCupName?: string;
  nationalCupStage?: 'Quarti' | 'Semifinali' | 'Finale';
  playoffSeriesId?: string;
  quarter: number; // 1..4, 5+ for OT
  clockRemaining: number; // seconds in current quarter (600 -> 0, 300 for OT)
  possession: 'home' | 'away';
  possessionCount: number;
  /** Come è iniziato il possesso corrente: regola reset a 14" e contropiede. */
  possessionOrigin?: PossessionOrigin;
  finished: boolean;
  home: MatchTeamState;
  away: MatchTeamState;
  playByPlay: PlayByPlayEvent[];
  shotLog?: MatchShotAttempt[];
  visual: CourtVisualState;
}
