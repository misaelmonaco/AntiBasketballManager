import { CareerSave, Player, Team, TransferOffer } from '../../types';
import { applyRosterChangeChemistry } from '../clubEngine';
import { applyCashExpense, getTeamCash } from '../facilitiesEngine';
import { awardManagerExperience, createDefaultManagerProfile } from '../managerEngine';
import { COACH_XP_SOURCES, computeCoachTreeBonuses } from '../managerSkillTree';
import { createIncomingOfferMessage } from '../messagesEngine';
import {
  evaluateBuyoutCounterOffer,
  generateOffersForLoanList,
  generateOffersForTransferList,
} from '../transferEvaluationEngine';
import {
  addNews,
  createMarketNews,
  euro,
  getToday,
  getUserTeam,
  leaveTeam,
  MarketAction,
  recordMovement,
  updatePlayer,
  updateTeams,
  withoutPlayer,
} from './marketAction';

/** Offerte ricevute per i giocatori dell'utente: risposte, controfferte e liste di cessione. */

const withoutOffer = (career: CareerSave, offerId: string) =>
  career.incomingOffers.filter((o) => o.id !== offerId);

/** Chi voleva partire (offerta con un motivo) ci resta male se l'affare salta. */
function disappointPlayer(career: CareerSave, offer: TransferOffer, moraleLoss: number): Team[] {
  if (!offer.reason) return career.teams;
  return updateTeams(career, {
    [career.userTeamId]: (t) =>
      updatePlayer(t, offer.playerId, (p) => ({
        ...p,
        morale: Math.max(25, p.morale - moraleLoss),
      })),
  });
}

function sendOnLoan(
  career: CareerSave,
  offer: TransferOffer,
  userTeam: Team,
  player: Player
): MarketAction<void> {
  const sharePct = offer.loanSalarySharePct ?? 75;
  const loaned: Player = {
    ...leaveTeam(player, userTeam),
    onTransferList: false,
    onLoanList: false,
    loanedFromTeamId: userTeam.id,
    loanedFromTeamName: userTeam.name,
    loanOriginalSalary: player.salary,
    loanBuyoutOption: offer.loanBuyoutOption,
    salary: Math.round(player.salary * (sharePct / 100)),
    morale: Math.max(75, player.morale + 14),
    rosterSlot: 'bench',
  };
  const news = createMarketNews(
    career,
    'loan_out',
    `PRESTITO IN USCITA: ${offer.playerName} a ${offer.fromTeamName}`,
    `${userTeam.name} cede in prestito stagionale ${offer.playerName} a ${offer.fromTeamName} (copertura ingaggio ${sharePct}%).`
  );
  return {
    result: undefined,
    career: {
      ...career,
      teams: updateTeams(career, {
        [offer.fromTeamId]: (t) => ({ ...t, roster: [...t.roster, loaned] }),
        [userTeam.id]: (t) => ({ ...t, roster: withoutPlayer(t, player.id) }),
      }),
      incomingOffers: career.incomingOffers.filter((o) => o.playerId !== player.id),
      news: addNews(career, [news]),
    },
    toast: `${offer.playerName} ceduto in prestito a ${offer.fromTeamName}!`,
  };
}

function sellPlayer(
  career: CareerSave,
  offer: TransferOffer,
  userTeam: Team,
  player: Player
): MarketAction<void> {
  const { sellPriceBonusPct } = computeCoachTreeBonuses(career.managerProfile);
  const income = Math.round(offer.buyoutAmount * (1 + sellPriceBonusPct / 100));
  const sold: Player = {
    ...leaveTeam(player, userTeam),
    onTransferList: false,
    morale: Math.max(72, player.morale + 18),
    rosterSlot: 'bench',
  };
  const teams = updateTeams(career, {
    [offer.fromTeamId]: (t) => {
      const spent = applyCashExpense(t, offer.buyoutAmount);
      return {
        ...t,
        cash: spent.cash,
        budget: Math.max(500000, spent.budget),
        roster: [...t.roster, sold],
      };
    },
    [userTeam.id]: (t) => {
      const cash = getTeamCash(t) + income;
      const label = `Cessione ${offer.playerName} (${offer.fromTeamName})`;
      return applyRosterChangeChemistry(
        {
          ...t,
          cash,
          financialLedger: recordMovement(
            career,
            t,
            { category: 'buyout_in', label, amount: income },
            cash
          ),
          roster: withoutPlayer(t, player.id),
        },
        'cut',
        player
      );
    },
  });
  const news = createMarketNews(
    career,
    'sell',
    `CESSIONE: ${offer.playerName} passa a ${offer.fromTeamName}`,
    `${userTeam.name} incassa ${euro(income)} dal buyout pagato da ${offer.fromTeamName}.`
  );
  const { profile } = awardManagerExperience({
    profile: career.managerProfile ?? createDefaultManagerProfile(career.managerName),
    xpGain: COACH_XP_SOURCES.marketCapitalGain,
  });
  return {
    result: undefined,
    career: {
      ...career,
      managerProfile: profile,
      teams,
      incomingOffers: career.incomingOffers.filter((o) => o.playerId !== player.id),
      news: addNews(career, [news]),
    },
    toast: `${offer.playerName} ceduto! Incassati ${euro(income)} (+${
      COACH_XP_SOURCES.marketCapitalGain
    } XP Coach).`,
  };
}

export function respondToOffer(
  career: CareerSave,
  offerId: string,
  accept: boolean
): MarketAction<void> {
  const offer = career.incomingOffers.find((o) => o.id === offerId);
  if (!offer) return { result: undefined };
  const incomingOffers = withoutOffer(career, offerId);
  if (!accept) {
    return {
      result: undefined,
      career: { ...career, teams: disappointPlayer(career, offer, 6), incomingOffers },
      toast: `Offerta di ${offer.fromTeamName} rifiutata.${
        offer.reason ? ` ${offer.playerName} è deluso dal mancato trasferimento.` : ''
      }`,
    };
  }

  const userTeam = getUserTeam(career);
  const player = userTeam?.roster.find((p) => p.id === offer.playerId);
  if (!userTeam || !player || userTeam.roster.length <= 7) {
    return {
      result: undefined,
      career: { ...career, incomingOffers },
      toast: 'Impossibile completare l’operazione (roster minimo 7 giocatori).',
    };
  }
  if (player.loanedFromTeamId) {
    return {
      result: undefined,
      career: { ...career, incomingOffers },
      toast: `${offer.playerName} è già in prestito da ${
        player.loanedFromTeamName ?? 'un altro club'
      } e non può essere ceduto.`,
    };
  }
  return offer.offerType === 'loan'
    ? sendOnLoan(career, offer, userTeam, player)
    : sellPlayer(career, offer, userTeam, player);
}

export interface CounterOfferReply {
  status: 'accepted' | 'countered' | 'final_offer' | 'withdrawn' | 'error';
  newOfferAmount?: number;
  message: string;
}

const counterError = (message: string): MarketAction<CounterOfferReply> => ({
  result: { status: 'error', message },
});

export function counterOffer(
  career: CareerSave,
  offerId: string,
  requestedAmount: number
): MarketAction<CounterOfferReply> {
  const offer = career.incomingOffers.find((o) => o.id === offerId);
  const buyerTeam = career.teams.find((t) => t.id === offer?.fromTeamId);
  const player = getUserTeam(career)?.roster.find((p) => p.id === offer?.playerId);
  if (!offer || !buyerTeam || !player) {
    return counterError('Offerta o giocatore non più disponibile.');
  }
  if (offer.offerType === 'loan') {
    return counterError('Le proposte di prestito non prevedono contrattazione di buyout.');
  }
  if (offer.isFinalOffer) {
    return counterError(`${offer.fromTeamName} ha già presentato la sua offerta definitiva.`);
  }
  const amount = Math.round(requestedAmount / 5000) * 5000;
  if (!Number.isFinite(amount) || amount <= offer.buyoutAmount) {
    return counterError("Inserisci una controproposta superiore all'offerta attuale.");
  }

  const reply = evaluateBuyoutCounterOffer({ offer, requestedAmount: amount, buyerTeam, player });
  const { status, message, newOfferAmount } = reply;
  if (status === 'withdrawn') {
    return {
      result: { status, message },
      career: {
        ...career,
        teams: disappointPlayer(career, offer, 4),
        incomingOffers: withoutOffer(career, offerId),
      },
      toast: message,
    };
  }
  const updated: TransferOffer = {
    ...offer,
    initialBuyoutAmount: offer.initialBuyoutAmount ?? offer.buyoutAmount,
    buyoutAmount: newOfferAmount ?? offer.buyoutAmount,
    maxWillingAmount: reply.maxWillingAmount,
    negotiationRounds: reply.nextRounds,
    lastClubResponse: message,
    isFinalOffer: reply.isFinalOffer,
  };
  return {
    result: { status, newOfferAmount, message },
    career: {
      ...career,
      incomingOffers: career.incomingOffers.map((o) => (o.id === offerId ? updated : o)),
    },
    toast: message,
  };
}

/** Le due liste funzionano allo stesso modo: cambiano solo testi e tipo di offerte. */
const LISTS = {
  transfer: {
    flag: 'onTransferList',
    generateOffers: generateOffersForTransferList,
    onLoanMessage: 'Non puoi mettere sul mercato un giocatore attualmente in prestito.',
    added: 'messo sul mercato',
    removed: 'rimosso dalla lista trasferimenti.',
    received: 'nuove offerte ricevute!',
    describeOffer: (offer: TransferOffer) => ({
      id: `news_tl_${offer.id}`,
      title: `OFFERTA DI MERCATO: ${offer.fromTeamName} su ${offer.playerName}`,
      body: `${
        offer.fromTeamName
      } ha risposto alla lista trasferimenti offrendo ${offer.buyoutAmount.toLocaleString(
        'it-IT'
      )} € per ${offer.playerName}.`,
    }),
  },
  loan: {
    flag: 'onLoanList',
    generateOffers: generateOffersForLoanList,
    onLoanMessage: 'Giocatore già in prestito da un altro club.',
    added: 'inserito in Lista Prestiti',
    removed: 'rimosso dalla Lista Prestiti.',
    received: 'nuove proposte di prestito!',
    describeOffer: (offer: TransferOffer) => ({
      id: `news_ll_${offer.id}`,
      title: `RICHIESTA PRESTITO: ${offer.fromTeamName} su ${offer.playerName}`,
      body: `${offer.fromTeamName} ha chiesto ${
        offer.playerName
      } in prestito (copertura ingaggio ${offer.loanSalarySharePct ?? 75}%).`,
    }),
  },
} as const;

/** Mette o toglie un giocatore da una lista; appena inserito può ricevere subito delle offerte. */
export function toggleListing(
  career: CareerSave,
  playerId: string,
  listName: keyof typeof LISTS
): MarketAction<void> {
  const list = LISTS[listName];
  const player = getUserTeam(career)?.roster.find((p) => p.id === playerId);
  if (!player) return { result: undefined };
  if (player.loanedFromTeamId) return { result: undefined, toast: list.onLoanMessage };

  const listed = !player[list.flag];
  const teams = updateTeams(career, {
    [career.userTeamId]: (t) =>
      updatePlayer(t, playerId, (p) => ({ ...p, [list.flag]: listed })),
  });
  const messages = career.messages ?? [];
  const next: CareerSave = { ...career, teams, messages };
  if (!listed) {
    return { result: undefined, career: next, toast: `${player.lastName} ${list.removed}` };
  }

  const { currentRound: round, incomingOffers } = career;
  const offers = list.generateOffers(teams, getUserTeam(next)!, round, incomingOffers, 2);
  const nextOffers = [...offers, ...incomingOffers].slice(0, 10);
  const received = nextOffers.length - incomingOffers.length;
  const toast = `${player.lastName} ${list.added}${
    received > 0 ? ` (${received} ${list.received})` : '.'
  }`;
  if (offers.length === 0) return { result: undefined, career: next, toast };

  const date = getToday(career);
  return {
    result: undefined,
    career: {
      ...next,
      incomingOffers: nextOffers,
      news: addNews(
        career,
        offers.map((offer) => {
          const { id, title, body } = list.describeOffer(offer);
          return { id, round, category: 'Mercato', title, body };
        })
      ),
      messages: [
        ...offers.map((offer) => createIncomingOfferMessage({ offer, date, round })),
        ...messages,
      ].slice(0, 60),
    },
    toast,
  };
}
