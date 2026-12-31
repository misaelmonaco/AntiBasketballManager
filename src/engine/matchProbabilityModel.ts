import {
  getCoachShotEdge,
  getPlayQualityMultiplier,
  getSkillTreeShotBonus,
} from './coachSkills';
import {
  ClutchSettings,
  CourtActionType,
  CustomPlay,
  DefenseType,
  DefensiveIntensity,
  MatchState,
  MatchTeamState,
  OffensiveAggression,
  OffensiveFocus,
  OpponentPlayerRule,
  PaceType,
  Player,
  PlayerBoxScore,
  ReboundPolicy,
  Team,
} from '../types';
import { clamp } from '../utils/math';
import { analyzeCustomPlay } from './customPlayEngine';
import { computeArenaMatchdayEconomics } from './facilitiesEngine';
import { LineupTacticalSynergy } from './matchLineupSynergy';

/**
 * Modello probabilistico del possesso: funzioni pure che, dato il contesto, restituiscono
 * durate e probabilità. Nessuna di queste muta lo stato partita o estrae numeri casuali:
 * il bilanciamento del gameplay si regola qui, il flusso di gioco in `matchSimulator.ts`.
 */

export interface PossessionContext {
  state: MatchState;
  homeTeam: Team;
  offSide: 'home' | 'away';
  offTeam: MatchTeamState;
  defTeam: MatchTeamState;
  offClub: Team;
  defClub: Team;
  offRoster: Map<string, Player>;
  defRoster: Map<string, Player>;
  offOnCourt: PlayerBoxScore[];
  defOnCourt: PlayerBoxScore[];
  offSynergy: LineupTacticalSynergy;
  defSynergy: LineupTacticalSynergy;
  lineupAvgOvr: number;
  /** Miglior attaccante in campo, bersaglio di Box-and-One e Raddoppia Stella */
  offStarId: string | undefined;
  play: CustomPlay | undefined;
  playAnalysis: ReturnType<typeof analyzeCustomPlay> | null;
  /** 0..1: quanto la difesa ha riconosciuto lo schema in corso */
  playReadLevel: number;
  usingClutchClock: boolean;
  /** Punti da recuperare negli ultimi 2 minuti (0 se avanti, pari o fuori dal finale) */
  clutchDeficit: number;
  clutchDefendThree: boolean;
}

/** Peso della qualità di costruzione di uno schema sulla precisione al tiro */
const PLAY_QUALITY_WEIGHT = 0.5;
/** Precisione persa quando la difesa conosce ormai lo schema */
const PLAY_READ_SHOT_PENALTY = 0.05;
/** Quota massima di esecuzioni che una difesa preparata riesce a spezzare sul nascere */
export const PLAY_READ_DENIAL = 0.6;

export interface ShotMatchup {
  shooter: PlayerBoxScore;
  shooterAttr: Player['attributes'] | undefined;
  defender: PlayerBoxScore;
  defAttr: Player['attributes'] | undefined;
  defRuleOnShooter: OpponentPlayerRule;
  offRuleOnDefender: OpponentPlayerRule;
  isBoxOneTarget: boolean;
  isTightMarked: boolean;
  isDoubleTeamed: boolean;
}

export const NO_CLUTCH: ClutchSettings = {
  intentionalFoul: false,
  defendThree: false,
  useClock: false,
};

// --- Tabelle tattiche -------------------------------------------------------

/** Durata media (secondi) di un possesso con tutte le scelte neutre. */
const NEUTRAL_DURATION = 14.8;
/**
 * Quanto l'insieme delle scelte tattiche può accorciare o allungare un possesso. Senza limite gli
 * effetti si sommano (Run & Gun + Pressing + Tiro rapido) fino a 140 possessi e 200 punti.
 */
const MAX_TEMPO_SPEEDUP = 1.7;
const MAX_TEMPO_SLOWDOWN = 3;
/** Secondi in più o in meno rispetto al possesso neutro */
const PACE_DURATION: Partial<Record<PaceType, number>> = {
  Controllo: 2.2,
  Lento: 1.2,
  'Ritmo Alto': -0.8,
  'Run & Gun': -1.5,
};
const PACE_DRAIN: Record<PaceType, number> = {
  Controllo: 0.33,
  Lento: 0.36,
  Bilanciato: 0.4,
  'Ritmo Alto': 0.46,
  'Run & Gun': 0.54,
};
const PACE_TURNOVER: Partial<Record<PaceType, number>> = {
  Controllo: -0.012,
  'Run & Gun': 0.01,
};
const PACE_FASTBREAK: Partial<Record<PaceType, number>> = {
  'Run & Gun': 0.18,
  'Ritmo Alto': 0.08,
  Controllo: -0.06,
};
const FOCUS_DURATION: Partial<Record<OffensiveFocus, number>> = {
  Transizione: -1.1,
  Motion: 0.8,
};
const FOCUS_TURNOVER: Partial<Record<OffensiveFocus, number>> = {
  Motion: 0.004,
  Isolamento: -0.012,
  Transizione: 0.004,
};
const FOCUS_THREE_RATE: Partial<Record<OffensiveFocus, number>> = {
  'Tiro da 3': 0.09,
  'Gioco interno': -0.09,
  Isolamento: -0.04,
  Motion: 0.03,
};
const FOCUS_ASSIST: Partial<Record<OffensiveFocus, number>> = {
  Motion: 0.12,
  Isolamento: -0.18,
};
const AGGRESSION_DURATION: Partial<Record<OffensiveAggression, number>> = {
  'Tiro rapido': -2.2,
  'Gestione cronometro': 3.2,
};
const AGGRESSION_THREE_RATE: Partial<Record<OffensiveAggression, number>> = {
  'Attacca il ferro': -0.06,
  'Tiro rapido': 0.05,
};
const DEFENSE_DURATION: Partial<Record<DefenseType, number>> = {
  Pressing: -1.5,
  'Zona 1-3-1': -0.7,
};
const DEFENSE_DRAIN: Partial<Record<DefenseType, number>> = {
  Pressing: 0.16,
  'Zona 1-3-1': 0.08,
};
const DEFENSE_TURNOVER: Partial<Record<DefenseType, number>> = {
  Pressing: 0.032,
  'Zona 1-3-1': 0.022,
  'Zona 2-3': -0.01,
  'Zona 3-2': -0.01,
  'Box-and-One': -0.01,
};
const DEFENSE_THREE_RATE: Partial<Record<DefenseType, number>> = {
  'Zona 2-3': 0.06,
  'Zona 3-2': -0.06,
  'Zona 1-3-1': 0.04,
  'Cambio Sistematico': -0.03,
};
const INTENSITY_DRAIN: Partial<Record<DefensiveIntensity, number>> = {
  Fisica: 0.09,
  Conservativa: -0.05,
};
const INTENSITY_FOUL: Partial<Record<DefensiveIntensity, number>> = {
  Fisica: 0.022,
  Conservativa: -0.022,
};
const INTENSITY_SHOT: Partial<Record<DefensiveIntensity, number>> = {
  Fisica: -0.014,
  Conservativa: 0.012,
};
/** Qualità media del tiro concesso: le difese aggressive rischiano se la palla passa. */
const DEFENSE_OPEN_LOOK: Partial<Record<DefenseType, number>> = {
  Pressing: 0.03,
  'Zona 1-3-1': 0.022,
  'Cambio Sistematico': -0.008,
  'Box-and-One': -0.006,
};
const DEFENSE_OFF_REBOUND: Partial<Record<DefenseType, number>> = {
  'Zona 2-3': 0.02,
  'Zona 3-2': 0.02,
  'Zona 1-3-1': 0.025,
};
const REBOUND_POLICY_OFF: Partial<Record<ReboundPolicy, number>> = {
  'Aggredisci Rimbalzo': 0.05,
  'Rientro Difensivo': -0.045,
};
const REBOUND_POLICY_FASTBREAK: Partial<Record<ReboundPolicy, number>> = {
  'Aggredisci Rimbalzo': 0.14,
  'Rientro Difensivo': -0.12,
};

/** Legge un modificatore opzionale: 0 se la scelta tattica è assente o neutra. */
function mod<K extends string>(table: Partial<Record<K, number>>, key: K | undefined): number {
  return key === undefined ? 0 : table[key] ?? 0;
}

const isZoneDefense = (d: DefenseType) =>
  d === 'Zona 2-3' || d === 'Zona 3-2' || d === 'Zona 1-3-1';

// --- Fatica e tiri liberi ---------------------------------------------------

function staminaShotPenalty(stamina: number): number {
  if (stamina >= 60) return 0;
  if (stamina >= 45) {
    const t = (60 - stamina) / 15;
    return -(0.01 + t * 0.022);
  }
  const t = clamp((45 - stamina) / 30, 0, 1);
  return -(0.036 + t * 0.038);
}

function staminaTurnoverMod(stamina: number): number {
  if (stamina >= 58) return 0;
  if (stamina >= 45) return 0.012;
  return 0.03;
}

export function computeFreeThrowPct(freeThrowAttr = 72, stamina = 80): number {
  return clamp(
    0.68 + (freeThrowAttr - 55) * 0.0048 - (stamina < 40 ? 0.02 : 0),
    0.56,
    0.93
  );
}

export function computeFatigueDrain(ctx: PossessionContext): number {
  const def = ctx.defTeam.tactics;
  const defDrain =
    mod(DEFENSE_DRAIN, def.defense) +
    mod(INTENSITY_DRAIN, def.defensiveIntensity) +
    (def.pnrCoverage === 'Trap' ? 0.05 : 0);
  return Math.max(0.24, (PACE_DRAIN[ctx.offTeam.tactics.pace] ?? 0.4) + defDrain);
}

// --- Durata del possesso ----------------------------------------------------

/** Somma le scelte di ritmo con effetto decrescente: ognuna conta, ma il totale resta realistico. */
function computeTempoShift(ctx: PossessionContext): number {
  const off = ctx.offTeam.tactics;
  const def = ctx.defTeam.tactics;
  const shift =
    mod(PACE_DURATION, off.pace) +
    mod(FOCUS_DURATION, off.offensiveFocus) +
    mod(AGGRESSION_DURATION, off.offensiveAggression) +
    mod(DEFENSE_DURATION, def.defense) +
    (def.opponentFocus === 'Ferma Transizione' ? 1.0 : 0);
  const limit = shift < 0 ? MAX_TEMPO_SPEEDUP : MAX_TEMPO_SLOWDOWN;
  return limit * Math.tanh(shift / limit);
}

/** Durata media (secondi) del possesso in base a ritmo, focus, difesa ed eventuale schema. */
export function computeBaseDuration(ctx: PossessionContext): number {
  return (
    NEUTRAL_DURATION +
    computeTempoShift(ctx) +
    (ctx.playAnalysis ? ctx.playAnalysis.extraDurationSec * 0.45 : 0) +
    (ctx.usingClutchClock ? 4.8 : 0) -
    (ctx.clutchDeficit >= 3 ? 5 : 0) -
    (ctx.state.possessionOrigin === 'steal' ? 5 : 0)
  );
}

// --- Scelta del tiratore ----------------------------------------------------

function focusShooterWeight(
  focus: OffensiveFocus,
  p: PlayerBoxScore,
  a: Player['attributes'] | undefined
): number {
  if (focus === 'Gioco interno') return p.position === 'PF' || p.position === 'C' ? 1.45 : 1;
  if (focus === 'Pick & Roll') return p.position === 'PG' || p.position === 'C' ? 1.32 : 1;
  if (!a) return 1;
  if (focus === 'Tiro da 3') return 0.8 + a.threePoint / 180;
  if (focus === 'Motion') return 0.86 + (a.basketballIQ + a.passing) / 420;
  if (focus === 'Isolamento') return 0.82 + (a.ballHandling + a.finishing) / 320;
  if (focus === 'Transizione') return 0.84 + a.athleticism / 240;
  return 1;
}

export function computeShooterWeight(ctx: PossessionContext, p: PlayerBoxScore): number {
  const { offTeam, defTeam, play } = ctx;
  const player = ctx.offRoster.get(p.playerId);
  const relOvr = clamp((player?.overall ?? 70) - ctx.lineupAvgOvr, -14, 18);
  let w = Math.pow(Math.max(6, 18 + relOvr * 1.15), 1.28);
  w *= focusShooterWeight(offTeam.tactics.offensiveFocus, p, player?.attributes);

  if (offTeam.goToPlayerId === p.playerId) w *= 1.85;
  else if (offTeam.secondaryOptionPlayerId === p.playerId) w *= 1.35;

  const rule = defTeam.opponentPlayerRules?.[p.playerId];
  if (rule === 'Nega Ricezione') w *= 0.68;
  else if (rule === 'Raddoppia') w *= 0.82;

  // Caccia Mismatch: aumenta i possessi per chi affronta il bersaglio designato
  const direct = ctx.defOnCourt.find((d) => d.position === p.position);
  if (direct && offTeam.opponentPlayerRules?.[direct.playerId] === 'Caccia Mismatch') w *= 1.42;
  if (
    offTeam.tactics.opponentFocus === 'Attacca i Lunghi' &&
    direct &&
    (direct.position === 'PF' || direct.position === 'C')
  ) {
    w *= 1.2;
  }

  if (p.stamina < 45) w *= 0.78;
  // Dopo tanti tiri la difesa si adegua e l'attacco cerca altri terminali
  if (p.fga > 14) w *= Math.max(0.45, 1 - (p.fga - 14) * 0.07);
  if (play) w *= p.position === play.shooterRole ? 12 : 0.18;
  return w;
}

// --- Palle perse e falli ----------------------------------------------------

export function computeTurnoverProb(ctx: PossessionContext, m: ShotMatchup): number {
  const { offTeam, defTeam, offSynergy } = ctx;
  const ballHandling = m.shooterAttr?.ballHandling ?? 72;
  const defSteal = m.defAttr?.steals ?? 68;
  const isTrapping =
    defTeam.tactics.defense === 'Pressing' || defTeam.tactics.pnrCoverage === 'Trap';
  const lacksPressBreaker =
    !offSynergy.hasNaturalHandler || offSynergy.bestPlaymakerScore < defSteal + 2;

  return clamp(
    0.158 +
      (defSteal - ballHandling) * 0.0016 +
      clamp(-((m.shooterAttr?.basketballIQ ?? 68) - 68) * 0.00045, -0.009, 0.01) +
      offSynergy.turnoverMod +
      (lacksPressBreaker && isTrapping ? 0.016 : 0) +
      mod(DEFENSE_TURNOVER, defTeam.tactics.defense) +
      (offTeam.tactics.offensiveAggression === 'Gestione cronometro' ? -0.003 : 0) +
      mod(FOCUS_TURNOVER, offTeam.tactics.offensiveFocus) +
      mod(PACE_TURNOVER, offTeam.tactics.pace) +
      (defTeam.tactics.pnrCoverage === 'Trap' ? 0.014 : 0) +
      (m.isTightMarked ? 0.02 : m.isDoubleTeamed ? 0.03 : 0) +
      staminaTurnoverMod(m.shooter.stamina) +
      -((ctx.offClub.chemistry ?? 68) - 68) * 0.0007 +
      (ctx.offClub.training?.focus === 'Tattica Pre-Partita' ? -0.01 : 0) +
      (ctx.playAnalysis?.turnoverRiskMod ?? 0) +
      (ctx.usingClutchClock ? -0.015 : 0),
    0.07,
    0.26
  );
}

export function computeNonShootingFoulProb(ctx: PossessionContext): number {
  const def = ctx.defTeam.tactics;
  return clamp(
    (def.defense === 'Pressing' ? 0.128 : 0.1) + mod(INTENSITY_FOUL, def.defensiveIntensity),
    0.05,
    0.18
  );
}

export function computeShootingFoulProb(
  ctx: PossessionContext,
  m: ShotMatchup,
  isThree: boolean
): number {
  const off = ctx.offTeam.tactics;
  const def = ctx.defTeam.tactics;
  const contest = (m.defAttr?.postDef ?? 68) * 0.5 + (m.defAttr?.athleticism ?? 68) * 0.5;
  const slashing =
    (m.shooterAttr?.finishing ?? 68) * 0.5 + (m.shooterAttr?.athleticism ?? 68) * 0.5;

  let p = (isThree ? 0.025 : 0.112) + (isThree ? 0 : clamp((slashing - contest) * 0.0015, -0.014, 0.032));
  if (off.offensiveAggression === 'Attacca il ferro') p += 0.025;
  if (off.offensiveFocus === 'Isolamento') p += 0.028;
  if (
    off.opponentFocus === 'Attacca i Lunghi' &&
    (m.defender.position === 'PF' || m.defender.position === 'C')
  ) {
    p += 0.045;
  }
  if (isZoneDefense(def.defense)) p -= 0.015;
  p += mod(INTENSITY_FOUL, def.defensiveIntensity) + (ctx.playAnalysis?.foulDrawBonus ?? 0);
  if (m.defender.stamina < 50) p += 0.018;
  if (m.isTightMarked || m.isDoubleTeamed) p += 0.02;
  return clamp(p, 0.01, 0.24);
}

// --- Selezione del tiro -----------------------------------------------------

export function computeThreeRate(ctx: PossessionContext, m: ShotMatchup): number {
  const off = ctx.offTeam.tactics;
  const def = ctx.defTeam.tactics;
  const playbook = off.playbook ?? [];
  const skill = m.shooterAttr?.threePoint ?? 70;
  const rel = skill - ctx.lineupAvgOvr;
  const pos = m.shooter.position;

  let rate = 0.35 + rel * 0.0105 + clamp((skill - 68) * 0.0018, -0.03, 0.03);
  rate += mod(FOCUS_THREE_RATE, off.offensiveFocus);
  rate += mod(AGGRESSION_THREE_RATE, off.offensiveAggression);
  if (playbook.includes('floppy') || playbook.includes('drive_kick_3pt')) rate += 0.015;
  if (playbook.includes('high_low')) rate -= 0.015;
  rate += mod(DEFENSE_THREE_RATE, def.defense);
  if (def.pnrCoverage === 'Drop' || def.pnrCoverage === 'Switch') rate -= 0.025;
  if (m.defRuleOnShooter === 'Passa Sotto (3PT)') rate += 0.09;
  if (pos === 'C' && rel < 2 && skill < 74) rate -= 0.16;
  if (pos === 'SG' || pos === 'PG') rate += 0.04;
  if (ctx.clutchDefendThree) rate -= 0.16;
  if (ctx.clutchDeficit >= 3) rate += ctx.clutchDeficit >= 6 ? 0.2 : 0.12;

  return skill < 46 || rel <= -11
    ? clamp(rate, 0.02, 0.08)
    : clamp(rate, ctx.clutchDefendThree ? 0.04 : 0.09, 0.62);
}

export function computePickAndRollRate(ctx: PossessionContext): number {
  const playbook = ctx.offTeam.tactics.playbook ?? [];
  return (
    0.58 +
    (playbook.includes('pick_and_roll_centrale') || playbook.includes('spain_pnr') ? 0.04 : 0)
  );
}

export function computeFastbreakProb(ctx: PossessionContext): number {
  const off = ctx.offTeam.tactics;
  const def = ctx.defTeam.tactics;
  return clamp(
    (off.offensiveFocus === 'Transizione' ? 0.38 : 0.14) +
      mod(PACE_FASTBREAK, off.pace) +
      mod(REBOUND_POLICY_FASTBREAK, def.reboundPolicy) +
      (def.opponentFocus === 'Ferma Transizione' ? -0.09 : 0) +
      (ctx.state.possessionOrigin === 'steal' ? 0.4 : 0),
    0.04,
    0.75
  );
}

// --- Assist -----------------------------------------------------------------

export function computePasserWeight(ctx: PossessionContext, t: PlayerBoxScore): number {
  const a = ctx.offRoster.get(t.playerId)?.attributes;
  const base = (a?.passing ?? 65) * 0.72 + (a?.basketballIQ ?? 65) * 0.28;
  const plannedPasser = ctx.playAnalysis?.passerRole;
  return plannedPasser && t.position === plannedPasser ? base * 8 : base;
}

export function computeAssistProb(ctx: PossessionContext, isThree: boolean): number {
  return (
    (isThree ? 0.68 : 0.56) +
    clamp(((ctx.offClub.chemistry ?? 68) - 65) * 0.0025, -0.08, 0.12) +
    mod(FOCUS_ASSIST, ctx.offTeam.tactics.offensiveFocus) +
    (ctx.playAnalysis && ctx.playAnalysis.passCount > 0 ? 0.14 : 0)
  );
}

// --- Precisione al tiro -----------------------------------------------------

function coachRating(club: Team, isClutch: boolean): number {
  return (
    (club.headCoach?.rating ?? 70) * 0.6 +
    (club.staff?.assistant_coach?.rating ?? 70) * 0.4 +
    (isClutch ? ((club.headCoach?.clutchRating ?? 12) - 12) * 0.8 : 0)
  );
}

/** Modificatori comuni a tutti i tiri dal campo: contesto, regia, fatica, panchina, marcatura. */
function computeSharedShotMod(
  ctx: PossessionContext,
  m: ShotMatchup,
  passerAttr: Player['attributes'] | undefined
): number {
  const { state, offTeam, defTeam, offClub, defClub, playAnalysis } = ctx;
  const arena = computeArenaMatchdayEconomics({ team: ctx.homeTeam });
  const homeCourt =
    ctx.offSide === 'home'
      ? 0.006 + arena.homeCourtShotBonus * 0.8
      : -(state.isPlayoff ? 0.015 : 0.008) - Math.min(0.007, arena.homeCourtShotBonus * 0.35);

  const passContest =
    (m.defAttr?.perimeterDef ?? 68) * 0.55 + (m.defAttr?.steals ?? 64) * 0.45;
  const passerCreation = passerAttr
    ? clamp(
        (passerAttr.passing * 0.62 + passerAttr.basketballIQ * 0.38 - passContest) * 0.0013,
        -0.012,
        0.024
      )
    : 0;
  const defenderFatigue =
    m.defender.stamina < 58
      ? clamp(((58 - m.defender.stamina) / 40) * 0.028, 0, 0.028)
      : 0;
  const isClutch = state.quarter >= 4 && state.clockRemaining <= 180;
  const coachEdge =
    (coachRating(offClub, isClutch) - coachRating(defClub, isClutch)) * 0.00055 +
    getCoachShotEdge(offTeam.coachSkills, defTeam.coachSkills, isClutch) +
    getSkillTreeShotBonus(offTeam.coachSkills, {
      isClutch,
      isPlayoff: Boolean(state.isPlayoff),
      afterTimeout: Boolean(offTeam.afterTimeout),
    });
  const training =
    (offClub.training?.focus === 'Tiro e Spaziature' ? 0.008 : 0) +
    (defClub.training?.focus === 'Difesa di Squadra' ? -0.008 : 0);
  const motionIQ =
    offTeam.tactics.offensiveFocus === 'Motion' && (m.shooterAttr?.basketballIQ ?? 70) >= 72
      ? 0.004
      : 0;
  const defense = defTeam.tactics.defense;
  const playVsDefense =
    playAnalysis &&
    ((playAnalysis.isCornerThree && defense === 'Zona 2-3') ||
      (playAnalysis.isPaintOrRim &&
        (defense === 'Zona 3-2' || defense === 'Cambio Sistematico')))
      ? 0.025
      : 0;
  // Raddoppiare qualcuno libera un compagno
  const openTeammate = ctx.offOnCourt.some(
    (p) =>
      p.playerId !== m.shooter.playerId &&
      defTeam.opponentPlayerRules?.[p.playerId] === 'Raddoppia'
  )
    ? 0.012
    : 0;
  const isFocusStar =
    defTeam.tactics.opponentFocus === 'Raddoppia Stella' &&
    ctx.offStarId === m.shooter.playerId;
  const starFocus =
    defTeam.tactics.opponentFocus !== 'Raddoppia Stella' ? 0 : isFocusStar ? -0.05 : 0.008;
  const marking = m.isDoubleTeamed
    ? -0.045
    : m.isBoxOneTarget
    ? -0.038
    : m.isTightMarked
    ? -0.032
    : 0;

  return (
    passerCreation +
    ctx.offSynergy.shotQualityMod +
    homeCourt +
    staminaShotPenalty(m.shooter.stamina) +
    defenderFatigue +
    clamp(offTeam.momentum * 0.0015, -0.012, 0.012) +
    coachEdge +
    // Chi è molto avanti cala di intensità, chi insegue gioca con più urgenza
    -clamp((offTeam.score - defTeam.score) / 20, -1, 1) * 0.015 +
    training +
    marking +
    openTeammate +
    starFocus +
    mod(DEFENSE_OPEN_LOOK, defense) +
    (defTeam.tactics.pnrCoverage === 'Trap' ? 0.02 : 0) +
    mod(INTENSITY_SHOT, defTeam.tactics.defensiveIntensity) +
    motionIQ +
    (m.offRuleOnDefender === 'Caccia Mismatch' ? 0.03 : 0) +
    (playAnalysis?.shotQualityBonus ?? 0) *
      PLAY_QUALITY_WEIGHT *
      getPlayQualityMultiplier(offTeam.coachSkills) +
    playVsDefense -
    ctx.playReadLevel * PLAY_READ_SHOT_PENALTY
  );
}

export function computeThreeMakeProb(
  ctx: PossessionContext,
  m: ShotMatchup,
  passerAttr: Player['attributes'] | undefined,
  shotY: number
): number {
  const def = ctx.defTeam.tactics;
  const skill = m.shooterAttr?.threePoint ?? 72;
  const perimeterDef = m.defAttr?.perimeterDef ?? 70;
  const isCorner = shotY <= 15 || shotY >= 85;

  const zoneMod =
    def.defense === 'Zona 3-2'
      ? -0.025
      : def.defense === 'Zona 1-3-1'
      ? isCorner
        ? 0.02
        : -0.018
      : 0;
  const focusMod =
    def.opponentFocus === 'Chiudi Arco 3PT'
      ? -0.032
      : def.opponentFocus === 'Proteggi Area'
      ? 0.02
      : 0;
  const goUnderMod =
    m.defRuleOnShooter === 'Passa Sotto (3PT)' ? (skill >= 75 ? 0.04 : 0.015) : 0;

  // Target realistico FIBA multi-categoria (LBA ~35-38%, Serie B/B2 ~31-35%)
  return clamp(
    0.306 +
      (skill - perimeterDef) * 0.0036 +
      clamp((skill - 70) * 0.0013, -0.022, 0.022) +
      computeSharedShotMod(ctx, m, passerAttr) +
      ctx.offSynergy.threeTacticalMod +
      zoneMod +
      focusMod +
      goUnderMod +
      (ctx.clutchDefendThree ? -0.045 : 0),
    0.19,
    0.49
  );
}

export interface TwoPointShotType {
  actionType: CourtActionType;
  isFastbreak: boolean;
  isDriveOrPost: boolean;
}

export function computeTwoMakeProb(
  ctx: PossessionContext,
  m: ShotMatchup,
  passerAttr: Player['attributes'] | undefined,
  shot: TwoPointShotType
): number {
  const def = ctx.defTeam.tactics;
  const { actionType, isFastbreak, isDriveOrPost } = shot;
  const isBig = m.shooter.position === 'PF' || m.shooter.position === 'C';
  const skill = isDriveOrPost ? m.shooterAttr?.finishing ?? 74 : m.shooterAttr?.twoPoint ?? 74;
  const defSkill = isDriveOrPost ? m.defAttr?.postDef ?? 70 : m.defAttr?.perimeterDef ?? 70;

  const zoneMod =
    def.defense === 'Zona 2-3' && isDriveOrPost
      ? -0.022
      : def.defense === 'Zona 3-2' && isDriveOrPost
      ? 0.015
      : (def.defense === 'Cambio Sistematico' || def.pnrCoverage === 'Switch') &&
        isBig &&
        !isFastbreak
      ? 0.018
      : 0;
  const pnrMod =
    actionType !== 'pick_and_roll'
      ? 0
      : def.pnrCoverage === 'Drop'
      ? -0.014
      : def.pnrCoverage === 'Trap'
      ? isBig
        ? 0.022
        : -0.02
      : 0;
  const focusMod =
    def.opponentFocus === 'Proteggi Area' && isDriveOrPost
      ? -0.032
      : def.opponentFocus === 'Chiudi Arco 3PT' && isDriveOrPost
      ? 0.015
      : def.opponentFocus === 'Ferma Transizione' && isFastbreak
      ? -0.04
      : 0;
  const goUnderMod =
    m.defRuleOnShooter === 'Passa Sotto (3PT)' &&
    (actionType === 'drive' || actionType === 'pick_and_roll')
      ? -0.032
      : 0;
  const insideMod = isDriveOrPost
    ? ctx.offSynergy.spacingInsideMod + ctx.defSynergy.oppInsideDefenseMod
    : ctx.offSynergy.spacingInsideMod * 0.35;
  const defMobility =
    (m.defAttr?.athleticism ?? 68) * 0.6 + (m.defAttr?.perimeterDef ?? 68) * 0.4;
  const athleticMod =
    actionType === 'drive' || actionType === 'fastbreak'
      ? clamp(((m.shooterAttr?.athleticism ?? 68) - defMobility) * 0.0016, -0.014, 0.028)
      : 0;

  // Target realistico FIBA 2PT: 45-52% (media ~49%)
  return clamp(
    0.454 +
      (isFastbreak ? 0.08 : 0) +
      (skill - defSkill) * 0.0038 +
      clamp((skill - 70) * 0.0014, -0.022, 0.024) +
      athleticMod +
      computeSharedShotMod(ctx, m, passerAttr) +
      ctx.offSynergy.twoTacticalMod +
      insideMod +
      zoneMod +
      pnrMod +
      focusMod +
      goUnderMod +
      (ctx.clutchDefendThree ? 0.025 : 0),
    0.34,
    0.7
  );
}

export function computeBlockProb(ctx: PossessionContext, m: ShotMatchup): number {
  return clamp(
    0.058 +
      ((m.defAttr?.blocks ?? 65) - 68) * 0.0016 +
      ctx.defSynergy.blockBonusMod -
      ((m.shooterAttr?.athleticism ?? 70) - 72) * 0.0006,
    0.02,
    0.14
  );
}

// --- Rimbalzi ---------------------------------------------------------------

export function computeOffensiveReboundProb(ctx: PossessionContext): number {
  return clamp(
    0.24 +
      (ctx.offSynergy.reboundPower - ctx.defSynergy.reboundPower) * 0.0045 +
      mod(REBOUND_POLICY_OFF, ctx.offTeam.tactics.reboundPolicy) +
      mod(DEFENSE_OFF_REBOUND, ctx.defTeam.tactics.defense),
    0.13,
    0.37
  );
}

/** Chi è carico di falli difende con più cautela e ne commette meno. */
export function computeFoulerWeight(p: PlayerBoxScore, isPrimaryDefender: boolean): number {
  return (isPrimaryDefender ? 5 : 1) / (1 + p.fouls * 0.6);
}

export function computeRebounderWeight(player: Player | undefined): number {
  return (
    (player?.attributes.rebounding ?? 68) * 0.75 +
    (player?.attributes.athleticism ?? 68) * 0.25 +
    Math.max(0, (player?.heightCm ?? 198) - 196) * 0.8
  );
}
