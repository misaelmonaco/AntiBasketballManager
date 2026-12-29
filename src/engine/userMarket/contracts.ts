import { CareerSave, MinutePriority, PendingFreeAgentOffer, Player, Team } from '../../types';
import { daysBetween } from '../calendarUtils';
import { applyRosterChangeChemistry } from '../clubEngine';
import {
  computeFreeAgentOfferInterest,
  computePendingCapHold,
  createPendingFreeAgentOffer,
} from '../freeAgencyEngine';
import { computeCoachTreeBonuses } from '../managerSkillTree';
import { calculateBuyout, calculateWageBill } from '../ratings';
import { evaluateContractOffer } from '../transferEvaluationEngine';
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

/** Contratti dell'utente: tagli, svincolati, rinnovi e uscite anticipate. */

const MIN_ROSTER = 7;
const EXIT_CLAUSE_DAYS = 180;
const MAX_PENDING_OFFERS = 5;

export function cutPlayer(career: CareerSave, playerId: string): MarketAction<ActionReply> {
  const team = getUserTeam(career);
  if (!team) return refuse('Squadra non trovata.');
  if (team.roster.length <= MIN_ROSTER) {
    return refuseWithToast('Impossibile tagliare: servono almeno 7 giocatori a roster.');
  }
  const player = team.roster.find((p) => p.id === playerId);
  if (!player) return refuse('Giocatore non trovato.');
  if (player.loanedFromTeamId) {
    return refuseWithToast(
      `${fullName(player)} è in prestito da ${
        player.loanedFromTeamName ?? 'un altro club'
      }: non puoi tagliarlo, rientrerà a fine stagione.`
    );
  }

  const severance = calculateBuyout(player);
  const teams = updateTeams(career, {
    [team.id]: (t) => {
      const paid = payExpense(
        career,
        t,
        {
          category: 'signing_bonus',
          label: `Buonuscita taglio ${player.lastName}`,
          amount: severance,
        },
        500000
      );
      return applyRosterChangeChemistry(
        { ...paid, roster: withoutPlayer(t, playerId) },
        'cut',
        player
      );
    },
  });
  const news = createMarketNews(
    career,
    'cut',
    `${team.shortName}: risolto il contratto con ${player.lastName}`,
    `${team.name} ha tagliato ${fullName(player)} pagando una buonuscita di ${euro(severance)}.`
  );
  return {
    result: { ok: true, message: 'Giocatore tagliato con successo.' },
    career: {
      ...career,
      teams,
      freeAgents: [{ ...leaveTeam(player, team), rosterSlot: 'bench' }, ...career.freeAgents],
      news: addNews(career, [news]),
    },
    toast: `${player.lastName} tagliato (buonuscita ${euro(severance)}).`,
  };
}

/** D'estate lo svincolato valuta per qualche giorno, con offerte rivali: nuova offerta o rilancio. */
function submitOffseasonOffer(
  career: CareerSave,
  team: Team,
  player: Player,
  proposal: ContractProposal
): MarketAction<OfferReply & { pending?: boolean }> {
  const pendingOffers = career.pendingFreeAgentOffers ?? [];
  const existing = pendingOffers.find((o) => o.playerId === player.id);
  if (!existing && pendingOffers.length >= MAX_PENDING_OFFERS) {
    return declineOffer(
      'Puoi avere al massimo 5 trattative Free Agency aperte contemporaneamente. Ritira o attendi l’esito di un’offerta.'
    );
  }
  const { salaryDiscountPct, faPersuasionPct } = computeCoachTreeBonuses(career.managerProfile);
  const interest = computeFreeAgentOfferInterest({
    player,
    team,
    ...proposal,
    ...getClubAppeal(career, team),
    salaryDiscountPct,
    faPersuasionPct,
  });
  const terms = {
    ...proposal,
    promotionBonus: proposal.promotionBonus || undefined,
    titleBonus: proposal.titleBonus || undefined,
  };

  if (existing) {
    const { score } = interest;
    const { daysRemaining } = existing;
    const updated: PendingFreeAgentOffer = {
      ...existing,
      ...terms,
      userInterestScore: score,
      minRequiredScore: interest.minRequiredScore,
      lastUpdateNote: `Offerta aggiornata a ${euro(
        proposal.offeredSalary
      )}/anno (interesse ${score}%).`,
    };
    return {
      result: {
        accepted: true,
        pending: true,
        message: `Offerta aggiornata per ${fullName(
          player
        )} (interesse ${score}%). Deciderà tra ${daysRemaining} ${
          daysRemaining === 1 ? 'giorno' : 'giorni'
        }.`,
      },
      career: {
        ...career,
        pendingFreeAgentOffers: pendingOffers.map((o) =>
          o.playerId === player.id ? updated : o
        ),
      },
      toast: `Rilancio inviato per ${player.lastName} (interesse ${score}% • ${daysRemaining}g alla decisione).`,
    };
  }

  const offer = createPendingFreeAgentOffer({
    player,
    userTeam: team,
    allTeams: career.teams,
    currentDate: getToday(career),
    ...terms,
    interest,
  });
  return {
    result: {
      accepted: true,
      pending: true,
      message: `Offerta ufficiale presentata a ${fullName(player)} (interesse ${
        interest.score
      }%). Valuterà tutte le proposte per ${offer.daysRemaining} giorni.`,
    },
    career: { ...career, pendingFreeAgentOffers: [offer, ...pendingOffers] },
    toast: `Offerta inviata a ${player.lastName}: valuterà per ${offer.daysRemaining} giorni.`,
  };
}

function getStartingPriority(proposal: ContractProposal): MinutePriority {
  switch (proposal.promisedRole) {
    case 'Stella della squadra':
    case 'Titolare fisso':
      return 'Alta';
    case 'Sesto uomo':
      return 'Media';
    default:
      return 'Bassa';
  }
}

/** Offerta a uno svincolato: d'estate si apre una trattativa, in stagione risponde subito. */
export function negotiateFreeAgent(
  career: CareerSave,
  playerId: string,
  proposal: ContractProposal
): MarketAction<OfferReply & { pending?: boolean }> {
  const team = getUserTeam(career);
  const player = career.freeAgents.find((p) => p.id === playerId);
  if (!team || !player) return declineOffer('Giocatore o squadra non trovati.');

  const { offeredSalary, contractYears, signingBonus } = proposal;
  const wages = calculateWageBill(team.roster);
  const { heldSalary } = computePendingCapHold(career.pendingFreeAgentOffers ?? [], playerId);
  if (wages + heldSalary + offeredSalary > team.budget) {
    return declineOffer(
      heldSalary > 0
        ? `Budget ingaggi insufficiente (hai già ${euro(
            heldSalary
          )} impegnati in altre trattative pendenti)!`
        : 'Budget salariale insufficiente per coprire questo ingaggio!'
    );
  }
  if (career.phase === 'offseason') return submitOffseasonOffer(career, team, player, proposal);

  if (wages + offeredSalary + signingBonus > team.budget) {
    return declineOffer('Budget insufficiente per coprire stipendio e bonus alla firma!');
  }
  // L'abilità del coach nelle trattative fa pesare di più l'offerta
  const { salaryDiscountPct, faPersuasionPct } = computeCoachTreeBonuses(career.managerProfile);
  const evaluation = evaluateContractOffer({
    player,
    team,
    ...proposal,
    offeredSalary: Math.round(
      offeredSalary * (1 + (salaryDiscountPct + faPersuasionPct * 0.4) / 100)
    ),
    isRenewal: false,
    ...getClubAppeal(career, team),
  });
  if (!evaluation.accepted) return { result: evaluation };

  const signed: Player = {
    ...signContract(player, proposal, getToday(career)),
    rosterSlot: getArrivalSlot(team),
    minutePriority: getStartingPriority(proposal),
  };
  const teams = updateTeams(career, {
    [team.id]: (t) => {
      const paid = payExpense(
        career,
        t,
        {
          category: 'signing_bonus',
          label: `Bonus firma ${player.lastName}`,
          amount: signingBonus,
        },
        200000
      );
      return applyRosterChangeChemistry(
        { ...paid, roster: [...t.roster, signed] },
        'sign',
        signed
      );
    },
  });
  const duration = { 1: 'annuale', 2: 'biennale', 3: 'triennale' }[contractYears];
  const news = createMarketNews(
    career,
    'sign',
    `UFFICIALE: ${team.shortName} firma ${fullName(player)}`,
    `Colpo di mercato per ${team.name}: accordo ${duration} da ${euro(offeredSalary)} (${
      proposal.promisedRole
    })${proposal.sixMonthExitClause ? ' con clausola di uscita a 6 mesi' : ''}.`
  );
  return {
    result: evaluation,
    career: {
      ...career,
      teams,
      freeAgents: career.freeAgents.filter((p) => p.id !== playerId),
      scoutedPlayerIds: markAsScouted(career, playerId),
      news: addNews(career, [news]),
    },
    toast: `${fullName(player)} ha firmato!`,
  };
}

export function withdrawFreeAgentOffer(
  career: CareerSave,
  playerId: string
): MarketAction<void> {
  const offers = career.pendingFreeAgentOffers ?? [];
  const existing = offers.find((o) => o.playerId === playerId);
  if (!existing) return { result: undefined };
  return {
    result: undefined,
    career: {
      ...career,
      pendingFreeAgentOffers: offers.filter((o) => o.playerId !== playerId),
    },
    toast: `Offerta per ${existing.playerName} ritirata. Spazio salariale liberato.`,
  };
}

/** Rinnovo; in regular season è un'estensione, una sola per giocatore a stagione. */
export function renewContract(
  career: CareerSave,
  playerId: string,
  proposal: ContractProposal
): MarketAction<OfferReply> {
  const team = getUserTeam(career);
  const player = team?.roster.find((p) => p.id === playerId);
  if (!team || !player) return declineOffer('Giocatore non trovato.');

  const isMidSeasonExtension = career.phase === 'regular';
  if (isMidSeasonExtension && player.extendedSeasonYear === career.seasonYear) {
    return declineOffer(
      `${player.lastName} ha già firmato un'estensione in questa stagione.`
    );
  }
  const { offeredSalary, signingBonus } = proposal;
  const otherWages = calculateWageBill(team.roster) - player.salary;
  if (otherWages + offeredSalary + signingBonus > team.budget) {
    return declineOffer('Budget salariale insufficiente per questo rinnovo.');
  }
  const evaluation = evaluateContractOffer({
    player,
    team,
    ...proposal,
    isRenewal: true,
    ...getClubAppeal(career, team),
    isMidSeasonExtension,
  });
  if (!evaluation.accepted) return { result: evaluation };

  const teams = updateTeams(career, {
    [team.id]: (t) =>
      updatePlayer(
        payExpense(
          career,
          t,
          {
            category: 'signing_bonus',
            label: `Bonus rinnovo ${player.lastName}`,
            amount: signingBonus,
          },
          200000
        ),
        playerId,
        (p) => ({
          ...signContract(p, proposal, getToday(career), {
            extendedSeasonYear: isMidSeasonExtension ? career.seasonYear : p.extendedSeasonYear,
          }),
          morale: Math.min(100, (p.morale ?? 78) + 6),
        })
      ),
  });
  return {
    result: evaluation,
    career: { ...career, teams },
    toast: isMidSeasonExtension
      ? `Estensione contrattuale firmata con ${player.lastName}!`
      : `Contratto di ${player.lastName} rinnovato!`,
  };
}

/** Uscita gratuita prevista dal contratto, dal sesto mese in poi. */
export function exerciseExitClause(
  career: CareerSave,
  playerId: string
): MarketAction<ActionReply> {
  const team = getUserTeam(career);
  const player = team?.roster.find((p) => p.id === playerId);
  if (!team || !player) return refuse('Giocatore non trovato.');
  if (!player.sixMonthExitClause) {
    return refuse('Questo contratto non prevede la clausola di uscita a 6 mesi.');
  }
  if (team.roster.length <= MIN_ROSTER) {
    return refuse('Roster minimo di 7 giocatori: impossibile esercitare l’uscita ora.');
  }
  // Senza data di firma (vecchi salvataggi) vale la giornata di campionato
  const elapsedDays = player.contractSignedDate
    ? daysBetween(player.contractSignedDate, getToday(career))
    : career.currentRound >= 15
    ? EXIT_CLAUSE_DAYS
    : 0;
  if (elapsedDays < EXIT_CLAUSE_DAYS) {
    return refuse(
      `Clausola di uscita esercitabile tra ${
        EXIT_CLAUSE_DAYS - elapsedDays
      } giorni (al compimento dei 6 mesi).`
    );
  }

  const released: Player = {
    ...leaveTeam(player, team),
    sixMonthExitClause: undefined,
    contractSignedDate: undefined,
    rosterSlot: 'reserve',
    targetMinutes: 0,
    benchOrder: undefined,
  };
  const news = createMarketNews(
    career,
    'exit6m',
    `USCITA 6 MESI: ${fullName(player)} lascia ${team.shortName}`,
    `Esercitata la clausola di uscita semestrale gratuita per ${fullName(
      player
    )}, ora Free Agent.`
  );
  return {
    result: {
      ok: true,
      message: `${player.lastName} liberato tramite clausola di uscita a 6 mesi.`,
    },
    career: {
      ...career,
      teams: updateTeams(career, {
        [team.id]: (t) => ({ ...t, roster: withoutPlayer(t, playerId) }),
      }),
      freeAgents: [released, ...career.freeAgents],
      news: addNews(career, [news]),
    },
    toast: `Clausola uscita 6 mesi esercitata: ${player.lastName} liberato a costo zero.`,
  };
}
