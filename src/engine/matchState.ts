import {
  LineupStintStat,
  MatchState,
  MatchTeamState,
  OpponentPlayerRule,
  PlayByPlayEvent,
  Player,
  PlayerBoxScore,
  Team,
} from '../types';
import { clamp } from '../utils/math';
import { nextPbpId } from './matchCommandsEngine';
import { calculatePIR } from './ratings';

/** Falli personali FIBA che comportano l'uscita dal campo. */
export const MAX_PERSONAL_FOULS = 5;

const MOMENTUM_DECAY = 0.92;

function selectActivePlayers(team: Team): { active: Player[]; starterIds: Set<string> } {
  // Prendi i 12 a referto (5 starter + 7 bench), fallback se roster diverso
  const starters = team.roster
    .filter((p) => p.rosterSlot === 'starter' && p.injuryWeeks === 0)
    .slice(0, 5);
  const bench = team.roster
    .filter((p) => p.rosterSlot === 'bench' && p.injuryWeeks === 0)
    .slice(0, 7);
  let active = [...starters, ...bench];

  if (active.length < 10) {
    const others = team.roster.filter(
      (p) => p.injuryWeeks === 0 && !active.some((a) => a.id === p.id)
    );
    active = [...active, ...others].slice(0, 12);
  }

  const starterIds = new Set(starters.map((s) => s.id));
  for (const p of active) {
    if (starterIds.size >= 5) break;
    starterIds.add(p.id);
  }
  return { active, starterIds };
}

function createBoxScore(p: Player, idx: number, isStarter: boolean): PlayerBoxScore {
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
}

interface DefensivePlan {
  defensiveFocusPlayerId: string | null;
  defensiveMatchups: Record<string, string>;
  opponentPlayerRules: Record<string, OpponentPlayerRule>;
}

/** Usa il Piano Partita dell'allenatore oppure ne genera uno sulla stella avversaria. */
function buildDefensivePlan(team: Team, opponentTeam?: Team): DefensivePlan {
  const plan: DefensivePlan = {
    defensiveFocusPlayerId: null,
    defensiveMatchups: {},
    opponentPlayerRules: {},
  };
  if (!opponentTeam) return plan;

  const gamePlan = team.tactics.opponentGamePlan;
  if (gamePlan && gamePlan.opponentTeamId === opponentTeam.id) {
    for (const [oppPlayerId, inst] of Object.entries(gamePlan.playerInstructions ?? {})) {
      if (inst.defenderId) plan.defensiveMatchups[oppPlayerId] = inst.defenderId;
      if (inst.rule && inst.rule !== 'Standard') {
        plan.opponentPlayerRules[oppPlayerId] = inst.rule;
        if (
          !plan.defensiveFocusPlayerId &&
          (inst.rule === 'Nega Ricezione' || inst.rule === 'Raddoppia')
        ) {
          plan.defensiveFocusPlayerId = oppPlayerId;
        }
      }
    }
    return plan;
  }

  if (opponentTeam.roster.length === 0) return plan;

  // Piano Partita automatico relativo alla categoria: individua la stella offensiva avversaria
  const healthy = opponentTeam.roster.filter((p) => p.injuryWeeks === 0);
  const avgOvr =
    healthy.length > 0 ? healthy.reduce((s, p) => s + p.overall, 0) / healthy.length : 68;
  const starScore = (p: Player) =>
    p.overall * 1.4 +
    (p.attributes.threePoint + p.attributes.twoPoint + p.attributes.finishing) * 0.25;
  const star = [...healthy].sort((a, b) => starScore(b) - starScore(a))[0];
  if (star && (star.overall >= 76 || star.overall >= avgOvr + 4)) {
    plan.opponentPlayerRules[star.id] =
      star.overall >= 81 || star.overall >= avgOvr + 7 ? 'Raddoppia' : 'Nega Ricezione';
    plan.defensiveFocusPlayerId = star.id;
  }
  return plan;
}

function buildTeamState(team: Team, opponentTeam?: Team): MatchTeamState {
  const { active, starterIds } = selectActivePlayers(team);

  return {
    teamId: team.id,
    name: team.name,
    shortName: team.shortName,
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
    tactics: { ...team.tactics },
    ...(team.coachSkills ? { coachSkills: team.coachSkills } : {}),
    score: 0,
    quarterScores: [0, 0, 0, 0],
    teamFoulsThisQuarter: 0,
    timeoutsRemaining: 5,
    momentum: 0,
    goToPlayerId: team.tactics.goToPlayerId ?? null,
    secondaryOptionPlayerId: team.tactics.secondaryOptionPlayerId ?? null,
    ...buildDefensivePlan(team, opponentTeam),
    nextAtoPlayId: undefined,
    clutchSettings: {
      intentionalFoul: false,
      defendThree: false,
      useClock: false,
    },
    lineupStats: {},
    players: active.map((p, idx) => createBoxScore(p, idx, starterIds.has(p.id))),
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
  const firstTeam = firstPossession === 'home' ? home : away;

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
        teamId: firstTeam.teamId,
        type: 'period',
        text: `Palla a due! Primo possesso per ${firstTeam.name}.`,
        homeScore: 0,
        awayScore: 0,
      },
    ],
    visual: {
      possessionTeamId: firstTeam.teamId,
      attackSide: firstPossession,
      actionType: 'pass',
      ballX: 50,
      ballY: 50,
    },
  };
}

export function getPlayerMap(team: Team): Map<string, Player> {
  return new Map(team.roster.map((p) => [p.id, p]));
}

export function getOnCourtPlayers(team: MatchTeamState): PlayerBoxScore[] {
  return team.players.filter((p) => p.onCourt && !p.fouledOut);
}

export function addPoints(
  team: MatchTeamState,
  scorer: PlayerBoxScore,
  pts: number,
  quarter: number
): void {
  team.score += pts;
  const qIdx = Math.min(quarter - 1, team.quarterScores.length - 1);
  team.quarterScores[qIdx] += pts;
  scorer.points += pts;
}

export function updatePIRForTeam(team: MatchTeamState): void {
  for (const p of team.players) {
    p.pir = calculatePIR(p);
  }
}

/** Registra un fallo personale e di squadra, con eventuale uscita per 5 falli. */
export function registerFoul(team: MatchTeamState, player: PlayerBoxScore): void {
  player.fouls += 1;
  team.teamFoulsThisQuarter += 1;
  // Regolamento: servono almeno 2 giocatori in campo, quindi gli ultimi due non vengono espulsi
  const available = team.players.filter((p) => !p.fouledOut).length;
  if (player.fouls >= MAX_PERSONAL_FOULS && !player.fouledOut && available > 2) {
    player.fouledOut = true;
    player.onCourt = false;
  }
}

/** Inerzia a somma zero: chi segna sale, chi subisce scende, e i parziali vecchi svaniscono. */
export function shiftMomentum(gaining: MatchTeamState, losing: MatchTeamState, amount: number): void {
  gaining.momentum = clamp(gaining.momentum * MOMENTUM_DECAY + amount, -10, 10);
  losing.momentum = clamp(losing.momentum * MOMENTUM_DECAY - amount, -10, 10);
}

export function fouledOutSuffix(player: PlayerBoxScore): string {
  return player.fouledOut ? ` ${player.name} esce per 5 falli!` : '';
}

export function recordShotAttempt(params: {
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

export function recordLineupStint(
  teamState: MatchTeamState,
  onCourtPlayers: PlayerBoxScore[],
  elapsedSec: number,
  ptsFor: number,
  ptsAgainst: number
): void {
  if (onCourtPlayers.length !== 5) return;
  const sorted = [...onCourtPlayers].sort((a, b) => a.playerId.localeCompare(b.playerId));
  const key = sorted.map((p) => p.playerId).join('|');
  if (!teamState.lineupStats) teamState.lineupStats = {};
  const existing: LineupStintStat = teamState.lineupStats[key] ?? {
    lineupKey: key,
    playerIds: sorted.map((p) => p.playerId),
    playerNames: sorted.map((p) => p.name),
    secondsPlayed: 0,
    possessions: 0,
    pointsFor: 0,
    pointsAgainst: 0,
  };
  teamState.lineupStats[key] = {
    ...existing,
    secondsPlayed: existing.secondsPlayed + Math.max(0, elapsedSec),
    possessions: existing.possessions + 1,
    pointsFor: existing.pointsFor + ptsFor,
    pointsAgainst: existing.pointsAgainst + ptsAgainst,
  };
}

export function addPlayByPlay(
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
): void {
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
  if (state.playByPlay.length > 900) {
    state.playByPlay.length = 900;
  }
}
