import {
  CourtActionType,
  CustomPlay,
  MatchState,
  MatchTeamState,
  OpponentPlayerRule,
  PlayByPlayEvent,
  Player,
  PlayerBoxScore,
  Team,
} from '../types';
import { clamp, pickWeighted } from '../utils/math';
import { computeArenaMatchdayEconomics } from './facilitiesEngine';
import { calculatePIR, formatClock } from './ratings';
import {
  analyzeCustomPlay,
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
  nextPbpId,
  performAutoSubstitutions,
  substitutePlayer,
  TimeoutTacticalPlan,
} from './matchCommandsEngine';

export {
  applyTimeoutTactics,
  callTimeout,
  computeLineupTacticalSynergy,
  substitutePlayer,
};
export type { LineupTacticalSynergy, TimeoutTacticalPlan };

function computeProgressiveStaminaShotPenalty(stamina: number): number {
  if (stamina >= 60) return 0;
  if (stamina >= 45) {
    // 60 -> 45: calo graduale da -0.012 a -0.038
    const t = (60 - stamina) / 15;
    return -(0.012 + t * 0.026);
  }
  // < 45: calo marcato da -0.045 fino a -0.095
  const t = clamp((45 - stamina) / 30, 0, 1);
  return -(0.045 + t * 0.05);
}

function computeProgressiveStaminaTurnoverMod(stamina: number): number {
  if (stamina >= 58) return 0;
  if (stamina >= 45) return 0.012;
  return 0.03;
}

function buildTeamState(team: Team, opponentTeam?: Team): MatchTeamState {
  // Prendi i 12 a referto (5 starter + 7 bench), fallback se roster diverso
  const starters = team.roster.filter((p) => p.rosterSlot === 'starter' && p.injuryWeeks === 0).slice(0, 5);
  const bench = team.roster.filter((p) => p.rosterSlot === 'bench' && p.injuryWeeks === 0).slice(0, 7);
  let active = [...starters, ...bench];

  if (active.length < 10) {
    const others = team.roster.filter(
      (p) => p.injuryWeeks === 0 && !active.some((a) => a.id === p.id)
    );
    active = [...active, ...others].slice(0, 12);
  }

  const starterIds = new Set(starters.map((s) => s.id));
  if (starterIds.size < 5) {
    for (const p of active) {
      if (starterIds.size >= 5) break;
      starterIds.add(p.id);
    }
  }

  const players: PlayerBoxScore[] = active.map((p, idx) => {
    const isStarter = starterIds.has(p.id);
    const defaultTarget = isStarter ? 28 : Math.max(4, 14 - idx);
    return {
      playerId: p.id,
      name: `${p.firstName[0]}. ${p.lastName}`,
      position: p.primaryPosition,
      isItalianFormation: p.isItalianFormation,
      isStarter,
      onCourt: isStarter,
      targetMinutes: p.targetMinutes ?? defaultTarget,
      benchOrder: p.benchOrder ?? idx,
      secondsPlayed: 0,
      points: 0,
      rebounds: 0,
      oreb: 0,
      dreb: 0,
      assists: 0,
      steals: 0,
      blocks: 0,
      turnovers: 0,
      fouls: 0,
      fouledOut: false,
      fgm: 0,
      fga: 0,
      tpm: 0,
      tpa: 0,
      ftm: 0,
      fta: 0,
      pir: 0,
      stamina: p.condition,
    };
  });

  const opponentTeamId = opponentTeam?.id;
  const matchingGamePlan =
    opponentTeamId && team.tactics.opponentGamePlan?.opponentTeamId === opponentTeamId
      ? team.tactics.opponentGamePlan
      : undefined;
  const defensiveMatchups: Record<string, string> = {};
  const opponentPlayerRules: Record<string, OpponentPlayerRule> = {};
  let defensiveFocusPlayerId: string | null = null;

  if (matchingGamePlan) {
    for (const [oppPlayerId, inst] of Object.entries(matchingGamePlan.playerInstructions ?? {})) {
      if (inst.defenderId) {
        defensiveMatchups[oppPlayerId] = inst.defenderId;
      }
      if (inst.rule && inst.rule !== 'Standard') {
        opponentPlayerRules[oppPlayerId] = inst.rule;
        if (!defensiveFocusPlayerId && (inst.rule === 'Nega Ricezione' || inst.rule === 'Raddoppia')) {
          defensiveFocusPlayerId = oppPlayerId;
        }
      }
    }
  } else if (opponentTeam && opponentTeam.roster.length > 0) {
    // Piano Partita automatico: individua la stella offensiva avversaria e imposta una marcatura dedicata
    const oppHealthy = opponentTeam.roster.filter((p) => p.injuryWeeks === 0);
    const oppStar = [...oppHealthy].sort(
      (a, b) =>
        b.overall * 1.4 +
        (b.attributes.threePoint + b.attributes.twoPoint + b.attributes.finishing) * 0.25 -
        (a.overall * 1.4 +
          (a.attributes.threePoint + a.attributes.twoPoint + a.attributes.finishing) * 0.25)
    )[0];
    if (oppStar && oppStar.overall >= 74) {
      opponentPlayerRules[oppStar.id] =
        oppStar.overall >= 80 ? 'Raddoppia' : 'Nega Ricezione';
      defensiveFocusPlayerId = oppStar.id;
    }
  }

  return {
    teamId: team.id,
    name: team.name,
    shortName: team.shortName,
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
    tactics: { ...team.tactics },
    score: 0,
    quarterScores: [0, 0, 0, 0],
    teamFoulsThisQuarter: 0,
    timeoutsRemaining: 5,
    momentum: 0,
    goToPlayerId: team.tactics.goToPlayerId ?? null,
    secondaryOptionPlayerId: team.tactics.secondaryOptionPlayerId ?? null,
    defensiveFocusPlayerId,
    defensiveMatchups,
    opponentPlayerRules,
    players,
  };
}

export function initMatchState(
  gameId: string,
  round: number,
  homeTeam: Team,
  awayTeam: Team,
  isPlayoff = false,
  playoffSeriesId?: string
): MatchState {
  const home = buildTeamState(homeTeam, awayTeam);
  const away = buildTeamState(awayTeam, homeTeam);
  const firstPossession = Math.random() < 0.5 ? 'home' : 'away';

  return {
    gameId,
    round,
    isPlayoff,
    playoffSeriesId,
    quarter: 1,
    clockRemaining: 600,
    possession: firstPossession,
    possessionCount: 0,
    finished: false,
    home,
    away,
    shotLog: [],
    playByPlay: [
      {
        id: nextPbpId(),
        quarter: 1,
        clockRemaining: 600,
        teamId: firstPossession === 'home' ? home.teamId : away.teamId,
        type: 'period',
        text: `Palla a due! Primo possesso per ${firstPossession === 'home' ? home.name : away.name}.`,
        homeScore: 0,
        awayScore: 0,
      },
    ],
    visual: {
      possessionTeamId: firstPossession === 'home' ? home.teamId : away.teamId,
      attackSide: firstPossession,
      actionType: 'pass',
      ballX: 50,
      ballY: 50,
    },
  };
}

function getPlayerMap(team: Team): Map<string, Player> {
  const map = new Map<string, Player>();
  for (const p of team.roster) {
    map.set(p.id, p);
  }
  return map;
}

function addPoints(team: MatchTeamState, scorer: PlayerBoxScore, pts: number, quarter: number) {
  team.score += pts;
  const qIdx = Math.min(quarter - 1, team.quarterScores.length - 1);
  team.quarterScores[qIdx] += pts;
  scorer.points += pts;
}

function updatePIRForTeam(team: MatchTeamState) {
  for (const p of team.players) {
    p.pir = calculatePIR(p);
  }
}

function recordShotAttempt(params: {
  state: MatchState;
  side: 'home' | 'away';
  shooter: PlayerBoxScore;
  shotLoc: { x: number; y: number };
  isAttackLeft: boolean;
  made: boolean;
  pts: 2 | 3;
}): void {
  const { state, side, shooter, shotLoc, isAttackLeft, made, pts } = params;
  const rawHx = isAttackLeft ? shotLoc.x : 100 - shotLoc.x;
  const hx = clamp(Number(rawHx.toFixed(1)), 52, 98);
  const hy = clamp(Number(shotLoc.y.toFixed(1)), 3, 97);
  if (!state.shotLog) state.shotLog = [];
  state.shotLog.push({
    hx,
    hy,
    made,
    pts,
    side,
    playerId: shooter.playerId,
    playerName: shooter.name,
    quarter: state.quarter,
  });
}

/**
 * Simula UN singolo possesso e restituisce il nuovo MatchState mutato/clonato.
 */
export function simulateNextPossession(
  state: MatchState,
  homeTeam: Team,
  awayTeam: Team,
  autoSubHome = true
): MatchState {
  if (state.finished) return state;

  const offSide = state.possession;
  const offTeam = offSide === 'home' ? state.home : state.away;
  const defTeam = offSide === 'home' ? state.away : state.home;
  const scoreBefore = offTeam.score;

  // Eventuale schema disegnato dall'utente (ATO / chiamata live da panchina oppure scelta situazionale dal Playbook attivo)
  let activeCustomPlay: CustomPlay | undefined;
  let wasAtoCall = false;
  if (offTeam.nextAtoPlayId) {
    activeCustomPlay = offTeam.tactics.customPlays?.find((p) => p.id === offTeam.nextAtoPlayId);
    wasAtoCall = Boolean(activeCustomPlay);
    offTeam.nextAtoPlayId = null;
  } else {
    activeCustomPlay = pickSituationalCustomPlay({
      plays: offTeam.tactics.customPlays ?? [],
      opponentDefense: defTeam.tactics.defense,
      quarter: state.quarter,
      clockRemaining: state.clockRemaining,
      scoreDiff: offTeam.score - defTeam.score,
    });
  }

  const nextState = simulateNextPossessionCore(
    state,
    homeTeam,
    awayTeam,
    autoSubHome,
    activeCustomPlay,
    wasAtoCall
  );

  // Registra efficacia schema se il possesso si è concluso (escluso fallo non su tiro con rimessa)
  if (activeCustomPlay && offTeam.nextAtoPlayId !== activeCustomPlay.id) {
    const ptsDelta = Math.max(0, offTeam.score - scoreBefore);
    const prevUsage = offTeam.customPlayUsage ?? {};
    const cur = prevUsage[activeCustomPlay.id] ?? {
      possessions: 0,
      scoringPossessions: 0,
      points: 0,
    };
    offTeam.customPlayUsage = {
      ...prevUsage,
      [activeCustomPlay.id]: {
        possessions: cur.possessions + 1,
        scoringPossessions: cur.scoringPossessions + (ptsDelta > 0 ? 1 : 0),
        points: cur.points + ptsDelta,
      },
    };
  }

  return nextState;
}

function simulateNextPossessionCore(
  state: MatchState,
  homeTeam: Team,
  awayTeam: Team,
  autoSubHome: boolean,
  activeCustomPlay: CustomPlay | undefined,
  wasAtoCall: boolean
): MatchState {
  const homeMap = getPlayerMap(homeTeam);
  const awayMap = getPlayerMap(awayTeam);

  const offSide = state.possession;
  const offTeam = offSide === 'home' ? state.home : state.away;
  const defTeam = offSide === 'home' ? state.away : state.home;
  const offRoster = offSide === 'home' ? homeMap : awayMap;
  const defRoster = offSide === 'home' ? awayMap : homeMap;

  const customAnalysis = activeCustomPlay ? analyzeCustomPlay(activeCustomPlay) : null;

  // Durata possesso in base al ritmo (5 livelli), focus e intensità
  let baseDuration = 14.8;
  switch (offTeam.tactics.pace) {
    case 'Controllo':
      baseDuration = 19.2;
      break;
    case 'Lento':
      baseDuration = 17.5;
      break;
    case 'Ritmo Alto':
      baseDuration = 13.5;
      break;
    case 'Run & Gun':
      baseDuration = 12.4;
      break;
    default:
      baseDuration = 14.8;
  }
  if (offTeam.tactics.offensiveFocus === 'Transizione') baseDuration -= 1.1;
  if (offTeam.tactics.offensiveFocus === 'Motion') baseDuration += 0.8;
  if (offTeam.tactics.offensiveAggression === 'Tiro rapido') baseDuration -= 2.2;
  if (offTeam.tactics.offensiveAggression === 'Gestione cronometro') baseDuration += 3.2;
  if (defTeam.tactics.defense === 'Pressing') baseDuration -= 1.5;
  if (defTeam.tactics.defense === 'Zona 1-3-1') baseDuration -= 0.7;
  if (defTeam.tactics.opponentFocus === 'Ferma Transizione') baseDuration += 1.0;
  if (customAnalysis) baseDuration += customAnalysis.extraDurationSec * 0.45;

  const elapsed = Math.min(
    state.clockRemaining,
    Math.max(4, Math.round(baseDuration + (Math.random() * 8 - 4)))
  );

  state.clockRemaining -= elapsed;
  state.possessionCount += 1;

  // Aggiorna secondi giocati e fatica per i 10 giocatori in campo
  const paceDrain =
    offTeam.tactics.pace === 'Run & Gun'
      ? 0.54
      : offTeam.tactics.pace === 'Ritmo Alto'
      ? 0.46
      : offTeam.tactics.pace === 'Lento'
      ? 0.36
      : offTeam.tactics.pace === 'Controllo'
      ? 0.33
      : 0.4;
  const defDrain =
    (defTeam.tactics.defense === 'Pressing'
      ? 0.16
      : defTeam.tactics.defense === 'Zona 1-3-1'
      ? 0.08
      : 0) +
    (defTeam.tactics.defensiveIntensity === 'Fisica'
      ? 0.09
      : defTeam.tactics.defensiveIntensity === 'Conservativa'
      ? -0.05
      : 0) +
    (defTeam.tactics.pnrCoverage === 'Trap' ? 0.05 : 0);
  const fatigueDrain = Math.max(0.24, paceDrain + defDrain);

  for (const p of state.home.players) {
    if (p.onCourt) {
      p.secondsPlayed += elapsed;
      const staminaAttr = homeMap.get(p.playerId)?.attributes.stamina ?? 75;
      const drain = fatigueDrain * (1.28 - staminaAttr / 220);
      p.stamina = clamp(p.stamina - drain, 15, 100);
    } else {
      p.stamina = clamp(p.stamina + 0.65, 0, 100);
    }
  }
  for (const p of state.away.players) {
    if (p.onCourt) {
      p.secondsPlayed += elapsed;
      const staminaAttr = awayMap.get(p.playerId)?.attributes.stamina ?? 75;
      const drain = fatigueDrain * (1.28 - staminaAttr / 220);
      p.stamina = clamp(p.stamina - drain, 15, 100);
    } else {
      p.stamina = clamp(p.stamina + 0.65, 0, 100);
    }
  }

  const offOnCourt = offTeam.players.filter((p) => p.onCourt && !p.fouledOut);
  const defOnCourt = defTeam.players.filter((p) => p.onCourt && !p.fouledOut);

  const offPlayersFull = offOnCourt
    .map((p) => offRoster.get(p.playerId))
    .filter((p): p is Player => Boolean(p));
  const defPlayersFull = defOnCourt
    .map((p) => defRoster.get(p.playerId))
    .filter((p): p is Player => Boolean(p));
  const offSynergy = computeLineupTacticalSynergy(offPlayersFull, offTeam.tactics);
  const defSynergy = computeLineupTacticalSynergy(defPlayersFull, defTeam.tactics);

  // Scegli tiratore / portatore di palla pesato per tattica, gerarchie e regole individuali
  const defTopStar = [...defOnCourt].sort(
    (a, b) => (defRoster.get(b.playerId)?.overall ?? 70) - (defRoster.get(a.playerId)?.overall ?? 70)
  )[0];
  const offFocus = offTeam.tactics.offensiveFocus;

  const shooterWeights = offOnCourt.map((p) => {
    const attr = offRoster.get(p.playerId);
    const ovr = attr?.overall ?? 70;
    let w = Math.pow(ovr - 45, 1.35);
    if (offFocus === 'Tiro da 3' && attr) {
      w *= 0.8 + attr.attributes.threePoint / 180;
    } else if (offFocus === 'Gioco interno' && (p.position === 'PF' || p.position === 'C')) {
      w *= 1.45;
    } else if (offFocus === 'Pick & Roll' && (p.position === 'PG' || p.position === 'C')) {
      w *= 1.32;
    } else if (offFocus === 'Motion' && attr) {
      w *= 0.86 + (attr.attributes.basketballIQ + attr.attributes.passing) / 420;
    } else if (offFocus === 'Isolamento' && attr) {
      w *= 0.82 + (attr.attributes.ballHandling + attr.attributes.finishing) / 320;
    } else if (offFocus === 'Transizione' && attr) {
      w *= 0.84 + attr.attributes.athleticism / 240;
    }

    if (offTeam.goToPlayerId === p.playerId) {
      w *= 1.85;
    } else if (offTeam.secondaryOptionPlayerId === p.playerId) {
      w *= 1.35;
    }

    const oppRuleOnShooter = defTeam.opponentPlayerRules?.[p.playerId];
    if (oppRuleOnShooter === 'Nega Ricezione') {
      w *= 0.68;
    } else if (oppRuleOnShooter === 'Raddoppia') {
      w *= 0.82;
    }

    // Caccia Mismatch: aumenta i possessi per chi affronta il bersaglio designato
    const posMatchOpp = defOnCourt.find((d) => d.position === p.position);
    if (posMatchOpp && offTeam.opponentPlayerRules?.[posMatchOpp.playerId] === 'Caccia Mismatch') {
      w *= 1.42;
    }
    if (
      offTeam.tactics.opponentFocus === 'Attacca i Lunghi' &&
      (p.position === 'PF' || p.position === 'C' || p.position === 'SG' || p.position === 'PG') &&
      posMatchOpp &&
      (posMatchOpp.position === 'PF' || posMatchOpp.position === 'C')
    ) {
      w *= 1.2;
    }

    if (p.stamina < 45) w *= 0.78;
    if (activeCustomPlay) {
      if (p.position === activeCustomPlay.shooterRole) w *= 12;
      else w *= 0.18;
    }
    return w;
  });

  const shooter = pickWeighted(offOnCourt, shooterWeights);
  const shooterData = offRoster.get(shooter.playerId);
  const shooterAttr = shooterData?.attributes;

  // Difensore primario: marcatura personalizzata (se in campo) o stesso ruolo
  const assignedDefId = defTeam.defensiveMatchups?.[shooter.playerId];
  const assignedDefender = assignedDefId
    ? defOnCourt.find((d) => d.playerId === assignedDefId)
    : undefined;
  const defender =
    assignedDefender ??
    defOnCourt.find((d) => d.position === shooter.position) ??
    defOnCourt[Math.floor(Math.random() * defOnCourt.length)];
  const defAttr = defRoster.get(defender.playerId)?.attributes;
  const defRuleOnShooter = defTeam.opponentPlayerRules?.[shooter.playerId] ?? 'Standard';
  const offRuleOnDefender = offTeam.opponentPlayerRules?.[defender.playerId] ?? 'Standard';
  const isBoxOneTarget =
    defTeam.tactics.defense === 'Box-and-One' &&
    (defTeam.defensiveFocusPlayerId
      ? defTeam.defensiveFocusPlayerId === shooter.playerId
      : defTopStar?.playerId === shooter.playerId || shooter.isStarter);
  const isTightMarked =
    defTeam.defensiveFocusPlayerId === shooter.playerId ||
    defRuleOnShooter === 'Nega Ricezione' ||
    isBoxOneTarget;
  const isDoubleTeamed = defRuleOnShooter === 'Raddoppia';

  // 1. Check Palla Persa / Rubata (~14.5% base)
  const offClub = offSide === 'home' ? homeTeam : awayTeam;
  const defClub = offSide === 'home' ? awayTeam : homeTeam;
  const chemistryToMod = -((offClub.chemistry ?? 68) - 68) * 0.0007;
  const trainingToMod = offClub.training?.focus === 'Tattica Pre-Partita' ? -0.01 : 0;

  const ballHandling = shooterAttr?.ballHandling ?? 72;
  const defSteal = defAttr?.steals ?? 68;
  const pressingBonus =
    defTeam.tactics.defense === 'Pressing'
      ? 0.032
      : defTeam.tactics.defense === 'Zona 1-3-1'
      ? 0.022
      : 0;
  const zonePenalty =
    defTeam.tactics.defense === 'Zona 2-3' ||
    defTeam.tactics.defense === 'Zona 3-2' ||
    defTeam.tactics.defense === 'Box-and-One'
      ? -0.01
      : 0;
  const clockControlToBonus =
    offTeam.tactics.offensiveAggression === 'Gestione cronometro' ? -0.015 : 0;
  const motionToMod =
    offFocus === 'Motion' ? -0.014 : offFocus === 'Isolamento' ? -0.006 : 0;
  const paceToMod =
    offTeam.tactics.pace === 'Controllo'
      ? -0.012
      : offTeam.tactics.pace === 'Run & Gun'
      ? 0.01
      : 0;
  const pnrTrapToBonus = defTeam.tactics.pnrCoverage === 'Trap' ? 0.014 : 0;
  const noPlaymakerVsPressPenalty =
    offSynergy.bestPlaymakerScore < 68 &&
    (defTeam.tactics.defense === 'Pressing' || defTeam.tactics.pnrCoverage === 'Trap')
      ? 0.018
      : 0;
  const iqTurnoverMod = -((shooterAttr?.basketballIQ ?? 70) - 70) * 0.0006;
  const tightMarkToBonus = isTightMarked ? 0.02 : isDoubleTeamed ? 0.03 : 0;
  const fatigueTo = computeProgressiveStaminaTurnoverMod(shooter.stamina);
  const customToMod = customAnalysis ? customAnalysis.turnoverRiskMod : 0;
  const turnoverProb = clamp(
    0.14 +
      (defSteal - ballHandling) * 0.0016 +
      iqTurnoverMod +
      offSynergy.turnoverMod +
      noPlaymakerVsPressPenalty +
      pressingBonus +
      zonePenalty +
      clockControlToBonus +
      motionToMod +
      paceToMod +
      pnrTrapToBonus +
      tightMarkToBonus +
      fatigueTo +
      chemistryToMod +
      trainingToMod +
      customToMod,
    0.065,
    0.26
  );

  const isAttackLeft = offSide === 'home';
  const playPrefix = activeCustomPlay ? `[${activeCustomPlay.name}] ` : '';

  if (Math.random() < turnoverProb) {
    shooter.turnovers += 1;
    const isSteal = Math.random() < 0.56;
    if (isSteal) {
      defender.steals += 1;
      addPlayByPlay(
        state,
        offTeam.teamId,
        'steal',
        `${playPrefix}${defender.name} ruba palla a ${shooter.name}! Contropiede ${defTeam.shortName}.`
      );
    } else {
      addPlayByPlay(
        state,
        offTeam.teamId,
        'turnover',
        `${playPrefix}Palla persa da ${shooter.name} (${offTeam.shortName}) per infrazione di passi.`
      );
    }
    state.visual = {
      possessionTeamId: defTeam.teamId,
      attackSide: offSide,
      actionType: isSteal ? 'steal' : 'turnover',
      ballX: isAttackLeft ? 68 : 32,
      ballY: 30 + Math.random() * 40,
      shooterId: shooter.playerId,
      customPlayId: activeCustomPlay?.id,
    };
    switchPossessionAndCheckQuarter(state, homeTeam, awayTeam, autoSubHome);
    return { ...state };
  }

  // 2. Check Fallo non su tiro (Bonus dopo 4 falli di squadra)
  const intensityFoulDelta =
    defTeam.tactics.defensiveIntensity === 'Fisica'
      ? 0.022
      : defTeam.tactics.defensiveIntensity === 'Conservativa'
      ? -0.022
      : 0;
  const nonShootingFoulProb = clamp(
    (defTeam.tactics.defense === 'Pressing' ? 0.095 : 0.068) + intensityFoulDelta,
    0.035,
    0.14
  );
  if (Math.random() < nonShootingFoulProb) {
    const fouler = defOnCourt[Math.floor(Math.random() * defOnCourt.length)];
    fouler.fouls += 1;
    defTeam.teamFoulsThisQuarter += 1;
    if (fouler.fouls >= 5) {
      fouler.fouledOut = true;
      fouler.onCourt = false;
    }

    if (defTeam.teamFoulsThisQuarter > 4) {
      // Bonus! 2 Tiri Liberi
      addPlayByPlay(
        state,
        defTeam.teamId,
        'foul',
        `Fallo di ${fouler.name} in situazione di BONUS: ${shooter.name} va in lunetta (2 liberi).${
          fouler.fouledOut ? ` ${fouler.name} esce per 5 falli!` : ''
        }`
      );
      const ftPct = clamp(0.58 + ((shooterAttr?.freeThrow ?? 75) - 55) * 0.0065, 0.52, 0.94);
      const made = shootFreeThrows({
        state,
        offTeam,
        shooter,
        numFT: 2,
        ftPct,
      });
      state.visual = {
        possessionTeamId: offTeam.teamId,
        attackSide: offSide,
        actionType: 'freethrow',
        ballX: isAttackLeft ? 78 : 22,
        ballY: 50,
        shooterId: shooter.playerId,
        made: made > 0,
        customPlayId: activeCustomPlay?.id,
      };
      switchPossessionAndCheckQuarter(state, homeTeam, awayTeam, autoSubHome);
      return { ...state };
    } else {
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
      if (wasAtoCall && activeCustomPlay) {
        offTeam.nextAtoPlayId = activeCustomPlay.id;
      }
      checkQuarterEnd(state, homeTeam, awayTeam, autoSubHome);
      return { ...state };
    }
  }

  // 3. Decisione tiro: da 3 punti vs da 2 punti fortemente ancorata agli attributi reali del tiratore
  const playbook = offTeam.tactics.playbook ?? [];
  const shooterThreeAttr = shooterAttr?.threePoint ?? 70;
  let threeRate = 0.34 + (shooterThreeAttr - 70) * 0.0105;
  if (offFocus === 'Tiro da 3') threeRate += 0.09;
  if (offFocus === 'Gioco interno') threeRate -= 0.09;
  if (offFocus === 'Isolamento') threeRate -= 0.04;
  if (offFocus === 'Motion') threeRate += 0.03;
  if (offTeam.tactics.offensiveAggression === 'Attacca il ferro') threeRate -= 0.06;
  if (offTeam.tactics.offensiveAggression === 'Tiro rapido') threeRate += 0.05;
  if (playbook.includes('floppy') || playbook.includes('drive_kick_3pt')) threeRate += 0.015;
  if (playbook.includes('high_low')) threeRate -= 0.015;
  if (defTeam.tactics.defense === 'Zona 2-3') threeRate += 0.06;
  if (defTeam.tactics.defense === 'Zona 3-2') threeRate -= 0.06;
  if (defTeam.tactics.defense === 'Zona 1-3-1') threeRate += 0.04;
  if (defTeam.tactics.defense === 'Cambio Sistematico') threeRate -= 0.03;
  if (defTeam.tactics.pnrCoverage === 'Drop' || defTeam.tactics.pnrCoverage === 'Switch') {
    threeRate -= 0.025;
  }
  if (defRuleOnShooter === 'Passa Sotto (3PT)') threeRate += 0.09;
  if (shooter.position === 'C' && shooterThreeAttr < 74) threeRate -= 0.16;
  if (shooter.position === 'SG' || shooter.position === 'PG') threeRate += 0.04;
  threeRate =
    shooterThreeAttr < 55
      ? clamp(threeRate, 0.02, 0.08)
      : clamp(threeRate, 0.08, 0.62);

  const isThree = customAnalysis ? customAnalysis.isThree : Math.random() < threeRate;

  // Possibile Assistman (pesato su passing + basketballIQ)
  const teammates = offOnCourt.filter((p) => p.playerId !== shooter.playerId);
  const passer =
    teammates.length > 0
      ? pickWeighted(
          teammates,
          teammates.map((t) => {
            const pAttr = offRoster.get(t.playerId)?.attributes;
            const passBase =
              (pAttr?.passing ?? 65) * 0.72 + (pAttr?.basketballIQ ?? 65) * 0.28;
            if (customAnalysis?.passerRole && t.position === customAnalysis.passerRole) {
              return passBase * 8;
            }
            return passBase;
          })
        )
      : null;
  const passerAttr = passer ? offRoster.get(passer.playerId)?.attributes : undefined;
  const passerCreationBonus = passerAttr
    ? clamp(
        ((passerAttr.passing * 0.62 + passerAttr.basketballIQ * 0.38) - 70) * 0.0015,
        -0.014,
        0.026
      )
    : 0;

  // Check Fallo sul tiro (~11% sui tiri da 2, ~2.5% sui tiri da 3, pesato su atletismo/finishing)
  const slasherFoulBonus = !isThree
    ? clamp(
        (((shooterAttr?.finishing ?? 70) * 0.5 + (shooterAttr?.athleticism ?? 70) * 0.5) - 70) *
          0.0016,
        -0.015,
        0.032
      )
    : 0;
  let shootingFoulProb = (isThree ? 0.025 : 0.112) + slasherFoulBonus;
  if (offTeam.tactics.offensiveAggression === 'Attacca il ferro') shootingFoulProb += 0.035;
  if (offFocus === 'Isolamento') shootingFoulProb += 0.028;
  if (
    offTeam.tactics.opponentFocus === 'Attacca i Lunghi' &&
    (defender.position === 'PF' || defender.position === 'C')
  ) {
    shootingFoulProb += 0.045;
  }
  if (
    defTeam.tactics.defense === 'Zona 2-3' ||
    defTeam.tactics.defense === 'Zona 3-2' ||
    defTeam.tactics.defense === 'Zona 1-3-1'
  ) {
    shootingFoulProb -= 0.015;
  }
  shootingFoulProb += intensityFoulDelta + (customAnalysis ? customAnalysis.foulDrawBonus : 0);
  if (defender.stamina < 50) shootingFoulProb += 0.018;
  if (isTightMarked || isDoubleTeamed) shootingFoulProb += 0.02;
  shootingFoulProb = clamp(shootingFoulProb, 0.01, 0.24);
  const isShootingFoul = Math.random() < shootingFoulProb;

  if (isShootingFoul) {
    defender.fouls += 1;
    defTeam.teamFoulsThisQuarter += 1;
    if (defender.fouls >= 5) {
      defender.fouledOut = true;
      defender.onCourt = false;
    }

    const numFT = isThree ? 3 : 2;
    addPlayByPlay(
      state,
      defTeam.teamId,
      'foul',
      `Fallo di ${defender.name} sul tiro di ${shooter.name}! (${numFT} tiri liberi).${
        defender.fouledOut ? ` ${defender.name} esce per 5 falli!` : ''
      }`
    );
    const ftPct = clamp(0.58 + ((shooterAttr?.freeThrow ?? 75) - 55) * 0.0065, 0.52, 0.94);
    const made = shootFreeThrows({
      state,
      offTeam,
      shooter,
      numFT,
      ftPct,
    });
    state.visual = {
      possessionTeamId: offTeam.teamId,
      attackSide: offSide,
      actionType: 'freethrow',
      ballX: isAttackLeft ? 78 : 22,
      ballY: 50,
      shooterId: shooter.playerId,
      made: made > 0,
      customPlayId: activeCustomPlay?.id,
    };
    switchPossessionAndCheckQuarter(state, homeTeam, awayTeam, autoSubHome);
    return { ...state };
  }

  // 4. Risoluzione Tiro da 3 o da 2 (Fattore Campo Europeo: bonus casa + pressione trasferta)
  const arenaEcon = computeArenaMatchdayEconomics({ team: homeTeam });
  const homeCourtBonus =
    offSide === 'home'
      ? arenaEcon.homeCourtShotBonus
      : -(state.isPlayoff ? 0.02 : 0.013) - Math.min(0.008, arenaEcon.homeCourtShotBonus * 0.35);
  const staminaPenalty = computeProgressiveStaminaShotPenalty(shooter.stamina);
  const defenderFatigueBonus =
    defender.stamina < 58
      ? clamp(((58 - defender.stamina) / 40) * 0.022, 0, 0.022)
      : 0;
  const momentumBonus = clamp(offTeam.momentum * 0.003, -0.02, 0.025);
  const isClutch = state.quarter >= 4 && state.clockRemaining <= 180;
  const offCoachRating =
    (offClub.headCoach?.rating ?? 70) * 0.6 +
    (offClub.staff?.assistant_coach?.rating ?? 70) * 0.4 +
    (isClutch ? ((offClub.headCoach?.clutchRating ?? 12) - 12) * 0.8 : 0);
  const defCoachRating =
    (defClub.headCoach?.rating ?? 70) * 0.6 +
    (defClub.staff?.assistant_coach?.rating ?? 70) * 0.4 +
    (isClutch ? ((defClub.headCoach?.clutchRating ?? 12) - 12) * 0.8 : 0);
  const assistantEdge = (offCoachRating - defCoachRating) * 0.00055;
  const trainingEdge =
    (offClub.training?.focus === 'Tiro e Spaziature' ? 0.008 : 0) +
    (defClub.training?.focus === 'Difesa di Squadra' ? -0.008 : 0);
  const assistChemistryBonus =
    clamp(((offClub.chemistry ?? 68) - 65) * 0.0025, -0.08, 0.12) +
    (offFocus === 'Motion' ? 0.12 : offFocus === 'Isolamento' ? -0.18 : 0);
  const intensityShotMod =
    defTeam.tactics.defensiveIntensity === 'Fisica'
      ? -0.014
      : defTeam.tactics.defensiveIntensity === 'Conservativa'
      ? 0.012
      : 0;
  const motionIQEdge =
    offFocus === 'Motion' && ((shooterAttr?.basketballIQ ?? 70) >= 72) ? 0.014 : 0;
  const mismatchAttackEdge = offRuleOnDefender === 'Caccia Mismatch' ? 0.03 : 0;
  const customShotBonus = customAnalysis ? customAnalysis.shotQualityBonus : 0;
  const customZoneBonus = customAnalysis
    ? (customAnalysis.isCornerThree && defTeam.tactics.defense === 'Zona 2-3') ||
      (customAnalysis.isPaintOrRim &&
        (defTeam.tactics.defense === 'Zona 3-2' ||
          defTeam.tactics.defense === 'Cambio Sistematico'))
      ? 0.025
      : 0
    : 0;

  let actionType: CourtActionType = isThree ? 'three_shot' : 'two_shot';

  if (isThree) {
    const customEndPt = activeCustomPlay
      ? getFinalStepPositions(activeCustomPlay)[activeCustomPlay.shooterRole]
      : undefined;
    const shotLoc =
      customEndPt && customAnalysis
        ? {
            x: isAttackLeft ? customEndPt.x : 100 - customEndPt.x,
            y: customEndPt.y,
            zoneLabel: customAnalysis.shotZoneLabel,
          }
        : pickShotLocation({
            isThree: true,
            actionType: 'three_shot',
            shooterPos: shooter.position,
            isAttackLeft,
          });
    shooter.fga += 1;
    shooter.tpa += 1;

    const threeSkill = shooterAttr?.threePoint ?? 72;
    const perimDef = defAttr?.perimeterDef ?? 70;
    const zone32ThreeMod =
      defTeam.tactics.defense === 'Zona 3-2'
        ? -0.025
        : defTeam.tactics.defense === 'Zona 1-3-1'
        ? shotLoc.y <= 15 || shotLoc.y >= 85
          ? 0.02
          : -0.018
        : 0;
    const oppFocus = defTeam.tactics.opponentFocus ?? 'Equilibrata';
    const oppThreeMod =
      oppFocus === 'Chiudi Arco 3PT'
        ? -0.032
        : oppFocus === 'Proteggi Area'
        ? 0.015
        : oppFocus === 'Raddoppia Stella' && shooter.isStarter && threeSkill >= 74
        ? -0.035
        : 0;
    const goUnderMod =
      defRuleOnShooter === 'Passa Sotto (3PT)'
        ? threeSkill >= 75
          ? 0.04
          : 0.015
        : 0;
    const tightMarkShotMod = isDoubleTeamed
      ? -0.045
      : isBoxOneTarget
      ? -0.038
      : isTightMarked
      ? -0.032
      : 0;
    // Target realistico FIBA: 32-40% (media ~35.5%), basato sul matchup relativo (così anche Serie B/B2 hanno punteggi realistici 64-78 pt)
    const makeProb = clamp(
      0.308 +
        (threeSkill - perimDef) * 0.0038 +
        clamp((threeSkill - 72) * 0.0012, -0.018, 0.024) +
        passerCreationBonus +
        offSynergy.shotQualityMod +
        offSynergy.threeTacticalMod +
        homeCourtBonus +
        staminaPenalty +
        defenderFatigueBonus +
        momentumBonus +
        assistantEdge +
        trainingEdge +
        zone32ThreeMod +
        oppThreeMod +
        goUnderMod +
        tightMarkShotMod +
        intensityShotMod +
        motionIQEdge +
        mismatchAttackEdge +
        customShotBonus +
        customZoneBonus,
      0.18,
      0.49
    );

    const made = Math.random() < makeProb;
    recordShotAttempt({
      state,
      side: offSide,
      shooter,
      shotLoc,
      isAttackLeft,
      made,
      pts: 3,
    });
    if (made) {
      shooter.fgm += 1;
      shooter.tpm += 1;
      addPoints(offTeam, shooter, 3, state.quarter);
      offTeam.momentum = clamp(offTeam.momentum + 2, -10, 10);
      defTeam.momentum = clamp(defTeam.momentum - 1, -10, 10);

      let assistText = '';
      let assistName: string | undefined;
      if (passer && Math.random() < 0.68 + assistChemistryBonus + (customAnalysis && customAnalysis.passCount > 0 ? 0.14 : 0)) {
        passer.assists += 1;
        assistName = passer.name;
        assistText = customAnalysis
          ? ` (${customAnalysis.passCueLabel} ${passer.name})`
          : ` (assist di ${passer.name})`;
      }
      addPlayByPlay(
        state,
        offTeam.teamId,
        'score3',
        `${playPrefix}TRIPLA! ${shooter.name} punisce ${shotLoc.zoneLabel}${assistText}!`,
        {
          scorerId: shooter.playerId,
          scorerName: shooter.name,
          pointsScored: 3,
          assistName,
        }
      );
      if (Math.random() < 0.015) {
        const ftPct = clamp(0.58 + ((shooterAttr?.freeThrow ?? 75) - 55) * 0.0065, 0.52, 0.94);
        resolveAndOneFreeThrow({ state, offTeam, defTeam, shooter, defender, ftPct });
      }
      state.visual = {
        possessionTeamId: offTeam.teamId,
        attackSide: offSide,
        actionType: 'three_shot',
        ballX: shotLoc.x,
        ballY: shotLoc.y,
        shooterId: shooter.playerId,
        passerId: passer?.playerId,
        made: true,
        customPlayId: activeCustomPlay?.id,
      };
      switchPossessionAndCheckQuarter(state, homeTeam, awayTeam, autoSubHome);
      return { ...state };
    } else {
      addPlayByPlay(
        state,
        offTeam.teamId,
        'miss',
        `${playPrefix}${shooter.name} ci prova da tre punti ${shotLoc.zoneLabel}, ferro!`
      );
      state.visual = {
        possessionTeamId: offTeam.teamId,
        attackSide: offSide,
        actionType: 'three_shot',
        ballX: shotLoc.x,
        ballY: shotLoc.y,
        shooterId: shooter.playerId,
        passerId: passer?.playerId,
        made: false,
        customPlayId: activeCustomPlay?.id,
      };
    }
  } else {
    // Tiro da 2 (Pick & Roll, contropiede, penetrazione o gioco interno/midrange)
    const pnrBoost = playbook.includes('pick_and_roll_centrale') || playbook.includes('spain_pnr') ? 0.04 : 0;
    const isPickAndRoll =
      offFocus !== 'Isolamento' &&
      ((offFocus === 'Pick & Roll' && Math.random() < 0.58 + pnrBoost) ||
        Math.random() < 0.22);
    const fastbreakChance = clamp(
      (offFocus === 'Transizione' ? 0.38 : 0.14) +
        (offTeam.tactics.pace === 'Run & Gun'
          ? 0.18
          : offTeam.tactics.pace === 'Ritmo Alto'
          ? 0.08
          : offTeam.tactics.pace === 'Controllo'
          ? -0.06
          : 0) +
        (defTeam.tactics.reboundPolicy === 'Aggredisci Rimbalzo'
          ? 0.07
          : defTeam.tactics.reboundPolicy === 'Rientro Difensivo'
          ? -0.07
          : 0) +
        (defTeam.tactics.opponentFocus === 'Ferma Transizione' ? -0.09 : 0),
      0.04,
      0.52
    );
    const isFastbreak = !activeCustomPlay && !isPickAndRoll && Math.random() < fastbreakChance;
    const isDriveOrPost = customAnalysis
      ? customAnalysis.isPaintOrRim || customAnalysis.actionType === 'pick_and_roll'
      : isPickAndRoll || isFastbreak || Math.random() < 0.62;

    actionType = customAnalysis
      ? customAnalysis.actionType
      : isPickAndRoll
      ? 'pick_and_roll'
      : isFastbreak
      ? 'fastbreak'
      : isDriveOrPost
      ? offFocus === 'Gioco interno'
        ? 'post_up'
        : 'drive'
      : 'two_shot';

    const customEndPt2 = activeCustomPlay
      ? getFinalStepPositions(activeCustomPlay)[activeCustomPlay.shooterRole]
      : undefined;
    const shotLoc =
      customEndPt2 && customAnalysis
        ? {
            x: isAttackLeft ? customEndPt2.x : 100 - customEndPt2.x,
            y: customEndPt2.y,
            zoneLabel: customAnalysis.shotZoneLabel,
          }
        : pickShotLocation({
            isThree: false,
            actionType,
            shooterPos: shooter.position,
            isAttackLeft,
          });

    // Check Stoppata (sensibile a blocks difensore, ancora interna di squadra e atletismo tiratore)
    const blkSkill = defAttr?.blocks ?? 65;
    const shooterAthl = shooterAttr?.athleticism ?? 70;
    const blockProb = clamp(
      0.038 +
        (blkSkill - 68) * 0.0016 +
        defSynergy.blockBonusMod -
        (shooterAthl - 72) * 0.0006,
      0.015,
      0.115
    );
    if (Math.random() < blockProb) {
      shooter.fga += 1;
      defender.blocks += 1;
      recordShotAttempt({
        state,
        side: offSide,
        shooter,
        shotLoc,
        isAttackLeft,
        made: false,
        pts: 2,
      });
      addPlayByPlay(
        state,
        defTeam.teamId,
        'block',
        `${playPrefix}STOPPATA! ${defender.name} cancella il tentativo di ${shooter.name} ${shotLoc.zoneLabel}!`
      );
      // Rimbalzo dopo stoppata
      const defReb = pickWeighted(
        defOnCourt,
        defOnCourt.map((p) => defRoster.get(p.playerId)?.attributes.rebounding ?? 68)
      );
      defReb.rebounds += 1;
      defReb.dreb += 1;
      state.visual = {
        possessionTeamId: defTeam.teamId,
        attackSide: offSide,
        actionType,
        ballX: shotLoc.x,
        ballY: shotLoc.y,
        shooterId: shooter.playerId,
        passerId: passer?.playerId,
        made: false,
        blocked: true,
        customPlayId: activeCustomPlay?.id,
      };
      switchPossessionAndCheckQuarter(state, homeTeam, awayTeam, autoSubHome);
      return { ...state };
    }

    shooter.fga += 1;
    const twoSkill = isDriveOrPost
      ? shooterAttr?.finishing ?? 74
      : shooterAttr?.twoPoint ?? 74;
    const defSkill = isDriveOrPost
      ? defAttr?.postDef ?? 70
      : defAttr?.perimeterDef ?? 70;

    // Target realistico FIBA 2PT: 45-52% (media ~49%)
    const zoneTwoMod =
      defTeam.tactics.defense === 'Zona 2-3' && isDriveOrPost
        ? -0.022
        : defTeam.tactics.defense === 'Zona 3-2' && isDriveOrPost
        ? 0.025
        : (defTeam.tactics.defense === 'Cambio Sistematico' || defTeam.tactics.pnrCoverage === 'Switch') &&
          (shooter.position === 'PF' || shooter.position === 'C') &&
          !isFastbreak
        ? 0.018
        : 0;
    const pnrCoverageTwoMod =
      actionType === 'pick_and_roll'
        ? defTeam.tactics.pnrCoverage === 'Drop'
          ? -0.02
          : defTeam.tactics.pnrCoverage === 'Trap'
          ? shooter.position === 'C' || shooter.position === 'PF'
            ? 0.022
            : -0.02
          : 0
        : 0;
    const oppFocusTwo = defTeam.tactics.opponentFocus ?? 'Equilibrata';
    const oppTwoMod =
      oppFocusTwo === 'Proteggi Area' && isDriveOrPost
        ? -0.032
        : oppFocusTwo === 'Chiudi Arco 3PT' && isDriveOrPost
        ? 0.015
        : oppFocusTwo === 'Raddoppia Stella' && shooter.isStarter && twoSkill >= 74
        ? -0.035
        : oppFocusTwo === 'Ferma Transizione' && isFastbreak
        ? -0.04
        : 0;
    const goUnderDriveMod =
      defRuleOnShooter === 'Passa Sotto (3PT)' && (actionType === 'drive' || actionType === 'pick_and_roll')
        ? -0.032
        : 0;
    const tightMarkTwoMod = isDoubleTeamed
      ? -0.045
      : isBoxOneTarget
      ? -0.038
      : isTightMarked
      ? -0.032
      : 0;
    const insideSpacingAndRimMod = isDriveOrPost
      ? offSynergy.spacingInsideMod + defSynergy.oppInsideDefenseMod
      : offSynergy.spacingInsideMod * 0.35;
    const athleticismDriveBonus =
      (actionType === 'drive' || actionType === 'fastbreak')
        ? clamp(((shooterAttr?.athleticism ?? 70) - 72) * 0.0015, -0.014, 0.03)
        : 0;
    const makeProb = clamp(
      0.468 +
        (twoSkill - defSkill) * 0.004 +
        clamp((twoSkill - 73) * 0.0012, -0.018, 0.024) +
        athleticismDriveBonus +
        passerCreationBonus +
        offSynergy.shotQualityMod +
        offSynergy.twoTacticalMod +
        insideSpacingAndRimMod +
        homeCourtBonus +
        staminaPenalty +
        defenderFatigueBonus +
        momentumBonus +
        assistantEdge +
        trainingEdge +
        zoneTwoMod +
        pnrCoverageTwoMod +
        oppTwoMod +
        goUnderDriveMod +
        tightMarkTwoMod +
        intensityShotMod +
        motionIQEdge +
        mismatchAttackEdge +
        customShotBonus +
        customZoneBonus,
      0.32,
      0.69
    );

    const made = Math.random() < makeProb;
    recordShotAttempt({
      state,
      side: offSide,
      shooter,
      shotLoc,
      isAttackLeft,
      made,
      pts: 2,
    });
    if (made) {
      shooter.fgm += 1;
      addPoints(offTeam, shooter, 2, state.quarter);
      offTeam.momentum = clamp(offTeam.momentum + 1, -10, 10);

      let assistText = '';
      let assistName: string | undefined;
      if (passer && Math.random() < 0.56 + assistChemistryBonus + (customAnalysis && customAnalysis.passCount > 0 ? 0.14 : 0)) {
        passer.assists += 1;
        assistName = passer.name;
        assistText = ` ${customAnalysis?.passCueLabel ?? 'su assist di'} ${passer.name}`;
      }
      const desc =
        actionType === 'pick_and_roll'
          ? `Pick & Roll perfetto! ${shooter.name} chiude ${shotLoc.zoneLabel}${assistText}!`
          : actionType === 'fastbreak'
          ? `Contropiede fulmineo! ${shooter.name} appoggia ${shotLoc.zoneLabel}${assistText}!`
          : actionType === 'post_up'
          ? `Canestro di forza (${shotLoc.zoneLabel}) di ${shooter.name}${assistText}!`
          : actionType === 'drive'
          ? `Penetrazione vincente (${shotLoc.zoneLabel}) di ${shooter.name}${assistText}!`
          : `Tiro dalla media (${shotLoc.zoneLabel}) a bersaglio per ${shooter.name}${assistText}!`;

      addPlayByPlay(state, offTeam.teamId, 'score2', `${playPrefix}${desc}`, {
        scorerId: shooter.playerId,
        scorerName: shooter.name,
        pointsScored: 2,
        assistName,
      });

      const andOneProb =
        actionType === 'drive' ||
        actionType === 'post_up' ||
        actionType === 'pick_and_roll' ||
        actionType === 'fastbreak'
          ? 0.06
          : 0.02;
      if (Math.random() < andOneProb) {
        const ftPct = clamp(0.58 + ((shooterAttr?.freeThrow ?? 75) - 55) * 0.0065, 0.52, 0.94);
        resolveAndOneFreeThrow({ state, offTeam, defTeam, shooter, defender, ftPct });
      }
      state.visual = {
        possessionTeamId: offTeam.teamId,
        attackSide: offSide,
        actionType,
        ballX: shotLoc.x,
        ballY: shotLoc.y,
        shooterId: shooter.playerId,
        passerId: passer?.playerId,
        made: true,
        customPlayId: activeCustomPlay?.id,
      };
      switchPossessionAndCheckQuarter(state, homeTeam, awayTeam, autoSubHome);
      return { ...state };
    } else {
      addPlayByPlay(
        state,
        offTeam.teamId,
        'miss',
        `${playPrefix}${shooter.name} sbaglia la conclusione ${shotLoc.zoneLabel}.`
      );
      state.visual = {
        possessionTeamId: offTeam.teamId,
        attackSide: offSide,
        actionType,
        ballX: shotLoc.x,
        ballY: shotLoc.y,
        shooterId: shooter.playerId,
        passerId: passer?.playerId,
        made: false,
        customPlayId: activeCustomPlay?.id,
      };
    }
  }

  // 5. Rimbalzo su tiro sbagliato (~76% difensivo, ~24% offensivo pesato sulla taglia e rimbalzo dei due quintetti)
  const teamRebDelta = (offSynergy.reboundPower - defSynergy.reboundPower) * 0.0045;
  const offRebProb = clamp(
    0.24 +
      teamRebDelta +
      (offTeam.tactics.reboundPolicy === 'Aggredisci Rimbalzo'
        ? 0.06
        : offTeam.tactics.reboundPolicy === 'Rientro Difensivo'
        ? -0.06
        : 0),
    0.13,
    0.37
  );
  const isOffReb = Math.random() < offRebProb;
  if (isOffReb) {
    const offReb = pickWeighted(
      offOnCourt,
      offOnCourt.map((p) => {
        const pl = offRoster.get(p.playerId);
        return (
          (pl?.attributes.rebounding ?? 68) * 0.75 +
          (pl?.attributes.athleticism ?? 68) * 0.25 +
          Math.max(0, (pl?.heightCm ?? 198) - 196) * 0.8
        );
      })
    );
    offReb.rebounds += 1;
    offReb.oreb += 1;
    addPlayByPlay(
      state,
      offTeam.teamId,
      'rebound',
      `Rimbalzo offensivo di ${offReb.name}! Nuovo possesso per ${offTeam.shortName}.`
    );
    checkQuarterEnd(state, homeTeam, awayTeam, autoSubHome);
  } else {
    const defReb = pickWeighted(
      defOnCourt,
      defOnCourt.map((p) => {
        const pl = defRoster.get(p.playerId);
        return (
          (pl?.attributes.rebounding ?? 68) * 0.75 +
          (pl?.attributes.athleticism ?? 68) * 0.25 +
          Math.max(0, (pl?.heightCm ?? 198) - 196) * 0.8
        );
      })
    );
    defReb.rebounds += 1;
    defReb.dreb += 1;
    switchPossessionAndCheckQuarter(state, homeTeam, awayTeam, autoSubHome);
  }

  return { ...state };
}

function shootFreeThrows(params: {
  state: MatchState;
  offTeam: MatchTeamState;
  shooter: PlayerBoxScore;
  numFT: number;
  ftPct: number;
  labelPrefix?: string;
}): number {
  const { state, offTeam, shooter, numFT, ftPct, labelPrefix } = params;
  let made = 0;
  for (let i = 0; i < numFT; i++) {
    shooter.fta += 1;
    const countLabel = numFT === 1 ? 'Libero aggiuntivo' : `Libero ${i + 1}/${numFT}`;
    const prefix = labelPrefix ? `${labelPrefix} ` : '';
    if (Math.random() < ftPct) {
      shooter.ftm += 1;
      made += 1;
      addPoints(offTeam, shooter, 1, state.quarter);
      addPlayByPlay(
        state,
        offTeam.teamId,
        'freethrow',
        `${prefix}${countLabel} realizzato da ${shooter.name}.`,
        {
          scorerId: shooter.playerId,
          scorerName: shooter.name,
          pointsScored: 1,
        }
      );
    } else {
      addPlayByPlay(
        state,
        offTeam.teamId,
        'miss',
        `${prefix}${countLabel} sbagliato da ${shooter.name}.`
      );
    }
  }
  return made;
}

function resolveAndOneFreeThrow(params: {
  state: MatchState;
  offTeam: MatchTeamState;
  defTeam: MatchTeamState;
  shooter: PlayerBoxScore;
  defender: PlayerBoxScore;
  ftPct: number;
}): void {
  const { state, offTeam, defTeam, shooter, defender, ftPct } = params;
  defender.fouls += 1;
  defTeam.teamFoulsThisQuarter += 1;
  if (defender.fouls >= 5) {
    defender.fouledOut = true;
    defender.onCourt = false;
  }

  addPlayByPlay(
    state,
    defTeam.teamId,
    'foul',
    `Fallo di ${defender.name} sul canestro di ${shooter.name}! Tiro libero supplementare.${
      defender.fouledOut ? ` ${defender.name} esce per 5 falli!` : ''
    }`
  );

  shootFreeThrows({
    state,
    offTeam,
    shooter,
    numFT: 1,
    ftPct,
    labelPrefix: 'AND-1!',
  });
}

function addPlayByPlay(
  state: MatchState,
  teamId: string,
  type: PlayByPlayEvent['type'],
  text: string,
  meta?: {
    scorerId?: string;
    scorerName?: string;
    pointsScored?: 1 | 2 | 3;
    assistName?: string;
  }
) {
  state.playByPlay.unshift({
    id: nextPbpId(),
    quarter: state.quarter,
    clockRemaining: state.clockRemaining,
    teamId,
    type,
    text,
    homeScore: state.home.score,
    awayScore: state.away.score,
    ...(meta ?? {}),
  });
  if (state.playByPlay.length > 450) {
    state.playByPlay.length = 450;
  }
}

function switchPossessionAndCheckQuarter(
  state: MatchState,
  homeTeam: Team,
  awayTeam: Team,
  autoSubHome: boolean
) {
  state.possession = state.possession === 'home' ? 'away' : 'home';
  checkQuarterEnd(state, homeTeam, awayTeam, autoSubHome);
}

function checkQuarterEnd(
  state: MatchState,
  homeTeam: Team,
  awayTeam: Team,
  autoSubHome: boolean
) {
  const homeMap = getPlayerMap(homeTeam);
  const awayMap = getPlayerMap(awayTeam);

  // Sostituzioni AI (e utente se autoSubHome è attivo)
  if (autoSubHome) {
    const subs = performAutoSubstitutions(state.home, homeMap, state.quarter, state.clockRemaining);
    for (const msg of subs) {
      addPlayByPlay(state, state.home.teamId, 'sub', msg);
    }
  }
  const awaySubs = performAutoSubstitutions(state.away, awayMap, state.quarter, state.clockRemaining);
  for (const msg of awaySubs) {
    addPlayByPlay(state, state.away.teamId, 'sub', msg);
  }

  updatePIRForTeam(state.home);
  updatePIRForTeam(state.away);

  if (state.clockRemaining <= 0) {
    if (state.quarter >= 4 && state.home.score !== state.away.score) {
      state.finished = true;
      addPlayByPlay(
        state,
        state.home.score > state.away.score ? state.home.teamId : state.away.teamId,
        'period',
        `SIRENA FINALE! ${state.home.name} ${state.home.score} - ${state.away.score} ${state.away.name}.`
      );
      return;
    }

    // Fine quarto o inizio Overtime
    state.quarter += 1;
    state.clockRemaining = state.quarter <= 4 ? 600 : 300;
    state.home.teamFoulsThisQuarter = 0;
    state.away.teamFoulsThisQuarter = 0;

    if (state.quarter > 4) {
      state.home.quarterScores.push(0);
      state.away.quarterScores.push(0);
      addPlayByPlay(
        state,
        state.home.teamId,
        'period',
        `PARITÀ AL ${formatClock(0)}! Si va al Tempo Supplementare (${state.quarter - 4}° OT)!`
      );
    } else {
      addPlayByPlay(
        state,
        state.home.teamId,
        'period',
        `Inizia il ${state.quarter}° Quarto!`
      );
    }

    // Adattamento tattico IA all'intervallo (Q3) e inizio Q4 contro il miglior realizzatore o in svantaggio
    if (state.quarter === 3 || state.quarter === 4) {
      const adaptTeamDefense = (
        defending: MatchTeamState,
        attacking: MatchTeamState,
        isManualUserSide: boolean
      ) => {
        if (isManualUserSide) return;
        const hotScorer = [...attacking.players].sort((a, b) => b.points - a.points)[0];
        if (hotScorer && (hotScorer.points >= 14 || hotScorer.tpm >= 4)) {
          defending.defensiveFocusPlayerId = hotScorer.playerId;
          defending.opponentPlayerRules = {
            ...(defending.opponentPlayerRules ?? {}),
            [hotScorer.playerId]: 'Raddoppia',
          };
        }
        const deficit = attacking.score - defending.score;
        if (deficit >= 8) {
          defending.tactics = {
            ...defending.tactics,
            defense: state.quarter === 4 && deficit >= 10 ? 'Pressing' : 'Zona 2-3',
            defensiveIntensity: 'Fisica',
          };
        }
      };
      adaptTeamDefense(state.away, state.home, false);
      adaptTeamDefense(state.home, state.away, !autoSubHome);
    }

    // Recupero stamina tra i quarti
    for (const p of [...state.home.players, ...state.away.players]) {
      if (!p.fouledOut) {
        p.stamina = clamp(p.stamina + 8, 0, 100);
      }
    }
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
  while (!state.finished && safety < 500) {
    simulateNextPossession(state, homeTeam, awayTeam, true);
    safety += 1;
  }
  return state;
}
