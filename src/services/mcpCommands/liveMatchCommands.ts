import { TimeoutTacticalPlan } from '../../engine/matchSimulator';
import { useGameStore } from '../../store/gameStore';
import {
  DefenseType,
  DefensiveIntensity,
  MatchState,
  MatchTeamState,
  OffensiveAggression,
  OffensiveFocus,
  OpponentDefensiveFocus,
  PaceType,
  PickAndRollCoverage,
  ReboundPolicy,
  Team,
} from '../../types';
import { formatBoxScoreFromLiveMatch } from './boxScores';
import {
  fail,
  findAction,
  McpAction,
  McpActionResult,
  McpCommandResult,
  McpContext,
} from './mcpContext';

function summarizeMatchTeam(side: MatchTeamState) {
  const mapPlayer = (p: MatchTeamState['players'][number]) => ({
    playerId: p.playerId,
    name: p.name,
    position: p.position,
    points: p.points,
    rebounds: p.rebounds,
    assists: p.assists,
    fouls: p.fouls,
    fouledOut: p.fouledOut,
    stamina: Math.round(p.stamina),
    minutes: Number((p.secondsPlayed / 60).toFixed(1)),
  });
  return {
    teamId: side.teamId,
    name: side.name,
    shortName: side.shortName,
    score: side.score,
    quarterScores: side.quarterScores,
    teamFoulsThisQuarter: side.teamFoulsThisQuarter,
    timeoutsRemaining: side.timeoutsRemaining,
    tactics: {
      pace: side.tactics.pace,
      offensiveFocus: side.tactics.offensiveFocus,
      defense: side.tactics.defense,
      offensiveAggression: side.tactics.offensiveAggression ?? 'Normale',
      pnrCoverage: side.tactics.pnrCoverage ?? 'Hedge & Recover',
      defensiveIntensity: side.tactics.defensiveIntensity ?? 'Standard',
    },
    onCourt: side.players.filter((p) => p.onCourt).map(mapPlayer),
    bench: side.players.filter((p) => !p.onCourt).map(mapPlayer),
  };
}

function summarizeLiveMatch(match: MatchState | null, userTeamId: string) {
  if (!match) return null;
  const userSide =
    match.home.teamId === userTeamId
      ? 'home'
      : match.away.teamId === userTeamId
        ? 'away'
        : null;
  return {
    gameId: match.gameId,
    round: match.round,
    isPlayoff: match.isPlayoff,
    isFriendly: Boolean(match.isFriendly),
    euroCupId: match.euroCupId ?? null,
    nationalCupId: match.nationalCupId ?? null,
    nationalCupName: match.nationalCupName ?? null,
    nationalCupStage: match.nationalCupStage ?? null,
    quarter: match.quarter,
    clockRemaining: match.clockRemaining,
    possession: match.possession,
    finished: match.finished,
    userSide,
    home: summarizeMatchTeam(match.home),
    away: summarizeMatchTeam(match.away),
    recentPlayByPlay: match.playByPlay.slice(0, 10).map((e) => ({
      quarter: e.quarter,
      clock: e.clockRemaining,
      type: e.type,
      text: e.text,
      score: `${e.homeScore}-${e.awayScore}`,
    })),
  };
}

function liveMatchAnswer(userTeam: Team): McpCommandResult {
  const match = summarizeLiveMatch(useGameStore.getState().liveMatch, userTeam.id);
  return { ok: true, data: { active: Boolean(match), match } };
}

function startMatch({ state, userTeam }: McpContext): McpCommandResult {
  if (state.liveMatch) return fail('Una partita live è già aperta.');
  const res = state.startUserMatch();
  if (!res.ok) return fail(res.error ?? 'Impossibile avviare la partita.');
  return liveMatchAnswer(userTeam);
}

function startFriendly({ state, userTeam, args }: McpContext): McpCommandResult {
  const friendlyId = String(args.friendlyId || '');
  if (!friendlyId) return fail('Specifica friendlyId.');
  const res = state.startFriendlyMatch(friendlyId);
  if (!res.ok) return fail(res.error ?? 'Impossibile avviare amichevole.');
  return liveMatchAnswer(userTeam);
}

/** Registra la partita finita e fa avanzare la carriera. */
function completeAndAdvance({ state }: McpContext, match: MatchState): McpCommandResult {
  if (!match.finished) {
    return fail('La partita non è ancora terminata. Simula fino alla fine prima di confermare.');
  }
  const completedMatch = `${match.home.shortName} ${match.home.score} - ${match.away.score} ${match.away.shortName}`;
  const boxScore = formatBoxScoreFromLiveMatch(match, false);
  state.completeLiveMatchAndAdvance();
  const after = useGameStore.getState();
  return {
    ok: true,
    data: {
      gameId: match.gameId,
      completedMatch,
      boxScore,
      currentDate: after.career?.currentDate ?? null,
      phase: after.career?.phase ?? null,
      currentRound: after.career?.currentRound ?? null,
      toast: after.toast,
    },
  };
}

/** Piano del timeout: le voci non indicate restano quelle già in uso. */
function readTimeoutPlan(raw: Record<string, unknown>, side: MatchTeamState): TimeoutTacticalPlan {
  const { tactics } = side;
  const pickPlayer = (key: string, current: string | null | undefined) =>
    raw[key] !== undefined ? (raw[key] as string | null) : (current ?? null);
  return {
    pace: (raw.pace as PaceType) ?? tactics.pace,
    offensiveFocus: (raw.offensiveFocus as OffensiveFocus) ?? tactics.offensiveFocus,
    defense: (raw.defense as DefenseType) ?? tactics.defense,
    offensiveAggression:
      (raw.offensiveAggression as OffensiveAggression) ?? tactics.offensiveAggression ?? 'Normale',
    reboundPolicy: (raw.reboundPolicy as ReboundPolicy) ?? tactics.reboundPolicy,
    pnrCoverage: (raw.pnrCoverage as PickAndRollCoverage) ?? tactics.pnrCoverage,
    defensiveIntensity: (raw.defensiveIntensity as DefensiveIntensity) ?? tactics.defensiveIntensity,
    opponentFocus: (raw.opponentFocus as OpponentDefensiveFocus) ?? tactics.opponentFocus,
    goToPlayerId: pickPlayer('goToPlayerId', side.goToPlayerId),
    secondaryOptionPlayerId: pickPlayer('secondaryOptionPlayerId', side.secondaryOptionPlayerId),
    defensiveFocusPlayerId: pickPlayer('defensiveFocusPlayerId', side.defensiveFocusPlayerId),
    defensiveMatchups: side.defensiveMatchups ?? {},
    opponentPlayerRules: side.opponentPlayerRules,
    nextAtoPlayId: side.nextAtoPlayId ?? null,
  };
}

function callTimeout({ state, userTeam, args }: McpContext): McpActionResult {
  state.userCallTimeout();
  if (!args.tactics || typeof args.tactics !== 'object') return;
  const match = useGameStore.getState().liveMatch;
  if (!match) return;
  const side = match.home.teamId === userTeam.id ? match.home : match.away;
  const plan = readTimeoutPlan(args.tactics as Record<string, unknown>, side);
  useGameStore.getState().userApplyTimeoutTactics(plan);
}

function substitute({ state, args }: McpContext): McpActionResult {
  const outPlayerId = String(args.outPlayerId || '');
  const inPlayerId = String(args.inPlayerId || '');
  if (!outPlayerId || !inPlayerId) return fail('Specifica outPlayerId e inPlayerId.');
  state.userSubstitute(outPlayerId, inPlayerId);
}

/** Azioni possibili solo con una partita in corso. */
const IN_GAME_ACTIONS: Record<string, McpAction> = {
  step_possession: ({ state }) => state.stepLiveMatch(),
  simulate_quarter: ({ state }) => state.simulateNextQuarter(),
  simulate_to_end: ({ state }) => state.simulateLiveMatchToEnd(),
  timeout: callTimeout,
  substitute,
};

/** Avvio, gestione e chiusura della partita live. */
export function controlLiveMatch(ctx: McpContext): McpCommandResult {
  const { state, userTeam, args } = ctx;
  const action = String(args.action || 'status');
  if (typeof args.autoSub === 'boolean') state.setAutoSubUser(args.autoSub);

  if (action === 'status') return liveMatchAnswer(userTeam);
  if (action === 'start') return startMatch(ctx);
  if (action === 'start_friendly') return startFriendly(ctx);

  const activeMatch = useGameStore.getState().liveMatch;
  if (!activeMatch) return fail("Nessuna partita live aperta. Usa action: 'start' prima.");
  if (action === 'complete_and_advance') return completeAndAdvance(ctx, activeMatch);
  if (activeMatch.finished) {
    return fail("La partita è già terminata: usa action: 'complete_and_advance' per registrarla.");
  }

  const run = findAction(IN_GAME_ACTIONS, action);
  if (!run) return fail(`Azione control_live_match non valida: ${action}`);
  return run(ctx) ?? liveMatchAnswer(userTeam);
}
