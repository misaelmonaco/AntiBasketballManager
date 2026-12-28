import {
  CareerSave,
  InboxMessage,
  IncomingTradeProposal,
  LeagueId,
  NewsItem,
  Player,
  Team,
  TransferOffer,
} from '../types';
import {
  autoBalanceRotationMinutes,
  autoFixRosterLineup,
  calculateWageBill,
  formatEuro,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
} from './ratings';
import { generateIncomingTransferOffer } from './transferEvaluationEngine';

function computePlayerTradeValue(p: Player): number {
  const ageBonus = p.age <= 24 ? 14 : p.age <= 28 ? 6 : p.age >= 33 ? -12 : 0;
  return p.overall * 4 + ageBonus - p.salary / 35000;
}

/**
 * Esegue l'evento speciale Trade Deadline Day (15 Febbraio):
 * - genera 1-2 proposte di scambio dirette rivolte al club utente
 * - attiva eventuali offerte last-minute di buyout/prestito
 * - conclude 1-2 scambi reali CPU-vs-CPU tra squadre rivali
 * - invia un avviso urgente in Inbox e notizie dedicate
 */
export function runTradeDeadlineDayEvent(params: {
  career: CareerSave;
  currentDate: string;
}): {
  teams: Team[];
  incomingTradeProposals: IncomingTradeProposal[];
  incomingOffers: TransferOffer[];
  news: NewsItem[];
  messages: InboxMessage[];
} {
  const { career, currentDate } = params;
  let teams = [...career.teams];
  const userTeam = teams.find((t) => t.id === career.userTeamId);
  const existingProposals = [...(career.incomingTradeProposals ?? [])];
  const existingOffers = [...career.incomingOffers];
  const generatedProposals: IncomingTradeProposal[] = [];
  const generatedOffers: TransferOffer[] = [];
  const newsItems: NewsItem[] = [];
  const inboxMessages: InboxMessage[] = [];

  if (!career.observerMode && userTeam && userTeam.roster.length >= 10) {
    const userLeagueId: LeagueId = userTeam.leagueId ?? 'ITA_LBA';
    const eligibleTargets = userTeam.roster
      .filter((p) => !p.loanedFromTeamId && p.injuryWeeks === 0)
      .sort((a, b) => Number(Boolean(b.onTransferList)) - Number(Boolean(a.onTransferList)) || b.overall - a.overall);

    const rivals = teams
      .filter(
        (t) =>
          t.id !== userTeam.id &&
          (t.leagueId ?? 'ITA_LBA') === userLeagueId &&
          t.roster.length >= 10
      )
      .sort(() => Math.random() - 0.5);

    for (const rival of rivals) {
      if (generatedProposals.length >= 2) break;
      const offered = [...rival.roster]
        .filter((p) => !p.loanedFromTeamId && p.injuryWeeks === 0)
        .sort((a, b) => b.overall - a.overall)
        .find((op) =>
          eligibleTargets.some(
            (req) =>
              Math.abs(req.overall - op.overall) <= 5 &&
              !existingProposals.some(
                (ep) => ep.fromTeamId === rival.id && ep.requestedPlayerId === req.id
              )
          )
        );
      if (!offered) continue;

      const requested = eligibleTargets.find(
        (req) =>
          Math.abs(req.overall - offered.overall) <= 5 &&
          !generatedProposals.some((gp) => gp.requestedPlayerId === req.id)
      );
      if (!requested) continue;

      const valDiff = computePlayerTradeValue(requested) - computePlayerTradeValue(offered);
      const rawCash = Math.round((valDiff * 3500) / 5000) * 5000;
      const cashAdjustment = Math.max(-75000, Math.min(95000, rawCash));

      const proposal: IncomingTradeProposal = {
        id: `tdd_trade_${career.seasonYear}_${rival.id}_${requested.id}`,
        fromTeamId: rival.id,
        fromTeamName: rival.name,
        fromTeamShort: rival.shortName,
        offeredPlayerId: offered.id,
        offeredPlayerName: `${offered.firstName} ${offered.lastName}`,
        offeredPlayerPosition: offered.primaryPosition,
        offeredPlayerOverall: offered.overall,
        offeredPlayerAge: offered.age,
        offeredPlayerSalary: offered.salary,
        requestedPlayerId: requested.id,
        requestedPlayerName: `${requested.firstName} ${requested.lastName}`,
        requestedPlayerOverall: requested.overall,
        cashAdjustment,
        reason: requested.onTransferList
          ? `Offerta last-minute per ${requested.lastName} dalla lista trasferimenti.`
          : `Chiusura mercato invernale: scambio tecnico per rinforzare il reparto ${requested.primaryPosition}.`,
        createdDate: currentDate,
        isDeadlineOffer: true,
      };
      generatedProposals.push(proposal);
    }

    // Genera 1 offerta last-minute di buyout/prestito
    const extraOffer = generateIncomingTransferOffer(
      teams,
      userTeam,
      career.currentRound,
      existingOffers,
      userTeam.roster.some((p) => p.onTransferList)
    );
    if (extraOffer) {
      generatedOffers.push({
        ...extraOffer,
        reason: `[Deadline Day] ${extraOffer.reason ?? 'Offerta last-minute prima della chiusura del mercato.'}`,
      });
    }
  }

  // 1-2 scambi CPU-vs-CPU realistici nella stessa lega per rendere vivo il Deadline Day
  const leagueGroups = new Map<LeagueId, Team[]>();
  for (const t of teams) {
    if (t.id === career.userTeamId || t.roster.length < 10) continue;
    const lid = (t.leagueId ?? 'ITA_LBA') as LeagueId;
    const list = leagueGroups.get(lid) ?? [];
    list.push(t);
    leagueGroups.set(lid, list);
  }

  let cpuTradesDone = 0;
  const cpuTradeMap = new Map<string, Team>();
  for (const [lid, group] of leagueGroups.entries()) {
    if (cpuTradesDone >= 2 || group.length < 2) continue;
    const shuffled = [...group].sort(() => Math.random() - 0.5);
    const tA = shuffled[0];
    const tB = shuffled[1];
    if (!tA || !tB) continue;

    const pA = tA.roster.find(
      (p) => !p.loanedFromTeamId && p.injuryWeeks === 0 && !isPlayerForeignForLeague(p, lid)
    );
    const pB = tB.roster.find(
      (p) =>
        !p.loanedFromTeamId &&
        p.injuryWeeks === 0 &&
        isPlayerLocalForLeague(p, lid) &&
        pA &&
        Math.abs(p.overall - pA.overall) <= 3
    );
    if (!pA || !pB) continue;

    const nextARoster = autoBalanceRotationMinutes(
      autoFixRosterLineup(
        [...tA.roster.filter((x) => x.id !== pA.id), { ...pB, rosterSlot: 'bench' as const }],
        lid,
        tA.lbaRosterFormat ?? '6+6'
      )
    );
    const nextBRoster = autoBalanceRotationMinutes(
      autoFixRosterLineup(
        [...tB.roster.filter((x) => x.id !== pB.id), { ...pA, rosterSlot: 'bench' as const }],
        lid,
        tB.lbaRosterFormat ?? '6+6'
      )
    );

    if (
      calculateWageBill(nextARoster) <= tA.budget * 1.05 &&
      calculateWageBill(nextBRoster) <= tB.budget * 1.05
    ) {
      cpuTradeMap.set(tA.id, { ...tA, roster: nextARoster });
      cpuTradeMap.set(tB.id, { ...tB, roster: nextBRoster });
      cpuTradesDone += 1;
      newsItems.push({
        id: `news_tdd_${career.seasonYear}_${tA.id}_${tB.id}`,
        round: career.currentRound,
        category: 'Mercato',
        title: `DEADLINE DAY: scambio ${tA.shortName} - ${tB.shortName}`,
        body: `Chiusura di mercato accesa: ${tA.name} acquisisce ${pB.firstName[0]}. ${pB.lastName} (OVR ${pB.overall}) in cambio di ${pA.firstName[0]}. ${pA.lastName} (OVR ${pA.overall}).`,
      });
    }
  }
  teams = teams.map((t) => cpuTradeMap.get(t.id) ?? t);

  if (generatedProposals.length > 0 || generatedOffers.length > 0) {
    const parts: string[] = [];
    for (const p of generatedProposals) {
      parts.push(
        `• ${p.fromTeamName} propone ${p.offeredPlayerName} (${p.offeredPlayerPosition}, OVR ${p.offeredPlayerOverall})${
          p.cashAdjustment > 0
            ? ` + ${formatEuro(p.cashAdjustment)}`
            : p.cashAdjustment < 0
            ? ` (richiede conguaglio ${formatEuro(Math.abs(p.cashAdjustment))})`
            : ''
        } per ${p.requestedPlayerName} (OVR ${p.requestedPlayerOverall})`
      );
    }
    for (const o of generatedOffers) {
      parts.push(
        `• Offerta ${o.offerType === 'loan' ? 'prestito' : 'buyout'} da ${o.fromTeamName} per ${o.playerName} (${formatEuro(o.buyoutAmount)})`
      );
    }

    inboxMessages.push({
      id: `msg_tdd_${career.seasonYear}_${Date.now()}`,
      category: 'mercato',
      senderName: 'Direttore Sportivo',
      senderRole: 'Trade Deadline Day (15 Feb)',
      subject: `Chiusura Mercato Invernale: ${generatedProposals.length + generatedOffers.length} proposte sul tavolo`,
      body: `È scattato il Trade Deadline Day! Oggi è l'ultimo giorno per concludere scambi, prestiti e buyout in campionato.\n\nProposte arrivate:\n${parts.join('\n')}\n\nValutale subito nella scheda Mercato & Offerte prima della chiusura alle 23:59.`,
      date: currentDate,
      round: career.currentRound,
      read: false,
      urgent: true,
      actionTab: 'market',
      actionLabel: 'Vai a Mercato & Offerte',
    });
  } else if (!career.observerMode) {
    inboxMessages.push({
      id: `msg_tdd_quiet_${career.seasonYear}_${Date.now()}`,
      category: 'mercato',
      senderName: 'Direttore Sportivo',
      senderRole: 'Trade Deadline Day (15 Feb)',
      subject: 'Trade Deadline Day: ultime ore di mercato',
      body: `Oggi (15 Febbraio) chiude ufficialmente la finestra di mercato invernale. Dopo la mezzanotte e fino all'Offseason saranno bloccati scambi, prestiti e buyout tra club.`,
      date: currentDate,
      round: career.currentRound,
      read: false,
      actionTab: 'market',
      actionLabel: 'Apri Mercato',
    });
  }

  return {
    teams,
    incomingTradeProposals: [...generatedProposals, ...existingProposals].slice(0, 10),
    incomingOffers: [...existingOffers, ...generatedOffers].slice(0, 14),
    news: newsItems,
    messages: inboxMessages,
  };
}
