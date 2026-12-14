import { Position } from './player';

export type OffensivePlayId =
  | 'pick_and_roll_centrale'
  | 'horns'
  | 'spain_pnr'
  | 'floppy'
  | 'drive_kick_3pt'
  | 'high_low'
  | 'transizione';

export type PaceType =
  | 'Controllo'
  | 'Lento'
  | 'Bilanciato'
  | 'Ritmo Alto'
  | 'Run & Gun';

export type OffensiveFocus =
  | 'Tiro da 3'
  | 'Gioco interno'
  | 'Pick & Roll'
  | 'Motion'
  | 'Isolamento'
  | 'Transizione';

export type DefenseType =
  | 'Uomo'
  | 'Cambio Sistematico'
  | 'Zona 2-3'
  | 'Zona 3-2'
  | 'Zona 1-3-1'
  | 'Box-and-One'
  | 'Pressing';

export type LbaRosterFormat = '6+6' | '5+5';

export type OffensiveAggression =
  | 'Normale'
  | 'Attacca il ferro'
  | 'Tiro rapido'
  | 'Gestione cronometro';

export type ReboundPolicy =
  | 'Aggredisci Rimbalzo'
  | 'Equilibrato'
  | 'Rientro Difensivo';

export type PickAndRollCoverage =
  | 'Drop'
  | 'Hedge & Recover'
  | 'Switch'
  | 'Trap';

export type DefensiveIntensity = 'Conservativa' | 'Standard' | 'Fisica';

export type OpponentDefensiveFocus =
  | 'Equilibrata'
  | 'Raddoppia Stella'
  | 'Chiudi Arco 3PT'
  | 'Proteggi Area'
  | 'Ferma Transizione'
  | 'Attacca i Lunghi';

export type OpponentPlayerRule =
  | 'Standard'
  | 'Nega Ricezione'
  | 'Raddoppia'
  | 'Passa Sotto (3PT)'
  | 'Caccia Mismatch';

export interface OpponentPlayerInstruction {
  defenderId?: string;
  rule: OpponentPlayerRule;
}

export interface OpponentGamePlan {
  opponentTeamId: string;
  playerInstructions: Record<string, OpponentPlayerInstruction>;
}

export interface PlayPoint {
  x: number; // 50..100 nella metà campo offensiva d'attacco a destra
  y: number; // 0..100 altezza campo
}

export type PlayPassStyle = 'diretto' | 'scarico' | 'schiacciato' | 'handoff' | 'lob';

export type PlayScreenType = 'on_ball' | 'off_ball' | 'back_screen';

export type PlayShotStyle = 'auto' | 'catch_and_shoot' | 'pull_up' | 'drive_rim' | 'post_up';

export type CustomPlaySituation = 'any' | 'vs_man' | 'vs_zone' | 'clutch';

export type CustomPlayFrequency = 'low' | 'normal' | 'high';

export interface CustomPlayUsageStats {
  possessions: number;
  scoringPossessions: number;
  points: number;
}

export interface PlayPassAction {
  from: Position;
  to: Position;
  style?: PlayPassStyle;
  stepIndex?: number; // 1-based step index (1..steps.length-1)
}

export interface PlayScreenAction {
  screener: Position;
  target?: Position;
  type: PlayScreenType;
  phase: 'mid' | 'end';
  stepIndex?: number; // 1-based step index (1..steps.length-1)
}

export interface CustomPlayStep {
  id: string;
  label?: string;
  positions: Record<Position, PlayPoint>;
}

export interface CustomPlay {
  id: string;
  name: string;
  active: boolean;
  initialBallHandler: Position;
  positions: {
    start: Record<Position, PlayPoint>;
    mid: Record<Position, PlayPoint>;
    end: Record<Position, PlayPoint>;
  };
  steps?: CustomPlayStep[];
  screeners: Position[];
  screens?: PlayScreenAction[];
  passPhase1?: PlayPassAction | null;
  passPhase2?: PlayPassAction | null;
  passes?: PlayPassAction[];
  shooterRole: Position;
  shotStyle?: PlayShotStyle;
  situation?: CustomPlaySituation;
  frequency?: CustomPlayFrequency;
  stats?: CustomPlayUsageStats;
}

export interface TacticsPreset {
  id: string;
  name: string;
  tactics: Omit<Tactics, 'presets' | 'opponentGamePlan' | 'delegateToAssistant'>;
}

export interface Tactics {
  pace: PaceType;
  offensiveFocus: OffensiveFocus;
  defense: DefenseType;
  offensiveAggression?: OffensiveAggression;
  reboundPolicy?: ReboundPolicy;
  pnrCoverage?: PickAndRollCoverage;
  defensiveIntensity?: DefensiveIntensity;
  opponentFocus?: OpponentDefensiveFocus;
  goToPlayerId?: string | null;
  secondaryOptionPlayerId?: string | null;
  playbook?: OffensivePlayId[];
  customPlays?: CustomPlay[];
  opponentGamePlan?: OpponentGamePlan;
  presets?: TacticsPreset[];
  delegateToAssistant?: boolean;
}
