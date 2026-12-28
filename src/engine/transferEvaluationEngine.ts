import { getLeagueConfig } from '../data/teams';
import { ContractOptionType, ContractRole, Player, Team, TransferOffer } from '../types';
import { evaluateDynamicContractProposal } from './contractNegotiationEngine';
import { getEffectivePotential } from './playerProgressionEngine';
import {
  calculateWageBill,
  getForeignLimitForLeague,
  isPlayerForeignForLeague,
} from './ratings';

export function getPlayerBuyoutClause(player: Player): number {
  return (
    player.buyoutClause ??
    Math.round(player.salary * player.contractYears * 0.65)
  );
}

export function evaluateContractOffer(params: {
  player: Player;
  team: Team;
  offeredSalary: number;
  contractYears: 1 | 2 | 3;
  promisedRole: ContractRole;
  signingBonus?: number;
  roundNumber?: number;
  isRenewal?: boolean;
  clubRank?: number;
  totalTeams?: number;
  coachReputation?: number;
  coachYouthDev?: number;
  sixMonthExitClause?: boolean;
  contractOption?: ContractOptionType;
  promotionBonus?: number;
  titleBonus?: number;
  isMidSeasonExtension?: boolean;
}): { accepted: boolean; message: string } {
  const res = evaluateDynamicContractProposal(params);
  return {
    accepted: res.accepted,
    message: res.message,
  };
}

export function generateIncomingTransferOffer(
  teams: Team[],
  userTeam: Team,
  round: number,
  existingOffers: TransferOffer[] = [],
  forceListed = false
): TransferOffer | null {
  const ownPlayers = userTeam.roster.filter((p) => !p.loanedFromTeamId);
  const listedPlayers = ownPlayers.filter((p) => p.onTransferList);
  const loanListedPlayers = ownPlayers.filter((p) => p.onLoanList);

  if (!forceListed && loanListedPlayers.length > 0 && Math.random() < 0.45) {
    const loanOffer = generateIncomingLoanOffer(teams, userTeam, round, existingOffers, false);
    if (loanOffer) return loanOffer;
  }

  const hasListed = listedPlayers.length > 0;
  const minRosterKeep = hasListed ? 7 : 10;
  const triggerChance = forceListed && hasListed ? 1 : hasListed ? 0.8 : 0.34;
  if (Math.random() > triggerChance || userTeam.roster.length <= minRosterKeep) {
    if (!forceListed && loanListedPlayers.length > 0) {
      return generateIncomingLoanOffer(teams, userTeam, round, existingOffers, false);
    }
    return null;
  }

  const existingPairs = new Set(
    existingOffers.map((o) => `${o.fromTeamId}_${o.playerId}`)
  );

  const eligibleBuyers = teams.filter((t) => {
    if (t.id === userTeam.id) return false;
    const freeCap = t.budget - calculateWageBill(t.roster);
    return freeCap >= 45000;
  });
  if (eligibleBuyers.length === 0) return null;

  const targetPool =
    hasListed && (forceListed || Math.random() < 0.85)
      ? listedPlayers
      : ownPlayers;

  const shuffledTargets = [...targetPool].sort(() => Math.random() - 0.5);
  for (const target of shuffledTargets) {
    const baseBuyout = getPlayerBuyoutClause(target);
    const matchingBuyers = eligibleBuyers.filter((buyer) => {
      if (existingPairs.has(`${buyer.id}_${target.id}`)) return false;
      const buyerLeagueId = buyer.leagueId ?? 'ITA_LBA';
      const buyerCfg = getLeagueConfig(buyerLeagueId);
      if (
        target.overall <
        buyerCfg.avgOverall - (target.onTransferList ? 3 : 1)
      ) {
        return false;
      }
      const { maxForeign } = getForeignLimitForLeague(
        buyerLeagueId,
        buyer.lbaRosterFormat ?? '6+6'
      );
      const buyerForeignCount = buyer.roster.filter((p) =>
        isPlayerForeignForLeague(p, buyerLeagueId)
      ).length;
      if (isPlayerForeignForLeague(target, buyerLeagueId) && buyerForeignCount >= maxForeign) {
        return false;
      }

      const buyerFreeCap = buyer.budget - calculateWageBill(buyer.roster);
      if (
        target.salary > buyerFreeCap * 1.25 ||
        baseBuyout > buyerFreeCap * 1.15
      ) {
        return false;
      }
      return true;
    });

    if (matchingBuyers.length === 0) continue;

    const buyer =
      matchingBuyers[Math.floor(Math.random() * matchingBuyers.length)];
    const buyoutAmount = target.onTransferList
      ? Math.max(
          15000,
          Math.round((baseBuyout * (0.9 + Math.random() * 0.25)) / 5000) * 5000
        )
      : baseBuyout;

    const reason = target.onTransferList
      ? 'Giocatore sul mercato (Lista Trasferimenti)'
      : target.contractYears >= 2 && target.morale < 60
      ? `Contratto pluriennale • Giocatore scontento (Morale ${target.morale})`
      : undefined;

    return {
      id: `offer_${round}_${target.id}_${buyer.id}_${Date.now()}`,
      offerType: 'buyout',
      fromTeamId: buyer.id,
      fromTeamName: buyer.name,
      playerId: target.id,
      playerName: `${target.firstName} ${target.lastName}`,
      buyoutAmount,
      round,
      reason,
    };
  }

  return null;
}

export function generateIncomingLoanOffer(
  teams: Team[],
  userTeam: Team,
  round: number,
  existingOffers: TransferOffer[] = [],
  forceListed = false
): TransferOffer | null {
  const ownPlayers = userTeam.roster.filter((p) => !p.loanedFromTeamId);
  const loanListed = ownPlayers.filter((p) => p.onLoanList);
  const youngReserves = ownPlayers.filter(
    (p) => p.age <= 24 && p.rosterSlot !== 'starter'
  );
  const targetPool =
    loanListed.length > 0
      ? loanListed
      : forceListed
      ? []
      : youngReserves;

  if (targetPool.length === 0 || userTeam.roster.length <= 7) {
    return null;
  }

  const existingPairs = new Set(
    existingOffers.map((o) => `${o.fromTeamId}_${o.playerId}`)
  );

  const eligibleBorrowers = teams.filter((t) => {
    if (t.id === userTeam.id) return false;
    const freeCap = t.budget - calculateWageBill(t.roster);
    return freeCap >= 25000 && t.roster.length < 15;
  });
  if (eligibleBorrowers.length === 0) return null;

  const shuffledTargets = [...targetPool].sort(() => Math.random() - 0.5);
  for (const target of shuffledTargets) {
    const matchingBorrowers = eligibleBorrowers.filter((borrower) => {
      if (existingPairs.has(`${borrower.id}_${target.id}`)) return false;
      const borrowerLeagueId = borrower.leagueId ?? 'ITA_LBA';
      const borrowerCfg = getLeagueConfig(borrowerLeagueId);
      if (
        target.overall < borrowerCfg.avgOverall - 6 ||
        target.overall > borrowerCfg.avgOverall + 7
      ) {
        return false;
      }
      const { maxForeign } = getForeignLimitForLeague(
        borrowerLeagueId,
        borrower.lbaRosterFormat ?? '6+6'
      );
      const borrowerForeignCount = borrower.roster.filter((p) =>
        isPlayerForeignForLeague(p, borrowerLeagueId)
      ).length;
      if (
        isPlayerForeignForLeague(target, borrowerLeagueId) &&
        borrowerForeignCount >= maxForeign
      ) {
        return false;
      }
      const borrowerFreeCap = borrower.budget - calculateWageBill(borrower.roster);
      return borrowerFreeCap >= target.salary * 0.5;
    });

    if (matchingBorrowers.length === 0) continue;

    const borrower =
      matchingBorrowers[Math.floor(Math.random() * matchingBorrowers.length)];
    const borrowerFreeCap = borrower.budget - calculateWageBill(borrower.roster);
    const sharePct: 50 | 75 | 100 =
      borrowerFreeCap >= target.salary * 1.1
        ? 100
        : borrowerFreeCap >= target.salary * 0.8
        ? 75
        : 50;

    const loanBuyoutOption = Math.max(
      25000,
      Math.round((getPlayerBuyoutClause(target) * 1.15) / 5000) * 5000
    );

    return {
      id: `offer_loan_${round}_${target.id}_${borrower.id}_${Date.now()}`,
      offerType: 'loan',
      fromTeamId: borrower.id,
      fromTeamName: borrower.name,
      playerId: target.id,
      playerName: `${target.firstName} ${target.lastName}`,
      buyoutAmount: 0,
      loanSalarySharePct: sharePct,
      loanBuyoutOption,
      round,
      reason: target.onLoanList
        ? `Giocatore in Lista Prestiti (copertura ingaggio ${sharePct}%)`
        : `Richiesta di prestito stagionale (copertura ingaggio ${sharePct}%)`,
    };
  }

  return null;
}

export function generateOffersForTransferList(
  teams: Team[],
  userTeam: Team,
  round: number,
  existingOffers: TransferOffer[] = [],
  maxOffers = 2
): TransferOffer[] {
  const listed = userTeam.roster.filter(
    (p) => p.onTransferList && !p.loanedFromTeamId
  );
  if (listed.length === 0 || userTeam.roster.length <= 7) return [];

  const created: TransferOffer[] = [];
  let runningOffers = [...existingOffers];

  for (let i = 0; i < maxOffers; i++) {
    const offer = generateIncomingTransferOffer(
      teams,
      userTeam,
      round,
      runningOffers,
      true
    );
    if (offer) {
      created.push(offer);
      runningOffers = [offer, ...runningOffers];
    }
  }
  return created;
}

export function generateOffersForLoanList(
  teams: Team[],
  userTeam: Team,
  round: number,
  existingOffers: TransferOffer[] = [],
  maxOffers = 2
): TransferOffer[] {
  const listed = userTeam.roster.filter(
    (p) => p.onLoanList && !p.loanedFromTeamId
  );
  if (listed.length === 0 || userTeam.roster.length <= 7) return [];

  const created: TransferOffer[] = [];
  let runningOffers = [...existingOffers];

  for (let i = 0; i < maxOffers; i++) {
    const offer = generateIncomingLoanOffer(
      teams,
      userTeam,
      round,
      runningOffers,
      true
    );
    if (offer) {
      created.push(offer);
      runningOffers = [offer, ...runningOffers];
    }
  }
  return created;
}

export function evaluateLoanRequest(params: {
  player: Player;
  fromTeam: Team;
  toTeam: Team;
  salarySharePct: number;
}): { accepted: boolean; loanSalary: number; message: string } {
  const { player, fromTeam, toTeam, salarySharePct } = params;
  const share = Math.max(50, Math.min(100, salarySharePct));
  const loanSalary = Math.max(
    15000,
    Math.round((player.salary * (share / 100)) / 5000) * 5000
  );

  if (player.loanedFromTeamId) {
    return {
      accepted: false,
      loanSalary,
      message: `${player.lastName} è già in prestito da ${
        player.loanedFromTeamName ?? 'un altro club'
      } e non può essere girato.`,
    };
  }

  if (fromTeam.roster.length <= 10) {
    return {
      accepted: false,
      loanSalary,
      message: `${fromTeam.shortName} ha una rosa troppo corta (${fromTeam.roster.length} giocatori) per cedere ${player.lastName} in prestito.`,
    };
  }

  const toFreeCap = toTeam.budget - calculateWageBill(toTeam.roster);
  if (toFreeCap < loanSalary) {
    return {
      accepted: false,
      loanSalary,
      message: `Spazio salariale insufficiente per coprire la quota prestito (€${loanSalary.toLocaleString(
        'it-IT'
      )}).`,
    };
  }

  const fromCfg = getLeagueConfig(fromTeam.leagueId ?? 'ITA_LBA');
  const toCfg = getLeagueConfig(toTeam.leagueId ?? 'ITA_LBA');
  const sameTier = fromCfg.id === toCfg.id;

  if (
    sameTier &&
    player.rosterSlot === 'starter' &&
    player.overall >= fromCfg.avgOverall + 2
  ) {
    return {
      accepted: false,
      loanSalary,
      message: `${fromTeam.shortName} rifiuta: "${player.lastName} è un titolare fondamentale per la nostra stagione."`,
    };
  }

  let score = 0;
  if (fromCfg.avgOverall > toCfg.avgOverall) score += 35;
  if (player.age <= 23) score += 28;
  if (player.rosterSlot === 'reserve') score += 30;
  else if (player.rosterSlot === 'bench') score += 14;
  if (player.morale < 62) score += 18;
  if (share >= 100) score += 25;
  else if (share >= 75) score += 14;
  if (sameTier) score -= 12;

  if (score < 32) {
    return {
      accepted: false,
      loanSalary,
      message: `${fromTeam.shortName} rifiuta il prestito di ${player.lastName}: prova ad aumentare la quota ingaggio coperta.`,
    };
  }

  return {
    accepted: true,
    loanSalary,
    message: `${fromTeam.shortName} accetta il prestito di ${
      player.firstName
    } ${player.lastName} (quota ingaggio €${loanSalary.toLocaleString(
      'it-IT'
    )})!`,
  };
}

export function evaluatePlayerTrade(params: {
  userTeam: Team;
  rivalTeam: Team;
  offeredPlayer: Player;
  requestedPlayer: Player;
  cashAdjustment: number;
}): { accepted: boolean; message: string } {
  const { userTeam, rivalTeam, offeredPlayer, requestedPlayer, cashAdjustment } =
    params;

  if (offeredPlayer.loanedFromTeamId || requestedPlayer.loanedFromTeamId) {
    return {
      accepted: false,
      message:
        'Non è possibile includere giocatori attualmente in prestito in uno scambio.',
    };
  }

  const userFreeCap = userTeam.budget - calculateWageBill(userTeam.roster);
  const rivalFreeCap = rivalTeam.budget - calculateWageBill(rivalTeam.roster);

  const userCapAfter =
    userFreeCap +
    offeredPlayer.salary -
    requestedPlayer.salary -
    Math.max(0, cashAdjustment);
  if (userCapAfter < 0) {
    return {
      accepted: false,
      message:
        'Spazio salariale o budget insufficiente per completare questo scambio.',
    };
  }
  if (cashAdjustment < 0 && rivalFreeCap < Math.abs(cashAdjustment)) {
    return {
      accepted: false,
      message: `${rivalTeam.shortName} non ha abbastanza liquidità per aggiungere il conguaglio richiesto.`,
    };
  }

  const userLimits = getForeignLimitForLeague(
    userTeam.leagueId ?? 'ITA_LBA',
    userTeam.lbaRosterFormat ?? '6+6'
  );
  const rivalLimits = getForeignLimitForLeague(
    rivalTeam.leagueId ?? 'ITA_LBA',
    rivalTeam.lbaRosterFormat ?? '6+6'
  );

  const rivalLeagueId = rivalTeam.leagueId ?? 'ITA_LBA';
  const userLeagueId = userTeam.leagueId ?? 'ITA_LBA';
  const rivalMaxCap = rivalLimits.maxForeign === 0 ? 0 : rivalLimits.maxForeign + 1;
  const userMaxCap = userLimits.maxForeign === 0 ? 0 : userLimits.maxForeign + 2;

  const rivalForeignBefore = rivalTeam.roster.filter((p) =>
    isPlayerForeignForLeague(p, rivalLeagueId)
  ).length;
  const rivalForeignAfter =
    rivalForeignBefore -
    (isPlayerForeignForLeague(requestedPlayer, rivalLeagueId) ? 1 : 0) +
    (isPlayerForeignForLeague(offeredPlayer, rivalLeagueId) ? 1 : 0);
  if (rivalForeignAfter > rivalForeignBefore && rivalForeignAfter > rivalMaxCap) {
    return {
      accepted: false,
      message: `${rivalTeam.shortName} rifiuta: troppi giocatori stranieri rispetto ai limiti della lega.`,
    };
  }

  const userForeignBefore = userTeam.roster.filter((p) =>
    isPlayerForeignForLeague(p, userLeagueId)
  ).length;
  const userForeignAfter =
    userForeignBefore -
    (isPlayerForeignForLeague(offeredPlayer, userLeagueId) ? 1 : 0) +
    (isPlayerForeignForLeague(requestedPlayer, userLeagueId) ? 1 : 0);
  if (userForeignAfter > userForeignBefore && userForeignAfter > userMaxCap) {
    return {
      accepted: false,
      message:
        'Attenzione: con questo scambio supereresti troppo il limite stranieri del campionato.',
    };
  }

  const playerValue = (p: Player) => {
    const potGap = Math.max(0, getEffectivePotential(p) - p.overall);
    return (
      p.overall * 10 +
      Math.max(0, 29 - p.age) * 3.5 +
      potGap * 5 -
      (p.injuryWeeks > 0 ? 18 : 0)
    );
  };

  const offeredVal = playerValue(offeredPlayer) + cashAdjustment / 12000;
  const requestedVal = playerValue(requestedPlayer);

  if (offeredVal + 8 < requestedVal) {
    return {
      accepted: false,
      message: `${rivalTeam.shortName} rifiuta: valuta ${requestedPlayer.lastName} superiore a ${offeredPlayer.lastName}. Aggiungi un conguaglio o proponi un giocatore più forte.`,
    };
  }

  return {
    accepted: true,
    message: `${rivalTeam.shortName} accetta lo scambio: ${requestedPlayer.lastName} passa a ${userTeam.shortName} per ${offeredPlayer.lastName}!`,
  };
}

export interface BuyoutCounterOfferResult {
  status: 'accepted' | 'countered' | 'final_offer' | 'withdrawn';
  newOfferAmount?: number;
  message: string;
  maxWillingAmount: number;
  nextRounds: number;
  isFinalOffer: boolean;
}

function stableHashVariance(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const normalized = ((Math.abs(hash) % 1000) / 999) * 2 - 1;
  return normalized * 0.03;
}

function computeMaxWillingBuyout(
  offer: TransferOffer,
  buyerTeam: Team,
  player: Player
): number {
  const currentOffer = offer.buyoutAmount;
  if (typeof offer.maxWillingAmount === 'number') {
    return Math.max(currentOffer, offer.maxWillingAmount);
  }

  const baseBuyout = getPlayerBuyoutClause(player);
  const initialOffer = offer.initialBuyoutAmount ?? currentOffer;
  const buyerFreeCap = Math.max(
    0,
    buyerTeam.budget - calculateWageBill(buyerTeam.roster)
  );
  const affordableCeiling = Math.max(
    currentOffer,
    Math.floor(
      Math.min(Math.max(0, buyerTeam.budget - 500000), buyerFreeCap * 1.45) /
        5000
    ) * 5000
  );

  let multiplier = 1.16;
  if (player.overall >= 78) multiplier += 0.12;
  else if (player.overall >= 72) multiplier += 0.07;

  const potGap = Math.max(0, getEffectivePotential(player) - player.overall);
  if (player.age <= 23) multiplier += 0.06;
  if (potGap >= 6) multiplier += 0.08;
  else if (potGap >= 3) multiplier += 0.04;
  if (buyerTeam.budget >= 4000000) multiplier += 0.06;
  if (player.onTransferList) multiplier -= 0.07;
  if (player.morale < 60 || offer.reason?.toLowerCase().includes('scontento')) {
    multiplier -= 0.05;
  }

  multiplier += stableHashVariance(offer.id);

  const rawMax =
    Math.round((Math.max(initialOffer, baseBuyout) * multiplier) / 5000) * 5000;
  return Math.max(
    currentOffer,
    Math.min(Math.max(currentOffer, affordableCeiling), rawMax)
  );
}

export function evaluateBuyoutCounterOffer(params: {
  offer: TransferOffer;
  requestedAmount: number;
  buyerTeam: Team;
  player: Player;
}): BuyoutCounterOfferResult {
  const { offer, requestedAmount, buyerTeam, player } = params;
  const currentOffer = offer.buyoutAmount;
  const req = Math.round(requestedAmount / 5000) * 5000;
  const nextRounds = (offer.negotiationRounds ?? 0) + 1;
  const maxWillingAmount = computeMaxWillingBuyout(offer, buyerTeam, player);

  if (
    req > Math.round(maxWillingAmount * 1.38) ||
    (nextRounds >= 3 && req > Math.round(maxWillingAmount * 1.15))
  ) {
    return {
      status: 'withdrawn',
      message: `${buyerTeam.shortName} ritiene eccessiva la richiesta di €${req.toLocaleString(
        'it-IT'
      )} e si ritira dalla trattativa per ${offer.playerName}.`,
      maxWillingAmount,
      nextRounds,
      isFinalOffer: true,
    };
  }

  const instantAcceptThreshold =
    Math.round((currentOffer + maxWillingAmount) / 2 / 5000) * 5000;
  if (
    req <= maxWillingAmount &&
    (req <= currentOffer + 10000 ||
      req <= instantAcceptThreshold ||
      nextRounds >= 3)
  ) {
    return {
      status: 'accepted',
      newOfferAmount: req,
      message: `${buyerTeam.shortName} accetta la tua controproposta di €${req.toLocaleString(
        'it-IT'
      )} per ${offer.playerName}! Clicca "Accetta e Incassa" per chiudere.`,
      maxWillingAmount,
      nextRounds,
      isFinalOffer: true,
    };
  }

  const target = Math.min(req, maxWillingAmount);
  const stepFraction = nextRounds === 1 ? 0.55 : nextRounds === 2 ? 0.78 : 1.0;
  const gap = Math.max(0, target - currentOffer);
  const step =
    gap > 0 ? Math.max(5000, Math.round((gap * stepFraction) / 5000) * 5000) : 0;
  const newOffer = Math.min(maxWillingAmount, currentOffer + step);

  if (newOffer <= currentOffer) {
    if (req > Math.round(maxWillingAmount * 1.2)) {
      return {
        status: 'withdrawn',
        message: `${buyerTeam.shortName} non ha margine per rilanciare oltre €${currentOffer.toLocaleString(
          'it-IT'
        )} e abbandona la trattativa per ${offer.playerName}.`,
        maxWillingAmount,
        nextRounds,
        isFinalOffer: true,
      };
    }
    return {
      status: 'final_offer',
      newOfferAmount: currentOffer,
      message: `${buyerTeam.shortName} non può spingersi oltre €${currentOffer.toLocaleString(
        'it-IT'
      )}: è la nostra offerta definitiva per ${offer.playerName}.`,
      maxWillingAmount,
      nextRounds,
      isFinalOffer: true,
    };
  }

  if (nextRounds >= 3 || newOffer >= maxWillingAmount) {
    return {
      status: 'final_offer',
      newOfferAmount: newOffer,
      message: `${buyerTeam.shortName} rilancia al massimo fino a €${newOffer.toLocaleString(
        'it-IT'
      )} per ${offer.playerName}: prendere o lasciare.`,
      maxWillingAmount,
      nextRounds,
      isFinalOffer: true,
    };
  }

  return {
    status: 'countered',
    newOfferAmount: newOffer,
    message: `${buyerTeam.shortName} risponde alzando l'offerta a €${newOffer.toLocaleString(
      'it-IT'
    )} per ${offer.playerName}.`,
    maxWillingAmount,
    nextRounds,
    isFinalOffer: false,
  };
}
