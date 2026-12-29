import { CareerSave, Player, Team } from '../../types';
import { applyRosterChangeChemistry } from '../clubEngine';
import { applyCashExpense, getTeamCash } from '../facilitiesEngine';
import {
  autoBalanceRotationMinutes,
  autoFixRosterLineup,
  calculateWageBill,
  formatEuro,
} from '../ratings';
import { evaluatePlayerTrade } from '../transferEvaluationEngine';
import {
  ActionReply,
  addNews,
  createMarketNews,
  declineOffer,
  euro,
  fullName,
  getUserTeam,
  isMarketOpen,
  leaveTeam,
  MarketAction,
  markAsScouted,
  OfferReply,
  refuse,
  refuseWithToast,
  updateTeams,
  withoutPlayer,
} from './marketAction';

/** Scambi tra l'utente e un altro club, proposti o ricevuti. */

/** Il nuovo arrivato prende il posto a referto di chi parte. */
function swapPlayer(team: Team, outgoing: Player, incoming: Player): Player[] {
  return [
    ...withoutPlayer(team, outgoing.id),
    { ...incoming, onTransferList: false, rosterSlot: outgoing.rosterSlot },
  ];
}

/** Scambio proposto dall'utente: con conguaglio positivo paga lui, negativo paga il rivale. */
export function proposeTrade(
  career: CareerSave,
  rivalTeamId: string,
  offeredPlayerId: string,
  requestedPlayerId: string,
  cashAdjustment: number
): MarketAction<OfferReply> {
  if (!isMarketOpen(career)) {
    return declineOffer(
      'Mercato scambi chiuso dopo la Trade Deadline (15 Febbraio). Riaprirà in Offseason.'
    );
  }
  const userTeam = getUserTeam(career);
  const rivalTeam = career.teams.find((t) => t.id === rivalTeamId);
  const offered = userTeam?.roster.find((p) => p.id === offeredPlayerId);
  const requested = rivalTeam?.roster.find((p) => p.id === requestedPlayerId);
  if (!userTeam || !rivalTeam || !offered || !requested) {
    return declineOffer('Giocatori o squadre non trovati.');
  }
  const evaluation = evaluatePlayerTrade({
    userTeam,
    rivalTeam,
    offeredPlayer: offered,
    requestedPlayer: requested,
    cashAdjustment,
  });
  if (!evaluation.accepted) return { result: evaluation };

  /** `payment` positivo: il club paga il conguaglio; negativo: lo incassa. */
  const settle = (t: Team, payment: number, roster: Player[]): Team => {
    if (payment <= 0) return { ...t, cash: getTeamCash(t) - payment, roster };
    const spent = applyCashExpense(t, payment);
    return { ...t, cash: spent.cash, budget: Math.max(500000, spent.budget), roster };
  };
  const teams = updateTeams(career, {
    [rivalTeam.id]: (t) =>
      settle(t, -cashAdjustment, swapPlayer(t, requested, leaveTeam(offered, userTeam))),
    [userTeam.id]: (t) =>
      settle(t, cashAdjustment, swapPlayer(t, offered, leaveTeam(requested, rivalTeam))),
  });
  const news = createMarketNews(
    career,
    'trade',
    `SCAMBIO UFFICIALE: ${userTeam.shortName} ↔ ${rivalTeam.shortName}`,
    `${userTeam.name} acquisisce ${fullName(requested)} cedendo ${fullName(offered)}${
      cashAdjustment !== 0 ? ` con conguaglio di ${euro(Math.abs(cashAdjustment))}` : ''
    }.`
  );
  return {
    result: evaluation,
    career: {
      ...career,
      teams,
      scoutedPlayerIds: markAsScouted(career, requested.id),
      news: addNews(career, [news]),
    },
    toast: `Scambio completato! ${requested.lastName} è arrivato a ${userTeam.shortName}.`,
  };
}

/** Risposta a uno scambio ricevuto: conguaglio positivo incassato dall'utente, negativo pagato. */
export function respondToTradeProposal(
  career: CareerSave,
  proposalId: string,
  accept: boolean
): MarketAction<ActionReply> {
  const proposals = career.incomingTradeProposals ?? [];
  const proposal = proposals.find((p) => p.id === proposalId);
  if (!proposal) return refuse('Proposta di scambio non trovata o già scaduta.');
  const incomingTradeProposals = proposals.filter((p) => p.id !== proposalId);
  if (!accept) {
    return {
      result: { ok: true, message: 'Proposta rifiutata.' },
      career: { ...career, incomingTradeProposals },
      toast: `Proposta di scambio con ${proposal.fromTeamShort} rifiutata.`,
    };
  }

  const userTeam = getUserTeam(career);
  const rivalTeam = career.teams.find((t) => t.id === proposal.fromTeamId);
  const incoming = rivalTeam?.roster.find((p) => p.id === proposal.offeredPlayerId);
  const outgoing = userTeam?.roster.find((p) => p.id === proposal.requestedPlayerId);
  if (!userTeam || !rivalTeam || !incoming || !outgoing) {
    return {
      result: { ok: false, message: 'Giocatori non più disponibili.' },
      career: { ...career, incomingTradeProposals },
      toast: 'Uno dei giocatori coinvolti nello scambio non è più disponibile.',
    };
  }

  const { cashAdjustment } = proposal;
  const nextWages = calculateWageBill(userTeam.roster) - outgoing.salary + incoming.salary;
  if (nextWages > userTeam.budget) {
    return refuseWithToast('Budget salariale insufficiente per assorbire questo scambio.');
  }
  if (cashAdjustment < 0 && getTeamCash(userTeam) < Math.abs(cashAdjustment)) {
    return refuseWithToast('Cassa insufficiente per coprire il conguaglio richiesto.');
  }

  /** Roster dopo lo scambio, con referto e minuti risistemati. */
  const rebuildRoster = (t: Team, out: Player, arrival: Player) =>
    autoBalanceRotationMinutes(
      autoFixRosterLineup(
        swapPlayer(t, out, arrival),
        t.leagueId ?? 'ITA_LBA',
        t.lbaRosterFormat ?? '6+6'
      )
    );
  const arrival = leaveTeam(incoming, rivalTeam);
  const teams = updateTeams(career, {
    [rivalTeam.id]: (t) => ({
      ...t,
      cash:
        cashAdjustment <= 0
          ? getTeamCash(t) - cashAdjustment
          : Math.max(0, getTeamCash(t) - cashAdjustment),
      roster: rebuildRoster(t, incoming, leaveTeam(outgoing, userTeam)),
    }),
    [userTeam.id]: (t) =>
      applyRosterChangeChemistry(
        {
          ...t,
          cash:
            cashAdjustment >= 0
              ? getTeamCash(t) + cashAdjustment
              : applyCashExpense(t, -cashAdjustment).cash,
          roster: rebuildRoster(t, outgoing, arrival),
        },
        'sign',
        arrival
      ),
  });

  const cashText =
    cashAdjustment > 0
      ? ` (+${formatEuro(cashAdjustment)} in cassa)`
      : cashAdjustment < 0
      ? ` (-${formatEuro(-cashAdjustment)} di conguaglio)`
      : '';
  const news = createMarketNews(
    career,
    'trade_in',
    `SCAMBIO CONCLUSO: ${userTeam.shortName} accoglie ${incoming.lastName}`,
    `${userTeam.name} e ${rivalTeam.name} hanno chiuso lo scambio tra ${fullName(
      incoming
    )} e ${fullName(outgoing)}${cashText}.`
  );
  const message = `Scambio accettato! ${incoming.lastName} si unisce a ${userTeam.shortName}${cashText}.`;
  return {
    result: { ok: true, message },
    career: {
      ...career,
      teams,
      incomingTradeProposals,
      scoutedPlayerIds: markAsScouted(career, incoming.id),
      news: addNews(career, [news]),
    },
    toast: message,
  };
}
