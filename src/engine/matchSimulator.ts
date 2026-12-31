import {
  CourtActionType,
  CustomPlay,
  MatchState,
  MatchTeamState,
  Player,
  PlayerBoxScore,
  PossessionOrigin,
  Team,
} from '../types';
import { clamp, pickWeighted } from '../utils/math';
import { formatClock } from './ratings';
import {
  analyzeCustomPlay,
  computePlayReadLevel,
  PLAY_READ_START,
  getFinalStepPositions,
  pickSituationalCustomPlay,
} from './customPlayEngine';
import {
  computeLineupTacticalSynergy,
  LineupTacticalSynergy,
  pickShotLocation,
} from './matchLineupSynergy';
import {
  applyTimeoutTactics,
  callTimeout,
  performAutoSubstitutions,
  replaceFouledOutPlayers,
  substitutePlayer,
  TimeoutTacticalPlan,
} from './matchCommandsEngine';
import {
  addPlayByPlay,
  addPoints,
  fouledOutSuffix,
  getOnCourtPlayers,
  getPlayerMap,
  initMatchState,
  recordLineupStint,
  recordShotAttempt,
  registerFoul,
  shiftMomentum,
  updatePIRForTeam,
} from './matchState';
import {
  computeAssistProb,
  computeBaseDuration,
  computeBlockProb,
  computeFastbreakProb,
  computeFatigueDrain,
  computeFoulerWeight,
  computeFreeThrowPct,
  computeNonShootingFoulProb,
  computeOffensiveReboundProb,
  computePasserWeight,
  computePickAndRollRate,
  computeRebounderWeight,
  computeShooterWeight,
  computeShootingFoulProb,
  computeThreeMakeProb,
  computeThreeRate,
  PLAY_READ_DENIAL,
  computeTurnoverProb,
  computeTwoMakeProb,
  NO_CLUTCH,
  PossessionContext,
  ShotMatchup,
  TwoPointShotType,
} from './matchProbabilityModel';

export {
  applyTimeoutTactics,
  callTimeout,
  computeLineupTacticalSynergy,
  initMatchState,
  substitutePlayer,
};
export type { LineupTacticalSynergy, TimeoutTacticalPlan };

/** Lati guidati dall'allenatore IA (adattamenti difensivi, falli sistematici, gestione finale). */
export interface AiCoachSides {
  home: boolean;
  away: boolean;
}

/** Squadre e gestione panchina: invariati per tutta la durata del possesso. */
interface MatchEnv {
  homeTeam: Team;
  awayTeam: Team;
  autoSubHome: boolean;
  autoSubAway: boolean;
  aiCoach: AiCoachSides;
}

const MAX_POSSESSIONS = 500;
/** Quota di palloni recuperati dall'attacco dopo una stoppata e dopo un ultimo libero sbagliato. */
const BLOCK_OFF_REBOUND = 0.38;
const FREE_THROW_OFF_REBOUND = 0.13;
const OFFENSIVE_FOUL = 'fallo in attacco';
const UNFORCED_TURNOVERS = [OFFENSIVE_FOUL, 'passaggio fuori misura', 'infrazione di passi', 'violazione dei 24 secondi'];

/**
 * Simula UN singolo possesso e restituisce il nuovo MatchState mutato/clonato.
 * `autoSub*` gestisce solo le rotazioni; `aiCoach` decide chi può cambiare le scelte tattiche:
 * nelle partite live il lato dell'utente deve essere `false`, anche con i cambi automatici attivi.
 */
export function simulateNextPossession(
  state: MatchState,
  homeTeam: Team,
  awayTeam: Team,
  autoSubHome = true,
  autoSubAway = true,
  aiCoach: AiCoachSides = { home: autoSubHome, away: autoSubAway }
): MatchState {
  if (state.finished) return state;

  const env: MatchEnv = { homeTeam, awayTeam, autoSubHome, autoSubAway, aiCoach };
  const offTeam = state.possession === 'home' ? state.home : state.away;
  const defTeam = state.possession === 'home' ? state.away : state.home;
  const scoreBefore = offTeam.score;
  const homeScoreBefore = state.home.score;
  const awayScoreBefore = state.away.score;
  const quarterBefore = state.quarter;
  const clockBefore = state.clockRemaining;
  const homeOnCourtBefore = getOnCourtPlayers(state.home);
  const awayOnCourtBefore = getOnCourtPlayers(state.away);

  const { play, wasAtoCall } = selectCustomPlay(state, offTeam, defTeam);
  playPossession(state, env, play, wasAtoCall);
  // Il vantaggio del timeout vale per un solo attacco: dopo un fallo con rimessa resta valido
  if (offTeam.afterTimeout && state.possessionOrigin !== 'sideline_foul') {
    offTeam.afterTimeout = false;
  }

  const elapsedSec =
    state.quarter === quarterBefore
      ? Math.max(0, clockBefore - state.clockRemaining)
      : Math.max(0, clockBefore);
  const homePts = Math.max(0, state.home.score - homeScoreBefore);
  const awayPts = Math.max(0, state.away.score - awayScoreBefore);
  recordLineupStint(state.home, homeOnCourtBefore, elapsedSec, homePts, awayPts);
  recordLineupStint(state.away, awayOnCourtBefore, elapsedSec, awayPts, homePts);

  // Registra efficacia schema se il possesso si è concluso (escluso fallo non su tiro con rimessa)
  if (play && offTeam.nextAtoPlayId !== play.id) {
    recordCustomPlayUsage(offTeam, play.id, Math.max(0, offTeam.score - scoreBefore));
    if (offTeam.customPlayUsage?.[play.id]?.possessions === PLAY_READ_START + 1) {
      addPlayByPlay(
        state,
        defTeam.teamId,
        'period',
        `La difesa di ${defTeam.shortName} inizia a leggere lo schema "${play.name}": meglio variare le chiamate.`
      );
    }
  }

  return { ...state };
}

/** Schema chiamato dalla panchina (ATO / live) oppure scelta situazionale dal playbook attivo. */
function selectCustomPlay(
  state: MatchState,
  offTeam: MatchTeamState,
  defTeam: MatchTeamState
): { play: CustomPlay | undefined; wasAtoCall: boolean } {
  if (offTeam.nextAtoPlayId) {
    const play = offTeam.tactics.customPlays?.find((p) => p.id === offTeam.nextAtoPlayId);
    offTeam.nextAtoPlayId = null;
    return { play, wasAtoCall: Boolean(play) };
  }
  const play = pickSituationalCustomPlay({
    plays: offTeam.tactics.customPlays ?? [],
    opponentDefense: defTeam.tactics.defense,
    quarter: state.quarter,
    clockRemaining: state.clockRemaining,
    scoreDiff: offTeam.score - defTeam.score,
  });
  // Uno schema ripetuto troppo viene negato: l'attacco ripiega sul gioco libero
  const isDenied =
    play !== undefined &&
    Math.random() < getPlayReadLevel(offTeam, play) * PLAY_READ_DENIAL;
  return { play: isDenied ? undefined : play, wasAtoCall: false };
}

function getPlayReadLevel(offTeam: MatchTeamState, play: CustomPlay): number {
  return computePlayReadLevel(offTeam.customPlayUsage?.[play.id]?.possessions ?? 0);
}

function recordCustomPlayUsage(team: MatchTeamState, playId: string, points: number): void {
  const usage = team.customPlayUsage ?? {};
  const cur = usage[playId] ?? { possessions: 0, scoringPossessions: 0, points: 0 };
  team.customPlayUsage = {
    ...usage,
    [playId]: {
      possessions: cur.possessions + 1,
      scoringPossessions: cur.scoringPossessions + (points > 0 ? 1 : 0),
      points: cur.points + points,
    },
  };
}

/** Sequenza del possesso: ogni fase restituisce `true` se ha concluso l'azione. */
function playPossession(
  state: MatchState,
  env: MatchEnv,
  play: CustomPlay | undefined,
  wasAtoCall: boolean
): void {
  const ctx = buildPossessionContext(state, env, play);
  if (tryIntentionalFoul(ctx, env, wasAtoCall)) return;

  consumeClockAndStamina(ctx, env);
  refreshLineupSynergy(ctx);

  const matchup = pickMatchup(ctx);
  if (tryTurnover(ctx, env, matchup)) return;
  if (tryNonShootingFoul(ctx, env, matchup, wasAtoCall)) return;

  const isThree = ctx.playAnalysis
    ? ctx.playAnalysis.isThree
    : Math.random() < computeThreeRate(ctx, matchup);
  const teammates = ctx.offOnCourt.filter((p) => p.playerId !== matchup.shooter.playerId);
  const passer =
    teammates.length > 0
      ? pickWeighted(
          teammates,
          teammates.map((t) => computePasserWeight(ctx, t))
        )
      : null;

  if (tryShootingFoul(ctx, env, matchup, isThree)) return;

  const possessionEnded = isThree
    ? resolveThreePointShot(ctx, env, matchup, passer)
    : resolveTwoPointShot(ctx, env, matchup, passer);
  if (!possessionEnded) resolveRebound(ctx, env, computeOffensiveReboundProb(ctx));
}

// --- Contesto ---------------------------------------------------------------

function buildPossessionContext(
  state: MatchState,
  env: MatchEnv,
  play: CustomPlay | undefined
): PossessionContext {
  const offSide = state.possession;
  const isHomeOff = offSide === 'home';
  const offTeam = isHomeOff ? state.home : state.away;
  const defTeam = isHomeOff ? state.away : state.home;
  const homeMap = getPlayerMap(env.homeTeam);
  const awayMap = getPlayerMap(env.awayTeam);
  const isClutchFinalTwo = state.quarter >= 4 && state.clockRemaining <= 120;
  const neutral = computeLineupTacticalSynergy([], offTeam.tactics);

  return {
    state,
    homeTeam: env.homeTeam,
    offSide,
    offTeam,
    defTeam,
    offClub: isHomeOff ? env.homeTeam : env.awayTeam,
    defClub: isHomeOff ? env.awayTeam : env.homeTeam,
    offRoster: isHomeOff ? homeMap : awayMap,
    defRoster: isHomeOff ? awayMap : homeMap,
    offOnCourt: getOnCourtPlayers(offTeam),
    defOnCourt: getOnCourtPlayers(defTeam),
    offSynergy: neutral,
    defSynergy: neutral,
    lineupAvgOvr: 68,
    play,
    playAnalysis: play ? analyzeCustomPlay(play) : null,
    playReadLevel: play ? getPlayReadLevel(offTeam, play) : 0,
    offStarId: undefined,
    usingClutchClock:
      isClutchFinalTwo &&
      offTeam.score > defTeam.score &&
      ((offTeam.clutchSettings ?? NO_CLUTCH).useClock || env.aiCoach[offSide]),
    clutchDeficit: isClutchFinalTwo ? Math.max(0, defTeam.score - offTeam.score) : 0,
    clutchDefendThree: isClutchFinalTwo && (defTeam.clutchSettings ?? NO_CLUTCH).defendThree,
  };
}

function refreshLineupSynergy(ctx: PossessionContext): void {
  const toPlayers = (onCourt: PlayerBoxScore[], roster: Map<string, Player>) =>
    onCourt.map((p) => roster.get(p.playerId)).filter((p): p is Player => Boolean(p));
  const offPlayers = toPlayers(ctx.offOnCourt, ctx.offRoster);
  const defPlayers = toPlayers(ctx.defOnCourt, ctx.defRoster);
  ctx.offSynergy = computeLineupTacticalSynergy(offPlayers, ctx.offTeam.tactics);
  ctx.defSynergy = computeLineupTacticalSynergy(defPlayers, ctx.defTeam.tactics);
  if (offPlayers.length > 0) {
    ctx.lineupAvgOvr = offPlayers.reduce((s, p) => s + p.overall, 0) / offPlayers.length;
    ctx.offStarId = offPlayers.reduce((best, p) => (p.overall > best.overall ? p : best)).id;
  }
}

function consumeClockAndStamina(ctx: PossessionContext, env: MatchEnv): void {
  const { state } = ctx;
  const base = computeBaseDuration(ctx);
  const isReset14 =
    state.possessionOrigin === 'offensive_rebound' || state.possessionOrigin === 'sideline_foul';
  const mean = isReset14 ? Math.max(6.5, base * 0.58) : base;
  const jitter = isReset14 ? Math.random() * 5 - 2.5 : Math.random() * 8 - 4;
  const raw = Math.max(4, Math.round(mean + jitter));
  const elapsed = Math.min(state.clockRemaining, raw, isReset14 ? 14 : 24);

  state.clockRemaining -= elapsed;
  state.possessionCount += 1;

  const drain = computeFatigueDrain(ctx);
  applyElapsedToTeam(state.home, getPlayerMap(env.homeTeam), elapsed, drain);
  applyElapsedToTeam(state.away, getPlayerMap(env.awayTeam), elapsed, drain);
}

function applyElapsedToTeam(
  team: MatchTeamState,
  roster: Map<string, Player>,
  elapsed: number,
  fatigueDrain: number
): void {
  for (const p of team.players) {
    if (p.onCourt) {
      p.secondsPlayed += elapsed;
      const staminaAttr = roster.get(p.playerId)?.attributes.stamina ?? 75;
      p.stamina = clamp(p.stamina - fatigueDrain * (1.28 - staminaAttr / 220), 15, 100);
    } else {
      p.stamina = clamp(p.stamina + 0.65, 0, 100);
    }
  }
}

function pickMatchup(ctx: PossessionContext): ShotMatchup {
  const { offTeam, defTeam, offOnCourt, defOnCourt, offRoster, defRoster } = ctx;
  const shooter = pickWeighted(
    offOnCourt,
    offOnCourt.map((p) => computeShooterWeight(ctx, p))
  );

  // Difensore primario: marcatura personalizzata (se in campo) o stesso ruolo
  const assignedId = defTeam.defensiveMatchups?.[shooter.playerId];
  const defender =
    (assignedId ? defOnCourt.find((d) => d.playerId === assignedId) : undefined) ??
    defOnCourt.find((d) => d.position === shooter.position) ??
    defOnCourt[Math.floor(Math.random() * defOnCourt.length)];

  const defRuleOnShooter = defTeam.opponentPlayerRules?.[shooter.playerId] ?? 'Standard';
  const isBoxOneTarget =
    defTeam.tactics.defense === 'Box-and-One' &&
    (defTeam.defensiveFocusPlayerId ?? ctx.offStarId) === shooter.playerId;

  return {
    shooter,
    shooterAttr: offRoster.get(shooter.playerId)?.attributes,
    defender,
    defAttr: defRoster.get(defender.playerId)?.attributes,
    defRuleOnShooter,
    offRuleOnDefender: offTeam.opponentPlayerRules?.[defender.playerId] ?? 'Standard',
    isBoxOneTarget,
    isTightMarked:
      defTeam.defensiveFocusPlayerId === shooter.playerId ||
      defRuleOnShooter === 'Nega Ricezione' ||
      isBoxOneTarget,
    isDoubleTeamed: defRuleOnShooter === 'Raddoppia',
  };
}

// --- Fasi del possesso ------------------------------------------------------

/** Clutch: fallo sistematico immediato quando la difesa insegue negli ultimi 2 minuti. */
function tryIntentionalFoul(
  ctx: PossessionContext,
  env: MatchEnv,
  wasAtoCall: boolean
): boolean {
  const { state, offSide, offTeam, defTeam, play } = ctx;
  const lead = offTeam.score - defTeam.score;
  const aiWantsFoul =
    env.aiCoach[offSide === 'home' ? 'away' : 'home'] &&
    state.clockRemaining <= 45 &&
    lead >= 1 &&
    lead <= 6 &&
    Math.random() < 0.78;
  const isClutchFinalTwo = state.quarter >= 4 && state.clockRemaining <= 120;
  if (
    !isClutchFinalTwo ||
    lead < 1 ||
    lead > 10 ||
    !((defTeam.clutchSettings ?? NO_CLUTCH).intentionalFoul || aiWantsFoul)
  ) {
    return false;
  }

  const elapsed = Math.min(state.clockRemaining, 2 + Math.floor(Math.random() * 3));
  state.clockRemaining -= elapsed;
  state.possessionCount += 1;
  for (const p of [...state.home.players, ...state.away.players]) {
    if (p.onCourt) p.secondsPlayed += elapsed;
  }

  const target = pickRandom(ctx.offOnCourt);
  const fouler = pickRandom(ctx.defOnCourt);
  if (!target || !fouler) return false;

  registerFoul(defTeam, fouler);
  if (defTeam.teamFoulsThisQuarter > 4) {
    addPlayByPlay(
      state,
      defTeam.teamId,
      'foul',
      `FALLO SISTEMATICO di ${fouler.name} su ${target.name} (Bonus): 2 tiri liberi!${fouledOutSuffix(fouler)}`
    );
    resolveFreeThrows(ctx, env, target, 2);
  } else {
    addPlayByPlay(
      state,
      defTeam.teamId,
      'foul',
      `Fallo sistematico di ${fouler.name} per fermare il cronometro (fallo speso, rimessa ${offTeam.shortName}).`
    );
    if (wasAtoCall && play) offTeam.nextAtoPlayId = play.id;
    continuePossession(state, env, 'sideline_foul');
  }
  return true;
}

function tryTurnover(ctx: PossessionContext, env: MatchEnv, m: ShotMatchup): boolean {
  if (Math.random() >= computeTurnoverProb(ctx, m)) return false;
  const { state, offSide, offTeam, defTeam } = ctx;
  m.shooter.turnovers += 1;
  const isSteal = Math.random() < 0.56;
  if (isSteal) {
    m.defender.steals += 1;
    shiftMomentum(defTeam, offTeam, 0.6);
    addPlayByPlay(
      state,
      offTeam.teamId,
      'steal',
      `${playPrefix(ctx)}${m.defender.name} ruba palla a ${m.shooter.name}! Contropiede ${defTeam.shortName}.`
    );
  } else {
    const cause = pickWeighted(UNFORCED_TURNOVERS, [0.32, 0.36, 0.22, 0.1]);
    if (cause === OFFENSIVE_FOUL) registerFoul(offTeam, m.shooter);
    addPlayByPlay(
      state,
      offTeam.teamId,
      'turnover',
      `${playPrefix(ctx)}Palla persa da ${m.shooter.name} (${offTeam.shortName}): ${cause}.${
        cause === OFFENSIVE_FOUL ? fouledOutSuffix(m.shooter) : ''
      }`
    );
  }
  state.visual = {
    possessionTeamId: defTeam.teamId,
    attackSide: offSide,
    actionType: isSteal ? 'steal' : 'turnover',
    ballX: offSide === 'home' ? 68 : 32,
    ballY: 30 + Math.random() * 40,
    shooterId: m.shooter.playerId,
    customPlayId: ctx.play?.id,
  };
  endPossession(state, env, isSteal ? 'steal' : 'normal');
  return true;
}

function tryNonShootingFoul(
  ctx: PossessionContext,
  env: MatchEnv,
  m: ShotMatchup,
  wasAtoCall: boolean
): boolean {
  if (Math.random() >= computeNonShootingFoulProb(ctx)) return false;
  const { state, offTeam, defTeam } = ctx;
  const fouler = pickFouler(ctx);
  registerFoul(defTeam, fouler);

  if (defTeam.teamFoulsThisQuarter > 4) {
    addPlayByPlay(
      state,
      defTeam.teamId,
      'foul',
      `Fallo di ${fouler.name} in situazione di BONUS: ${m.shooter.name} va in lunetta (2 liberi).${fouledOutSuffix(fouler)}`
    );
    resolveFreeThrows(ctx, env, m.shooter, 2);
    return true;
  }

  addPlayByPlay(
    state,
    defTeam.teamId,
    'foul',
    `Fallo di ${fouler.name} (${defTeam.shortName}, ${fouler.fouls}° fallo). Rimessa laterale.`
  );
  if (fouler.fouledOut) {
    addPlayByPlay(
      state,
      defTeam.teamId,
      'foul',
      `USCITA PER 5 FALLI: ${fouler.name} deve abbandonare il parquet!`
    );
  }
  // Rimessa: prosegue possesso senza cambio palla (conserva eventuale ATO)
  if (wasAtoCall && ctx.play) offTeam.nextAtoPlayId = ctx.play.id;
  continuePossession(state, env, 'sideline_foul');
  return true;
}

function tryShootingFoul(
  ctx: PossessionContext,
  env: MatchEnv,
  m: ShotMatchup,
  isThree: boolean
): boolean {
  if (Math.random() >= computeShootingFoulProb(ctx, m, isThree)) return false;
  const fouler = pickFouler(ctx, m.defender);
  registerFoul(ctx.defTeam, fouler);
  const numFT = isThree ? 3 : 2;
  addPlayByPlay(
    ctx.state,
    ctx.defTeam.teamId,
    'foul',
    `Fallo di ${fouler.name} sul tiro di ${m.shooter.name}! (${numFT} tiri liberi).${fouledOutSuffix(fouler)}`
  );
  resolveFreeThrows(ctx, env, m.shooter, numFT);
  return true;
}

interface ShotLocation {
  x: number;
  y: number;
  zoneLabel: string;
}

function resolveShotLocation(
  ctx: PossessionContext,
  shooter: PlayerBoxScore,
  isThree: boolean,
  actionType: CourtActionType
): ShotLocation {
  const isAttackLeft = ctx.offSide === 'home';
  const planned = ctx.play ? getFinalStepPositions(ctx.play)[ctx.play.shooterRole] : undefined;
  if (planned && ctx.playAnalysis) {
    return {
      x: isAttackLeft ? planned.x : 100 - planned.x,
      y: planned.y,
      zoneLabel: ctx.playAnalysis.shotZoneLabel,
    };
  }
  return pickShotLocation({ isThree, actionType, shooterPos: shooter.position, isAttackLeft });
}

function setShotVisual(
  ctx: PossessionContext,
  params: {
    shooter: PlayerBoxScore;
    passer: PlayerBoxScore | null;
    actionType: CourtActionType;
    loc: ShotLocation;
    made: boolean;
    blocked?: boolean;
  }
): void {
  const { shooter, passer, actionType, loc, made, blocked } = params;
  ctx.state.visual = {
    possessionTeamId: blocked ? ctx.defTeam.teamId : ctx.offTeam.teamId,
    attackSide: ctx.offSide,
    actionType,
    ballX: loc.x,
    ballY: loc.y,
    shooterId: shooter.playerId,
    passerId: passer?.playerId,
    made,
    ...(blocked ? { blocked: true } : {}),
    customPlayId: ctx.play?.id,
  };
}

/** @returns `true` se il possesso è concluso (canestro), `false` se si va a rimbalzo. */
function resolveThreePointShot(
  ctx: PossessionContext,
  env: MatchEnv,
  m: ShotMatchup,
  passer: PlayerBoxScore | null
): boolean {
  const { state, offTeam, defTeam } = ctx;
  const { shooter } = m;
  const loc = resolveShotLocation(ctx, shooter, true, 'three_shot');
  shooter.fga += 1;
  shooter.tpa += 1;

  const passerAttr = passer ? ctx.offRoster.get(passer.playerId)?.attributes : undefined;
  const made = Math.random() < computeThreeMakeProb(ctx, m, passerAttr, loc.y);
  recordShotAttempt({
    state,
    side: ctx.offSide,
    shooter,
    shotLoc: loc,
    isAttackLeft: ctx.offSide === 'home',
    made,
    pts: 3,
  });

  if (!made) {
    addPlayByPlay(
      state,
      offTeam.teamId,
      'miss',
      `${playPrefix(ctx)}${shooter.name} ci prova da tre punti ${loc.zoneLabel}, ferro!`
    );
    setShotVisual(ctx, { shooter, passer, actionType: 'three_shot', loc, made });
    return false;
  }

  shooter.fgm += 1;
  shooter.tpm += 1;
  addPoints(offTeam, shooter, 3, state.quarter);
  shiftMomentum(offTeam, defTeam, 2.4);

  const assister = creditAssist(ctx, passer, true);
  const cue = ctx.playAnalysis?.passCueLabel ?? 'assist di';
  addPlayByPlay(
    state,
    offTeam.teamId,
    'score3',
    `${playPrefix(ctx)}TRIPLA! ${shooter.name} punisce ${loc.zoneLabel}${assister ? ` (${cue} ${assister.name})` : ''}!`,
    {
      scorerId: shooter.playerId,
      scorerName: shooter.name,
      pointsScored: 3,
      assistName: assister?.name,
    }
  );
  setShotVisual(ctx, { shooter, passer, actionType: 'three_shot', loc, made });
  finishMadeShot(ctx, env, m, 0.015);
  return true;
}

function pickTwoPointShotType(ctx: PossessionContext): TwoPointShotType {
  const focus = ctx.offTeam.tactics.offensiveFocus;
  const isPickAndRoll =
    focus !== 'Isolamento' &&
    ((focus === 'Pick & Roll' && Math.random() < computePickAndRollRate(ctx)) ||
      Math.random() < 0.22);
  const isFastbreak =
    !ctx.play && !isPickAndRoll && Math.random() < computeFastbreakProb(ctx);

  if (ctx.playAnalysis) {
    const { actionType, isPaintOrRim } = ctx.playAnalysis;
    return {
      actionType,
      isFastbreak,
      isDriveOrPost: isPaintOrRim || actionType === 'pick_and_roll',
    };
  }
  const isDriveOrPost = isPickAndRoll || isFastbreak || Math.random() < 0.62;
  const actionType: CourtActionType = isPickAndRoll
    ? 'pick_and_roll'
    : isFastbreak
    ? 'fastbreak'
    : !isDriveOrPost
    ? 'two_shot'
    : focus === 'Gioco interno'
    ? 'post_up'
    : 'drive';
  return { actionType, isFastbreak, isDriveOrPost };
}

function describeTwoPointMake(
  actionType: CourtActionType,
  shooterName: string,
  zone: string,
  assist: string
): string {
  switch (actionType) {
    case 'pick_and_roll':
      return `Pick & Roll perfetto! ${shooterName} chiude ${zone}${assist}!`;
    case 'fastbreak':
      return `Contropiede fulmineo! ${shooterName} appoggia ${zone}${assist}!`;
    case 'post_up':
      return `Canestro di forza (${zone}) di ${shooterName}${assist}!`;
    case 'drive':
      return `Penetrazione vincente (${zone}) di ${shooterName}${assist}!`;
    default:
      return `Tiro dalla media (${zone}) a bersaglio per ${shooterName}${assist}!`;
  }
}

/** @returns `true` se il possesso è concluso (canestro o stoppata, rimbalzo incluso), `false` se si va a rimbalzo. */
function resolveTwoPointShot(
  ctx: PossessionContext,
  env: MatchEnv,
  m: ShotMatchup,
  passer: PlayerBoxScore | null
): boolean {
  const { state, offTeam, defTeam } = ctx;
  const { shooter, defender } = m;
  const shotType = pickTwoPointShotType(ctx);
  const { actionType } = shotType;
  const loc = resolveShotLocation(ctx, shooter, false, actionType);
  const logShot = (made: boolean) =>
    recordShotAttempt({
      state,
      side: ctx.offSide,
      shooter,
      shotLoc: loc,
      isAttackLeft: ctx.offSide === 'home',
      made,
      pts: 2,
    });

  shooter.fga += 1;
  if (Math.random() < computeBlockProb(ctx, m)) {
    defender.blocks += 1;
    logShot(false);
    addPlayByPlay(
      state,
      defTeam.teamId,
      'block',
      `${playPrefix(ctx)}STOPPATA! ${defender.name} cancella il tentativo di ${shooter.name} ${loc.zoneLabel}!`
    );
    shiftMomentum(defTeam, offTeam, 0.8);
    setShotVisual(ctx, { shooter, passer, actionType, loc, made: false, blocked: true });
    resolveRebound(ctx, env, BLOCK_OFF_REBOUND);
    return true;
  }

  const passerAttr = passer ? ctx.offRoster.get(passer.playerId)?.attributes : undefined;
  const made = Math.random() < computeTwoMakeProb(ctx, m, passerAttr, shotType);
  logShot(made);

  if (!made) {
    addPlayByPlay(
      state,
      offTeam.teamId,
      'miss',
      `${playPrefix(ctx)}${shooter.name} sbaglia la conclusione ${loc.zoneLabel}.`
    );
    setShotVisual(ctx, { shooter, passer, actionType, loc, made });
    return false;
  }

  shooter.fgm += 1;
  addPoints(offTeam, shooter, 2, state.quarter);
  shiftMomentum(offTeam, defTeam, 1.6);

  const assister = creditAssist(ctx, passer, false);
  const assistText = assister
    ? ` ${ctx.playAnalysis?.passCueLabel ?? 'su assist di'} ${assister.name}`
    : '';
  addPlayByPlay(
    state,
    offTeam.teamId,
    'score2',
    `${playPrefix(ctx)}${describeTwoPointMake(actionType, shooter.name, loc.zoneLabel, assistText)}`,
    {
      scorerId: shooter.playerId,
      scorerName: shooter.name,
      pointsScored: 2,
      assistName: assister?.name,
    }
  );
  setShotVisual(ctx, { shooter, passer, actionType, loc, made });
  finishMadeShot(ctx, env, m, actionType === 'two_shot' ? 0.02 : 0.06);
  return true;
}

function resolveRebound(ctx: PossessionContext, env: MatchEnv, offensiveProb: number): void {
  const { state, offTeam } = ctx;
  const isOffensive = Math.random() < offensiveProb;
  // Chi è appena uscito per 5 falli non può andare a rimbalzo
  const onCourt = (isOffensive ? ctx.offOnCourt : ctx.defOnCourt).filter((p) => !p.fouledOut);
  const roster = isOffensive ? ctx.offRoster : ctx.defRoster;
  const rebounder = pickWeighted(
    onCourt,
    onCourt.map((p) => computeRebounderWeight(roster.get(p.playerId)))
  );

  if (!isOffensive) {
    creditRebound(rebounder, 'dreb');
    endPossession(state, env);
    return;
  }
  creditRebound(rebounder, 'oreb');
  addPlayByPlay(
    state,
    offTeam.teamId,
    'rebound',
    `Rimbalzo offensivo di ${rebounder.name}! Nuovo possesso per ${offTeam.shortName}.`
  );
  continuePossession(state, env, 'offensive_rebound');
}

// --- Azioni elementari ------------------------------------------------------

function pickRandom<T>(items: T[]): T | undefined {
  return items[Math.floor(Math.random() * Math.max(1, items.length))];
}

/** Di norma il fallo sul tiro è del difensore diretto, a volte dell'aiuto. */
function pickFouler(ctx: PossessionContext, primary?: PlayerBoxScore): PlayerBoxScore {
  return pickWeighted(
    ctx.defOnCourt,
    ctx.defOnCourt.map((p) => computeFoulerWeight(p, p.playerId === primary?.playerId))
  );
}

function playPrefix(ctx: PossessionContext): string {
  return ctx.play ? `[${ctx.play.name}] ` : '';
}

function creditRebound(player: PlayerBoxScore, kind: 'oreb' | 'dreb'): void {
  player.rebounds += 1;
  player[kind] += 1;
}

function creditAssist(
  ctx: PossessionContext,
  passer: PlayerBoxScore | null,
  isThree: boolean
): PlayerBoxScore | null {
  if (!passer || Math.random() >= computeAssistProb(ctx, isThree)) return null;
  passer.assists += 1;
  return passer;
}

/** Tiri liberi che concludono l'azione: se l'ultimo è sbagliato si va a rimbalzo. */
function resolveFreeThrows(
  ctx: PossessionContext,
  env: MatchEnv,
  shooter: PlayerBoxScore,
  numFT: number
): void {
  const { state, offTeam, offSide } = ctx;
  const { made, lastMade } = shootFreeThrows(ctx, shooter, numFT);
  state.visual = {
    possessionTeamId: offTeam.teamId,
    attackSide: offSide,
    actionType: 'freethrow',
    ballX: offSide === 'home' ? 78 : 22,
    ballY: 50,
    shooterId: shooter.playerId,
    made: made > 0,
    customPlayId: ctx.play?.id,
  };
  if (lastMade) endPossession(state, env);
  else resolveRebound(ctx, env, FREE_THROW_OFF_REBOUND);
}

function shootFreeThrows(
  ctx: PossessionContext,
  shooter: PlayerBoxScore,
  numFT: number,
  labelPrefix = ''
): { made: number; lastMade: boolean } {
  const { state, offTeam } = ctx;
  const freeThrowAttr = ctx.offRoster.get(shooter.playerId)?.attributes.freeThrow ?? 75;
  const ftPct = computeFreeThrowPct(freeThrowAttr, shooter.stamina);
  let made = 0;
  let lastMade = false;
  for (let i = 0; i < numFT; i++) {
    shooter.fta += 1;
    const label = `${labelPrefix}${numFT === 1 ? 'Libero aggiuntivo' : `Libero ${i + 1}/${numFT}`}`;
    lastMade = Math.random() < ftPct;
    if (lastMade) {
      shooter.ftm += 1;
      made += 1;
      addPoints(offTeam, shooter, 1, state.quarter);
      addPlayByPlay(state, offTeam.teamId, 'freethrow', `${label} realizzato da ${shooter.name}.`, {
        scorerId: shooter.playerId,
        scorerName: shooter.name,
        pointsScored: 1,
      });
    } else {
      addPlayByPlay(state, offTeam.teamId, 'miss', `${label} sbagliato da ${shooter.name}.`);
    }
  }
  return { made, lastMade };
}

/** Chiude un canestro segnato, con eventuale gioco da tre/quattro punti. */
function finishMadeShot(
  ctx: PossessionContext,
  env: MatchEnv,
  m: ShotMatchup,
  andOneProb: number
): void {
  if (Math.random() < andOneProb) {
    registerFoul(ctx.defTeam, m.defender);
    addPlayByPlay(
      ctx.state,
      ctx.defTeam.teamId,
      'foul',
      `Fallo di ${m.defender.name} sul canestro di ${m.shooter.name}! Tiro libero supplementare.${fouledOutSuffix(m.defender)}`
    );
    if (!shootFreeThrows(ctx, m.shooter, 1, 'AND-1! ').lastMade) {
      resolveRebound(ctx, env, FREE_THROW_OFF_REBOUND);
      return;
    }
  }
  endPossession(ctx.state, env);
}

// --- Fine possesso, quarti e sostituzioni -----------------------------------

/** Cambio palla. */
function endPossession(
  state: MatchState,
  env: MatchEnv,
  origin: PossessionOrigin = 'normal'
): void {
  state.possession = state.possession === 'home' ? 'away' : 'home';
  continuePossession(state, env, origin);
}

/** Palla ancora alla stessa squadra: cambi, valutazioni e controllo sirena. */
function continuePossession(state: MatchState, env: MatchEnv, origin: PossessionOrigin): void {
  state.possessionOrigin = origin;
  runSubstitutions(state, state.home, env.homeTeam, env.autoSubHome);
  runSubstitutions(state, state.away, env.awayTeam, env.autoSubAway);

  updatePIRForTeam(state.home);
  updatePIRForTeam(state.away);

  if (state.clockRemaining <= 0) handlePeriodEnd(state, env);
}

function runSubstitutions(
  state: MatchState,
  team: MatchTeamState,
  club: Team,
  autoSub: boolean
): void {
  const messages = autoSub
    ? performAutoSubstitutions(team, getPlayerMap(club), state.quarter, state.clockRemaining)
    : replaceFouledOutPlayers(team);
  for (const msg of messages) addPlayByPlay(state, team.teamId, 'sub', msg);
}

function handlePeriodEnd(state: MatchState, env: MatchEnv): void {
  const { home, away } = state;
  if (state.quarter >= 4 && home.score !== away.score) {
    state.finished = true;
    addPlayByPlay(
      state,
      home.score > away.score ? home.teamId : away.teamId,
      'period',
      `SIRENA FINALE! ${home.name} ${home.score} - ${away.score} ${away.name}.`
    );
    return;
  }

  // Fine quarto o inizio Overtime
  state.possessionOrigin = 'normal';
  state.quarter += 1;
  state.clockRemaining = state.quarter <= 4 ? 600 : 300;
  home.teamFoulsThisQuarter = 0;
  away.teamFoulsThisQuarter = 0;

  if (state.quarter > 4) {
    home.quarterScores.push(0);
    away.quarterScores.push(0);
    addPlayByPlay(
      state,
      home.teamId,
      'period',
      `PARITÀ AL ${formatClock(0)}! Si va al Tempo Supplementare (${state.quarter - 4}° OT)!`
    );
  } else {
    addPlayByPlay(state, home.teamId, 'period', `Inizia il ${state.quarter}° Quarto!`);
  }

  if (state.quarter === 3 || state.quarter === 4) {
    if (env.aiCoach.away) adaptAiDefense(away, home, state.quarter);
    if (env.aiCoach.home) adaptAiDefense(home, away, state.quarter);
  }

  // Recupero stamina tra i quarti
  for (const p of [...home.players, ...away.players]) {
    if (!p.fouledOut) p.stamina = clamp(p.stamina + 8, 0, 100);
  }
}

/** Adattamento tattico IA all'intervallo e a inizio Q4: miglior realizzatore e svantaggio. */
function adaptAiDefense(
  defending: MatchTeamState,
  attacking: MatchTeamState,
  quarter: number
): void {
  const hotScorer = [...attacking.players].sort((a, b) => b.points - a.points)[0];
  if (hotScorer && (hotScorer.points >= 14 || hotScorer.tpm >= 4)) {
    defending.defensiveFocusPlayerId = hotScorer.playerId;
    // Un solo raddoppio alla volta: il precedente bersaglio torna in marcatura normale
    const otherRules = Object.entries(defending.opponentPlayerRules ?? {}).filter(
      ([, rule]) => rule !== 'Raddoppia'
    );
    defending.opponentPlayerRules = {
      ...Object.fromEntries(otherRules),
      [hotScorer.playerId]: 'Raddoppia',
    };
  }
  const deficit = attacking.score - defending.score;
  if (deficit >= 8) {
    defending.tactics = {
      ...defending.tactics,
      defense: quarter === 4 && deficit >= 10 ? 'Pressing' : 'Zona 2-3',
      defensiveIntensity: 'Fisica',
    };
  }
}

/**
 * Simula una partita completa istantaneamente (per le partite di giornata in background o "Simula fino alla fine").
 */
export function simulateFullMatch(
  gameId: string,
  round: number,
  homeTeam: Team,
  awayTeam: Team,
  isPlayoff = false,
  playoffSeriesId?: string
): MatchState {
  const state = initMatchState(gameId, round, homeTeam, awayTeam, isPlayoff, playoffSeriesId);
  let safety = 0;
  while (!state.finished && safety < MAX_POSSESSIONS) {
    simulateNextPossession(state, homeTeam, awayTeam, true);
    safety += 1;
  }
  return state;
}
