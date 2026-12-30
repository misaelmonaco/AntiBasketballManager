import { getLeagueConfig } from '../data/teams';
import { LbaRosterFormat, LeagueId, NewsItem, Player, Team } from '../types';
import { archiveCurrentSeasonStint } from './careerStatsUtils';
import {
  createClubFitScorer,
  getClubMarketStyle,
  getClubMaxOverall,
  getPlayerMobility,
  isRosterBelowLevel,
} from './clubIdentityEngine';
import { buildTransferNews } from './cpuTransferNews';
import { getTeamCash } from './facilitiesEngine';
import {
  autoBalanceRotationMinutes,
  autoFixRosterLineup,
  calculateWageBill,
  getForeignLimitForLeague,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
  validateRoster6Plus6,
} from './ratings';
import {
  acceptsKeyPlayerSale,
  countForeigners,
  countSeasonSales,
  findForeignReplacement,
  getForeignQuota,
  isKeyPlayer,
} from './squadProtectionEngine';
import { getPlayerBuyoutClause } from './transferEvaluationEngine';

/** Mercato in stagione tra club CPU: acquisti (annunciati dalle voci), prestiti e scambi. */

const MIN_SELLER_ROSTER = 10;
const MAX_BUYER_ROSTER = 15;
/** Da questa rosa in su chi compra libera un posto, così le rose non si gonfiano. */
const FULL_ROSTER = 12;
const MAX_NEW_TARGETS = 12;
const MAX_TARGETS_PER_LEAGUE = 2;
/** Finestra calda: gennaio-febbraio, quando i club correggono la rosa. */
const HOT_ROUNDS = { from: 14, to: 21 };

export interface CpuTransferMove {
  kind: 'buyout' | 'loan' | 'swap';
  buyer: Team;
  seller: Team;
  player: Player;
  swappedPlayer?: Player;
  /** Giocatore che il compratore svincola per fare posto */
  released?: Player;
  /** Straniero svincolato che il venditore firma al posto di chi parte */
  replacement?: Player;
  fee: number;
}

const leagueOf = (team: Team): LeagueId => team.leagueId ?? 'ITA_LBA';
const formatOf = (team: Team): LbaRosterFormat =>
  leagueOf(team) === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : '6+6';
const canMove = (p: Player) =>
  !p.loanedFromTeamId && p.injuryWeeks === 0 && !p.seasonStints?.length;

/** Rosa risultante già sistemata, oppure null se violerebbe i regolamenti della lega. */
function buildLegalRoster(team: Team, roster: Player[], incoming?: Player): Player[] | null {
  const leagueId = leagueOf(team);
  if (incoming && isPlayerForeignForLeague(incoming, leagueId)) {
    const { maxForeign } = getForeignLimitForLeague(leagueId, formatOf(team));
    const allowed = leagueId === 'ITA_LBA' ? maxForeign + 1 : maxForeign;
    if (roster.filter((p) => isPlayerForeignForLeague(p, leagueId)).length > allowed) return null;
  }
  const fixed = autoFixRosterLineup(roster, leagueId, formatOf(team));
  return validateRoster6Plus6(fixed, leagueId, formatOf(team)).valid
    ? autoBalanceRotationMinutes(fixed)
    : null;
}

function arrive(player: Player, from: Team, to: Team): Player {
  return {
    ...archiveCurrentSeasonStint(player, { id: from.id, name: from.name, league: from.leagueId }),
    onTransferList: false,
    onLoanList: false,
    morale: Math.max(72, player.morale),
    rosterSlot: 'bench',
    promisedRole:
      player.overall >= getLeagueConfig(leagueOf(to)).avgOverall + 2
        ? 'Titolare fisso'
        : 'Giocatore di rotazione',
  };
}

/** Vero se la partenza lascerebbe il club sotto la sua quota di stranieri. */
function leavesForeignGap(player: Player, club: Team): boolean {
  return (
    isPlayerForeignForLeague(player, leagueOf(club)) &&
    countForeigners(club, club.roster) <= getForeignQuota(club)
  );
}

const isFringe = (player: Player, team: Team) =>
  team.roster.filter((p) => p.overall > player.overall).length >= 7;

/** I big partono solo per un campionato superiore; gli altri se il compratore ha abbastanza prestigio. */
function wouldSell(player: Player, seller: Team, buyer: Team): boolean {
  if (seller.roster.length <= MIN_SELLER_ROSTER) return false;
  const rank = seller.roster.filter((p) => p.overall > player.overall).length;
  if (isKeyPlayer(player, seller.roster)) return acceptsKeyPlayerSale(player, seller, buyer);
  return buyer.prestige >= seller.prestige + (rank < 7 ? -4 : -12);
}

/**
 * Prepara le verifiche di un compratore: dice se può prendere un giocatore e chi libererebbe.
 * Con rosa piena, budget esaurito o quota stranieri completa sostituisce il più debole dello stesso tipo.
 */
function createBuyerCheck(buyer: Team) {
  const leagueId = leagueOf(buyer);
  const leagueAverage = getLeagueConfig(leagueId).avgOverall;
  const maxOverall = getClubMaxOverall(buyer);
  const needsUpgrade = isRosterBelowLevel(buyer, buyer.roster);
  const freeCap = buyer.budget - calculateWageBill(buyer.roster);
  const maxFee = getTeamCash(buyer) * 0.6;
  const { maxForeign } = getForeignLimitForLeague(leagueId, formatOf(buyer));
  const foreignFull =
    buyer.roster.filter((p) => isPlayerForeignForLeague(p, leagueId)).length >=
    (leagueId === 'ITA_LBA' ? maxForeign + 1 : maxForeign);
  const weakest = (foreign: boolean) =>
    buyer.roster
      .filter(
        (p) =>
          canMove(p) &&
          p.personality !== 'Fedele alla maglia' &&
          isPlayerForeignForLeague(p, leagueId) === foreign
      )
      .sort((a, b) => a.overall - b.overall)[0];
  const weakestByType = { foreign: weakest(true), local: weakest(false) };

  return (player: Player, seller: Team): { ok: boolean; released?: Player } => {
    if (
      player.overall < leagueAverage - 1 ||
      player.overall > maxOverall ||
      !canMove(player) ||
      getPlayerBuyoutClause(player) > maxFee ||
      !wouldSell(player, seller, buyer)
    ) {
      return { ok: false };
    }
    const isForeign = isPlayerForeignForLeague(player, leagueId);
    const needsSpace =
      buyer.roster.length >= FULL_ROSTER || player.salary > freeCap || (isForeign && foreignFull);
    if (!needsSpace) return { ok: true };
    const released = weakestByType[isForeign ? 'foreign' : 'local'];
    if (
      !released ||
      released.overall + (needsUpgrade ? 1 : -1) >= player.overall ||
      // Chi è già al suo livello cambia un elemento con uno simile, non alza l'asticella
      (!needsUpgrade && player.overall > released.overall + 3) ||
      player.salary > freeCap + released.salary
    ) {
      return { ok: false };
    }
    return { ok: true, released };
  };
}

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function runCpuTransferMarket(
  teams: Team[],
  userTeamId: string,
  round: number,
  freeAgents: Player[] = []
): { teams: Team[]; released: Player[]; signedIds: Set<string>; news: NewsItem[]; moves: CpuTransferMove[] } {
  const byId = new Map(teams.map((t) => [t.id, t]));
  const cpuIds = teams.filter((t) => t.id !== userTeamId).map((t) => t.id);
  const isHot = round >= HOT_ROUNDS.from && round <= HOT_ROUNDS.to;
  const moves: CpuTransferMove[] = [];
  const busy = new Set<string>();
  const signedIds = new Set<string>();
  const seasonSales = countSeasonSales(teams);
  /** Al massimo un big e uno straniero ceduti a stagione: nessuna squadra viene smontata. */
  const canStillSell = (player: Player, seller: Team) => {
    const sales = seasonSales.get(seller.id);
    if (!sales) return true;
    return (
      (sales.key === 0 || !isKeyPlayer(player, seller.roster)) &&
      (sales.foreign === 0 || !isPlayerForeignForLeague(player, leagueOf(seller)))
    );
  };

  const complete = (move: CpuTransferMove, nextBuyer: Team, nextSeller: Team) => {
    byId.set(nextBuyer.id, nextBuyer);
    byId.set(nextSeller.id, nextSeller);
    busy.add(nextBuyer.id).add(nextSeller.id);
    moves.push(move);
  };

  // 1. Gli interessi annunciati nelle settimane scorse: si chiudono, restano aperti o sfumano
  const owners = new Map<string, string>();
  for (const id of cpuIds) for (const p of byId.get(id)!.roster) owners.set(p.id, id);

  for (const buyerId of shuffled(cpuIds)) {
    const buyer = byId.get(buyerId)!;
    if (!buyer.marketTargetId) continue;
    const seller = byId.get(owners.get(buyer.marketTargetId) ?? '');
    const player = seller?.roster.find((p) => p.id === buyer.marketTargetId);
    const outcome = Math.random();
    const check =
      seller && player && seller.id !== buyerId ? createBuyerCheck(buyer)(player, seller) : null;
    const stillOpen = seller && player && check?.ok && canStillSell(player, seller);
    if (stillOpen && outcome < 0.35) continue;

    const freedBuyer: Team = { ...buyer, marketTargetId: undefined };
    byId.set(buyerId, freedBuyer);
    if (!stillOpen || outcome > 0.8 || busy.has(buyerId) || busy.has(seller.id)) continue;

    const fee = getPlayerBuyoutClause(player);
    const buyerRoster = buildLegalRoster(
      buyer,
      [
        ...buyer.roster.filter((p) => p.id !== check.released?.id),
        arrive(player, seller, buyer),
      ],
      player
    );
    // Uno straniero parte solo se il sostituto è già pronto a firmare
    const needsReplacement = leavesForeignGap(player, seller);
    const replacement = needsReplacement
      ? findForeignReplacement(
          seller,
          player,
          freeAgents.filter((p) => !signedIds.has(p.id))
        )
      : null;
    if (needsReplacement && !replacement) continue;
    const remaining = seller.roster.filter((p) => p.id !== player.id);
    const sellerRoster = buildLegalRoster(
      seller,
      replacement
        ? [
            ...remaining,
            {
              ...replacement,
              contractYears: 1,
              rosterSlot: 'bench',
              promisedRole: player.promisedRole ?? 'Giocatore di rotazione',
            },
          ]
        : remaining
    );
    if (!buyerRoster || !sellerRoster) continue;
    if (replacement) signedIds.add(replacement.id);
    complete(
      {
        kind: 'buyout',
        buyer,
        seller,
        player,
        released: check.released,
        replacement: replacement ?? undefined,
        fee,
      },
      { ...freedBuyer, roster: buyerRoster, cash: getTeamCash(buyer) - fee },
      { ...seller, roster: sellerRoster, cash: getTeamCash(seller) + fee }
    );
  }

  // 2. Prestiti: giovani chiusi in rosa vanno a giocare in un club di livello inferiore
  let loansLeft = isHot ? 4 : 2;
  for (const sellerId of shuffled(cpuIds)) {
    if (loansLeft <= 0) break;
    const seller = byId.get(sellerId)!;
    if (busy.has(sellerId) || seller.roster.length <= MIN_SELLER_ROSTER) continue;
    const player = seller.roster.find(
      (p) => canMove(p) && p.age <= 23 && isFringe(p, seller) && !leavesForeignGap(p, seller)
    );
    if (!player) continue;
    const buyerId = shuffled(cpuIds).find((id) => {
      const club = byId.get(id)!;
      const gap = player.overall - getLeagueConfig(leagueOf(club)).avgOverall;
      return (
        id !== sellerId &&
        !busy.has(id) &&
        club.prestige < seller.prestige &&
        club.roster.length < MAX_BUYER_ROSTER &&
        gap >= -3 &&
        gap <= 6 &&
        isPlayerLocalForLeague(player, leagueOf(club)) ===
          isPlayerLocalForLeague(player, leagueOf(seller)) &&
        Math.round(player.salary * 0.75) <= club.budget - calculateWageBill(club.roster)
      );
    });
    const buyer = buyerId ? byId.get(buyerId)! : undefined;
    if (!buyer) continue;
    const loaned: Player = {
      ...arrive(player, seller, buyer),
      loanedFromTeamId: seller.id,
      loanedFromTeamName: seller.name,
      loanOriginalSalary: player.salary,
      salary: Math.round(player.salary * 0.75),
    };
    const buyerRoster = buildLegalRoster(buyer, [...buyer.roster, loaned], player);
    const sellerRoster = buildLegalRoster(
      seller,
      seller.roster.filter((p) => p.id !== player.id)
    );
    if (!buyerRoster || !sellerRoster) continue;
    complete(
      { kind: 'loan', buyer, seller, player, fee: 0 },
      { ...buyer, roster: buyerRoster },
      { ...seller, roster: sellerRoster }
    );
    loansLeft -= 1;
  }

  // 3. Scambi nella stessa lega tra giocatori di valore simile che servono di più all'altro club
  let swapsLeft = isHot ? 3 : 1;
  for (const aId of shuffled(cpuIds)) {
    if (swapsLeft <= 0) break;
    const a = byId.get(aId)!;
    if (busy.has(aId)) continue;
    const bId = shuffled(cpuIds).find(
      (id) => id !== aId && !busy.has(id) && leagueOf(byId.get(id)!) === leagueOf(a)
    );
    if (!bId) continue;
    const b = byId.get(bId)!;
    const leagueId = leagueOf(a);
    const [fitA, fitB] = [createClubFitScorer(a, a.roster), createClubFitScorer(b, b.roster)];
    const capA = a.budget - calculateWageBill(a.roster);
    const capB = b.budget - calculateWageBill(b.roster);
    // I big non entrano negli scambi alla pari
    const willing = (p: Player, club: Team) =>
      canMove(p) &&
      !isKeyPlayer(p, club.roster) && Math.random() * 100 < getPlayerMobility(p, leagueId);
    const fromA = a.roster.filter((p) => willing(p, a));
    const fromB = b.roster.filter((p) => willing(p, b));
    let best: { x: Player; y: Player; gain: number } | null = null;
    for (const x of fromA) {
      for (const y of fromB) {
        if (Math.abs(x.overall - y.overall) > 2 || x.primaryPosition === y.primaryPosition) continue;
        if (isPlayerLocalForLeague(x, leagueId) !== isPlayerLocalForLeague(y, leagueId)) continue;
        if (y.salary - x.salary > capA || x.salary - y.salary > capB) continue;
        const gainA = fitA(y) - fitA(x);
        const gainB = fitB(x) - fitB(y);
        const gain = Math.min(gainA, gainB);
        if (gain > 0.5 && (!best || gain > best.gain)) best = { x, y, gain };
      }
    }
    if (!best) continue;
    const { x, y } = best;
    const rosterA = buildLegalRoster(
      a,
      [...a.roster.filter((p) => p.id !== x.id), arrive(y, b, a)],
      y
    );
    const rosterB = buildLegalRoster(
      b,
      [...b.roster.filter((p) => p.id !== y.id), arrive(x, a, b)],
      x
    );
    if (!rosterA || !rosterB) continue;
    complete(
      { kind: 'swap', buyer: a, seller: b, player: y, swappedPlayer: x, fee: 0 },
      { ...a, roster: rosterA },
      { ...b, roster: rosterB }
    );
    swapsLeft -= 1;
  }

  // 4. Nuovi interessi: diventano voci di mercato e, forse, trasferimenti nelle prossime giornate
  const sellers = cpuIds.map((id) => byId.get(id)!);
  const targeted = new Set(sellers.flatMap((t) => (t.marketTargetId ? [t.marketTargetId] : [])));
  const perLeague = new Map<LeagueId, number>();
  let targetsLeft = isHot ? MAX_NEW_TARGETS * 2 : MAX_NEW_TARGETS;
  for (const buyerId of shuffled(cpuIds)) {
    if (targetsLeft <= 0) break;
    const buyer = byId.get(buyerId)!;
    if (buyer.marketTargetId || busy.has(buyerId) || buyer.roster.length >= MAX_BUYER_ROSTER) {
      continue;
    }
    // I club legati al proprio gruppo si muovono meno durante la stagione
    if (getClubMarketStyle(buyer) === 'loyal' && Math.random() < 0.6) continue;
    const buyerLeague = leagueOf(buyer);
    if ((perLeague.get(buyerLeague) ?? 0) >= MAX_TARGETS_PER_LEAGUE) continue;
    const check = createBuyerCheck(buyer);
    const fit = createClubFitScorer(buyer, buyer.roster);
    const core = [...buyer.roster].sort((x, y) => y.overall - x.overall)[8];
    let bestId: string | undefined;
    let bestScore = -Infinity;
    // Ogni club osserva solo alcuni campionari: evita che tutti seguano gli stessi nomi
    for (const seller of shuffled(sellers).slice(0, 40)) {
      if (seller.id === buyerId) continue;
      const current = byId.get(seller.id)!;
      for (const player of current.roster) {
        if (targeted.has(player.id) || player.overall < (core?.overall ?? 0)) continue;
        if (!check(player, current).ok || !canStillSell(player, current)) continue;
        // Al quadrato: in stagione i locali e le bandiere si muovono molto meno degli stranieri
        if (Math.random() > (getPlayerMobility(player, current.leagueId) / 100) ** 2) continue;
        const score = fit(player);
        if (score > bestScore) {
          bestScore = score;
          bestId = player.id;
        }
      }
    }
    if (!bestId) continue;
    targeted.add(bestId);
    byId.set(buyerId, { ...buyer, marketTargetId: bestId });
    perLeague.set(buyerLeague, (perLeague.get(buyerLeague) ?? 0) + 1);
    targetsLeft -= 1;
  }

  return {
    signedIds,
    teams: teams.map((t) => byId.get(t.id) ?? t),
    released: moves.flatMap((m) =>
      m.released
        ? [
            {
              ...archiveCurrentSeasonStint(m.released, {
                id: m.buyer.id,
                name: m.buyer.name,
                league: m.buyer.leagueId,
              }),
              rosterSlot: 'reserve' as const,
              targetMinutes: 0,
              benchOrder: undefined,
            },
          ]
        : []
    ),
    news: buildTransferNews(moves, byId.get(userTeamId)?.leagueId, round),
    moves,
  };
}
