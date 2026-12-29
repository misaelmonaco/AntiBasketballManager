import { useGameStore } from '../store/gameStore';
import { MCP_COMMANDS } from './mcpCommands';
import { fail, findAction, McpCommandResult } from './mcpCommands/mcpContext';

export type { McpCommandResult } from './mcpCommands/mcpContext';

/**
 * Esegue un comando MCP sullo stato vivo di Zustand (`useGameStore`) restituendo
 * viste compatte e strutturate pensate per la context window di un LLM.
 * I comandi stanno in `mcpCommands/`, uno per funzione.
 */
export async function executeMcpCommand(
  tool: string,
  args: Record<string, unknown> = {}
): Promise<McpCommandResult> {
  const state = useGameStore.getState();
  const { career } = state;
  if (!career) {
    return fail('Nessuna carriera caricata nel gioco. Carica o crea una carriera prima di usare MCP.');
  }

  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  if (!userTeam) {
    return fail('Club utente non trovato nella carriera corrente (modalità osservatore attiva?).');
  }

  const command = findAction(MCP_COMMANDS, tool);
  if (!command) return fail(`Tool MCP non supportato: ${tool}`);
  return command({ state, career, userTeam, leagueId: userTeam.leagueId ?? 'ITA_LBA', args });
}
