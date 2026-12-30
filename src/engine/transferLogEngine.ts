import { CareerSave, Player, Team, TransferKind, TransferRecord } from '../types';
import { getPlayerBuyoutClause } from './scoutingEngine';

/**
 * Registro dei movimenti di mercato. Acquisti, firme, prestiti e tagli passano da punti diversi
 * del gioco: qui si confrontano le rose prima e dopo, così nessun movimento sfugge.
 */

type LoggedCareer = Pick<
  CareerSave,
  'teams' | 'freeAgents' | 'seasonYear' | 'currentDate' | 'transferLog'
>;

interface TransferContext {
  /** Clausole pagate nel mercato estivo: chi cambia club senza comparire qui arriva a parametro zero */
  summerBuyouts?: ReadonlyMap<string, number>;
  retiredIds?: ReadonlySet<string>;
}

interface Placement {
  team: Team;
  player: Player;
}

function placements(teams: Team[]): Map<string, Placement> {
  const byPlayer = new Map<string, Placement>();
  for (const team of teams) for (const player of team.roster) byPlayer.set(player.id, { team, player });
  return byPlayer;
}

/** Prezzo pagato: dal registro contabile quando c'è (club dell'utente), altrimenti la clausola. */
function getFee(player: Player, buyer: Team, before: Team | undefined): number {
  const known = new Set((before?.financialLedger ?? []).map((e) => e.id));
  const entry = (buyer.financialLedger ?? []).find(
    (e) => !known.has(e.id) && e.category === 'buyout_out' && e.label.includes(player.lastName)
  );
  return entry ? Math.abs(entry.amount) : getPlayerBuyoutClause(player);
}

export function detectTransfers(
  prev: LoggedCareer,
  next: LoggedCareer,
  context: TransferContext = {}
): TransferRecord[] {
  const { summerBuyouts, retiredIds } = context;
  const teamBefore = new Map(prev.teams.map((t) => [t.id, t]));
  const changed = next.teams.filter((t) => teamBefore.get(t.id)?.roster !== t.roster);
  if (changed.length === 0) return [];

  const changedIds = new Set(changed.map((t) => t.id));
  const before = placements(prev.teams.filter((t) => changedIds.has(t.id)));
  const after = placements(changed);
  const youthIds = new Set(prev.teams.flatMap((t) => (t.youthRoster ?? []).map((p) => p.id)));
  const records: TransferRecord[] = [];

  const add = (
    kind: TransferKind,
    player: Player,
    fromTeamId: string | undefined,
    toTeamId: string | undefined,
    fee?: number
  ) =>
    records.push({
      playerId: player.id,
      name: `${player.firstName} ${player.lastName}`,
      nationality: player.nationality,
      position: player.primaryPosition,
      age: player.age,
      overall: player.overall,
      kind,
      ...(fromTeamId && { fromTeamId }),
      ...(toTeamId && { toTeamId }),
      ...(fee && { fee }),
      seasonYear: next.seasonYear,
      ...(next.currentDate && { date: next.currentDate }),
    });

  for (const [id, { team, player }] of after) {
    const old = before.get(id);
    if (!old) {
      if (!youthIds.has(id)) add('free', player, undefined, team.id);
      continue;
    }
    const wasLoaned = old.player.loanedFromTeamId;
    if (old.team.id === team.id) {
      // Riscatto: resta nello stesso club ma non è più in prestito
      if (wasLoaned && !player.loanedFromTeamId) {
        add('buyout', player, wasLoaned, team.id, getFee(old.player, team, old.team));
      }
      continue;
    }
    if (wasLoaned === team.id) add('loan_return', player, old.team.id, team.id);
    else if (player.loanedFromTeamId && player.loanedFromTeamId !== wasLoaned) {
      add('loan', player, old.team.id, team.id);
    } else if (summerBuyouts) {
      const fee = summerBuyouts.get(id);
      add(fee ? 'buyout' : 'free', player, wasLoaned ?? old.team.id, team.id, fee);
    } else {
      add('buyout', player, old.team.id, team.id, getFee(old.player, team, teamBefore.get(team.id)));
    }
  }

  for (const [id, { team, player }] of before) {
    if (after.has(id) || retiredIds?.has(id)) continue;
    add('released', player, player.loanedFromTeamId ?? team.id, undefined);
  }

  return summerBuyouts ? records : markSwaps(records);
}

/** Due club che si passano giocatori nello stesso momento hanno fatto uno scambio, non due acquisti. */
function markSwaps(records: TransferRecord[]): TransferRecord[] {
  const routes = new Set(
    records.filter((r) => r.kind === 'buyout').map((r) => `${r.fromTeamId}>${r.toTeamId}`)
  );
  return records.map((r) =>
    r.kind === 'buyout' && routes.has(`${r.toTeamId}>${r.fromTeamId}`)
      ? { ...r, kind: 'swap', fee: undefined }
      : r
  );
}

/** Aggiunge i nuovi movimenti in testa; restano la stagione in corso e la precedente. */
export function recordTransfers<T extends LoggedCareer>(
  prev: LoggedCareer,
  next: T,
  context?: TransferContext
): T {
  const fresh = detectTransfers(prev, next, context);
  if (fresh.length === 0) return next;
  const kept = (next.transferLog ?? []).filter((r) => r.seasonYear >= next.seasonYear - 1);
  return { ...next, transferLog: [...fresh, ...kept] };
}

/**
 * Salvataggi precedenti al registro: i trasferimenti già avvenuti si ricavano dalle tappe
 * stagionali dei giocatori. Data, prezzo e chi è stato firmato senza aver giocato non si sanno.
 */
export function rebuildTransferLog(teams: Team[], freeAgents: Player[], seasonYear: number): TransferRecord[] {
  const records: TransferRecord[] = [];
  const rebuild = (player: Player, currentTeamId: string | undefined) => {
    const stops = (player.seasonStints ?? []).map((s) => s.teamId);
    stops.forEach((fromTeamId, i) => {
      const toTeamId = stops[i + 1] ?? currentTeamId;
      if (fromTeamId === toTeamId) return;
      records.push({
        playerId: player.id,
        name: `${player.firstName} ${player.lastName}`,
        nationality: player.nationality,
        position: player.primaryPosition,
        age: player.age,
        overall: player.overall,
        kind: !toTeamId ? 'released' : player.loanedFromTeamId === fromTeamId ? 'loan' : 'transfer',
        fromTeamId,
        ...(toTeamId && { toTeamId }),
        seasonYear,
      });
    });
  };
  for (const team of teams) for (const p of team.roster) rebuild(p, team.id);
  for (const p of freeAgents) rebuild(p, undefined);
  return records;
}
