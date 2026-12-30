import { createPlayer } from '../data/generator';
import { getLeagueConfig, isSerieB2League } from '../data/teams';
import {
  LbaRosterFormat,
  LeagueId,
  NewsItem,
  Player,
  Position,
  Team,
  TransferOffer,
} from '../types';
import {
  autoBalanceRotationMinutes,
  autoFixRosterLineup,
  calculateWageBill,
  formatEuro,
  getForeignLimitForLeague,
  getLocalNationalityCodeForLeague,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
  validateRoster6Plus6,
} from './ratings';
import {
  createClubFitScorer,
  getClubMaxOverall,
  getPlayerMobility,
  isRosterBelowLevel,
} from './clubIdentityEngine';
import { runCpuTransferMarket } from './cpuTransferEngine';
import {
  acceptsKeyPlayerSale,
  countForeigners,
  getForeignQuota,
  getMinForeignOverall,
  isKeyPlayer,
} from './squadProtectionEngine';
import { getPlayerBuyoutClause } from './scoutingEngine';

const ALL_POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export function getLeagueRegulationNotice(leagueId: LeagueId): string {
  if (leagueId === 'ITA_LBA') {
    return 'Regolamento Serie A LBA: puoi schierare 6+6 (max 6 stranieri, min 6 ITA) oppure 5+5 (5 ITA + 5 USA). Adatta il roster ai nuovi limiti!';
  }
  if (leagueId === 'ITA_A2') {
    return 'Regolamento Serie A2: massimo 2 stranieri a referto (minimo 5 ITA, 7–12 giocatori a referto). Verifica gli stranieri in rosa!';
  }
  if (isSerieB2League(leagueId)) {
    return 'Regolamento Serie B2 Interregionale: non sono ammessi stranieri a referto (solo giocatori italiani o di formazione italiana, 7–12 a referto). Verifica la rosa!';
  }
  return 'Regolamento Serie B: massimo 1 straniero a referto (minimo 6 ITA, 7–12 giocatori a referto). Adegua il roster al regolamento!';
}

function getLeagueRosterProfile(leagueId: LeagueId, lbaFormat: LbaRosterFormat) {
  const leagueCfg = getLeagueConfig(leagueId);
  const limits = getForeignLimitForLeague(leagueId, lbaFormat);
  const salaryScale =
    leagueId === 'ITA_LBA'
      ? 0.85
      : leagueId === 'ITA_A2'
      ? 0.3
      : isSerieB2League(leagueId)
      ? 0.07
      : 0.13;
  const minClubIta =
    leagueId === 'ITA_LBA'
      ? limits.minIta
      : Math.max(limits.minIta, 12 - limits.maxForeign);
  const minSalaryFloor =
    leagueId === 'ITA_LBA' ? 40000 : leagueId === 'ITA_A2' ? 14000 : 3500;

  return {
    ...limits,
    leagueCfg,
    salaryScale,
    minClubIta,
    minSalaryFloor,
    targetRosterSize: 12,
  };
}

function pickMostNeededPosition(roster: Player[]): Position {
  const counts = new Map<Position, number>(ALL_POSITIONS.map((pos) => [pos, 0]));
  for (const p of roster) {
    if (p.injuryWeeks === 0) {
      counts.set(p.primaryPosition, (counts.get(p.primaryPosition) ?? 0) + 1);
    }
  }
  return [...ALL_POSITIONS].sort(
    (a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0)
  )[0];
}

function createEmergencyLeagueItalian(
  leagueId: LeagueId,
  lbaFormat: LbaRosterFormat,
  position: Position,
  budget: number
): Player {
  const profile = getLeagueRosterProfile(leagueId, lbaFormat);
  const localNat = getLocalNationalityCodeForLeague(leagueId);
  const tier = Math.max(45, Math.min(75, profile.leagueCfg.avgOverall - 3));
  const player = createPlayer({
    position,
    tier,
    isItalian: true,
    nationality: localNat,
    isItalianFormation: true,
    rosterSlot: 'bench',
    minutePriority: 'Media',
    salaryScale: profile.salaryScale,
    contractYears: 1,
  });
  const affordableSalary = Math.max(
    profile.minSalaryFloor,
    Math.min(player.salary, Math.round((budget * 0.06) / 500) * 500)
  );
  return {
    ...player,
    formationCountry: localNat,
    salary: affordableSalary,
    buyoutClause: Math.round(affordableSalary * 0.65),
  };
}

/** Indice del giocatore preferito dal club tra quelli ammessi, -1 se nessuno va bene. */
function findBestIndex(
  pool: Player[],
  score: (player: Player) => number,
  isAllowed: (player: Player) => boolean
): number {
  let bestIdx = -1;
  let bestScore = -Infinity;
  pool.forEach((player, idx) => {
    if (!isAllowed(player)) return;
    const value = score(player);
    if (value > bestScore) {
      bestScore = value;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function dedupePlayersById(players: Player[]): Player[] {
  const seen = new Set<string>();
  const out: Player[] = [];
  for (const p of players) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}

function pushUniqueToPool(pool: Player[], incoming: Player | Player[]): void {
  const items = Array.isArray(incoming) ? incoming : [incoming];
  const existing = new Set(pool.map((p) => p.id));
  for (const p of items) {
    if (existing.has(p.id)) continue;
    existing.add(p.id);
    pool.push(p);
  }
}

function findBestItalianReplacement(
  pool: Player[],
  neededPos: Position,
  leagueId: LeagueId,
  freeCap: number,
  excludeIds?: Set<string>
): number {
  const leagueCfg = getLeagueConfig(leagueId);
  const maxAllowedOvr = leagueCfg.avgOverall + 8;
  const minPreferredOvr = Math.max(40, leagueCfg.avgOverall - 12);

  let bestIdx = -1;
  let bestScore = -Infinity;

  for (let i = 0; i < pool.length; i++) {
    const fa = pool[i];
    if (excludeIds?.has(fa.id)) continue;
    if (!isPlayerLocalForLeague(fa, leagueId) || fa.injuryWeeks > 0) continue;

    let score = fa.overall;
    if (fa.primaryPosition === neededPos || fa.secondaryPosition === neededPos) {
      score += 6;
    }
    if (fa.overall > maxAllowedOvr) score -= (fa.overall - maxAllowedOvr) * 2;
    if (fa.overall < minPreferredOvr) score -= (minPreferredOvr - fa.overall) * 1.5;
    if (fa.salary <= Math.max(freeCap, 0)) {
      score += 12;
    } else {
      score -= Math.min(25, (fa.salary - Math.max(0, freeCap)) / 10000);
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function releaseWeakestForeigners(
  roster: Player[],
  allowedForeign: number,
  leagueId: LeagueId
): { roster: Player[]; released: Player[] } {
  const foreignPlayers = roster
    .filter((p) => isPlayerForeignForLeague(p, leagueId))
    .sort((a, b) => b.overall - a.overall);
  if (foreignPlayers.length <= allowedForeign) {
    return { roster, released: [] };
  }
  const keepForeignIds = new Set(
    foreignPlayers.slice(0, allowedForeign).map((p) => p.id)
  );
  const released: Player[] = [];
  const nextRoster = roster.filter((p) => {
    if (isPlayerForeignForLeague(p, leagueId) && !keepForeignIds.has(p.id)) {
      released.push({ ...p, rosterSlot: 'reserve', targetMinutes: 0, benchOrder: undefined });
      return false;
    }
    return true;
  });
  return { roster: nextRoster, released };
}

function findWeakestReplaceablePlayer(
  roster: Player[],
  minIta: number,
  excludeForeign: boolean,
  leagueId: LeagueId
): Player | undefined {
  const curIta = roster.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;
  const candidates = roster.filter((p) => {
    if (p.loanedFromTeamId) return false;
    if (isPlayerLocalForLeague(p, leagueId) && curIta <= minIta) return false;
    if (isPlayerForeignForLeague(p, leagueId) && excludeForeign) return false;
    return true;
  });
  return candidates.sort((a, b) => a.overall - b.overall)[0];
}

function ensureCpuTeamLeagueCompliance(
  team: Team,
  pool: Player[],
  strictForeignCap: boolean
): { team: Team; addedCount: number; releasedCount: number } {
  const leagueId: LeagueId = team.leagueId ?? 'ITA_LBA';
  const lbaFormat: LbaRosterFormat =
    leagueId === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : '6+6';
  const profile = getLeagueRosterProfile(leagueId, lbaFormat);

  let roster = dedupePlayersById(team.roster);
  let youthRoster = dedupePlayersById(team.youthRoster ?? []);
  let releasedCount = 0;
  let addedCount = 0;

  // 1. Taglia eventuali stranieri oltre il limite consentito (retrocesse / leghe inferiori: limite stretto <= maxForeign)
  const allowedClubForeign =
    strictForeignCap || leagueId !== 'ITA_LBA'
      ? profile.maxForeign
      : profile.maxForeign + 1;
  const foreignTrim = releaseWeakestForeigners(roster, allowedClubForeign, leagueId);
  if (foreignTrim.released.length > 0) {
    roster = foreignTrim.roster;
    pushUniqueToPool(pool, foreignTrim.released);
    releasedCount += foreignTrim.released.length;
  }

  // 2. Assicura almeno minIta italiani sani e almeno 10 giocatori sani a referto
  const minHealthyTotal = Math.max(profile.minActive, 10);
  let guard = 0;
  while (guard < 10) {
    guard += 1;
    const healthyPlayers = roster.filter((p) => p.injuryWeeks === 0);
    const healthyIta = healthyPlayers.filter((p) =>
      isPlayerLocalForLeague(p, leagueId)
    ).length;
    const missingIta = healthyIta < profile.minIta;
    const missingTotal = healthyPlayers.length < minHealthyTotal;

    const preview = autoFixRosterLineup(roster, leagueId, lbaFormat);
    const validation = validateRoster6Plus6(preview, leagueId, lbaFormat);

    if (!missingIta && !missingTotal && validation.valid) {
      break;
    }

    const freeCap = team.budget - calculateWageBill(roster);
    const neededPos = pickMostNeededPosition(roster);
    const rosterIds = new Set(roster.map((p) => p.id));

    const faIdx = findBestItalianReplacement(pool, neededPos, leagueId, freeCap, rosterIds);
    if (faIdx !== -1) {
      const candidate = pool.splice(faIdx, 1)[0];
      const cappedSalary =
        freeCap >= candidate.salary
          ? candidate.salary
          : Math.max(
              profile.minSalaryFloor,
              Math.min(
                candidate.salary,
                Math.round(Math.max(freeCap, team.budget * 0.06) / 500) * 500
              )
            );
      roster.push({
        ...candidate,
        salary: cappedSalary,
        contractYears: 1,
        buyoutClause: Math.round(cappedSalary * 0.65),
        rosterSlot: 'bench',
        promisedRole: 'Giocatore di rotazione',
      });
      addedCount += 1;
      continue;
    }

    const youthItaIdx = youthRoster.findIndex(
      (yp) =>
        isPlayerLocalForLeague(yp, leagueId) &&
        yp.injuryWeeks === 0 &&
        !rosterIds.has(yp.id)
    );
    if (youthItaIdx !== -1) {
      const promotedYouth = youthRoster.splice(youthItaIdx, 1)[0];
      roster.push({
        ...promotedYouth,
        rosterSlot: 'bench',
        contractYears: 2,
        promisedRole: 'Giocatore di rotazione',
      });
      addedCount += 1;
      continue;
    }

    const emergencyIta = createEmergencyLeagueItalian(
      leagueId,
      lbaFormat,
      neededPos,
      team.budget
    );
    roster.push(emergencyIta);
    addedCount += 1;
  }

  const normalizedRoster = autoBalanceRotationMinutes(
    autoFixRosterLineup(dedupePlayersById(roster), leagueId, lbaFormat)
  );

  return {
    team: {
      ...team,
      roster: normalizedRoster,
      youthRoster,
    },
    addedCount,
    releasedCount,
  };
}

/**
 * Mercato estivo della CPU al passaggio di stagione:
 * - rinnova selettivamente il nucleo chiave e svincola gli stranieri in eccesso per chi retrocede
 * - esegue buyout mirati tra club CPU (club prestigiosi prelevano stelle da club inferiori pagando la clausola)
 * - ricostruisce la rosa nel nuovo budget per promosse, retrocesse e club con 3-4 slot aperti rispettando i regolamenti
 */
export function runCpuSummerMarket(params: {
  teams: Team[];
  freeAgents: Player[];
  userTeamId: string;
  promotedIds: Set<string>;
  relegatedIds: Set<string>;
  seasonYear: number;
  releasedByTeam?: Map<string, Set<string>>;
}): {
  teams: Team[];
  freeAgents: Player[];
  news: NewsItem[];
  buyoutFees: Map<string, number>;
} {
  const { userTeamId, promotedIds, relegatedIds, seasonYear, releasedByTeam } = params;
  const pool = dedupePlayersById(params.freeAgents).sort((a, b) => b.overall - a.overall);
  const news: NewsItem[] = [];
  const headlineMoves: string[] = [];
  const buyoutMoves: string[] = [];

  // 1. Adeguamento regolamenti, tagli retrocesse/promosse e rinnovi CPU
  const adjustedTeams = params.teams.map((team) => {
    if (team.id === userTeamId) return team;

    const leagueId: LeagueId = team.leagueId ?? 'ITA_LBA';
    const lbaFormat: LbaRosterFormat =
      leagueId === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : '6+6';
    const profile = getLeagueRosterProfile(leagueId, lbaFormat);
    const isRelegated = relegatedIds.has(team.id);
    const isPromoted = promotedIds.has(team.id);

    let roster = dedupePlayersById(team.roster);

    // 1a. Se retrocessa o categoria con tetto stranieri stretto, libera gli stranieri oltre maxForeign
    const allowedForeignPhase1 =
      isRelegated || leagueId !== 'ITA_LBA' ? profile.maxForeign : profile.maxForeign + 1;
    const foreignTrim = releaseWeakestForeigners(roster, allowedForeignPhase1, leagueId);
    if (foreignTrim.released.length > 0) {
      roster = foreignTrim.roster;
      pushUniqueToPool(pool, foreignTrim.released);
      if (isRelegated) {
        headlineMoves.push(
          `${team.shortName} (retrocessa) libera ${foreignTrim.released.length} stranier${
            foreignTrim.released.length === 1 ? 'o' : 'i'
          } per adeguamento ${profile.leagueCfg.shortName}`
        );
      }
    }

    // 1b. Se retrocessa e fuori budget, taglia i contratti più pesanti in eccesso per fare spazio salariale
    if (isRelegated) {
      let wageBill = calculateWageBill(roster);
      let guard = 0;
      while (wageBill > team.budget * 0.96 && roster.length > 6 && guard < 8) {
        guard += 1;
        const itaCount = roster.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;
        const trimCandidates = roster
          .filter((p) => {
            if (p.loanedFromTeamId) return false;
            if (isPlayerLocalForLeague(p, leagueId) && itaCount <= profile.minIta) return false;
            return true;
          })
          .sort((a, b) => b.salary - a.salary);
        const toRelease = trimCandidates[0];
        if (!toRelease) break;
        roster = roster.filter((p) => p.id !== toRelease.id);
        pushUniqueToPool(pool, {
          ...toRelease,
          rosterSlot: 'reserve',
          targetMinutes: 0,
          benchOrder: undefined,
        });
        wageBill = calculateWageBill(roster);
      }
    }

    // 1c. Se promossa, libera alcuni elementi sotto-categoria (OVR basso) per aprire spazio a rinforzi
    if (isPromoted && roster.length > 7) {
      let cuts = 0;
      while (cuts < 3 && roster.length > 7) {
        const curIta = roster.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;
        const weakest = roster
          .filter((p) => {
            if (p.loanedFromTeamId) return false;
            if (p.overall >= profile.leagueCfg.avgOverall - 6) return false;
            if (isPlayerLocalForLeague(p, leagueId) && curIta <= profile.minIta) return false;
            return true;
          })
          .sort((a, b) => a.overall - b.overall)[0];
        if (!weakest) break;
        roster = roster.filter((p) => p.id !== weakest.id);
        pushUniqueToPool(pool, {
          ...weakest,
          rosterSlot: 'reserve',
          targetMinutes: 0,
          benchOrder: undefined,
        });
        cuts += 1;
      }
    }

    // 1d. Rinnovi selettivi CPU: estende a 2 anni solo 1-2 elementi core (locali o giovani/bandiere) per preservare il ricambio
    const wageBill = calculateWageBill(roster);
    let extensionsDone = 0;
    if (wageBill < team.budget * 0.88) {
      const renewalCandidates = roster
        .filter(
          (p) =>
            p.contractYears === 1 &&
            p.age <= 30 &&
            p.overall >= profile.leagueCfg.avgOverall - 1 &&
            (isPlayerLocalForLeague(p, leagueId) ||
              p.personality === 'Fedele alla maglia' ||
              p.personality === 'Leader')
        )
        .sort((a, b) => b.overall - a.overall)
        .slice(0, 2);
      const extendIds = new Set(renewalCandidates.map((p) => p.id));
      if (extendIds.size > 0) {
        roster = roster.map((p) => {
          if (extendIds.has(p.id) && extensionsDone < 2) {
            extensionsDone += 1;
            return {
              ...p,
              contractYears: 2 as const,
              buyoutClause: Math.round(p.salary * 2 * 0.65),
            };
          }
          return p;
        });
      }
    }

    return { ...team, roster };
  });

  // 1e. Buyout estivi tra club CPU (28-40 operazioni mirate):
  // club prestigiosi pagano la clausola per prelevare stelle/giovani esplosi da club di fascia inferiore
  const teamMapForBuyouts = new Map<string, Team>(adjustedTeams.map((t) => [t.id, t]));
  const sellerPoachedIds = new Set<string>();
  const targetBuyouts = 28 + Math.floor(Math.random() * 13); // 28..40 buyout estivi in Europa
  const potentialBuyers = adjustedTeams
    .filter((t) => t.id !== userTeamId && !relegatedIds.has(t.id) && t.prestige >= 70)
    .sort((a, b) => b.prestige * 10000 + b.budget - (a.prestige * 10000 + a.budget))
    .slice(0, 90);

  let buyoutsCompleted = 0;
  const buyoutFees = new Map<string, number>();
  for (const rawBuyer of potentialBuyers) {
    if (buyoutsCompleted >= targetBuyouts) break;
    const buyer = teamMapForBuyouts.get(rawBuyer.id);
    if (!buyer) continue;

    const buyerLeague: LeagueId = buyer.leagueId ?? 'ITA_LBA';
    const buyerLbaFormat: LbaRosterFormat =
      buyerLeague === 'ITA_LBA' ? (buyer.lbaRosterFormat ?? '6+6') : '6+6';
    const buyerProfile = getLeagueRosterProfile(buyerLeague, buyerLbaFormat);

    if (buyer.roster.length >= 13) continue;
    const buyerFreeCap = buyer.budget - calculateWageBill(buyer.roster);
    if (buyerFreeCap < buyerProfile.minSalaryFloor * 2) continue;

    const buyerCurForeign = buyer.roster.filter((p) =>
      isPlayerForeignForLeague(p, buyerLeague)
    ).length;
    const buyerCurLocal = buyer.roster.filter((p) =>
      isPlayerLocalForLeague(p, buyerLeague)
    ).length;
    const buyerMustLocal =
      buyerCurForeign >= buyerProfile.maxForeign ||
      (buyer.roster.length >= buyerProfile.targetRosterSize - 1 &&
        buyerCurLocal < buyerProfile.minIta);

    const buyerFit = createClubFitScorer(buyer, buyer.roster);
    let bestMatch: {
      seller: Team;
      player: Player;
      buyoutFee: number;
      newSalary: number;
      score: number;
    } | null = null;

    for (const candidateSeller of teamMapForBuyouts.values()) {
      if (candidateSeller.id === userTeamId || candidateSeller.id === buyer.id) continue;
      if (sellerPoachedIds.has(candidateSeller.id)) continue;
      if (buyer.prestige < candidateSeller.prestige + 6) continue;
      if (candidateSeller.roster.length <= 8) continue;

      const sellerLeague: LeagueId = candidateSeller.leagueId ?? 'ITA_LBA';
      const sellerLbaFormat: LbaRosterFormat =
        sellerLeague === 'ITA_LBA' ? (candidateSeller.lbaRosterFormat ?? '6+6') : '6+6';
      const sellerProfile = getLeagueRosterProfile(sellerLeague, sellerLbaFormat);
      const sellerLocalCount = candidateSeller.roster.filter((p) =>
        isPlayerLocalForLeague(p, sellerLeague)
      ).length;

      for (const p of candidateSeller.roster) {
        if (p.loanedFromTeamId || p.injuryWeeks > 0) continue;
        if (buyer.roster.some((rp) => rp.id === p.id)) continue;
        if (p.age > 31) continue;
        if (p.overall < buyerProfile.leagueCfg.avgOverall + 1) continue;
        if (p.overall > getClubMaxOverall(buyer)) continue;
        if (buyerMustLocal && !isPlayerLocalForLeague(p, buyerLeague)) continue;
        if (
          isPlayerLocalForLeague(p, sellerLeague) &&
          sellerLocalCount <= sellerProfile.minIta
        ) {
          continue;
        }

        // I migliori partono solo per un campionato superiore
        if (
          isKeyPlayer(p, candidateSeller.roster) &&
          !acceptsKeyPlayerSale(p, candidateSeller, buyer)
        ) {
          continue;
        }

        // Le bandiere lasciano il club solo per un salto netto
        if (
          p.personality === 'Fedele alla maglia' &&
          buyer.prestige < candidateSeller.prestige + 15
        ) {
          continue;
        }

        const buyoutFee = getPlayerBuyoutClause(p);
        if (buyoutFee <= 0 || buyoutFee > buyer.budget * 0.24) continue;

        const newSalary = Math.round((p.salary * 1.12) / 500) * 500;
        const capImpact = newSalary + Math.round(buyoutFee * 0.35);
        if (capImpact > buyerFreeCap) continue;

        const score =
          buyerFit(p) * 2 + getPlayerMobility(p, sellerLeague) * 0.3 + Math.random() * 6;
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = {
            seller: candidateSeller,
            player: p,
            buyoutFee,
            newSalary,
            score,
          };
        }
      }
    }

    if (!bestMatch) continue;

    const { seller, player, buyoutFee, newSalary } = bestMatch;
    const nextBuyerRoster = [
      ...buyer.roster,
      {
        ...player,
        salary: newSalary,
        contractYears: 2 as const,
        buyoutClause: Math.round(newSalary * 2 * 0.65),
        rosterSlot: 'bench' as const,
        promisedRole:
          player.overall >= buyerProfile.leagueCfg.avgOverall + 2
            ? ('Titolare fisso' as const)
            : ('Giocatore di rotazione' as const),
      },
    ];
    const nextSellerRoster = seller.roster.filter((p) => p.id !== player.id);

    teamMapForBuyouts.set(buyer.id, {
      ...buyer,
      budget: Math.max(buyer.budget - Math.round(buyoutFee * 0.35), calculateWageBill(nextBuyerRoster)),
      roster: nextBuyerRoster,
    });
    teamMapForBuyouts.set(seller.id, {
      ...seller,
      budget: seller.budget + Math.round(buyoutFee * 0.7),
      roster: nextSellerRoster,
    });
    sellerPoachedIds.add(seller.id);
    buyoutsCompleted += 1;
    buyoutFees.set(player.id, buyoutFee);

    if (buyoutMoves.length < 6) {
      buyoutMoves.push(
        `${buyer.shortName} paga il buyout (${formatEuro(buyoutFee)}) per ${player.firstName[0]}. ${player.lastName} (OVR ${player.overall}) da ${seller.shortName}`
      );
    }
  }

  const teamsAfterBuyouts = adjustedTeams.map((t) => teamMapForBuyouts.get(t.id) ?? t);

  // 2. Acquisti estivi mirati (priorità: Promosse LBA -> Promosse A2 -> Retrocesse -> Altre CPU per prestigio/budget)
  const sortedForMarket = [...teamsAfterBuyouts].sort((a, b) => {
    const aTier = promotedIds.has(a.id)
      ? a.leagueId === 'ITA_LBA'
        ? 4
        : 3
      : relegatedIds.has(a.id)
      ? 2
      : 1;
    const bTier = promotedIds.has(b.id)
      ? b.leagueId === 'ITA_LBA'
        ? 4
        : 3
      : relegatedIds.has(b.id)
      ? 2
      : 1;
    if (bTier !== aTier) return bTier - aTier;
    return b.prestige * 15000 + b.budget - (a.prestige * 15000 + a.budget);
  });

  const signedByTeam = new Map<string, Team>();
  for (const team of sortedForMarket) {
    if (team.id === userTeamId) continue;

    const leagueId: LeagueId = team.leagueId ?? 'ITA_LBA';
    const lbaFormat: LbaRosterFormat =
      leagueId === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : '6+6';
    const profile = getLeagueRosterProfile(leagueId, lbaFormat);
    const isPromoted = promotedIds.has(team.id);
    const isRelegated = relegatedIds.has(team.id);

    let roster = [...team.roster];
    const openSlotsNeeded = Math.max(0, profile.targetRosterSize - roster.length);
    const maxSignings = Math.min(
      7,
      Math.max(
        openSlotsNeeded,
        isPromoted && leagueId === 'ITA_LBA'
          ? 5
          : isPromoted
          ? 4
          : isRelegated
          ? 5
          : team.prestige >= 76
          ? 4
          : 3
      )
    );
    const recentlyReleased = releasedByTeam?.get(team.id);
    let signingsDone = 0;

    const minFreeCapForVoluntary = leagueId === 'ITA_LBA' ? 15000 : 5000;

    while (signingsDone < maxSignings && (roster.length < profile.targetRosterSize || isPromoted || signingsDone < 3)) {
      if (roster.length >= 13 && !isPromoted) break;
      if (roster.length >= profile.targetRosterSize && !isRosterBelowLevel(team, roster)) break;
      const freeCap = team.budget - calculateWageBill(roster);

      const curIta = roster.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;
      const curForeign = roster.filter((p) => isPlayerForeignForLeague(p, leagueId)).length;
      const missingMandatoryIta = Math.max(0, profile.minIta - curIta);
      const openSlotsBeforeFull = Math.max(0, profile.targetRosterSize - roster.length);

      // Promosse con già almeno minIta locali possono prendere stranieri fino a maxForeign
      const mustSignItalian =
        curForeign >= profile.maxForeign ||
        curIta < profile.minIta ||
        (!isPromoted && curIta < profile.minClubIta && openSlotsBeforeFull <= profile.minClubIta - curIta) ||
        (openSlotsBeforeFull > 0 && openSlotsBeforeFull <= missingMandatoryIta);

      // Gli ultimi posti liberi sono riservati agli stranieri che mancano alla quota
      const missingForeign = getForeignQuota(team) - curForeign;
      const reservedForForeigner =
        !mustSignItalian && missingForeign > 0 && openSlotsBeforeFull <= missingForeign;

      const replaceable =
        roster.length >= profile.targetRosterSize
          ? findWeakestReplaceablePlayer(
              roster,
              profile.minIta,
              curForeign >= profile.maxForeign,
              leagueId
            )
          : undefined;
      if (roster.length >= profile.targetRosterSize && !replaceable) break;

      const effectiveCap = replaceable ? freeCap + replaceable.salary : freeCap;
      if (effectiveCap <= minFreeCapForVoluntary) break;
      const maxRealisticOvr = getClubMaxOverall(team);
      const fit = createClubFitScorer(team, roster);

      let candidateIdx = -1;
      let bestScore = -Infinity;

      for (let i = 0; i < pool.length; i++) {
        const fa = pool[i];
        if (fa.injuryWeeks > 0) continue;
        if (roster.some((rp) => rp.id === fa.id)) continue;
        if (recentlyReleased?.has(fa.id)) continue;
        const faIsLocal = isPlayerLocalForLeague(fa, leagueId);
        if (mustSignItalian && !faIsLocal) continue;
        // Permette trattativa estiva realistica (fino al 22% di sconto) per completare il roster con svincolati
        const negotiableSalary =
          roster.length < profile.targetRosterSize || (team.prestige >= 74 && fa.overall >= 74)
            ? Math.round(fa.salary * 0.78)
            : fa.salary;
        if (negotiableSalary > effectiveCap) continue;
        if (fa.overall > maxRealisticOvr) continue;
        if (replaceable && fa.overall < replaceable.overall + 1) continue;

        let score = fit(fa);
        if (
          isPromoted &&
          !faIsLocal &&
          curForeign < profile.maxForeign &&
          fa.overall >= profile.leagueCfg.avgOverall - 3
        ) {
          score += 3;
        }
        // Preferenza netta ma non assoluta: senza stranieri alla portata si firma comunque un locale
        if (reservedForForeigner && isPlayerForeignForLeague(fa, leagueId)) score += 100;
        if (score > bestScore) {
          bestScore = score;
          candidateIdx = i;
        }
      }

      if (candidateIdx === -1) break;

      const rawSigned = pool.splice(candidateIdx, 1)[0];
      const signedSalary =
        rawSigned.salary <= effectiveCap
          ? rawSigned.salary
          : Math.max(
              profile.minSalaryFloor,
              Math.round(Math.min(rawSigned.salary, effectiveCap * 0.96) / 500) * 500
            );
      const signed = { ...rawSigned, salary: signedSalary };
      if (replaceable && roster.length >= profile.targetRosterSize) {
        roster = roster.filter((p) => p.id !== replaceable.id);
        pushUniqueToPool(pool, {
          ...replaceable,
          rosterSlot: 'reserve',
          targetMinutes: 0,
          benchOrder: undefined,
        });
      }

      const signedIsForeign = isPlayerForeignForLeague(signed, leagueId);
      const contractYears: 1 | 2 = signedIsForeign
        ? Math.random() < 0.7
          ? 1
          : 2
        : Math.random() < 0.45
        ? 1
        : 2;

      roster.push({
        ...signed,
        contractYears,
        buyoutClause: Math.round(signed.salary * contractYears * 0.65),
        rosterSlot: 'bench',
        promisedRole:
          signed.overall >= profile.leagueCfg.avgOverall ? 'Titolare fisso' : 'Giocatore di rotazione',
      });
      signingsDone += 1;

      if (headlineMoves.length < 8 && (isPromoted || isRelegated || headlineMoves.length < 5)) {
        const tag = isPromoted ? ' [Promossa]' : isRelegated ? ' [Retrocessa]' : '';
        headlineMoves.push(
          `${team.shortName}${tag} firma ${signed.firstName[0]}. ${signed.lastName} (OVR ${signed.overall})`
        );
      }
    }

    // 3. Finalizzatore rigoroso di conformità regolamentare per la categoria della squadra
    const compliant = ensureCpuTeamLeagueCompliance(
      { ...team, roster },
      pool,
      isRelegated || leagueId !== 'ITA_LBA'
    );
    signedByTeam.set(team.id, compliant.team);
  }

  const finalTeams = teamsAfterBuyouts.map((t) => signedByTeam.get(t.id) ?? t);

  if (buyoutMoves.length > 0) {
    news.push({
      id: `news_cpu_buyouts_${seasonYear}_${Date.now()}`,
      round: 1,
      category: 'Mercato',
      title: `Colpi estivi con Buyout (${buyoutsCompleted} operazioni in Europa)`,
      body: buyoutMoves.join(' • '),
    });
  }

  if (headlineMoves.length > 0) {
    news.push({
      id: `news_cpu_summer_${seasonYear}_${Date.now()}`,
      round: 1,
      category: 'Mercato',
      title: 'Operazioni di Mercato Estivo CPU',
      body: headlineMoves.join(' • '),
    });
  }

  return {
    teams: finalTeams,
    freeAgents: pool.sort((a, b) => b.overall - a.overall),
    news,
    buyoutFees,
  };
}

/**
 * Ondata periodica di mercato CPU durante l'Offseason:
 * - applica uno sconto salariale progressivo ai Free Agent ancora senza squadra (agosto -15%, settembre -28%)
 * - permette ai club CPU con cap o slot liberi di assorbire i giocatori forti rimasti svincolati.
 */
export function runCpuOffseasonWave(params: {
  teams: Team[];
  freeAgents: Player[];
  userTeamId: string;
  currentDate: string;
}): { teams: Team[]; freeAgents: Player[]; news: NewsItem[] } {
  const { userTeamId, currentDate } = params;
  const month = Number(currentDate.slice(5, 7)) || 7;
  const discountFactor = month >= 9 ? 0.72 : month === 8 ? 0.85 : 0.94;

  // Sconto progressivo delle pretese per i giocatori ancora svincolati
  const pool = dedupePlayersById(params.freeAgents)
    .map((fa) => {
      const floor = fa.overall >= 80 ? 120000 : fa.overall >= 72 ? 45000 : 18000;
      const discounted = Math.max(
        floor,
        Math.round((fa.salary * discountFactor) / 500) * 500
      );
      return discounted < fa.salary ? { ...fa, salary: discounted } : fa;
    })
    .sort((a, b) => b.overall - a.overall);

  const news: NewsItem[] = [];
  let signingsTotal = 0;

  const sortedTeams = [...params.teams].sort((a, b) => b.budget - a.budget);
  const updatedMap = new Map<string, Team>();

  for (const team of sortedTeams) {
    if (team.id === userTeamId || signingsTotal >= 14) {
      updatedMap.set(team.id, team);
      continue;
    }

    const leagueId: LeagueId = team.leagueId ?? 'ITA_LBA';
    const lbaFormat: LbaRosterFormat =
      leagueId === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : '6+6';
    const profile = getLeagueRosterProfile(leagueId, lbaFormat);
    let roster = [...team.roster];

    const freeCap = team.budget - calculateWageBill(roster);
    if (freeCap < profile.minSalaryFloor) {
      updatedMap.set(team.id, team);
      continue;
    }

    const curIta = roster.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;
    const curForeign = roster.filter((p) => isPlayerForeignForLeague(p, leagueId)).length;
    const mustSignLocal = curForeign >= profile.maxForeign || curIta < profile.minIta;

    const replaceable =
      roster.length >= profile.targetRosterSize
        ? findWeakestReplaceablePlayer(
            roster,
            profile.minIta,
            curForeign >= profile.maxForeign,
            leagueId
          )
        : undefined;
    if (roster.length >= 13 && !replaceable) {
      updatedMap.set(team.id, team);
      continue;
    }

    if (replaceable && !isRosterBelowLevel(team, roster)) {
      updatedMap.set(team.id, team);
      continue;
    }

    const effectiveCap = replaceable ? freeCap + replaceable.salary : freeCap;
    const maxOverall = getClubMaxOverall(team);
    const fit = createClubFitScorer(team, roster);
    const idx = findBestIndex(pool, fit, (fa) => {
      if (fa.injuryWeeks > 0) return false;
      if (roster.some((rp) => rp.id === fa.id)) return false;
      if (mustSignLocal && !isPlayerLocalForLeague(fa, leagueId)) return false;
      if (fa.salary > effectiveCap) return false;
      if (fa.overall > maxOverall) return false;
      if (replaceable && fa.overall < replaceable.overall + 2) return false;
      return fa.overall >= profile.leagueCfg.avgOverall - 3;
    });

    if (idx === -1) {
      updatedMap.set(team.id, team);
      continue;
    }

    const signed = pool.splice(idx, 1)[0];
    if (replaceable && roster.length >= profile.targetRosterSize) {
      roster = roster.filter((p) => p.id !== replaceable.id);
      pushUniqueToPool(pool, {
        ...replaceable,
        rosterSlot: 'reserve',
        targetMinutes: 0,
        benchOrder: undefined,
      });
    }

    roster.push({
      ...signed,
      contractYears: 1,
      rosterSlot: 'bench',
      promisedRole:
        signed.overall >= profile.leagueCfg.avgOverall ? 'Titolare fisso' : 'Giocatore di rotazione',
    });

    const normalized = autoBalanceRotationMinutes(
      autoFixRosterLineup(roster, leagueId, lbaFormat)
    );
    updatedMap.set(team.id, { ...team, roster: normalized });
    signingsTotal += 1;

    if (news.length < 4 && signed.overall >= 74) {
      news.push({
        id: `news_offwave_${team.id}_${signed.id}_${Date.now()}`,
        round: 1,
        category: 'Mercato',
        title: `MERCATO ESTIVO: ${team.shortName} firma ${signed.firstName[0]}. ${signed.lastName}`,
        body: `${team.name} ha ingaggiato lo svincolato ${signed.firstName} ${signed.lastName} (${signed.primaryPosition}, OVR ${signed.overall}) a ${formatEuro(signed.salary)}/anno.`,
      });
    }
  }

  return {
    teams: params.teams.map((t) => updatedMap.get(t.id) ?? t),
    freeAgents: pool.sort((a, b) => b.overall - a.overall),
    news,
  };
}

/**
 * Operazioni di mercato CPU durante la stagione:
 * le squadre AI con infortuni, roster corto o spazio salariale firmano Free Agent compatibili con i limiti lega,
 * poi i club CPU comprano, prestano e scambiano giocatori tra loro.
 */
export function runCpuInSeasonMarket(
  teams: Team[],
  freeAgents: Player[],
  userTeamId: string,
  round: number
): { teams: Team[]; freeAgents: Player[]; news: NewsItem[] } {
  const pool = dedupePlayersById(freeAgents).sort((a, b) => b.overall - a.overall);
  const news: NewsItem[] = [];
  const userLeagueId = teams.find((t) => t.id === userTeamId)?.leagueId;
  let distantNews = 0;
  let signingsThisRound = 0;
  // Al massimo un rinforzo volontario per lega a giornata: nessun campionato consuma tutti i posti
  const upgradedLeagues = new Set<LeagueId>();
  const updatedById = new Map<string, Team>();

  const signForTeam = (team: Team): Team => {
    if (team.id === userTeamId) return team;

    const leagueId: LeagueId = team.leagueId ?? 'ITA_LBA';
    const lbaFormat: LbaRosterFormat =
      leagueId === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : '6+6';
    const { maxForeign, minIta } = getForeignLimitForLeague(leagueId, lbaFormat);

    const healthyCount = team.roster.filter((p) => p.injuryWeeks === 0).length;
    const healthyIta = team.roster.filter(
      (p) => p.injuryWeeks === 0 && isPlayerLocalForLeague(p, leagueId)
    ).length;
    const freeCap = team.budget - calculateWageBill(team.roster);
    const currentValid = validateRoster6Plus6(team.roster, leagueId, lbaFormat).valid;
    const needsCompliance = !currentValid || healthyIta < minIta || healthyCount < 10;
    const needsDepth = healthyCount < 11;
    // Chi è sotto quota cerca subito uno straniero tra gli svincolati, senza aspettare il turno della lega
    const needsForeigner =
      !needsCompliance &&
      team.roster.length < 15 &&
      countForeigners(team, team.roster) < getForeignQuota(team) &&
      Math.random() < 0.5;
    const wantsUpgrade =
      team.roster.length < 14 &&
      isRosterBelowLevel(team, team.roster) &&
      round % 2 === 0 &&
      freeCap > 45000 &&
      Math.random() < 0.35;

    if (!needsCompliance && !needsForeigner && ((!needsDepth && !wantsUpgrade) ||
        signingsThisRound >= 8 ||
        upgradedLeagues.has(leagueId))
    ) {
      return team;
    }

    const curIta = team.roster.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;
    const curForeign = team.roster.filter((p) => !isPlayerLocalForLeague(p, leagueId)).length;
    // Dove i comunitari non contano come stranieri la quota può essere scoperta anche con molti non locali
    const needItaOnly =
      !needsForeigner &&
      (curIta < minIta || healthyIta < minIta || curForeign >= maxForeign);

    // A stagione in corso i FA accettano fino al 35% di sconto pur di rientrare in campo
    const maxRealisticOvr = getClubMaxOverall(team);
    const minForeignOvr = getMinForeignOverall(team, team.roster);
    let idx = findBestIndex(
      pool,
      createClubFitScorer(team, team.roster),
      (fa) =>
        !team.roster.some((rp) => rp.id === fa.id) &&
        fa.injuryWeeks === 0 &&
        fa.overall <= maxRealisticOvr &&
        (!needsForeigner ||
          (isPlayerForeignForLeague(fa, leagueId) &&
            fa.overall >= minForeignOvr)) &&
        (!needItaOnly || isPlayerLocalForLeague(fa, leagueId)) &&
        Math.round(fa.salary * 0.65) <= freeCap
    );
    if (idx === -1 && needsCompliance) {
      idx = pool.findIndex(
        (fa) =>
          !team.roster.some((rp) => rp.id === fa.id) &&
          (!needItaOnly || isPlayerLocalForLeague(fa, leagueId))
      );
    }

    let signed: Player | undefined;
    if (idx !== -1) {
      const candidate = pool.splice(idx, 1)[0];
      const profile = getLeagueRosterProfile(leagueId, lbaFormat);
      const salary =
        candidate.salary <= freeCap
          ? candidate.salary
          : Math.max(
              profile.minSalaryFloor,
              Math.min(candidate.salary, Math.round(Math.max(freeCap, team.budget * 0.05) / 500) * 500)
            );
      signed = { ...candidate, salary };
    } else if (needsCompliance) {
      const neededPos = pickMostNeededPosition(team.roster);
      signed = createEmergencyLeagueItalian(leagueId, lbaFormat, neededPos, team.budget);
    } else {
      return team;
    }

    if (!needsForeigner) signingsThisRound++;
    if (!needsCompliance && !needsForeigner) upgradedLeagues.add(leagueId);

    const nextRoster = autoBalanceRotationMinutes(
      autoFixRosterLineup(
        [
          ...team.roster,
          {
            ...signed,
            contractYears: 1,
            rosterSlot: 'bench',
            promisedRole: 'Giocatore di rotazione',
          },
        ],
        leagueId,
        lbaFormat
      )
    );

    // Fuori dalla lega dell'utente bastano poche notizie: il registro ne conserva solo 40
    if (leagueId !== userLeagueId && ++distantNews > 2) return { ...team, roster: nextRoster };

    news.push({
      id: `news_cpu_sign_${team.id}_${round}_${signed.id}`,
      round,
      category: 'Mercato',
      title: `${team.shortName}: firma ${signed.firstName} ${signed.lastName}`,
      body: `${team.name} ha ingaggiato ${signed.firstName} ${signed.lastName} (${signed.primaryPosition}, OVR ${signed.overall}) dai Free Agent a ${formatEuro(signed.salary)}/anno.`,
    });

    return { ...team, roster: nextRoster };
  };

  for (const team of [...teams].sort(() => Math.random() - 0.5)) {
    updatedById.set(team.id, signForTeam(team));
  }

  const transfers = runCpuTransferMarket(
    teams.map((t) => updatedById.get(t.id) ?? t),
    userTeamId,
    round,
    pool
  );

  const remainingPool = pool.filter((p) => !transfers.signedIds.has(p.id));
  pushUniqueToPool(remainingPool, transfers.released);

  return { teams: transfers.teams, freeAgents: remainingPool, news: [...transfers.news, ...news] };
}

/**
 * A fine stagione, i giocatori con contratto pluriennale che risultano scontenti
 * (morale basso o squadra retrocessa) possono attirare offerte con pagamento del buyout
 * da parte di altri club interessati.
 */
export function generateEndOfSeasonUnhappyOffers(params: {
  teams: Team[];
  userTeam: Team;
  multiYearPlayerIds: Set<string>;
  userRelegated: boolean;
  seasonYear: number;
}): { offers: TransferOffer[]; news: NewsItem[] } {
  const { teams, userTeam, multiYearPlayerIds, userRelegated, seasonYear } = params;
  if (userTeam.roster.length <= 10) {
    return { offers: [], news: [] };
  }

  const unhappyCandidates = userTeam.roster
    .filter((p) => {
      if (p.loanedFromTeamId) return false;
      if (!multiYearPlayerIds.has(p.id)) return false;
      if (p.morale < 60) return true;
      if (userRelegated && p.morale < 68 && p.overall >= 70) return true;
      return false;
    })
    .sort((a, b) => a.morale - b.morale);

  if (unhappyCandidates.length === 0) {
    return { offers: [], news: [] };
  }

  const maxOffers = Math.min(2, userTeam.roster.length - 10, unhappyCandidates.length);
  const offers: TransferOffer[] = [];
  const news: NewsItem[] = [];
  const usedBuyerIds = new Set<string>();

  for (const player of unhappyCandidates) {
    if (offers.length >= maxOffers) break;

    const buyout = getPlayerBuyoutClause(player);

    const eligibleBuyers = teams
      .filter((t) => {
        if (t.id === userTeam.id || usedBuyerIds.has(t.id)) return false;
        const buyerLeagueId = t.leagueId ?? 'ITA_LBA';
        const buyerCfg = getLeagueConfig(buyerLeagueId);
        if (player.overall < buyerCfg.avgOverall - 2) return false;

        const { maxForeign } = getForeignLimitForLeague(
          buyerLeagueId,
          t.lbaRosterFormat ?? '6+6'
        );
        const buyerForeignCount = t.roster.filter((rp) =>
          isPlayerForeignForLeague(rp, buyerLeagueId)
        ).length;
        if (isPlayerForeignForLeague(player, buyerLeagueId) && buyerForeignCount >= maxForeign) {
          return false;
        }

        const freeCap = t.budget - calculateWageBill(t.roster);
        return freeCap >= buyout + player.salary * 0.5 && t.budget - buyout >= 500000;
      })
      .sort((a, b) => b.prestige - a.prestige);

    if (eligibleBuyers.length === 0) continue;

    const topPool = eligibleBuyers.slice(0, Math.min(3, eligibleBuyers.length));
    const buyer = topPool[Math.floor(Math.random() * topPool.length)];
    usedBuyerIds.add(buyer.id);

    const reason =
      player.morale < 50
        ? `Contratto pluriennale • Giocatore molto scontento (Morale ${player.morale})`
        : userRelegated
        ? `Contratto pluriennale • Scontento dopo la retrocessione (Morale ${player.morale})`
        : `Contratto pluriennale • Giocatore scontento a fine stagione (Morale ${player.morale})`;

    offers.push({
      id: `offer_eos_${seasonYear}_${player.id}_${buyer.id}`,
      fromTeamId: buyer.id,
      fromTeamName: buyer.name,
      playerId: player.id,
      playerName: `${player.firstName} ${player.lastName}`,
      buyoutAmount: buyout,
      round: 1,
      reason,
    });

    news.push({
      id: `news_eos_offer_${seasonYear}_${player.id}`,
      round: 1,
      category: 'Mercato',
      title: `BUYOUT FINE STAGIONE: ${buyer.shortName} vuole ${player.lastName}`,
      body: `${player.firstName} ${player.lastName} è scontento nonostante il contratto pluriennale: ${buyer.name} ha presentato un'offerta pagando il buyout da ${formatEuro(buyout)}. Valuta l'offerta nella sezione Mercato → Offerte.`,
    });
  }

  return { offers, news };
}
