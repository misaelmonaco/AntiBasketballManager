import { useGameStore } from '../../store/gameStore';
import {
  fail,
  findAction,
  McpAction,
  McpActionResult,
  McpCommandResult,
  McpContext,
} from './mcpContext';

/** Azione su un giocatore che deve trovarsi in prima squadra. */
function onFirstTeamPlayer(apply: (ctx: McpContext, playerId: string) => void): McpAction {
  return (ctx): McpActionResult => {
    const playerId = ctx.args.playerId ? String(ctx.args.playerId) : '';
    if (!playerId || !ctx.userTeam.roster.some((p) => p.id === playerId)) {
      return fail('Giocatore non trovato in Prima Squadra.');
    }
    apply(ctx, playerId);
  };
}

/** Azione che chiude il contratto di un giocatore e risponde con il messaggio del gioco. */
function onContractExit(
  apply: (ctx: McpContext, playerId: string) => { ok: boolean; message: string }
): McpAction {
  return (ctx): McpActionResult => {
    const playerId = ctx.args.playerId ? String(ctx.args.playerId) : '';
    if (!playerId) return fail('Specifica playerId.');
    const res = apply(ctx, playerId);
    return res.ok ? { ok: true, data: { message: res.message } } : fail(res.message);
  };
}

function promoteYouth({ state, userTeam, args }: McpContext): McpActionResult {
  const playerId = args.playerId ? String(args.playerId) : '';
  if (!playerId || !(userTeam.youthRoster ?? []).some((p) => p.id === playerId)) {
    return fail('Giocatore U19 non trovato nelle giovanili del club.');
  }
  state.promoteYouthPlayer(playerId);
}

const ROSTER_ACTIONS: Record<string, McpAction> = {
  promote_youth: promoteYouth,
  demote_to_youth: onFirstTeamPlayer(({ state }, id) => state.demoteToYouthRoster(id)),
  call_up_youth_ita: ({ state }) => state.callUpYouthItalianPlayer(),
  cut_player: onContractExit(({ state }, id) => state.cutPlayer(id)),
  toggle_transfer_list: onFirstTeamPlayer(({ state }, id) => state.togglePlayerTransferList(id)),
  toggle_loan_list: onFirstTeamPlayer(({ state }, id) => state.togglePlayerLoanList(id)),
  exercise_exit_clause: onContractExit(({ state }, id) => state.exerciseSixMonthExitClause(id)),
};

/** Promozioni dal vivaio, liste di mercato e uscite dalla rosa. */
export function manageRosterAndYouth(ctx: McpContext): McpCommandResult {
  const action = String(ctx.args.action || '');
  const run = findAction(ROSTER_ACTIONS, action);
  if (!run) return fail(`Azione manage_roster_and_youth non valida: ${action}`);
  const answer = run(ctx);
  if (answer) return answer;

  const freshTeam = useGameStore.getState().getUserTeam() ?? ctx.userTeam;
  return {
    ok: true,
    data: {
      firstTeamCount: freshTeam.roster.length,
      youthCount: (freshTeam.youthRoster ?? []).length,
      toast: useGameStore.getState().toast,
    },
  };
}
