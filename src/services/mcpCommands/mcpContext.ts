import { GameStore } from '../../store/storeTypes';
import { CareerSave, ContractRole, LeagueId, Team } from '../../types';

export interface McpCommandResult {
  ok: boolean;
  data?: unknown;
  error?: string;
}

/** Quello che ogni comando MCP riceve: stato del gioco all'arrivo della richiesta e parametri. */
export interface McpContext {
  state: GameStore;
  career: CareerSave;
  userTeam: Team;
  leagueId: LeagueId;
  args: Record<string, unknown>;
}

export type McpCommand = (ctx: McpContext) => McpCommandResult | Promise<McpCommandResult>;

/** Azione di un comando: può rispondere subito oppure lasciare al comando la risposta comune. */
export type McpActionResult = McpCommandResult | void;
export type McpAction = (ctx: McpContext) => McpActionResult;

export function fail(error: string): McpCommandResult {
  return { ok: false, error };
}

/** Risposta di un'azione di gioco che può essere accettata o rifiutata con un motivo. */
export function fromOutcome(
  success: boolean,
  outcome: { message?: string }
): McpCommandResult {
  return {
    ok: success,
    data: success ? outcome : undefined,
    error: success ? undefined : outcome.message,
  };
}

/** Cerca un'azione per nome senza confondersi con le proprietà ereditate dagli oggetti. */
export function findAction<T>(table: Record<string, T>, name: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, name) ? table[name] : undefined;
}

/** Numero di righe richiesto, arrotondato e tenuto fra 1 e il massimo. */
export function readLimit(value: unknown, fallback: number, max: number): number {
  return Math.max(1, Math.min(max, typeof value === 'number' ? Math.round(value) : fallback));
}

/** Condizioni contrattuali comuni a ingaggi, rinnovi e buyout. */
export function readContractTerms(args: Record<string, unknown>) {
  const yearsRaw = Number(args.contractYears || 1);
  const contractYears: 1 | 2 | 3 = yearsRaw === 3 ? 3 : yearsRaw === 2 ? 2 : 1;
  return {
    playerId: String(args.playerId || ''),
    offeredSalary: Number(args.offeredSalary || 0),
    contractYears,
    promisedRole: args.promisedRole as ContractRole,
    signingBonus: Number(args.signingBonus || 0),
    sixMonthExitClause: Boolean(args.sixMonthExitClause),
  };
}
