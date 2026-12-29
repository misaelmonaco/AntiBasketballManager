import { fail, fromOutcome, McpCommandResult, McpContext, readContractTerms } from './mcpContext';
import { summarizePlayer } from './playerSummaries';

/** Offerte ricevute e trattative aperte. */
export function getPendingOffers({ career }: McpContext): McpCommandResult {
  return {
    ok: true,
    data: {
      incomingClubOffers: career.incomingOffers,
      pendingFreeAgentOffers: career.pendingFreeAgentOffers ?? [],
      recentFreeAgentOutcomes: (career.recentFreeAgentOutcomes ?? []).slice(0, 8),
    },
  };
}

/** Offerta a uno svincolato. */
export function negotiateFreeAgent({ state, args }: McpContext): McpCommandResult {
  const {
    playerId,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause,
  } = readContractTerms(args);

  if (!playerId || offeredSalary <= 0 || !promisedRole) {
    return fail('Parametri mancanti: servono playerId, offeredSalary (>0), contractYears e promisedRole.');
  }

  const res = state.negotiateFreeAgent(
    playerId,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause
  );
  return fromOutcome(res.accepted, res);
}

/** Ritira un'offerta a uno svincolato. */
export function withdrawFreeAgentOffer({ state, args }: McpContext): McpCommandResult {
  const playerId = String(args.playerId || '');
  if (!playerId) {
    return fail('playerId obbligatorio.');
  }
  state.withdrawFreeAgentOffer(playerId);
  return {
    ok: true,
    data: { withdrawnPlayerId: playerId },
  };
}

/** Risposta a un'offerta di un altro club. */
export function respondIncomingOffer({ state, args }: McpContext): McpCommandResult {
  const offerId = String(args.offerId || '');
  const action = String(args.action || '');
  if (!offerId || !['accept', 'reject', 'counter'].includes(action)) {
    return fail('Parametri non validi (offerId e action: accept|reject|counter).');
  }
  if (action === 'counter') {
    const amount = Number(args.counterAmount || 0);
    if (amount <= 0) {
      return fail('Specifica counterAmount > 0 per rilanciare.');
    }
    const res = state.counterIncomingOffer(offerId, amount);
    return {
      ok: res.status !== 'error',
      data: res.status !== 'error' ? res : undefined,
      error: res.status === 'error' ? res.message : undefined,
    };
  }
  state.respondToIncomingOffer(offerId, action === 'accept');
  return {
    ok: true,
    data: { offerId, action },
  };
}

/** Rinnovo di un giocatore del club. */
export function renewPlayerContract({ state, args }: McpContext): McpCommandResult {
  const {
    playerId,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause,
  } = readContractTerms(args);

  if (!playerId || offeredSalary <= 0 || !promisedRole) {
    return fail('Parametri mancanti: servono playerId, offeredSalary (>0), contractYears e promisedRole.');
  }
  const res = state.renewPlayerContract(
    playerId,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause
  );
  return fromOutcome(res.accepted, res);
}

/** Acquisto pagando la clausola. */
export function buyoutRivalPlayer({ state, args }: McpContext): McpCommandResult {
  const fromTeamId = String(args.fromTeamId || '');
  const {
    playerId,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause,
  } = readContractTerms(args);

  if (!fromTeamId || !playerId || offeredSalary <= 0 || !promisedRole) {
    return fail('Parametri mancanti: servono fromTeamId, playerId, offeredSalary (>0), contractYears e promisedRole.');
  }
  const res = state.buyoutRivalPlayer(
    fromTeamId,
    playerId,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause
  );
  return fromOutcome(res.accepted, res);
}

/** Scambio di giocatori. */
export function proposeTrade({ state, args }: McpContext): McpCommandResult {
  const rivalTeamId = String(args.rivalTeamId || '');
  const offeredPlayerId = String(args.offeredPlayerId || '');
  const requestedPlayerId = String(args.requestedPlayerId || '');
  const cashAdjustment = Number(args.cashAdjustment || 0);

  if (!rivalTeamId || !offeredPlayerId || !requestedPlayerId) {
    return fail('Parametri mancanti: servono rivalTeamId, offeredPlayerId e requestedPlayerId.');
  }
  const res = state.proposePlayerTrade(
    rivalTeamId,
    offeredPlayerId,
    requestedPlayerId,
    cashAdjustment
  );
  return fromOutcome(res.accepted, res);
}

function listLoans({ career, userTeam, leagueId }: McpContext): McpCommandResult {
  const incoming = userTeam.roster
    .filter((p) => Boolean(p.loanedFromTeamId))
    .map((p) => ({
      ...summarizePlayer(p, leagueId),
      loanedFromTeamId: p.loanedFromTeamId,
      loanedFromTeamName: p.loanedFromTeamName ?? null,
      loanBuyoutOption: p.loanBuyoutOption ?? null,
    }));
  const outgoing = career.teams
    .filter((t) => t.id !== userTeam.id)
    .flatMap((t) =>
      t.roster
        .filter((p) => p.loanedFromTeamId === userTeam.id)
        .map((p) => ({
          ...summarizePlayer(p, leagueId),
          currentTeamId: t.id,
          currentTeamName: t.name,
          loanBuyoutOption: p.loanBuyoutOption ?? null,
        }))
    );
  return { ok: true, data: { incoming, outgoing } };
}

function requestLoan({ state, args }: McpContext): McpCommandResult {
  const fromTeamId = String(args.fromTeamId || '');
  const playerId = String(args.playerId || '');
  if (!fromTeamId || !playerId) return fail('Specifica fromTeamId e playerId.');
  const res = state.requestPlayerLoan(
    fromTeamId,
    playerId,
    typeof args.salarySharePct === 'number' ? args.salarySharePct : 100,
    typeof args.buyoutOption === 'number' ? args.buyoutOption : undefined
  );
  return fromOutcome(res.accepted, res);
}

function exerciseLoanBuyout({ state, args }: McpContext): McpCommandResult {
  const playerId = String(args.playerId || '');
  if (!playerId) return fail('Specifica playerId.');
  const res = state.exerciseLoanBuyout(playerId);
  return fromOutcome(res.ok, res);
}

/** Prestiti in entrata e in uscita. */
export function manageLoans(ctx: McpContext): McpCommandResult {
  const action = String(ctx.args.action || 'list_loans');
  if (action === 'list_loans') return listLoans(ctx);
  if (action === 'request_loan') return requestLoan(ctx);
  if (action === 'exercise_buyout') return exerciseLoanBuyout(ctx);
  return fail(`Azione manage_loans non valida: ${action}`);
}
