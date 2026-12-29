import { isPlayerLocalForLeague, validateRoster6Plus6 } from '../../engine/ratings';
import { useGameStore } from '../../store/gameStore';
import {
  DefenseType,
  DefensiveIntensity,
  LbaRosterFormat,
  LeagueId,
  OffensiveFocus,
  PaceType,
  PickAndRollCoverage,
  Player,
  Position,
  ReboundPolicy,
  Team,
} from '../../types';
import {
  fail,
  findAction,
  McpAction,
  McpActionResult,
  McpCommandResult,
  McpContext,
} from './mcpContext';

function summarizeRotations(team: Team, leagueId: LeagueId) {
  const validation = validateRoster6Plus6(
    team.roster,
    leagueId,
    team.lbaRosterFormat ?? '6+6'
  );
  const toRow = (p: Player) => ({
    id: p.id,
    name: `${p.firstName} ${p.lastName}`,
    position: p.primaryPosition,
    secondaryPosition: p.secondaryPosition ?? null,
    starterSlot: p.starterSlot ?? null,
    benchOrder: p.benchOrder ?? null,
    overall: p.overall,
    isLocal: isPlayerLocalForLeague(p, leagueId),
    targetMinutes: p.targetMinutes ?? 0,
    rotationLocked: Boolean(p.rotationLocked),
    injuryWeeks: p.injuryWeeks,
  });
  const starters = team.roster.filter((p) => p.rosterSlot === 'starter').map(toRow);
  const bench = team.roster
    .filter((p) => p.rosterSlot === 'bench')
    .sort((a, b) => (a.benchOrder ?? 99) - (b.benchOrder ?? 99))
    .map(toRow);
  const reserves = team.roster.filter((p) => p.rosterSlot === 'reserve').map(toRow);
  const totalTargetMinutes = team.roster
    .filter((p) => p.rosterSlot !== 'reserve')
    .reduce((sum, p) => sum + (p.targetMinutes ?? 0), 0);
  const presets = ([0, 1, 2] as const).map((idx) => {
    const preset = team.rotationPresets?.[idx];
    return preset
      ? { slotIndex: idx, name: preset.name, savedAt: preset.savedAt }
      : { slotIndex: idx, name: null, savedAt: null };
  });

  return {
    lbaRosterFormat: team.lbaRosterFormat ?? '6+6',
    compliance: {
      valid: validation.valid,
      errors: validation.errors,
      activeCount: validation.activeCount,
      itaCount: validation.itaCount,
      foreignCount: validation.foreignCount,
    },
    totalTargetMinutes,
    starters,
    bench,
    reserves,
    rotationPresets: presets,
  };
}

/** Tattiche di squadra e rotazioni salvate. */
export function setTactics({ state, args }: McpContext): McpCommandResult {
  const patch: Partial<Team['tactics']> = {};
  if (args.pace) patch.pace = args.pace as PaceType;
  if (args.offensiveFocus) patch.offensiveFocus = args.offensiveFocus as OffensiveFocus;
  if (args.defense) patch.defense = args.defense as DefenseType;
  if (args.defensiveIntensity) {
    patch.defensiveIntensity = args.defensiveIntensity as DefensiveIntensity;
  }
  if (args.pnrCoverage) patch.pnrCoverage = args.pnrCoverage as PickAndRollCoverage;
  if (args.reboundPolicy) patch.reboundPolicy = args.reboundPolicy as ReboundPolicy;

  if (Object.keys(patch).length > 0) {
    state.updateTactics(patch);
  }
  if (
    args.rotationPresetSlot === 0 ||
    args.rotationPresetSlot === 1 ||
    args.rotationPresetSlot === 2
  ) {
    state.loadRotationPreset(args.rotationPresetSlot);
  }
  if (args.autoBalanceMinutes === true) {
    state.autoBalanceMinutes();
  }

  const updated = useGameStore.getState().getUserTeam();
  return {
    ok: true,
    data: {
      tactics: updated?.tactics,
      message: 'Tattiche / rotazioni aggiornate con successo.',
    },
  };
}

const inFirstTeam = (userTeam: Team, playerId: string) =>
  userTeam.roster.some((p) => p.id === playerId);

const readPlayerId = (args: McpContext['args']) => (args.playerId ? String(args.playerId) : '');

function setStarter({ state, userTeam, args }: McpContext): McpActionResult {
  const playerId = readPlayerId(args);
  const pos = args.position as Position;
  if (!playerId || !['PG', 'SG', 'SF', 'PF', 'C'].includes(pos)) {
    return fail('Specifica playerId e position (PG|SG|SF|PF|C).');
  }
  if (!inFirstTeam(userTeam, playerId)) return fail('Giocatore non trovato in Prima Squadra.');
  state.assignPlayerToStarterSlot(playerId, pos);
}

function setMinutes({ state, userTeam, args }: McpContext): McpActionResult {
  const playerId = readPlayerId(args);
  const rawMinutes = Number(args.minutes);
  if (!playerId || !Number.isFinite(rawMinutes)) {
    return fail('Specifica playerId e minutes (0..40).');
  }
  if (!inFirstTeam(userTeam, playerId)) return fail('Giocatore non trovato in Prima Squadra.');
  state.updatePlayerTargetMinutes(playerId, Math.max(0, Math.min(40, Math.round(rawMinutes))));
}

function toggleMatchday({ state, args }: McpContext): McpActionResult {
  const playerId = readPlayerId(args);
  if (!playerId) return fail('Specifica playerId.');
  const res = state.togglePlayerMatchdaySquad(playerId);
  if (!res.ok) return fail(res.message ?? 'Impossibile aggiornare il referto.');
}

function swapPlayers({ state, args }: McpContext): McpActionResult {
  const playerId = readPlayerId(args);
  const otherId = args.otherPlayerId ? String(args.otherPlayerId) : '';
  if (!playerId || !otherId) return fail('Specifica playerId e otherPlayerId.');
  state.swapRotationPlayers(playerId, otherId);
}

/** Azione su una delle tre rotazioni salvate, dopo aver controllato lo slot. */
function onPresetSlot(apply: (ctx: McpContext, slotIndex: 0 | 1 | 2) => void): McpAction {
  return (ctx): McpActionResult => {
    const slotIndex = Number(ctx.args.slotIndex);
    if (slotIndex !== 0 && slotIndex !== 1 && slotIndex !== 2) {
      return fail('slotIndex deve essere 0, 1 oppure 2.');
    }
    apply(ctx, slotIndex);
  };
}

function setLbaFormat({ state, args }: McpContext): McpActionResult {
  const lbaFormat = args.lbaFormat as LbaRosterFormat;
  if (lbaFormat !== '6+6' && lbaFormat !== '5+5') {
    return fail("lbaFormat deve essere '6+6' o '5+5'.");
  }
  state.setUserLbaRosterFormat(lbaFormat);
}

const ROTATION_ACTIONS: Record<string, McpAction> = {
  get: () => undefined,
  set_starter: setStarter,
  set_minutes: setMinutes,
  toggle_matchday: toggleMatchday,
  swap: swapPlayers,
  auto_balance: ({ state }) => state.autoBalanceMinutes(),
  auto_injuries: ({ state }) => state.autoAdjustForInjuries(),
  save_preset: onPresetSlot(({ state, args }, slotIndex) => {
    const name = typeof args.presetName === 'string' ? args.presetName.trim() : undefined;
    state.saveRotationPreset(slotIndex, name);
  }),
  load_preset: onPresetSlot(({ state }, slotIndex) => state.loadRotationPreset(slotIndex)),
  delete_preset: onPresetSlot(({ state }, slotIndex) => state.deleteRotationPreset(slotIndex)),
  set_lba_format: setLbaFormat,
};

/** Quintetto, minuti, referto e rotazioni salvate. */
export function manageRotations(ctx: McpContext): McpCommandResult {
  const action = String(ctx.args.action || 'get');
  const run = findAction(ROTATION_ACTIONS, action);
  if (!run) return fail(`Azione manage_rotations non valida: ${action}`);
  const failure = run(ctx);
  if (failure) return failure;

  const freshTeam = useGameStore.getState().getUserTeam() ?? ctx.userTeam;
  return {
    ok: true,
    data: {
      ...summarizeRotations(freshTeam, freshTeam.leagueId ?? ctx.leagueId),
      toast: useGameStore.getState().toast,
    },
  };
}
