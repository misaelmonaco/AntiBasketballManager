import { getLeagueConfig } from '../data/teams';
import {
  CareerSave,
  ContractOptionType,
  ContractRole,
  FreeAgentDecisionOutcome,
  InboxMessage,
  MinutePriority,
  NewsItem,
  PendingFreeAgentOffer,
  Player,
  RivalFreeAgentOffer,
  RosterSlot,
  Team,
} from '../types';
import { applyRosterChangeChemistry } from './clubEngine';
import { evaluateDynamicContractProposal } from './contractNegotiationEngine';
import { applyCashExpense } from './facilitiesEngine';
import { computeCoachTreeBonuses } from './managerSkillTree';
import {
  calculateWageBill,
  getForeignLimitForLeague,
  isPlayerLocalForLeague,
} from './ratings';

const ROLE_ORDER: Record<ContractRole, number> = {
  'Giocatore di rotazione': 0,
  'Sesto uomo': 1,
  'Titolare fisso': 2,
  'Stella della squadra': 3,
};

export interface FreeAgentInterestBreakdown {
  score: number; // 0..100
  minRequiredScore: number;
  meetsMinimum: boolean;
  label: string;
  minAcceptableSalary: number;
  minRole: ContractRole;
  preferredYears: 1 | 2 | 3;
  factors: {
    label: string;
    delta: number;
  }[];
}

export function getFreeAgentMinRequiredScore(player: Player): number {
  if (player.overall >= 79) return 62;
  if (player.overall >= 72) return 58;
  return 54;
}

export function getFreeAgentDecisionDays(player: Player): number {
  if (player.overall >= 78) return 4;
  if (player.overall >= 70) return 3;
  return 2;
}

/**
 * Calcola un punteggio trasparente 0..100 dell'interesse del Free Agent verso un'offerta
 * (usato sia live nella barra NBA 2K-style del modale, sia per confrontare offerte utente vs CPU).
 */
export function computeFreeAgentOfferInterest(params: {
  player: Player;
  team: Team;
  offeredSalary: number;
  contractYears: 1 | 2 | 3;
  promisedRole: ContractRole;
  signingBonus?: number;
  sixMonthExitClause?: boolean;
  contractOption?: ContractOptionType;
  promotionBonus?: number;
  titleBonus?: number;
  clubRank?: number;
  totalTeams?: number;
  coachReputation?: number;
  coachYouthDev?: number;
  salaryDiscountPct?: number;
  faPersuasionPct?: number;
}): FreeAgentInterestBreakdown {
  const {
    player,
    team,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus = 0,
    sixMonthExitClause = false,
    contractOption = 'none',
    promotionBonus = 0,
    titleBonus = 0,
    clubRank = 6,
    totalTeams = 16,
    coachReputation = 60,
    coachYouthDev = 10,
    salaryDiscountPct = 0,
    faPersuasionPct = 0,
  } = params;

  const effectiveSalaryForEval = Math.round(
    offeredSalary * (1 + (salaryDiscountPct + faPersuasionPct * 0.4) / 100)
  );

  const evalRes = evaluateDynamicContractProposal({
    player,
    team,
    offeredSalary: effectiveSalaryForEval,
    contractYears,
    promisedRole,
    signingBonus,
    roundNumber: 1,
    isRenewal: false,
    clubRank,
    totalTeams,
    coachReputation,
    coachYouthDev,
    sixMonthExitClause,
    contractOption,
    promotionBonus,
    titleBonus,
  });

  const effectiveOfferValue =
    effectiveSalaryForEval +
    Math.round(signingBonus * 0.75) +
    Math.round(Math.max(0, promotionBonus) * 0.35) +
    Math.round(Math.max(0, titleBonus) * 0.32);
  const ratio = effectiveOfferValue / Math.max(1, evalRes.minAcceptableSalary);

  // 1. Componente economica (anchor 56 a ratio=1.0)
  let salaryScore: number;
  if (ratio <= 0.65) {
    salaryScore = Math.max(8, Math.round(ratio * 38));
  } else if (ratio < 1.0) {
    salaryScore = Math.round(25 + ((ratio - 0.65) / 0.35) * 31);
  } else {
    salaryScore = Math.min(86, Math.round(56 + Math.min(0.45, ratio - 1.0) * 66));
  }

  const factors: { label: string; delta: number }[] = [];
  const salaryDelta = salaryScore - 56;
  factors.push({
    label: ratio >= 1.05 ? 'Ingaggio ricco' : ratio >= 0.96 ? 'Ingaggio in linea' : 'Ingaggio basso',
    delta: salaryDelta,
  });

  // 2. Ruolo promesso
  const roleDiff = ROLE_ORDER[promisedRole] - ROLE_ORDER[evalRes.minRole];
  const roleDelta = roleDiff < 0 ? roleDiff * 15 : roleDiff > 0 ? Math.min(8, roleDiff * 4) : 2;
  factors.push({
    label: roleDiff < 0 ? `Ruolo sotto attese (${evalRes.minRole})` : `Ruolo (${promisedRole})`,
    delta: roleDelta,
  });

  // 3. Progetto club & prestigio
  const projectDelta = Math.round((evalRes.projectAppeal - 60) * 0.28);
  factors.push({
    label: `Progetto ${team.shortName}`,
    delta: projectDelta,
  });

  // 4. Coppe europee
  let euroDelta = 0;
  if (team.euroCup === 'EL') {
    euroDelta = player.overall >= 74 ? 9 : 5;
    factors.push({ label: 'Vetrina EuroLega', delta: euroDelta });
  } else if (team.euroCup === 'EC') {
    euroDelta = player.overall >= 70 ? 5 : 3;
    factors.push({ label: 'Vetrina EuroCup', delta: euroDelta });
  }

  // 5. Affinità locale / paese
  let localDelta = 0;
  if (isPlayerLocalForLeague(player, team.leagueId ?? 'ITA_LBA')) {
    localDelta = 5;
    factors.push({ label: 'Campionato di casa', delta: localDelta });
  }

  // 6. Durata contratto vs preferenza
  const durationDelta =
    contractYears === evalRes.preferredYears
      ? 4
      : Math.abs(contractYears - evalRes.preferredYears) >= 2
      ? -4
      : 0;
  if (durationDelta !== 0) {
    factors.push({
      label: durationDelta > 0 ? 'Durata gradita' : 'Durata non ideale',
      delta: durationDelta,
    });
  }

  const rawScore = salaryScore + roleDelta + projectDelta + euroDelta + localDelta + durationDelta;
  const score = Math.max(5, Math.min(99, Math.round(rawScore)));
  const minRequiredScore = getFreeAgentMinRequiredScore(player);
  const meetsMinimum = score >= minRequiredScore && ratio >= 0.72;

  let label = 'Offerta lontana';
  if (score >= 82 && meetsMinimum) label = 'Molto interessato';
  else if (score >= 68 && meetsMinimum) label = 'Offerta solida';
  else if (meetsMinimum) label = 'In valutazione';
  else if (score >= 42) label = 'Sotto le aspettative';

  return {
    score,
    minRequiredScore,
    meetsMinimum,
    label,
    minAcceptableSalary: evalRes.minAcceptableSalary,
    minRole: evalRes.minRole,
    preferredYears: evalRes.preferredYears,
    factors,
  };
}

export function computePendingCapHold(
  pendingOffers: PendingFreeAgentOffer[] | undefined,
  excludePlayerId?: string
): { heldSalary: number; heldCash: number } {
  let heldSalary = 0;
  let heldCash = 0;
  for (const offer of pendingOffers ?? []) {
    if (excludePlayerId && offer.playerId === excludePlayerId) continue;
    heldSalary += offer.offeredSalary;
    heldCash += offer.signingBonus;
  }
  return { heldSalary, heldCash };
}

function pickPromisedRoleForCpu(player: Player, team: Team): ContractRole {
  const avgOvr =
    team.roster.length > 0
      ? team.roster.reduce((s, p) => s + p.overall, 0) / team.roster.length
      : 70;
  if (player.overall >= avgOvr + 5) return 'Stella della squadra';
  if (player.overall >= avgOvr) return 'Titolare fisso';
  if (player.overall >= avgOvr - 4) return 'Sesto uomo';
  return 'Giocatore di rotazione';
}

export function generateRivalOffersForFreeAgent(params: {
  player: Player;
  userTeam: Team;
  allTeams: Team[];
  currentDate: string;
  existingRivals?: RivalFreeAgentOffer[];
  maxRivals?: number;
}): RivalFreeAgentOffer[] {
  const {
    player,
    userTeam,
    allTeams,
    currentDate,
    existingRivals = [],
    maxRivals = 2,
  } = params;

  const existingIds = new Set(existingRivals.map((r) => r.teamId));
  const needed = Math.max(0, maxRivals - existingRivals.length);
  if (needed === 0) return existingRivals;

  const candidates = allTeams.filter((t) => {
    if (t.id === userTeam.id || existingIds.has(t.id)) return false;
    if (t.roster.length >= 16) return false;
    const lid = t.leagueId ?? 'ITA_LBA';
    const cfg = getLeagueConfig(lid);
    if (player.overall < cfg.avgOverall - 6 || player.overall > cfg.avgOverall + 11) {
      return false;
    }
    const freeCap = t.budget - calculateWageBill(t.roster);
    if (freeCap < player.salary * 0.78) return false;

    if (lid !== 'EUR_REST') {
      const { maxForeign } = getForeignLimitForLeague(lid, t.lbaRosterFormat ?? '6+6');
      const isLocal = isPlayerLocalForLeague(player, lid);
      if (!isLocal) {
        const curForeign = t.roster.filter((p) => !isPlayerLocalForLeague(p, lid)).length;
        if (curForeign >= maxForeign) return false;
      }
    }
    return true;
  });

  // Preferisce club di prestigio/lega simile (maggior realismo)
  const scored = candidates
    .map((t) => ({
      team: t,
      weight:
        100 -
        Math.abs(t.prestige - userTeam.prestige) +
        (t.leagueId === userTeam.leagueId ? 18 : 0) +
        Math.random() * 30,
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, needed);

  const stepUnit = player.salary < 25_000 ? 1_000 : 5_000;
  const newRivals: RivalFreeAgentOffer[] = scored.map(({ team }) => {
    const freeCap = Math.max(stepUnit, team.budget - calculateWageBill(team.roster));
    const role = pickPromisedRoleForCpu(player, team);
    const years: 1 | 2 | 3 = player.age <= 25 ? 2 : player.age >= 32 ? 1 : 2;
    const mult = 0.92 + Math.random() * 0.22; // 92%..114% del valore di mercato
    const rawSalary = Math.min(freeCap * 0.92, player.salary * mult);
    const salary = Math.max(
      player.salary < 25_000 ? 3_000 : 35_000,
      Math.round(rawSalary / stepUnit) * stepUnit
    );
    const signingBonus =
      player.overall >= 74 && Math.random() < 0.45
        ? Math.round((salary * 0.06) / stepUnit) * stepUnit
        : 0;

    const interest = computeFreeAgentOfferInterest({
      player,
      team,
      offeredSalary: salary,
      contractYears: years,
      promisedRole: role,
      signingBonus,
    });

    return {
      teamId: team.id,
      teamName: team.name,
      teamShort: team.shortName,
      leagueId: team.leagueId ?? 'ITA_LBA',
      euroCup: team.euroCup,
      salary,
      years,
      promisedRole: role,
      signingBonus,
      interestScore: interest.score,
      submittedDate: currentDate,
    };
  });

  return [...existingRivals, ...newRivals].sort(
    (a, b) => b.interestScore - a.interestScore
  );
}

export function createPendingFreeAgentOffer(params: {
  player: Player;
  userTeam: Team;
  allTeams: Team[];
  currentDate: string;
  offeredSalary: number;
  contractYears: 1 | 2 | 3;
  promisedRole: ContractRole;
  signingBonus: number;
  sixMonthExitClause?: boolean;
  contractOption?: ContractOptionType;
  promotionBonus?: number;
  titleBonus?: number;
  interest: FreeAgentInterestBreakdown;
}): PendingFreeAgentOffer {
  const {
    player,
    userTeam,
    allTeams,
    currentDate,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause,
    contractOption,
    promotionBonus,
    titleBonus,
    interest,
  } = params;

  const totalDays = getFreeAgentDecisionDays(player);
  const initialRivalCount = player.overall >= 76 ? 2 : 1;
  const rivalOffers = generateRivalOffersForFreeAgent({
    player,
    userTeam,
    allTeams,
    currentDate,
    maxRivals: initialRivalCount,
  });

  return {
    id: `fa_bid_${player.id}_${Date.now()}`,
    playerId: player.id,
    playerName: `${player.firstName} ${player.lastName}`,
    playerPosition: player.primaryPosition,
    playerOverall: player.overall,
    playerAge: player.age,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause,
    contractOption,
    promotionBonus,
    titleBonus,
    userInterestScore: interest.score,
    minRequiredScore: interest.minRequiredScore,
    daysRemaining: totalDays,
    totalDays,
    createdDate: currentDate,
    rivalOffers,
    lastUpdateNote:
      rivalOffers.length > 0
        ? `${rivalOffers.length} ${rivalOffers.length === 1 ? 'club rivale è' : 'club rivali sono'} già sul giocatore.`
        : 'Al momento sei l’unico club ad aver presentato un’offerta ufficiale.',
  };
}

function buildSignedPlayer(
  player: Player,
  team: Team,
  salary: number,
  contractYears: 1 | 2 | 3,
  promisedRole: ContractRole,
  signedDate: string,
  sixMonthExitClause?: boolean,
  contractOption?: ContractOptionType,
  promotionBonus?: number,
  titleBonus?: number
): Player {
  const activeCount = team.roster.filter((p) => p.rosterSlot !== 'reserve').length;
  return {
    ...player,
    salary,
    contractYears,
    sixMonthExitClause: sixMonthExitClause || undefined,
    contractOption: contractYears >= 2 && contractOption && contractOption !== 'none' ? contractOption : undefined,
    promotionBonus: promotionBonus && promotionBonus > 0 ? promotionBonus : undefined,
    titleBonus: titleBonus && titleBonus > 0 ? titleBonus : undefined,
    contractSignedDate: signedDate,
    promisedRole,
    buyoutClause: Math.round(salary * contractYears * 0.65),
    rosterSlot: (activeCount < 12 ? 'bench' : 'reserve') as RosterSlot,
    minutePriority: (promisedRole === 'Stella della squadra' ||
    promisedRole === 'Titolare fisso'
      ? 'Alta'
      : promisedRole === 'Sesto uomo'
      ? 'Media'
      : 'Bassa') as MinutePriority,
  };
}

/**
 * Avanza di 1 giorno tutte le trattative Free Agency aperte in Offseason:
 * - Decrementa `daysRemaining`
 * - Durante l'attesa le CPU possono entrare o rilanciare (avvisando in Inbox se ti superano)
 * - A scadenza (o se `forceResolve` al passaggio in Regular Season) chiude la firma!
 */
export function advancePendingFreeAgentOffersOneDay(params: {
  career: CareerSave;
  teams: Team[];
  freeAgents: Player[];
  nextDate: string;
  forceResolve?: boolean;
}): {
  teams: Team[];
  freeAgents: Player[];
  pendingOffers: PendingFreeAgentOffer[];
  outcomes: FreeAgentDecisionOutcome[];
  scoutedPlayerIds: string[];
  news: NewsItem[];
  messages: InboxMessage[];
  toast?: string;
} {
  const { career, nextDate, forceResolve = false } = params;
  const existingOffers = career.pendingFreeAgentOffers ?? [];
  if (existingOffers.length === 0) {
    return {
      teams: params.teams,
      freeAgents: params.freeAgents,
      pendingOffers: [],
      outcomes: [],
      scoutedPlayerIds: career.scoutedPlayerIds,
      news: [],
      messages: [],
    };
  }

  let teams = params.teams;
  let freeAgents = params.freeAgents;
  const scoutedSet = new Set(career.scoutedPlayerIds);
  const remainingOffers: PendingFreeAgentOffer[] = [];
  const outcomes: FreeAgentDecisionOutcome[] = [];
  const news: NewsItem[] = [];
  const messages: InboxMessage[] = [];
  let toast: string | undefined;

  const bonuses = computeCoachTreeBonuses(career.managerProfile);

  for (const offer of existingOffers) {
    const player = freeAgents.find((p) => p.id === offer.playerId);
    const userTeam = teams.find((t) => t.id === career.userTeamId);
    if (!player || !userTeam) {
      // Giocatore non più disponibile
      continue;
    }

    const nextDays = forceResolve ? 0 : Math.max(0, offer.daysRemaining - 1);

    // Ricalcola interesse utente aggiornato
    const userInterest = computeFreeAgentOfferInterest({
      player,
      team: userTeam,
      offeredSalary: offer.offeredSalary,
      contractYears: offer.contractYears,
      promisedRole: offer.promisedRole,
      signingBonus: offer.signingBonus,
      sixMonthExitClause: offer.sixMonthExitClause,
      contractOption: offer.contractOption,
      promotionBonus: offer.promotionBonus,
      titleBonus: offer.titleBonus,
      coachReputation: career.managerProfile?.reputation ?? 60,
      coachYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
      salaryDiscountPct: bonuses.salaryDiscountPct,
      faPersuasionPct: bonuses.faPersuasionPct,
    });

    let rivals = [...offer.rivalOffers];
    let updateNote = offer.lastUpdateNote;

    // Se la trattativa continua, le CPU possono rilanciare o aggiungersi
    if (nextDays > 0) {
      const prevTopRival = rivals[0]?.interestScore ?? 0;

      // 30% di probabilità che entri un nuovo club rivale (fino a max 3)
      if (rivals.length < 3 && Math.random() < 0.3) {
        rivals = generateRivalOffersForFreeAgent({
          player,
          userTeam,
          allTeams: teams,
          currentDate: nextDate,
          existingRivals: rivals,
          maxRivals: rivals.length + 1,
        });
      } else if (rivals.length > 0 && Math.random() < 0.38) {
        // Un rivale vicino all'offerta utente rilancia del +6%..+10% se ha spazio salariale
        const candidateIdx = rivals.findIndex(
          (r) => r.interestScore <= userInterest.score + 4 && r.interestScore >= userInterest.score - 14
        );
        if (candidateIdx >= 0) {
          const r = rivals[candidateIdx];
          const rivalTeam = teams.find((t) => t.id === r.teamId);
          if (rivalTeam) {
            const freeCap = rivalTeam.budget - calculateWageBill(rivalTeam.roster);
            const step = player.salary < 25_000 ? 1_000 : 5_000;
            const bumpedSalary = Math.round((r.salary * 1.08) / step) * step;
            if (bumpedSalary <= freeCap * 0.95) {
              const newRivalInterest = computeFreeAgentOfferInterest({
                player,
                team: rivalTeam,
                offeredSalary: bumpedSalary,
                contractYears: r.years,
                promisedRole: r.promisedRole,
                signingBonus: r.signingBonus,
              });
              rivals[candidateIdx] = {
                ...r,
                salary: bumpedSalary,
                interestScore: newRivalInterest.score,
                submittedDate: nextDate,
              };
              rivals.sort((a, b) => b.interestScore - a.interestScore);
              updateNote = `${r.teamShort} ha rilanciato a €${bumpedSalary.toLocaleString('it-IT')}/anno!`;
            }
          }
        }
      }

      const newTopRival = rivals[0];
      if (
        newTopRival &&
        newTopRival.interestScore > userInterest.score &&
        prevTopRival <= userInterest.score
      ) {
        messages.push({
          id: `msg_fa_outbid_${player.id}_${nextDate}`,
          category: 'mercato',
          senderName: 'Direttore Sportivo',
          senderRole: 'Aggiornamento Free Agency',
          subject: `Rilancio su ${offer.playerName}: ${newTopRival.teamShort} è in vantaggio`,
          body: `${newTopRival.teamName} ha presentato un'offerta da €${newTopRival.salary.toLocaleString('it-IT')}/anno (${newTopRival.years} ${newTopRival.years === 1 ? 'anno' : 'anni'}, ${newTopRival.promisedRole}) superando la nostra proposta.\nMancano ${nextDays} ${nextDays === 1 ? 'giorno' : 'giorni'} alla decisione: valuta se rilanciare dalla schermata Free Agent.`,
          date: nextDate,
          round: career.currentRound,
          read: false,
          urgent: true,
          actionTab: 'market',
          actionLabel: 'Gestisci Offerta',
          playerId: player.id,
        });
      }

      remainingOffers.push({
        ...offer,
        userInterestScore: userInterest.score,
        daysRemaining: nextDays,
        rivalOffers: rivals,
        lastUpdateNote: updateNote,
      });
      continue;
    }

    // DECISION DAY (daysRemaining === 0)
    const bestRival = rivals[0];
    const userQualifies =
      userInterest.meetsMinimum &&
      calculateWageBill(userTeam.roster) + offer.offeredSalary <= userTeam.budget;
    const rivalQualifies = Boolean(
      bestRival && bestRival.interestScore >= offer.minRequiredScore
    );

    const userWins =
      userQualifies &&
      (!rivalQualifies || userInterest.score >= (bestRival?.interestScore ?? 0));

    if (userWins) {
      const signedPlayer = buildSignedPlayer(
        player,
        userTeam,
        offer.offeredSalary,
        offer.contractYears,
        offer.promisedRole,
        nextDate,
        offer.sixMonthExitClause,
        offer.contractOption,
        offer.promotionBonus,
        offer.titleBonus
      );
      teams = teams.map((t) => {
        if (t.id !== userTeam.id) return t;
        const spent = applyCashExpense(t, offer.signingBonus);
        return applyRosterChangeChemistry(
          {
            ...t,
            cash: spent.cash,
            budget: Math.max(200_000, spent.budget),
            roster: [...t.roster, signedPlayer],
          },
          'sign',
          signedPlayer
        );
      });
      freeAgents = freeAgents.filter((p) => p.id !== player.id);
      scoutedSet.add(player.id);

      news.push({
        id: `news_fa_signed_${player.id}_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato',
        title: `UFFICIALE: ${userTeam.shortName} vince la corsa per ${offer.playerName}`,
        body: `Dopo ${offer.totalDays} giorni di trattative${
          rivals.length > 0 ? ` battendo la concorrenza di ${rivals[0].teamName}` : ''
        }, ${offer.playerName} firma con ${userTeam.name} (€${offer.offeredSalary.toLocaleString('it-IT')} × ${offer.contractYears} ${offer.contractYears === 1 ? 'anno' : 'anni'}, ${offer.promisedRole}).`,
      });
      messages.push({
        id: `msg_fa_won_${player.id}_${nextDate}`,
        category: 'mercato',
        senderName: `${offer.playerName} (Agente)`,
        senderRole: 'Firma Ufficiale',
        subject: `ACCORDO CHIUSO: ${offer.playerName} ha scelto ${userTeam.shortName}!`,
        body: `${offer.playerName} ha accettato la tua offerta (€${offer.offeredSalary.toLocaleString('it-IT')}/anno per ${offer.contractYears} ${offer.contractYears === 1 ? 'anno' : 'anni'}, ruolo ${offer.promisedRole})${
          rivals.length > 0
            ? `, preferendo il tuo progetto alle offerte di ${rivals.map((r) => r.teamShort).join(', ')}.`
            : '.'
        } Il giocatore è già aggregato al roster.`,
        date: nextDate,
        round: career.currentRound,
        read: false,
        urgent: true,
        actionTab: 'roster',
        actionLabel: 'Vai al Roster',
        playerId: player.id,
      });
      toast = `${offer.playerName} ha accettato la tua offerta!`;
      outcomes.push({
        id: `fa_out_${player.id}_${nextDate}`,
        playerId: player.id,
        playerName: offer.playerName,
        playerPosition: offer.playerPosition,
        playerOverall: offer.playerOverall,
        outcome: 'signed_user',
        date: nextDate,
        winnerTeamName: userTeam.name,
        winnerTeamShort: userTeam.shortName,
        winningSalary: offer.offeredSalary,
        winningYears: offer.contractYears,
        userOfferedSalary: offer.offeredSalary,
        userInterestScore: userInterest.score,
        winningInterestScore: userInterest.score,
        summary:
          rivals.length > 0
            ? `Ha scelto ${userTeam.shortName} battendo la concorrenza di ${rivals[0].teamName} (${rivals[0].interestScore}%).`
            : `Ha accettato con entusiasmo l'offerta di ${userTeam.shortName}.`,
      });
    } else if (rivalQualifies && bestRival) {
      const winnerTeam = teams.find((t) => t.id === bestRival.teamId);
      if (winnerTeam) {
        const signedPlayer = buildSignedPlayer(
          player,
          winnerTeam,
          bestRival.salary,
          bestRival.years,
          bestRival.promisedRole,
          nextDate
        );
        teams = teams.map((t) =>
          t.id === winnerTeam.id ? { ...t, roster: [...t.roster, signedPlayer] } : t
        );
        freeAgents = freeAgents.filter((p) => p.id !== player.id);
      }
      news.push({
        id: `news_fa_lost_${player.id}_${Date.now()}`,
        round: career.currentRound,
        category: 'Mercato',
        title: `Free Agency: ${offer.playerName} sceglie ${bestRival.teamShort}`,
        body: `${bestRival.teamName} si aggiudica ${offer.playerName} con un accordo da €${bestRival.salary.toLocaleString('it-IT')}/anno (${bestRival.years} ${bestRival.years === 1 ? 'anno' : 'anni'}), superando l'offerta di ${userTeam.shortName}.`,
      });
      messages.push({
        id: `msg_fa_lost_${player.id}_${nextDate}`,
        category: 'mercato',
        senderName: 'Direttore Sportivo',
        senderRole: 'Esito Trattativa',
        subject: `Trattativa sfumata: ${offer.playerName} firma con ${bestRival.teamName}`,
        body: `${offer.playerName} ha preferito la proposta di ${bestRival.teamName} (€${bestRival.salary.toLocaleString('it-IT')}/anno, interesse ${bestRival.interestScore}% contro il nostro ${userInterest.score}%).\nLo spazio salariale prenotato (€${offer.offeredSalary.toLocaleString('it-IT')}) è tornato immediatamente disponibile.`,
        date: nextDate,
        round: career.currentRound,
        read: false,
        actionTab: 'market',
        actionLabel: 'Torna sul Mercato',
      });
      toast = toast ?? `${offer.playerName} ha scelto ${bestRival.teamShort}.`;
      outcomes.push({
        id: `fa_out_${player.id}_${nextDate}`,
        playerId: player.id,
        playerName: offer.playerName,
        playerPosition: offer.playerPosition,
        playerOverall: offer.playerOverall,
        outcome: 'signed_rival',
        date: nextDate,
        winnerTeamName: bestRival.teamName,
        winnerTeamShort: bestRival.teamShort,
        winningSalary: bestRival.salary,
        winningYears: bestRival.years,
        userOfferedSalary: offer.offeredSalary,
        userInterestScore: userInterest.score,
        winningInterestScore: bestRival.interestScore,
        summary: `Ha preferito ${bestRival.teamName} (€${bestRival.salary.toLocaleString('it-IT')}/anno, interesse ${bestRival.interestScore}% vs nostro ${userInterest.score}%).`,
      });
    } else {
      messages.push({
        id: `msg_fa_expired_${player.id}_${nextDate}`,
        category: 'mercato',
        senderName: `${offer.playerName} (Agente)`,
        senderRole: 'Esito Trattativa',
        subject: `${offer.playerName} rifiuta le offerte e resta Free Agent`,
        body: `Nessuna delle proposte ricevute ha raggiunto le aspettative di ${offer.playerName} (interesse ${userInterest.score}% vs soglia minima ${offer.minRequiredScore}%). Il budget impegnato è stato liberato e puoi eventualmente ripresentare un'offerta migliore.`,
        date: nextDate,
        round: career.currentRound,
        read: false,
        actionTab: 'market',
        actionLabel: 'Torna sul Mercato',
      });
      toast = toast ?? `${offer.playerName} ha rifiutato le offerte (resta Free Agent).`;
      outcomes.push({
        id: `fa_out_${player.id}_${nextDate}`,
        playerId: player.id,
        playerName: offer.playerName,
        playerPosition: offer.playerPosition,
        playerOverall: offer.playerOverall,
        outcome: 'rejected',
        date: nextDate,
        userOfferedSalary: offer.offeredSalary,
        userInterestScore: userInterest.score,
        summary: `Nessuna offerta ha raggiunto la soglia minima (${offer.minRequiredScore}%): resta Free Agent.`,
      });
    }
  }

  return {
    teams,
    freeAgents,
    pendingOffers: remainingOffers,
    outcomes,
    scoutedPlayerIds: Array.from(scoutedSet),
    news,
    messages,
    toast,
  };
}
