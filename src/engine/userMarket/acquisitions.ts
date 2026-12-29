import { CareerSave, Player } from '../../types';
import { getBuyoutPrice, MIN_SELLER_ROSTER } from '../buyoutMarketEngine';
import { applyRosterChangeChemistry } from '../clubEngine';
import { getTeamCash } from '../facilitiesEngine';
import { computeCoachTreeBonuses } from '../managerSkillTree';
import { calculateWageBill } from '../ratings';
import { evaluateContractOffer, evaluateLoanRequest } from '../transferEvaluationEngine';
import {
  ActionReply,
  addNews,
  ContractProposal,
  createMarketNews,
  declineOffer,
  euro,
  fullName,
  getArrivalSlot,
  getClubAppeal,
  getToday,
  getUserTeam,
  isMarketOpen,
  leaveTeam,
  MarketAction,
  markAsScouted,
  OfferReply,
  payExpense,
  refuse,
  refuseWithToast,
  signContract,
  updatePlayer,
  updateTeams,
  withoutPlayer,
} from './marketAction';

/** Acquisti dell'utente da altri club: buyout, prestiti e riscatti. */

export function buyoutRivalPlayer(
  career: CareerSave,
  fromTeamId: string,
  playerId: string,
  proposal: ContractProposal
): MarketAction<OfferReply> {
  if (!isMarketOpen(career)) {
    return declineOffer(
      'Finestra trasferimenti chiusa (dopo la Trade Deadline del 15 Febbraio). Riaprirà in Offseason.'
    );
  }
  const userTeam = getUserTeam(career);
  const seller = career.teams.find((t) => t.id === fromTeamId);
  const firstTeamPlayer = seller?.roster.find((p) => p.id === playerId);
  const player = firstTeamPlayer ?? seller?.youthRoster?.find((p) => p.id === playerId);
  if (!userTeam || !seller || !player) return declineOffer('Giocatore o squadra non trovati.');
  if (firstTeamPlayer && seller.roster.length <= MIN_SELLER_ROSTER) {
    return declineOffer(
      `${seller.shortName} non ha abbastanza giocatori per liberare ${player.lastName}.`
    );
  }

  const { offeredSalary, signingBonus } = proposal;
  const { buyoutDiscountPct } = computeCoachTreeBonuses(career.managerProfile);
  const price = getBuyoutPrice(player, buyoutDiscountPct);
  const freeBudget = userTeam.budget - (calculateWageBill(userTeam.roster) + offeredSalary);
  if (freeBudget < 0 || getTeamCash(userTeam) + freeBudget < price + signingBonus) {
    return declineOffer(
      `Fondi insufficienti per coprire sia il buyout (${euro(price)}) che stipendio/bonus.`
    );
  }
  const evaluation = evaluateContractOffer({
    player,
    team: userTeam,
    ...proposal,
    isRenewal: false,
    ...getClubAppeal(career, userTeam),
  });
  if (!evaluation.accepted) return { result: evaluation };

  const arrival: Player = {
    ...signContract(leaveTeam(player, seller), proposal, getToday(career)),
    rosterSlot: getArrivalSlot(userTeam),
  };
  const teams = updateTeams(career, {
    [userTeam.id]: (t) => {
      const paid = payExpense(
        career,
        t,
        {
          category: 'buyout_out',
          label: `Buyout ${player.lastName} (${seller.shortName})`,
          amount: price + signingBonus,
        },
        0
      );
      return applyRosterChangeChemistry(
        { ...paid, roster: [...t.roster, arrival] },
        'sign',
        arrival
      );
    },
    [seller.id]: (t) => ({
      ...t,
      cash: getTeamCash(t) + price,
      roster: firstTeamPlayer ? withoutPlayer(t, playerId) : t.roster,
      youthRoster: firstTeamPlayer
        ? t.youthRoster
        : t.youthRoster?.filter((p) => p.id !== playerId),
    }),
  });
  const news = createMarketNews(
    career,
    'buyout',
    `CLAMOROSO BUYOUT: ${userTeam.shortName} strappa ${player.lastName} a ${seller.shortName}`,
    `${userTeam.name} ha versato la clausola da ${euro(price)} assicurandosi ${fullName(player)}.`
  );
  return {
    result: evaluation,
    career: {
      ...career,
      teams,
      scoutedPlayerIds: markAsScouted(career, playerId),
      news: addNews(career, [news]),
    },
    toast: `Buyout completato! ${player.lastName} è un nuovo giocatore di ${userTeam.shortName}!`,
  };
}

export function requestLoan(
  career: CareerSave,
  fromTeamId: string,
  playerId: string,
  salarySharePct: number,
  buyoutOption?: number
): MarketAction<OfferReply> {
  if (!isMarketOpen(career)) {
    return declineOffer(
      'Finestra prestiti chiusa dopo la Trade Deadline (15 Febbraio). Riaprirà in Offseason.'
    );
  }
  const userTeam = getUserTeam(career);
  const owner = career.teams.find((t) => t.id === fromTeamId);
  const player = owner?.roster.find((p) => p.id === playerId);
  if (!userTeam || !owner || !player) return declineOffer('Giocatore o squadra non trovati.');

  const evaluation = evaluateLoanRequest({
    player,
    fromTeam: owner,
    toTeam: userTeam,
    salarySharePct,
  });
  if (!evaluation.accepted) return { result: evaluation };

  const arrival: Player = {
    ...leaveTeam(player, owner),
    loanedFromTeamId: owner.id,
    loanedFromTeamName: owner.name,
    loanOriginalSalary: player.salary,
    loanBuyoutOption: buyoutOption && buyoutOption > 0 ? buyoutOption : undefined,
    salary: evaluation.loanSalary,
    contractYears: 1,
    morale: Math.max(75, player.morale + 10),
    rosterSlot: getArrivalSlot(userTeam),
  };
  const teams = updateTeams(career, {
    [userTeam.id]: (t) =>
      applyRosterChangeChemistry({ ...t, roster: [...t.roster, arrival] }, 'sign', arrival),
    [owner.id]: (t) => ({ ...t, roster: withoutPlayer(t, playerId) }),
  });
  const news = createMarketNews(
    career,
    'loan',
    `PRESTITO: ${player.lastName} arriva a ${userTeam.shortName}`,
    `${userTeam.name} ha ottenuto ${fullName(player)} in prestito fino a fine stagione da ${
      owner.name
    } (quota ingaggio ${euro(evaluation.loanSalary)}).`
  );
  return {
    result: evaluation,
    career: {
      ...career,
      teams,
      scoutedPlayerIds: markAsScouted(career, playerId),
      news: addNews(career, [news]),
    },
    toast: `Prestito completato! ${player.lastName} si unisce a ${userTeam.shortName}.`,
  };
}

export function exerciseLoanBuyout(
  career: CareerSave,
  playerId: string
): MarketAction<ActionReply> {
  const userTeam = getUserTeam(career);
  const player = userTeam?.roster.find((p) => p.id === playerId);
  if (!userTeam || !player?.loanedFromTeamId || !player.loanBuyoutOption) {
    return refuse('Diritto di riscatto non disponibile per questo giocatore.');
  }
  const { buyoutDiscountPct } = computeCoachTreeBonuses(career.managerProfile);
  const price = Math.round(player.loanBuyoutOption * (1 - buyoutDiscountPct / 100));
  if (userTeam.budget - calculateWageBill(userTeam.roster) < price) {
    return refuseWithToast(
      `Budget insufficiente per riscattare ${player.lastName} (${euro(price)}).`
    );
  }

  const teams = updateTeams(career, {
    [player.loanedFromTeamId]: (t) => ({ ...t, cash: getTeamCash(t) + price }),
    [userTeam.id]: (t) =>
      updatePlayer(
        payExpense(
          career,
          t,
          {
            category: 'buyout_out',
            label: `Riscatto prestito ${player.lastName}`,
            amount: price,
          },
          0
        ),
        playerId,
        (p) => ({
          ...p,
          loanedFromTeamId: undefined,
          loanedFromTeamName: undefined,
          loanOriginalSalary: undefined,
          loanBuyoutOption: undefined,
          contractYears: 2,
          morale: Math.min(100, p.morale + 10),
        })
      ),
  });
  const news = createMarketNews(
    career,
    'riscatto',
    `RISCATTO: ${fullName(player)} resta a ${userTeam.shortName}`,
    `${userTeam.name} esercita il diritto di riscatto (${euro(price)}) verso ${
      player.loanedFromTeamName ?? 'club proprietario'
    }.`
  );
  const message = `${player.lastName} riscattato a titolo definitivo!`;
  return {
    result: { ok: true, message },
    career: { ...career, teams, news: addNews(career, [news]) },
    toast: message,
  };
}
