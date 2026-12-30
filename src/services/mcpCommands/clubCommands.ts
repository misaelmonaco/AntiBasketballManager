import { useGameStore } from '../../store/gameStore';
import { TicketPricingStrategy } from '../../types';
import { fail, findAction, McpCommand, McpCommandResult, McpContext } from './mcpContext';

function updateTickets({ state, args }: McpContext): McpCommandResult {
  const price = Number(args.ticketPrice || 0);
  if (price <= 0) return fail('Specifica ticketPrice > 0.');
  state.updateTicketPricing(price, (args.pricingStrategy as TicketPricingStrategy) ?? 'equilibrata');
  return { ok: true, data: { toast: useGameStore.getState().toast } };
}

const IDENTITY_FIELDS = [
  'name',
  'shortName',
  'city',
  'arena',
  'primaryColor',
  'secondaryColor',
] as const;
type ClubIdentity = Record<(typeof IDENTITY_FIELDS)[number], string>;

function updateIdentity({ state, userTeam, args }: McpContext): McpCommandResult {
  const patch: Partial<ClubIdentity> = {};
  for (const field of IDENTITY_FIELDS) {
    const value = args[field];
    if (typeof value === 'string') patch[field] = value;
  }
  if (Object.keys(patch).length === 0) {
    return fail('Specifica almeno un campo identità da aggiornare.');
  }
  state.updateClubIdentity(patch);
  const updated = useGameStore.getState().getUserTeam() ?? userTeam;
  return {
    ok: true,
    data: Object.fromEntries(IDENTITY_FIELDS.map((field) => [field, updated[field]])),
  };
}

function scheduleFriendly({ state, args }: McpContext): McpCommandResult {
  const opponentTeamId = String(args.opponentTeamId || '');
  const date = String(args.date || '');
  if (!opponentTeamId || !date) {
    return fail('Specifica opponentTeamId e date (YYYY-MM-DD).');
  }
  const res = state.scheduleFriendlyMatch(opponentTeamId, date, args.isHome !== false);
  return {
    ok: res.ok,
    data: res.ok ? { message: res.message } : undefined,
    error: res.ok ? undefined : res.message,
  };
}

function cancelFriendly({ state, args }: McpContext): McpCommandResult {
  const friendlyId = String(args.friendlyId || '');
  if (!friendlyId) return fail('Specifica friendlyId.');
  state.cancelFriendlyMatch(friendlyId);
  return { ok: true, data: { cancelledFriendlyId: friendlyId } };
}

function startSeason({ state }: McpContext): McpCommandResult {
  const res = state.startRegularSeasonFromOffseason();
  if (!res.ok) return { ok: false, error: res.error };
  const after = useGameStore.getState().career;
  return {
    ok: true,
    data: {
      phase: after?.phase,
      currentDate: after?.currentDate,
      currentRound: after?.currentRound,
    },
  };
}

async function saveCareer({ state, career }: McpContext): Promise<McpCommandResult> {
  if (!(await state.saveCurrentCareer())) {
    return { ok: false, error: 'Salvataggio non riuscito.' };
  }
  const saved = useGameStore.getState().career;
  return {
    ok: true,
    data: {
      slotId: saved?.slotId ?? career.slotId,
      slotName: saved?.slotName ?? career.slotName,
      savedAt: saved?.savedAt ?? new Date().toISOString(),
    },
  };
}

const CLUB_ACTIONS: Record<string, McpCommand> = {
  update_tickets: updateTickets,
  update_identity: updateIdentity,
  schedule_friendly: scheduleFriendly,
  cancel_friendly: cancelFriendly,
  start_season: startSeason,
  save_career: saveCareer,
};

/** Biglietti, identità del club, amichevoli, avvio stagione e salvataggio. */
export const manageClubAndSave: McpCommand = (ctx) => {
  const action = String(ctx.args.action || '');
  const run = findAction(CLUB_ACTIONS, action);
  return run ? run(ctx) : fail(`Azione manage_club_and_save non valida: ${action}`);
};
