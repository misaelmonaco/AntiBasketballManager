import {
  createRegenFromRetiredPlayer,
  generateFreeAgents,
  generateNcaaFreeAgents,
  generateSchedule,
  generateYouthIntakePlayers,
  registerUsedPlayerNames,
  shouldPlayerRetire,
  shouldSpawnRegenForRetiredPlayer,
} from '../data/generator';
import { getLeagueConfig, LEAGUES } from '../data/teams';
import { CareerSave, LeagueId, Player, PlayoffSeries, SeasonAwardRecord, Team } from '../types';
import { getOffseasonStartDate } from './calendarUtils';
import {
  createInitialCoppaItalia,
  createInitialEuroCompetitions,
  finalizeEuroCompetitionsIfNeeded,
} from './competitionsEngine';
import {
  awardManagerExperience,
  getTeamBoardObjective,
  isBoardObjectiveMet,
  selectCrossLeagueJobSuitors,
} from './managerEngine';
import { COACH_XP_SOURCES, computeCoachTreeBonuses } from './managerSkillTree';
import {
  generateEndOfSeasonUnhappyOffers,
  getLeagueRegulationNotice,
  runCpuSummerMarket,
} from './cpuMarketEngine';
import {
  buildCareerHistoryEntry,
  filterRealCareerHistory,
  getCombinedSeasonStats,
} from './careerStatsUtils';
import { createSeasonTransitionMessages } from './messagesEngine';
import {
  applySeasonAgeAndDevelopment,
  buildOffseasonProgressionReportMessage,
} from './playerProgressionEngine';
import {
  computeInitialClubCash,
  getTeamCash,
} from './facilitiesEngine';
import {
  evaluateLocalSponsorEndOfSeasonBonuses,
  getPromotionTvCashPrize,
} from './localSponsorsEngine';
import {
  autoBalanceRotationMinutes,
  autoFixRosterLineup,
  getForeignLimitForLeague,
  getLocalNationalityCodeForLeague,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
} from './ratings';
import { computeStandings } from './seasonEngine';

function computeNextSeasonBudget(
  team: Team,
  nextLeagueId: LeagueId,
  isPromoted: boolean,
  isRelegated: boolean,
  perfBonusPct = 0
): number {
  if (isPromoted) {
    if (nextLeagueId === 'ITA_LBA') {
      return Math.round(Math.max(team.budget * 1.9, 2_100_000));
    }
    if (nextLeagueId === 'ITA_A2') {
      return Math.round(Math.max(team.budget * 1.75, 860_000));
    }
    return Math.round(
      Math.max(team.budget * 1.35, getLeagueConfig(nextLeagueId).avgOverall * 14000)
    );
  }
  if (isRelegated) {
    if (nextLeagueId === 'ITA_A2') {
      return Math.round(Math.max(950_000, Math.min(1_550_000, team.budget * 0.62)));
    }
    if (nextLeagueId === 'ITA_B' || nextLeagueId === 'ITA_B2') {
      return Math.round(Math.max(420_000, Math.min(680_000, team.budget * 0.62)));
    }
    if (nextLeagueId === 'ITA_B_INT') {
      return Math.round(Math.max(240_000, Math.min(380_000, team.budget * 0.55)));
    }
    return Math.round(team.budget * 0.78);
  }
  // Variazione dinamica basata su piazzamento, trofei e coppe europee (-4% .. +10%)
  const clampedPct = Math.max(-0.04, Math.min(0.1, perfBonusPct));
  return Math.max(
    180_000,
    Math.round((team.budget * (1 + clampedPct)) / 5000) * 5000
  );
}

export interface SeasonMovementSummary {
  leagueChanges: Map<string, LeagueId>;
  promotedToLba: Team[];
  relegatedFromLba: Team[];
  promotedToA2: Team[];
  relegatedFromA2: Team[];
  promotedToB: Team[];
  relegatedFromB: Team[];
}

/**
 * Calcola tutte le promozioni e retrocessioni al termine della stagione:
 * - LBA -> Serie A2: ultima (16ª) + perdente Playout (14ª vs 15ª)
 * - Serie A2 -> LBA: 1ª diretta + vincente Playoff (posti 2–9)
 * - Serie A2 -> Serie B (B-A e B-B): ultime 2 classificate (19ª e 20ª)
 * - B-A & B-B -> Serie A2: vincenti Playoff (posti 1–8) di ciascun girone
 * - B-A & B-B -> Serie B2: ultima classificata di ciascun girone
 * - Serie B2 -> B-A & B-B: prime 2 classificate (1ª in B-A, 2ª in B-B)
 */
export function computeSeasonMovements(
  teams: Team[],
  schedule: CareerSave['schedule'],
  userLeagueId: LeagueId,
  championTeamId?: string,
  lbaPlayout?: PlayoffSeries
): SeasonMovementSummary {
  const byLeague = (lid: LeagueId) => {
    const lTeams = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === lid);
    const lSched = schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === lid);
    return computeStandings(lTeams, lSched);
  };

  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const leagueChanges = new Map<string, LeagueId>();

  const lbaStandings = byLeague('ITA_LBA');
  const a2Standings = byLeague('ITA_A2');
  const b1Standings = byLeague('ITA_B');
  const b2Standings = byLeague('ITA_B2');
  const b3Standings = byLeague('ITA_B_INT');

  // 1. LBA -> Serie A2: ultima diretta + perdente Playout (14ª vs 15ª)
  const relegatedFromLba: Team[] = [];
  const lbaLastRow = lbaStandings[lbaStandings.length - 1];
  const lbaLastTeam = lbaLastRow ? teamMap.get(lbaLastRow.teamId) : undefined;
  if (lbaLastTeam) {
    leagueChanges.set(lbaLastTeam.id, 'ITA_A2');
    relegatedFromLba.push(lbaLastTeam);
  }

  let lbaPlayoutLoser: Team | undefined;
  if (lbaPlayout?.winnerId) {
    const loserId =
      lbaPlayout.winnerId === lbaPlayout.higherSeedId
        ? lbaPlayout.lowerSeedId
        : lbaPlayout.higherSeedId;
    lbaPlayoutLoser = teamMap.get(loserId);
  }
  if (!lbaPlayoutLoser) {
    const penultimaRow = lbaStandings[lbaStandings.length - 2];
    if (penultimaRow) lbaPlayoutLoser = teamMap.get(penultimaRow.teamId);
  }
  if (lbaPlayoutLoser && !leagueChanges.has(lbaPlayoutLoser.id)) {
    leagueChanges.set(lbaPlayoutLoser.id, 'ITA_A2');
    relegatedFromLba.push(lbaPlayoutLoser);
  }

  // 2. Serie A2 -> LBA (1ª diretta + vincente playoff 2-9)
  const promotedToLba: Team[] = [];
  const a2First = a2Standings[0] ? teamMap.get(a2Standings[0].teamId) : undefined;
  if (a2First) {
    leagueChanges.set(a2First.id, 'ITA_LBA');
    promotedToLba.push(a2First);
  }

  let a2PlayoffWinner: Team | undefined;
  if (userLeagueId === 'ITA_A2' && championTeamId && championTeamId !== a2First?.id) {
    a2PlayoffWinner = teamMap.get(championTeamId);
  }
  if (!a2PlayoffWinner) {
    const poPool = a2Standings.slice(1, 9);
    const chosenRow = poPool[0] ?? a2Standings[1];
    if (chosenRow) a2PlayoffWinner = teamMap.get(chosenRow.teamId);
  }
  if (a2PlayoffWinner && a2PlayoffWinner.id !== a2First?.id) {
    leagueChanges.set(a2PlayoffWinner.id, 'ITA_LBA');
    promotedToLba.push(a2PlayoffWinner);
  }

  // 3. Serie A2 -> Serie B (ultime 2 classificate: 19ª in B-A, 20ª in B-B)
  const relegatedFromA2: Team[] = [];
  const bTargets: LeagueId[] = ['ITA_B', 'ITA_B2'];
  a2Standings.slice(-2).forEach((row, idx) => {
    const t = teamMap.get(row.teamId);
    if (t && !leagueChanges.has(t.id)) {
      leagueChanges.set(t.id, bTargets[idx % bTargets.length]);
      relegatedFromA2.push(t);
    }
  });

  // 4. B-A e B-B -> Serie A2 (vincenti Playoff 1–8 di ciascun girone)
  const promotedToA2: Team[] = [];
  const resolveBPlayoffWinner = (lid: 'ITA_B' | 'ITA_B2', st: typeof b1Standings) => {
    let winner: Team | undefined;
    if (userLeagueId === lid && championTeamId) {
      winner = teamMap.get(championTeamId);
    }
    if (!winner && st[0]) {
      winner = teamMap.get(st[0].teamId);
    }
    if (winner && !leagueChanges.has(winner.id)) {
      leagueChanges.set(winner.id, 'ITA_A2');
      promotedToA2.push(winner);
    }
  };
  resolveBPlayoffWinner('ITA_B', b1Standings);
  resolveBPlayoffWinner('ITA_B2', b2Standings);

  // 5. B-A e B-B -> Serie B2 (ultima classificata di ciascun girone)
  const relegatedFromB: Team[] = [];
  for (const st of [b1Standings, b2Standings]) {
    const lastRow = st[st.length - 1];
    const lastTeam = lastRow ? teamMap.get(lastRow.teamId) : undefined;
    if (lastTeam && !leagueChanges.has(lastTeam.id)) {
      leagueChanges.set(lastTeam.id, 'ITA_B_INT');
      relegatedFromB.push(lastTeam);
    }
  }

  // 6. Serie B2 -> B-A (1ª) e B-B (2ª)
  const promotedToB: Team[] = [];
  const b2First = b3Standings[0] ? teamMap.get(b3Standings[0].teamId) : undefined;
  const b2Second = b3Standings[1] ? teamMap.get(b3Standings[1].teamId) : undefined;
  if (b2First && !leagueChanges.has(b2First.id)) {
    leagueChanges.set(b2First.id, 'ITA_B');
    promotedToB.push(b2First);
  }
  if (b2Second && !leagueChanges.has(b2Second.id)) {
    leagueChanges.set(b2Second.id, 'ITA_B2');
    promotedToB.push(b2Second);
  }

  return {
    leagueChanges,
    promotedToLba,
    relegatedFromLba,
    promotedToA2,
    relegatedFromA2,
    promotedToB,
    relegatedFromB,
  };
}

function resetPlayerForNewSeason(
  p: Player,
  nextContractYears: 1 | 2 | 3,
  archiveMeta: { seasonLabel: string; teamName: string; league: string },
  devCtx?: {
    trainingLevel?: number;
    medicalLevel?: number;
    youthLevel?: number;
    fitnessRating?: number;
    scoutRating?: number;
    managerYouthDev?: number;
    isUserTeam?: boolean;
    isYouthSquad?: boolean;
  }
): Player {
  const cleanedHistory = filterRealCareerHistory(p.careerHistory);
  const closingSeasonEntries = [
    ...(p.seasonStats.gamesPlayed > 0
      ? [buildCareerHistoryEntry(p.seasonStats, archiveMeta)]
      : []),
    ...[...(p.seasonStints ?? [])]
      .reverse()
      .filter((stint) => stint.stats.gamesPlayed > 0)
      .map((stint) =>
        buildCareerHistoryEntry(stint.stats, {
          seasonLabel: archiveMeta.seasonLabel,
          teamName: stint.teamName,
          league: stint.league,
        })
      ),
  ];
  const newHistory =
    closingSeasonEntries.length > 0
      ? [...closingSeasonEntries, ...cleanedHistory].slice(0, 25)
      : cleanedHistory;

  const { player: progressed } = applySeasonAgeAndDevelopment({
    player: p,
    trainingLevel: devCtx?.trainingLevel,
    medicalLevel: devCtx?.medicalLevel,
    youthLevel: devCtx?.youthLevel,
    fitnessRating: devCtx?.fitnessRating,
    scoutRating: devCtx?.scoutRating,
    managerYouthDev: devCtx?.managerYouthDev,
    isUserTeam: devCtx?.isUserTeam,
    isYouthSquad: devCtx?.isYouthSquad,
  });

  return {
    ...progressed,
    age: progressed.age + 1,
    contractYears: nextContractYears,
    condition: 96,
    injuryWeeks: 0,
    injuryDescription: undefined,
    gameLog: [],
    seasonStints: undefined,
    lastLeague:
      archiveMeta.league && archiveMeta.league !== '-'
        ? archiveMeta.league
        : progressed.lastLeague,
    careerHistory: newHistory,
    seasonStats: {
      gamesPlayed: 0,
      gamesStarted: 0,
      minutes: 0,
      points: 0,
      rebounds: 0,
      oreb: 0,
      dreb: 0,
      assists: 0,
      steals: 0,
      blocks: 0,
      turnovers: 0,
      fgm: 0,
      fga: 0,
      tpm: 0,
      tpa: 0,
      ftm: 0,
      fta: 0,
      pir: 0,
      shotChart: [],
    },
  };
}

/**
 * Esegue il passaggio alla stagione successiva:
 * - applica promozioni e retrocessioni tra LBA, A2 e Serie B
 * - invecchia i giocatori, azzera statistiche stagionali e aggiorna contratti in scadenza
 * - rigenera calendario (inizio terza settimana di settembre), Coppa Italia e Coppe Europee
 */
export interface SeasonTransitionOptions {
  /** ID giocatori prima squadra utente in scadenza confermati (rinnovati 1 anno) */
  userRetainPlayerIds?: Set<string>;
  /** ID giocatori giovanili utente in scadenza confermati (rinnovati 1 anno) */
  userRetainYouthIds?: Set<string>;
}

export function advanceCareerToNextSeason(
  career: CareerSave,
  options?: SeasonTransitionOptions
): {
  nextCareer: CareerSave;
  movements: SeasonMovementSummary;
  releasedUserPlayers: string[];
} {
  registerUsedPlayerNames([
    ...career.teams.flatMap((t) => [...t.roster, ...(t.youthRoster ?? [])]),
    ...career.freeAgents,
  ]);
  const finishedSeasonLabel = `${career.seasonYear}/${String(career.seasonYear + 1).slice(-2)}`;
  const userTeam = career.teams.find((t) => t.id === career.userTeamId) ?? career.teams[0];
  const userLeagueId: LeagueId = userTeam?.leagueId ?? 'ITA_LBA';
  const movements = computeSeasonMovements(
    career.teams,
    career.schedule,
    userLeagueId,
    career.championTeamId,
    career.lbaPlayout
  );

  const promotedIds = new Set([
    ...movements.promotedToLba.map((t) => t.id),
    ...movements.promotedToA2.map((t) => t.id),
    ...movements.promotedToB.map((t) => t.id),
  ]);
  const relegatedIds = new Set([
    ...movements.relegatedFromLba.map((t) => t.id),
    ...movements.relegatedFromA2.map((t) => t.id),
    ...movements.relegatedFromB.map((t) => t.id),
  ]);

  const newlyFreeAgents: Player[] = [];
  const releasedUserPlayers: string[] = [];
  const retiredFromTeams: Array<{
    player: Player;
    leagueId: LeagueId;
    teamName: string;
    isUserTeam: boolean;
  }> = [];
  const returningLoansByTeam = new Map<string, Player[]>();
  const returnedUserLoans: string[] = [];
  const userMultiYearIds = new Set(
    (userTeam?.roster ?? []).filter((p) => p.contractYears >= 2).map((p) => p.id)
  );

  // Raccogli tutti i giocatori in prestito che rientrano al club proprietario a fine stagione
  for (const team of career.teams) {
    const isUser = team.id === career.userTeamId;
    const teamLeagueName = getLeagueConfig(team.leagueId).name;
    for (const p of team.roster) {
      if (p.loanedFromTeamId) {
        const restored: Player = resetPlayerForNewSeason(
          {
            ...p,
            salary: p.loanOriginalSalary ?? p.salary,
            loanedFromTeamId: undefined,
            loanedFromTeamName: undefined,
            loanOriginalSalary: undefined,
            loanBuyoutOption: undefined,
            rosterSlot: 'bench',
          },
          1,
          {
            seasonLabel: finishedSeasonLabel,
            teamName: team.name,
            league: teamLeagueName,
          }
        );
        const list = returningLoansByTeam.get(p.loanedFromTeamId) ?? [];
        list.push(restored);
        returningLoansByTeam.set(p.loanedFromTeamId, list);
        if (isUser) {
          returnedUserLoans.push(`${p.firstName[0]}. ${p.lastName}`);
        }
      }
    }
  }

  // Premi sportivi stagionali (campionati + Coppa Italia + EuroLega + EuroCup) accreditati in Cassa
  const seasonPrizeCashByTeam = new Map<string, number>();
  const seasonBudgetPctByTeam = new Map<string, number>();
  const addPrize = (teamId: string | undefined, cashDelta: number, budgetPctDelta = 0) => {
    if (!teamId) return;
    seasonPrizeCashByTeam.set(teamId, (seasonPrizeCashByTeam.get(teamId) ?? 0) + cashDelta);
    if (budgetPctDelta !== 0) {
      seasonBudgetPctByTeam.set(
        teamId,
        (seasonBudgetPctByTeam.get(teamId) ?? 0) + budgetPctDelta
      );
    }
  };

  const finalRankByTeam = new Map<string, { rank: number; total: number }>();
  for (const leagueMeta of LEAGUES) {
    if (leagueMeta.id === 'EUR_REST') continue;
    const lTeams = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === leagueMeta.id);
    if (lTeams.length === 0) continue;
    const st = computeStandings(
      lTeams,
      career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueMeta.id)
    );
    st.forEach((row, idx) => {
      finalRankByTeam.set(row.teamId, { rank: idx + 1, total: st.length });
      const club = lTeams.find((t) => t.id === row.teamId);
      if (!club) return;
      if (idx === 0) addPrize(club.id, Math.round(club.budget * 0.1), 0.06);
      else if (idx < 4) addPrize(club.id, Math.round(club.budget * 0.05), 0.03);
      else if (idx >= st.length - 3) addPrize(club.id, 0, -0.03);
    });
  }
  if (career.championTeamId) {
    const cTeam = career.teams.find((t) => t.id === career.championTeamId);
    if (cTeam) addPrize(cTeam.id, Math.round(cTeam.budget * 0.08), 0.04);
  }
  if (career.coppaItalia?.winnerId) {
    addPrize(career.coppaItalia.winnerId, 250_000, 0.02);
  }
  const preFinalizedEuro = finalizeEuroCompetitionsIfNeeded(
    career.euroLeagues,
    career.teams,
    career.seasonYear
  );
  for (const row of preFinalizedEuro.EL.standings) {
    addPrize(row.teamId, 600_000, 0.02);
  }
  if (preFinalizedEuro.EL.championTeamId) {
    addPrize(preFinalizedEuro.EL.championTeamId, 1_000_000, 0.05);
  }
  for (const row of preFinalizedEuro.EC.standings) {
    addPrize(row.teamId, 200_000, 0.01);
  }
  if (preFinalizedEuro.EC.championTeamId) {
    addPrize(preFinalizedEuro.EC.championTeamId, 450_000, 0.04);
  }

  const releasedByTeam = new Map<string, Set<string>>();

  const nextTeams: Team[] = career.teams.map((team) => {
    const nextLeagueId = movements.leagueChanges.get(team.id) ?? team.leagueId ?? 'ITA_LBA';
    const isPromoted = promotedIds.has(team.id);
    const isRelegated = relegatedIds.has(team.id);
    const isUser = team.id === career.userTeamId;

    const nextLbaFormat =
      nextLeagueId === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : undefined;
    const leagueCfg = getLeagueConfig(nextLeagueId);
    const prevLeagueName = getLeagueConfig(team.leagueId).name;
    const archiveMeta = {
      seasonLabel: finishedSeasonLabel,
      teamName: team.name,
      league: prevLeagueName,
    };
    const nextPrestige = Math.max(
      35,
      Math.min(98, team.prestige + (isPromoted ? 5 : isRelegated ? -4 : 0))
    );
    const baseNextBudget = computeNextSeasonBudget(
      team,
      nextLeagueId,
      isPromoted,
      isRelegated,
      seasonBudgetPctByTeam.get(team.id) ?? 0
    );
    const treeBonuses = isUser ? computeCoachTreeBonuses(career.managerProfile) : undefined;
    const nextBudget = treeBonuses
      ? Math.round(baseNextBudget * (1 + treeBonuses.seasonBudgetBonusPct / 100))
      : baseNextBudget;
    const prizeCash = seasonPrizeCashByTeam.get(team.id) ?? 0;
    const promoTvCash = isPromoted ? getPromotionTvCashPrize(nextLeagueId) : 0;
    const rankInfo = finalRankByTeam.get(team.id) ?? { rank: 8, total: 16 };
    const localSpBonuses = evaluateLocalSponsorEndOfSeasonBonuses({
      team,
      finalRank: rankInfo.rank,
      totalTeams: rankInfo.total,
      isPromoted,
    });
    const nextCash = Math.max(
      computeInitialClubCash(nextBudget, nextPrestige, team.euroCup) * 0.5,
      Math.round(
        (getTeamCash(team) + prizeCash + promoTvCash + localSpBonuses.totalBonus) / 1000
      ) * 1000
    );

    // Calcola prima chi si ritira, così il target di ricambio estivo (3-4 uscite CPU) è preciso
    const retiringIds = new Set<string>();
    for (const p of team.roster) {
      if (!p.loanedFromTeamId && shouldPlayerRetire(p)) {
        retiringIds.add(p.id);
      }
    }

    // Gestione contratti: i giocatori con 2-3 anni restano sotto contratto;
    // per le CPU i giocatori in scadenza (1 anno) generano un ricambio realistico di 3-4 elementi/estate
    let keepIds: Set<string>;
    if (isUser) {
      if (options?.userRetainPlayerIds) {
        keepIds = options.userRetainPlayerIds;
      } else {
        const sortedByOvr = [...team.roster].sort((a, b) => b.overall - a.overall);
        keepIds = new Set(sortedByOvr.slice(0, 9).map((p) => p.id));
      }
    } else {
      const { maxForeign, minIta } = getForeignLimitForLeague(
        nextLeagueId,
        nextLbaFormat ?? '6+6'
      );
      const eligible = team.roster.filter((p) => !p.loanedFromTeamId && !retiringIds.has(p.id));
      const expiring = eligible.filter((p) => p.contractYears <= 1);
      const multiYear = eligible.filter((p) => p.contractYears > 1);
      const returningCount = (returningLoansByTeam.get(team.id) ?? []).length;

      const baseTarget = isPromoted || isRelegated ? 4 : Math.random() < 0.45 ? 3 : 4;
      const extraTrim = eligible.length > 12 ? 1 : 0;
      const targetDepartures = Math.min(5, baseTarget + extraTrim);
      const maxSafeReleases = Math.max(0, eligible.length + returningCount - 7);
      const desiredReleases = Math.min(
        expiring.length,
        maxSafeReleases,
        Math.max(0, targetDepartures - retiringIds.size)
      );

      const scoredExpiring = expiring
        .map((p) => {
          const isForeign = isPlayerForeignForLeague(p, nextLeagueId);
          let score = Math.random() * 24;
          if (isForeign) score += 26;
          if (p.personality === 'Mercenario') score += 18;
          else if (p.personality === 'Giovane ambizioso') score += 10;
          else if (p.personality === 'Fedele alla maglia') score -= 22;
          else if (p.personality === 'Leader') score -= 12;

          if (p.shortTermGoal === 'salto_categoria') score += 14;
          else if (p.shortTermGoal === 'massimizzare_ingaggio') score += 12;
          else if (p.shortTermGoal === 'vincere_titolo' && nextPrestige < 72) score += 8;

          if (p.age >= 32) score += 10;
          else if (p.age <= 22) score -= 10;

          if (p.morale < 58) score += 16;
          else if (p.morale >= 80) score -= 10;

          if (p.overall < leagueCfg.avgOverall - 3) score += 14;
          else if (p.overall >= leagueCfg.avgOverall + 6) score -= 10;

          if (isPromoted && p.overall < leagueCfg.avgOverall - 6) score += 16;

          return { player: p, score, isForeign };
        })
        .sort((a, b) => b.score - a.score);

      const releaseIds = new Set<string>();
      const totalLocalCount = eligible.filter((p) => isPlayerLocalForLeague(p, nextLeagueId)).length;
      let remainingLocals = totalLocalCount;
      const minKeepLocals = Math.min(totalLocalCount, Math.max(3, minIta - 2));

      for (const item of scoredExpiring) {
        if (releaseIds.size >= desiredReleases) break;
        if (!item.isForeign && remainingLocals <= minKeepLocals) continue;
        releaseIds.add(item.player.id);
        if (!item.isForeign) remainingLocals -= 1;
      }

      // Se restano comunque troppi stranieri in scadenza rispetto al nuovo tetto di lega, rilasciali
      const keptForeignMulti = multiYear.filter((p) =>
        isPlayerForeignForLeague(p, nextLeagueId)
      ).length;
      const keptForeignExpiring = expiring
        .filter((p) => !releaseIds.has(p.id) && isPlayerForeignForLeague(p, nextLeagueId))
        .sort((a, b) => a.overall - b.overall);
      let excessForeign = keptForeignMulti + keptForeignExpiring.length - maxForeign;
      for (const fp of keptForeignExpiring) {
        if (excessForeign <= 0) break;
        releaseIds.add(fp.id);
        excessForeign -= 1;
      }

      keepIds = new Set<string>();
      for (const p of eligible) {
        if (!releaseIds.has(p.id)) {
          keepIds.add(p.id);
        }
      }
    }

    const teamDevCtx = {
      trainingLevel: team.facilities?.trainingLevel ?? 2,
      medicalLevel: team.facilities?.medicalLevel ?? 2,
      fitnessRating: team.staff?.fitness_coach?.rating ?? 65,
      scoutRating: team.staff?.scout_director?.rating ?? 65,
      managerYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
      isUserTeam: isUser,
      veteranDeclineReductionPct: treeBonuses?.veteranDeclineReductionPct ?? 0,
      youthPotentialBonus: treeBonuses?.youthPotentialBonus ?? 0,
      youthGrowthPct: treeBonuses?.youthGrowthPct ?? 0,
    };

    const keptPlayers: Player[] = [];
    for (const p of team.roster) {
      if (p.loanedFromTeamId) continue; // Rientra al club proprietario
      if (retiringIds.has(p.id)) {
        retiredFromTeams.push({
          player: p,
          leagueId: nextLeagueId,
          teamName: team.name,
          isUserTeam: isUser,
        });
        continue; // Ritiro a fine carriera (35-38 anni)
      }
      if (p.contractYears <= 1 && !keepIds.has(p.id)) {
        const released = resetPlayerForNewSeason(p, 1, archiveMeta, teamDevCtx);
        newlyFreeAgents.push({
          ...released,
          lastLeague: team.leagueId ?? nextLeagueId,
          individualFocus: 'Nessuno',
          trainingProgram: null,
          sixMonthExitClause: undefined,
          contractSignedDate: undefined,
          rosterSlot: 'reserve',
          targetMinutes: 0,
        });
        if (!isUser) {
          const teamReleased = releasedByTeam.get(team.id) ?? new Set<string>();
          teamReleased.add(p.id);
          releasedByTeam.set(team.id, teamReleased);
        }
        if (isUser) releasedUserPlayers.push(`${p.firstName[0]}. ${p.lastName}`);
      } else {
        const nextYears: 1 | 2 | 3 = p.contractYears === 3 ? 2 : 1;
        const resetP = resetPlayerForNewSeason(p, nextYears, archiveMeta, teamDevCtx);
        keptPlayers.push({
          ...resetP,
          buyoutClause: Math.round(resetP.salary * nextYears * 0.65),
        });
      }
    }

    const returningLoans = returningLoansByTeam.get(team.id) ?? [];
    const mergedRoster = [...keptPlayers, ...returningLoans];
    const fixedRoster = autoBalanceRotationMinutes(
      autoFixRosterLineup(mergedRoster, nextLeagueId, nextLbaFormat ?? '6+6')
    );

    const clubFormationCountry =
      nextLeagueId === 'EUR_REST'
        ? undefined
        : getLocalNationalityCodeForLeague(nextLeagueId);
    const agedYouth: Player[] = [];
    let cpuExpiringYouthKept = 0;

    for (const yp of team.youthRoster ?? []) {
      const isExpiring = yp.contractYears <= 1;
      const nextYears: 1 | 2 | 3 =
        yp.contractYears === 3 ? 2 : yp.contractYears === 2 ? 1 : 1;

      const agedBase = resetPlayerForNewSeason(yp, nextYears, archiveMeta, {
        ...teamDevCtx,
        youthLevel: team.facilities?.youthLevel ?? 1,
        isYouthSquad: true,
      });
      // Dopo 1 stagione nelle giovanili del club, il giocatore diventa "formato" nel paese del club
      const agedWithFormation: Player = {
        ...agedBase,
        formationCountry: clubFormationCountry ?? agedBase.formationCountry,
        isItalianFormation:
          agedBase.isItalianFormation || clubFormationCountry === 'ITA',
      };

      let keepInYouth = !isExpiring;
      if (isExpiring) {
        if (isUser) {
          if (options?.userRetainYouthIds) {
            keepInYouth = options.userRetainYouthIds.has(yp.id);
          } else {
            // Retrocompatibilità quando chiamato senza modale: non rinnova automaticamente
            keepInYouth = false;
          }
        } else {
          // CPU: tiene al massimo 2 prospetti U20 con buon potenziale, gli altri vanno in Free Agency
          const highUpside =
            yp.age <= 19 &&
            (yp.potential ?? yp.overall) >= leagueCfg.avgOverall - 2 &&
            cpuExpiringYouthKept < 2;
          if (highUpside) {
            keepInYouth = true;
            cpuExpiringYouthKept += 1;
          } else {
            keepInYouth = false;
          }
        }
      }

      // Per le CPU, chi supera i 21 anni esce comunque dal settore giovanile verso la Free Agency
      if (!isUser && agedWithFormation.age >= 22) {
        keepInYouth = false;
      }

      if (keepInYouth) {
        agedYouth.push({
          ...agedWithFormation,
          buyoutClause: Math.round(agedWithFormation.salary * nextYears * 0.65),
        });
      } else {
        newlyFreeAgents.push({
          ...agedWithFormation,
          contractYears: 1,
          lastLeague: team.leagueId ?? nextLeagueId,
          individualFocus: 'Nessuno',
          trainingProgram: null,
          sixMonthExitClause: undefined,
          contractSignedDate: undefined,
          rosterSlot: 'reserve',
          targetMinutes: 0,
        });
        if (isUser) {
          releasedUserPlayers.push(`${yp.firstName[0]}. ${yp.lastName} (U19)`);
        }
      }
    }
    const rawYouthIntake = generateYouthIntakePlayers(
      nextPrestige,
      2,
      career.seasonYear + 1,
      team.facilities?.youthLevel ?? 1,
      nextLeagueId
    );
    const annualYouthIntake =
      treeBonuses && treeBonuses.youthIntakeOvrBonus > 0
        ? rawYouthIntake.map((yp) => {
            const nextOvr = Math.min(78, yp.overall + treeBonuses.youthIntakeOvrBonus);
            return {
              ...yp,
              overall: nextOvr,
              potential: Math.max(nextOvr, yp.potential ?? nextOvr),
            };
          })
        : rawYouthIntake;

    return {
      ...team,
      leagueId: nextLeagueId,
      lbaRosterFormat: nextLbaFormat,
      prestige: nextPrestige,
      budget: nextBudget,
      cash: Math.round(nextCash),
      localSponsors: [],
      roster: fixedRoster,
      youthRoster: [...agedYouth, ...annualYouthIntake],
      chemistry: Math.round(70 + (team.chemistry - 70) * 0.4),
    };
  });

  const nextSeasonYear = career.seasonYear + 1;
  const ncaaGraduates = generateNcaaFreeAgents(nextSeasonYear);

  // Opzione B Regen: 50% vivaio casuale della stessa lega (max 12 giovani), 50% Free Agent con lastLeague
  const regenFreeAgents: Player[] = [];
  const youthRegensByTeamId = new Map<string, Player[]>();
  const teamsByLeagueId = new Map<LeagueId, Team[]>();
  for (const t of nextTeams) {
    const lid = t.leagueId ?? 'ITA_LBA';
    const arr = teamsByLeagueId.get(lid) ?? [];
    arr.push(t);
    teamsByLeagueId.set(lid, arr);
  }

  for (const item of retiredFromTeams) {
    if (!shouldSpawnRegenForRetiredPlayer(item.player)) continue;
    const sameLeagueClubs = (teamsByLeagueId.get(item.leagueId) ?? []).filter(
      (t) =>
        (t.youthRoster?.length ?? 0) + (youthRegensByTeamId.get(t.id)?.length ?? 0) < 12
    );
    const sendToYouth = sameLeagueClubs.length > 0 && Math.random() < 0.5;
    if (sendToYouth) {
      const targetClub =
        sameLeagueClubs[Math.floor(Math.random() * sameLeagueClubs.length)];
      const regen = createRegenFromRetiredPlayer(item.player, {
        seasonYear: nextSeasonYear,
        leagueId: item.leagueId,
        isYouthTarget: true,
      });
      const bucket = youthRegensByTeamId.get(targetClub.id) ?? [];
      bucket.push(regen);
      youthRegensByTeamId.set(targetClub.id, bucket);
    } else {
      regenFreeAgents.push(
        createRegenFromRetiredPlayer(item.player, {
          seasonYear: nextSeasonYear,
          leagueId: item.leagueId,
          isYouthTarget: false,
        })
      );
    }
  }

  const nextTeamsWithRegens =
    youthRegensByTeamId.size > 0
      ? nextTeams.map((t) => {
          const extraYouth = youthRegensByTeamId.get(t.id);
          return extraYouth && extraYouth.length > 0
            ? { ...t, youthRoster: [...(t.youthRoster ?? []), ...extraYouth] }
            : t;
        })
      : nextTeams;

  const survivingFA: Player[] = [];
  for (const p of career.freeAgents) {
    if (shouldPlayerRetire(p)) {
      if (shouldSpawnRegenForRetiredPlayer(p)) {
        regenFreeAgents.push(
          createRegenFromRetiredPlayer(p, {
            seasonYear: nextSeasonYear,
            leagueId: p.lastLeague,
            isYouthTarget: false,
          })
        );
      }
      continue;
    }
    survivingFA.push(p);
  }

  const agedFA = survivingFA.map((p) =>
    resetPlayerForNewSeason(p, 1, {
      seasonLabel: finishedSeasonLabel,
      teamName: 'Free Agent',
      league: '-',
    })
  );
  const currentFaCount =
    agedFA.length + newlyFreeAgents.length + ncaaGraduates.length + regenFreeAgents.length;
  const extraFA =
    currentFaCount < 110 ? generateFreeAgents(Math.max(25, 120 - currentFaCount)) : [];
  const nextFreeAgents = [
    ...ncaaGraduates,
    ...regenFreeAgents,
    ...newlyFreeAgents,
    ...agedFA,
    ...extraFA,
  ];

  const notableRetirements = retiredFromTeams
    .filter((r) => r.isUserTeam || r.player.overall >= 72)
    .sort((a, b) => Number(b.isUserTeam) - Number(a.isUserTeam) || b.player.overall - a.player.overall)
    .slice(0, 5);
  const retirementNews =
    notableRetirements.length > 0
      ? [
          {
            id: `news_retirements_${nextSeasonYear}_${Date.now()}`,
            round: 1,
            category: 'Lega' as const,
            title: `Ritiri di fine stagione (${retiredFromTeams.length} veterani lasciano il parquet)`,
            body: `Appendono le scarpe al chiodo ${notableRetirements
              .map(
                (r) =>
                  `${r.player.firstName} ${r.player.lastName} (${r.player.age} anni, ${r.teamName})`
              )
              .join(', ')}. Nuovi giovani talenti sono già pronti a raccoglierne l'eredità tra vivai e Free Agency.`,
          },
        ]
      : [];

  const summerMarket = runCpuSummerMarket({
    teams: nextTeamsWithRegens,
    freeAgents: nextFreeAgents,
    userTeamId: career.userTeamId,
    promotedIds,
    relegatedIds,
    seasonYear: nextSeasonYear,
    releasedByTeam,
  });

  const finalTeams = summerMarket.teams;
  const finalFreeAgents = summerMarket.freeAgents.slice(0, 450);
  const nextSchedule = generateSchedule(
    finalTeams,
    career.observerMode ? undefined : career.userTeamId
  );
  const nextUserTeam =
    finalTeams.find((t) => t.id === career.userTeamId) ?? finalTeams[0];
  const nextUserLeagueId: LeagueId = nextUserTeam.leagueId ?? 'ITA_LBA';
  const userChangedLeague =
    promotedIds.has(career.userTeamId) || relegatedIds.has(career.userTeamId);
  const regulationNotice = userChangedLeague
    ? getLeagueRegulationNotice(nextUserLeagueId)
    : undefined;
  const endOfSeasonOffers = generateEndOfSeasonUnhappyOffers({
    teams: finalTeams,
    userTeam: nextUserTeam,
    multiYearPlayerIds: userMultiYearIds,
    userRelegated: relegatedIds.has(career.userTeamId),
    seasonYear: nextSeasonYear,
  });
  const nextStartDate = getOffseasonStartDate(nextSeasonYear);

  const promoLbaText =
    movements.promotedToLba.map((t) => t.shortName).join(', ') || 'nessuna';
  const relLbaText =
    movements.relegatedFromLba.map((t) => t.shortName).join(', ') || 'nessuna';

  const ncaaNews =
    ncaaGraduates.length > 0
      ? [
          {
            id: `news_ncaa_${nextSeasonYear}_${Date.now()}`,
            round: 1,
            category: 'Mercato' as const,
            title: `Classe NCAA ${nextSeasonYear}: ${ncaaGraduates.length} nuovi prospetti tra i Free Agent`,
            body: `Nuovi giocatori in uscita dal college sono ora ingaggiabili tra gli Svincolati, tra cui ${ncaaGraduates
              .slice(0, 4)
              .map((p) => `${p.firstName} ${p.lastName} (${p.primaryPosition}, OVR ${p.overall})`)
              .join(', ')}.`,
          },
        ]
      : [];

  const regulationNews = regulationNotice
    ? [
        {
          id: `news_reg_change_${nextSeasonYear}_${Date.now()}`,
          round: 1,
          category: 'Lega' as const,
          title: `Adeguamento Roster — ${getLeagueConfig(nextUserLeagueId).name}`,
          body: regulationNotice,
        },
      ]
    : [];

  const transitionMessages = createSeasonTransitionMessages({
    team: nextUserTeam,
    seasonYear: nextSeasonYear,
    date: nextStartDate,
    promoted: promotedIds.has(career.userTeamId),
    relegated: relegatedIds.has(career.userTeamId),
    regulationNotice,
    endOfSeasonOffers: endOfSeasonOffers.offers,
  });
  const progressionReportMsg = buildOffseasonProgressionReportMessage({
    teamName: nextUserTeam.name,
    seasonYear: nextSeasonYear,
    date: nextStartDate,
    roster: nextUserTeam.roster,
  });

  // Usa lo stato già finalizzato di EuroLega & EuroCup per Albo d'Oro e promozione EuroCup -> EuroLega
  const finalizedEuro = preFinalizedEuro;
  const ecChampId = finalizedEuro.EC.championTeamId;
  const elLastRow =
    finalizedEuro.EL.standings.length > 0
      ? finalizedEuro.EL.standings[finalizedEuro.EL.standings.length - 1]
      : undefined;
  const shouldPromoteEcWinner =
    Boolean(ecChampId) &&
    !finalizedEuro.EL.standings.some((r) => r.teamId === ecChampId) &&
    Boolean(elLastRow);

  const euroleagueWinner = finalizedEuro.EL.championName;
  const eurocupWinner = finalizedEuro.EC.championName;
  const coppaWinner = career.coppaItalia?.winnerName;

  const userPlayoffFinal = career.playoffs.find((s) => s.stage === 'Finale');
  let userLeagueStandings: ReturnType<typeof computeStandings> = [];

  const seasonAwardsThisYear: SeasonAwardRecord[] = [];
  for (const leagueMeta of LEAGUES) {
    if (leagueMeta.id === 'EUR_REST') continue;
    const teamsInLeague = career.teams.filter(
      (t) => (t.leagueId ?? 'ITA_LBA') === leagueMeta.id
    );
    if (teamsInLeague.length === 0) continue;

    const leagueStandings = computeStandings(
      teamsInLeague,
      career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueMeta.id)
    );
    if (leagueMeta.id === userLeagueId) {
      userLeagueStandings = leagueStandings;
    }

    const rawLeaguePlayers = teamsInLeague.flatMap((t) =>
      t.roster.map((p) => {
        const comb = getCombinedSeasonStats(p);
        const gp = comb.gamesPlayed;
        return {
          player: p,
          team: t,
          gp,
          pirAvg: gp > 0 ? comb.pir / gp : 0,
          ppg: gp > 0 ? comb.points / gp : 0,
          spg: gp > 0 ? comb.steals / gp : 0,
          bpg: gp > 0 ? comb.blocks / gp : 0,
          defScore: gp > 0 ? (comb.steals * 1.4 + comb.blocks * 1.6) / gp : 0,
        };
      })
    );
    const qualifiedPlayers = rawLeaguePlayers.filter((e) => e.gp >= 5);
    const statPool =
      qualifiedPlayers.length > 0
        ? qualifiedPlayers
        : rawLeaguePlayers.filter((e) => e.gp >= 1);

    const byPir = [...statPool].sort((a, b) => b.pirAvg - a.pirAvg || b.ppg - a.ppg);
    const byPpg = [...statPool].sort((a, b) => b.ppg - a.ppg || b.pirAvg - a.pirAvg);
    const byDef = [...statPool].sort((a, b) => b.defScore - a.defScore || b.pirAvg - a.pirAvg);

    const mvpEntry = byPir[0];
    const topScorerEntry = byPpg[0];
    const youngEntry = byPir.find((e) => e.player.age <= 22);
    const sixthEntry = byPir.find((e) => e.player.rosterSlot !== 'starter');
    const defenderEntry = byDef[0];

    let champTeam =
      leagueMeta.id === userLeagueId && career.championTeamId
        ? career.teams.find((t) => t.id === career.championTeamId)
        : undefined;
    if (!champTeam) {
      champTeam = career.teams.find((t) => t.id === leagueStandings[0]?.teamId);
    }

    let runnerUpTeam: Team | undefined;
    if (leagueMeta.id === userLeagueId && userPlayoffFinal && champTeam) {
      const runnerId =
        userPlayoffFinal.higherSeedId === champTeam.id
          ? userPlayoffFinal.lowerSeedId
          : userPlayoffFinal.higherSeedId;
      runnerUpTeam = career.teams.find((t) => t.id === runnerId);
    }
    if (!runnerUpTeam) {
      const runnerRow = leagueStandings.find((row) => row.teamId !== champTeam?.id);
      runnerUpTeam = runnerRow ? career.teams.find((t) => t.id === runnerRow.teamId) : undefined;
    }

    const coachTeam = career.teams.find((t) => t.id === leagueStandings[0]?.teamId);
    const coachName =
      coachTeam && coachTeam.id === career.userTeamId && !career.observerMode
        ? `${career.managerName} (${coachTeam.shortName})`
        : coachTeam?.headCoach
        ? `${coachTeam.headCoach.firstName[0]}. ${coachTeam.headCoach.lastName} (${coachTeam.shortName})`
        : coachTeam
        ? `Coach ${coachTeam.shortName}`
        : '-';

    const fmtPlayer = (entry: (typeof statPool)[number] | undefined) =>
      entry
        ? `${entry.player.firstName[0]}. ${entry.player.lastName} (${entry.team.shortName})`
        : '-';

    seasonAwardsThisYear.push({
      seasonLabel: finishedSeasonLabel,
      leagueId: leagueMeta.id,
      leagueName: leagueMeta.name,
      championTeamId: champTeam?.id,
      championTeamName: champTeam?.name ?? '-',
      runnerUpTeamName: runnerUpTeam?.name,
      mvpName: fmtPlayer(mvpEntry),
      mvpPlayerId: mvpEntry?.player.id,
      mvpStats: mvpEntry
        ? `${mvpEntry.pirAvg.toFixed(1)} PIR • ${mvpEntry.ppg.toFixed(1)} PPG`
        : undefined,
      topScorerName: fmtPlayer(topScorerEntry),
      topScorerPlayerId: topScorerEntry?.player.id,
      topScorerStats: topScorerEntry ? `${topScorerEntry.ppg.toFixed(1)} PPG` : undefined,
      bestYoungName: fmtPlayer(youngEntry),
      bestYoungPlayerId: youngEntry?.player.id,
      bestYoungStats: youngEntry
        ? `${youngEntry.pirAvg.toFixed(1)} PIR • ${youngEntry.ppg.toFixed(1)} PPG`
        : undefined,
      sixthManName: fmtPlayer(sixthEntry),
      sixthManPlayerId: sixthEntry?.player.id,
      sixthManStats: sixthEntry
        ? `${sixthEntry.pirAvg.toFixed(1)} PIR • ${sixthEntry.ppg.toFixed(1)} PPG`
        : undefined,
      bestDefenderName: fmtPlayer(defenderEntry),
      bestDefenderPlayerId: defenderEntry?.player.id,
      bestDefenderStats: defenderEntry
        ? `${defenderEntry.spg.toFixed(1)} STL • ${defenderEntry.bpg.toFixed(1)} BLK`
        : undefined,
      coachOfTheYearName: coachName,
      ...(leagueMeta.id === 'ITA_LBA'
        ? {
            coppaItaliaWinnerName: coppaWinner,
            euroleagueChampionName: euroleagueWinner,
            eurocupChampionName: eurocupWinner,
          }
        : {}),
    });
  }

  // Offerta di panchina (salto di categoria in Italia o cross-lega europeo) in base a livello, reputazione e fiducia
  const suitors = selectCrossLeagueJobSuitors({
    teams: finalTeams,
    userTeamId: career.userTeamId,
    currentLeagueId: userLeagueId,
    boardConfidence: career.boardConfidence ?? 75,
    profile: career.managerProfile,
  });
  const jobOfferMsgs = suitors.map((suitor) => {
    const suitorLeagueName = getLeagueConfig(suitor.leagueId ?? 'ITA_LBA').shortName;
    return {
      id: `msg_job_offer_${nextSeasonYear}_${suitor.id}`,
      category: 'dirigenza' as const,
      senderName: `Presidenza ${suitor.name}`,
      senderRole: 'Offerta Panchina',
      subject: `Proposta di Contratto: ${suitor.name} (${suitorLeagueName})`,
      body: `Gentile Coach ${career.managerName},\n\nabbiamo apprezzato molto la tua stagione alla guida di ${userTeam?.name}. Ti offriamo la panchina di ${suitor.name} (${suitorLeagueName}) per la stagione ${nextSeasonYear}/${String(nextSeasonYear + 1).slice(-2)} (Budget ${Math.round(suitor.budget / 1000)}k €).\n\nVuoi accettare la nuova sfida o restare nel tuo club attuale?`,
      date: nextStartDate,
      round: 1,
      read: false,
      urgent: true,
      jobOfferTeamId: suitor.id,
      choices: [
        {
          id: 'accept_job',
          label: `Accetta la panchina di ${suitor.shortName}`,
          effectHint: `Diventi il nuovo Coach di ${suitor.name}`,
        },
        {
          id: 'decline_job',
          label: 'Rifiuta e resta al tuo club',
          effectHint: '+5 Fiducia Dirigenza attuale',
        },
      ],
    };
  });

  // XP allenatore per raggiungimento obiettivo dirigenziale stagionale
  const userFinalRank =
    userLeagueStandings.findIndex((s) => s.teamId === career.userTeamId) + 1;
  const currentObjective =
    career.boardObjective ?? getTeamBoardObjective(userTeam?.prestige ?? 72);
  const wonUserLeagueTitle = career.championTeamId === career.userTeamId;
  const nextManagerProfile =
    career.managerProfile &&
    isBoardObjectiveMet(currentObjective, userFinalRank, wonUserLeagueTitle)
      ? awardManagerExperience({
          profile: career.managerProfile,
          xpGain: COACH_XP_SOURCES.boardObjectiveMet,
        }).profile
      : career.managerProfile;

  const finalTeamsWithEuroPromo = shouldPromoteEcWinner
    ? finalTeams.map((t) => {
        if (t.id === ecChampId) return { ...t, euroCup: 'EL' as const };
        if (t.id === elLastRow?.teamId) return { ...t, euroCup: 'EC' as const };
        return t;
      })
    : finalTeams;

  const euroRecapNews =
    euroleagueWinner || eurocupWinner
      ? [
          {
            id: `news_euro_recap_${nextSeasonYear}_${Date.now()}`,
            round: 1,
            category: 'Lega' as const,
            title: `Coppe Europee ${finishedSeasonLabel}: trionfano ${euroleagueWinner ?? '-'} (EL) e ${eurocupWinner ?? '-'} (EC)`,
            body: `EuroLega: ${euroleagueWinner ?? '-'}${
              finalizedEuro.EL.mvpName ? ` (MVP: ${finalizedEuro.EL.mvpName})` : ''
            }. EuroCup: ${eurocupWinner ?? '-'}${
              shouldPromoteEcWinner
                ? ` — qualificata in EuroLega al posto di ${elLastRow?.teamName}!`
                : '.'
            }`,
          },
        ]
      : [];

  const nextCareer: CareerSave = {
    ...career,
    seasonYear: nextSeasonYear,
    currentRound: 1,
    currentDate: nextStartDate,
    phase: 'offseason',
    championTeamId: undefined,
    regulationAlert: regulationNotice,
    teams: finalTeamsWithEuroPromo,
    freeAgents: finalFreeAgents,
    schedule: nextSchedule,
    friendlies: [],
    playoffs: [],
    lbaPlayout: undefined,
    coppaItalia: createInitialCoppaItalia(nextSeasonYear),
    euroLeagues: createInitialEuroCompetitions(finalTeamsWithEuroPromo, nextSeasonYear),
    managerProfile: nextManagerProfile,
    boardObjective: getTeamBoardObjective(nextUserTeam.prestige),
    boardConfidence: Math.max(60, Math.min(88, career.boardConfidence ?? 75)),
    incomingOffers: career.observerMode ? [] : endOfSeasonOffers.offers,
    pendingFreeAgentOffers: [],
    recentFreeAgentOutcomes: [],
    messages: career.observerMode
      ? []
      : [
          ...jobOfferMsgs,
          ...(progressionReportMsg ? [progressionReportMsg] : []),
          ...transitionMessages,
          ...(career.messages ?? []),
        ].slice(0, 60),
    awardsHistory: [...seasonAwardsThisYear, ...(career.awardsHistory ?? [])],
    news: [
      ...euroRecapNews,
      ...regulationNews,
      ...retirementNews,
      ...ncaaNews,
      ...endOfSeasonOffers.news,
      ...summerMarket.news,
      {
        id: `news_new_season_${nextSeasonYear}_${Date.now()}`,
        round: 1,
        category: 'Lega' as const,
        title: `Al via la Stagione ${nextSeasonYear}/${String(nextSeasonYear + 1).slice(-2)}!`,
        body: `Promosse in LBA: ${promoLbaText}. Retrocesse in A2: ${relLbaText}. Inizio Regular Season nella 3ª settimana di settembre (${nextStartDate}).${
          releasedUserPlayers.length > 0
            ? ` Svincolati a fine contratto: ${releasedUserPlayers.join(', ')}.`
            : ''
        }`,
      },
      ...career.news,
    ].slice(0, 40),
  };

  return { nextCareer, movements, releasedUserPlayers };
}
