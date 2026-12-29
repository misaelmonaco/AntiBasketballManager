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
import {
  getLeagueConfig,
  getSerieB2ConferenceForLeague,
  isSerieB2League,
  LEAGUES,
  SERIE_B2_CONFERENCES,
  SerieB2LeagueId,
} from '../data/teams';
import {
  CareerSave,
  LeagueId,
  NationalCupId,
  Player,
  PlayoffSeries,
  SeasonAwardRecord,
  Team,
} from '../types';
import { getNationalCupWeekDates, getOffseasonStartDate } from './calendarUtils';
import {
  createInitialEuroCompetitions,
  finalizeEuroCompetitionsIfNeeded,
  reassignItalianEuroCupSpots,
} from './competitionsEngine';
import {
  createInitialNationalCups,
  finalizeUnfinishedNationalCups,
  getNationalCupIdForLeague,
  getNationalCupPrizeCash,
  syncLegacyCoppaItalia,
} from './nationalCupEngine';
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
import {
  createNewSeasonBoardMessage,
  createSeasonTransitionMessages,
} from './messagesEngine';
import {
  applySeasonAgeAndDevelopment,
  buildOffseasonProgressionReportMessage,
} from './playerProgressionEngine';
import { getClubLadder, getPlayerMobility, getSummerTurnoverTarget } from './clubIdentityEngine';
import { trimFreeAgentPool } from './freeAgentPoolEngine';
import { computeNextSeasonPrestige } from './clubPrestigeEngine';
import {
  computeInitialClubCash,
  getArenaExpansionOffer,
  getTeamCash,
  rescaleTicketPriceForLeague,
} from './facilitiesEngine';
import { updateClubHistoryAtSeasonEnd } from './clubHistoryEngine';
import { initYouthLeague, resetYouthStatsForNewSeason } from './youthLeagueEngine';
import {
  evaluateLocalSponsorEndOfSeasonBonuses,
  getPromotionTvCashPrize,
} from './localSponsorsEngine';
import { appendTeamLedgerEntry } from './financialLedgerEngine';
import { finalizeSeasonInCoachHistory } from './coachHistoryEngine';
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
    if (isSerieB2League(nextLeagueId)) {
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
 * - B-A & B-B -> Serie B2: ultime 2 classificate di ciascun girone (4 totali)
 * - Serie B2 (3 Conference, 6 gironi A–F) -> B-A & B-B: 3 vincenti di Conference + miglior finalista perdente (4 totali)
 */
export function computeSeasonMovements(
  teams: Team[],
  schedule: CareerSave['schedule'],
  userLeagueId: LeagueId,
  championTeamId?: string,
  lbaPlayout?: PlayoffSeries,
  playoffs?: PlayoffSeries[]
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

  // 5. Serie B2 (3 Conference: Nord, Centro, Sud) -> 3 vincenti di Conference + 1 migliore finalista perdente
  const standingRowByTeam = new Map<string, (typeof b1Standings)[number]>();
  const rankScore = (teamId: string): number => {
    const r = standingRowByTeam.get(teamId);
    if (!r) return 0;
    const pct = r.wins / Math.max(1, r.played);
    const diff = (r.pointsFor - r.pointsAgainst) / Math.max(1, r.played);
    return pct * 1000 + diff;
  };

  const userConf = getSerieB2ConferenceForLeague(userLeagueId);
  const b2FinalSerie = playoffs?.find((s) => s.stage === 'Finale');
  const promotedToB: Team[] = [];
  const confChampions: Array<{ confId: 'NORD' | 'CENTRO' | 'SUD'; team: Team }> = [];
  const confRunnersUp: Team[] = [];

  for (const conf of SERIE_B2_CONFERENCES) {
    const st1 = byLeague(conf.divisions[0]);
    const st2 = byLeague(conf.divisions[1]);
    for (const r of [...st1, ...st2]) standingRowByTeam.set(r.teamId, r);

    const combinedTop = [...st1.slice(0, 2), ...st2.slice(0, 2)].sort(
      (a, b) => rankScore(b.teamId) - rankScore(a.teamId)
    );

    let champ: Team | undefined;
    let runnerUp: Team | undefined;
    if (userConf?.id === conf.id && championTeamId) {
      champ = teamMap.get(championTeamId);
      if (b2FinalSerie?.winnerId) {
        const loserId =
          b2FinalSerie.winnerId === b2FinalSerie.higherSeedId
            ? b2FinalSerie.lowerSeedId
            : b2FinalSerie.higherSeedId;
        runnerUp = teamMap.get(loserId);
      }
    }
    if (!champ && combinedTop[0]) {
      champ = teamMap.get(combinedTop[0].teamId);
    }
    if (!runnerUp) {
      const altRow = combinedTop.find((r) => r.teamId !== champ?.id);
      if (altRow) runnerUp = teamMap.get(altRow.teamId);
    }

    if (champ) confChampions.push({ confId: conf.id, team: champ });
    if (runnerUp && runnerUp.id !== champ?.id) confRunnersUp.push(runnerUp);
  }

  // 4ª promozione: spareggio tra le 3 finaliste perdenti di Conference
  const bestRunnerUp = [...confRunnersUp]
    .filter((t) => !confChampions.some((c) => c.team.id === t.id))
    .sort((a, b) => rankScore(b.id) - rankScore(a.id))[0];

  const nordChamp = confChampions.find((c) => c.confId === 'NORD')?.team;
  const centroChamp = confChampions.find((c) => c.confId === 'CENTRO')?.team;
  const sudChamp = confChampions.find((c) => c.confId === 'SUD')?.team;

  const assignBPromo = (team: Team | undefined, target: 'ITA_B' | 'ITA_B2') => {
    if (team && !leagueChanges.has(team.id)) {
      leagueChanges.set(team.id, target);
      promotedToB.push(team);
    }
  };
  assignBPromo(nordChamp, 'ITA_B');
  assignBPromo(centroChamp, 'ITA_B');
  assignBPromo(sudChamp, 'ITA_B2');
  assignBPromo(bestRunnerUp, 'ITA_B2');

  // 6. B-A e B-B -> Serie B2: ultime 2 classificate di ciascun girone (4 totali),
  // inserite esattamente nei 4 slot girone liberati dalle 4 promosse per mantenere invariate le capienze (15/15/15/15/16/14)
  const vacatedSlots: SerieB2LeagueId[] = [];
  for (const pt of promotedToB) {
    if (isSerieB2League(pt.leagueId)) vacatedSlots.push(pt.leagueId);
  }

  const relegatedFromB: Team[] = [];
  const relFromBA = b1Standings
    .slice(-2)
    .map((r) => teamMap.get(r.teamId))
    .filter((t): t is Team => Boolean(t && !leagueChanges.has(t.id)));
  const relFromBB = b2Standings
    .slice(-2)
    .map((r) => teamMap.get(r.teamId))
    .filter((t): t is Team => Boolean(t && !leagueChanges.has(t.id)));

  const remainingSlots = [...vacatedSlots];
  const pickSlotFor = (fromLeague: 'ITA_B' | 'ITA_B2'): SerieB2LeagueId => {
    const prefs: SerieB2LeagueId[] =
      fromLeague === 'ITA_B'
        ? ['ITA_B2_A', 'ITA_B2_B', 'ITA_B2_C', 'ITA_B2_D', 'ITA_B2_E', 'ITA_B2_F']
        : ['ITA_B2_E', 'ITA_B2_F', 'ITA_B2_D', 'ITA_B2_C', 'ITA_B2_B', 'ITA_B2_A'];
    for (const p of prefs) {
      const idx = remainingSlots.indexOf(p);
      if (idx >= 0) {
        remainingSlots.splice(idx, 1);
        return p;
      }
    }
    return remainingSlots.shift() ?? (fromLeague === 'ITA_B' ? 'ITA_B2_A' : 'ITA_B2_E');
  };

  for (const t of relFromBA) {
    leagueChanges.set(t.id, pickSlotFor('ITA_B'));
    relegatedFromB.push(t);
  }
  for (const t of relFromBB) {
    leagueChanges.set(t.id, pickSlotFor('ITA_B2'));
    relegatedFromB.push(t);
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
    career.lbaPlayout,
    career.playoffs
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
  const returningYouthLoansByTeam = new Map<string, Player[]>();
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
        const ownerId = p.loanedFromTeamId;
        const returnToYouth = Boolean(p.loanReturnToYouth);
        const progressed = resetPlayerForNewSeason(
          p,
          1,
          {
            seasonLabel: finishedSeasonLabel,
            teamName: team.name,
            league: teamLeagueName,
          },
          {
            trainingLevel: team.facilities?.trainingLevel ?? 2,
            medicalLevel: team.facilities?.medicalLevel ?? 2,
            fitnessRating: team.staff?.fitness_coach?.rating ?? 65,
          }
        );
        const restored: Player = {
          ...progressed,
          salary: p.loanOriginalSalary ?? p.salary,
          loanedFromTeamId: undefined,
          loanedFromTeamName: undefined,
          loanOriginalSalary: undefined,
          loanBuyoutOption: undefined,
          loanReturnToYouth: undefined,
          rotationLocked: undefined,
          rosterSlot: returnToYouth && progressed.age <= 19 && progressed.overall < 64 ? 'reserve' : 'bench',
        };
        if (returnToYouth && restored.age <= 19 && restored.overall < 64) {
          const yList = returningYouthLoansByTeam.get(ownerId) ?? [];
          yList.push(restored);
          returningYouthLoansByTeam.set(ownerId, yList);
        } else {
          const list = returningLoansByTeam.get(ownerId) ?? [];
          list.push(restored);
          returningLoansByTeam.set(ownerId, list);
        }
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
  const expectedRankByTeam = new Map<string, number>();
  // Solo il campionato dell'utente ha un campione da playoff: altrove vale il primo posto
  const leagueChampionIds = new Set<string>();
  for (const leagueMeta of LEAGUES) {
    if (leagueMeta.id === 'EUR_REST') continue;
    const lTeams = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === leagueMeta.id);
    if (lTeams.length === 0) continue;
    const st = computeStandings(
      lTeams,
      career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueMeta.id)
    );
    [...lTeams]
      .sort((a, b) => b.prestige - a.prestige)
      .forEach((t, idx) => expectedRankByTeam.set(t.id, idx + 1));
    const championId =
      lTeams.find((t) => t.id === career.championTeamId)?.id ?? st[0]?.teamId;
    if (championId) leagueChampionIds.add(championId);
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
  const preFinalizedCups = finalizeUnfinishedNationalCups({
    nationalCups: career.nationalCups,
    teams: career.teams,
    schedule: career.schedule,
    seasonYear: career.seasonYear,
  });
  for (const cup of Object.values(preFinalizedCups.nationalCups)) {
    if (cup?.winnerId) {
      addPrize(cup.winnerId, getNationalCupPrizeCash(cup.id), 0.02);
    }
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
  const userOptionEvents: string[] = [];
  let userPaidClausesCash = 0;

  const userLeagueStandingsPre = computeStandings(
    career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === userLeagueId),
    career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === userLeagueId)
  );
  const userStandingsRow = userLeagueStandingsPre.find(
    (r) => r.teamId === career.userTeamId
  );
  const wonUserLeagueTitlePre = career.championTeamId === career.userTeamId;

  const nextTeams: Team[] = career.teams.map((team) => {
    const nextLeagueId = movements.leagueChanges.get(team.id) ?? team.leagueId ?? 'ITA_LBA';
    const isPromoted = promotedIds.has(team.id);
    const isRelegated = relegatedIds.has(team.id);
    const isUser = team.id === career.userTeamId;
    const teamWithHistory =
      isUser && userStandingsRow
        ? updateClubHistoryAtSeasonEnd(
            team,
            userStandingsRow.wins,
            userStandingsRow.losses,
            finishedSeasonLabel,
            getLeagueConfig(userLeagueId).name
          )
        : team;

    const nextLbaFormat =
      nextLeagueId === 'ITA_LBA' ? (team.lbaRosterFormat ?? '6+6') : undefined;
    const leagueCfg = getLeagueConfig(nextLeagueId);
    const prevLeagueName = getLeagueConfig(team.leagueId).name;
    const archiveMeta = {
      seasonLabel: finishedSeasonLabel,
      teamName: team.name,
      league: prevLeagueName,
    };
    const nextPrestige = computeNextSeasonPrestige({
      prestige: team.prestige,
      isPromoted,
      isRelegated,
      finalRank: finalRankByTeam.get(team.id)?.rank,
      totalTeams: finalRankByTeam.get(team.id)?.total,
      expectedRank: expectedRankByTeam.get(team.id),
      wonLeague: leagueChampionIds.has(team.id),
      nationalCupsWon: Object.values(preFinalizedCups.nationalCups).filter(
        (cup) => cup?.winnerId === team.id
      ).length,
      wonEuroLeague: preFinalizedEuro.EL.championTeamId === team.id,
      wonEuroCup: preFinalizedEuro.EC.championTeamId === team.id,
    });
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
    const clausesBonusOut = isUser
      ? team.roster.reduce((sum, p) => {
          if (p.loanedFromTeamId) return sum;
          const promoB = isPromoted ? p.promotionBonus ?? 0 : 0;
          const titleB = wonUserLeagueTitlePre ? p.titleBonus ?? 0 : 0;
          return sum + promoB + titleB;
        }, 0)
      : 0;
    if (isUser && clausesBonusOut > 0) {
      userPaidClausesCash = clausesBonusOut;
    }
    const nextCash = Math.max(
      computeInitialClubCash(nextBudget, nextPrestige, team.euroCup) * 0.5,
      Math.round(
        (getTeamCash(team) +
          prizeCash +
          promoTvCash +
          localSpBonuses.totalBonus -
          clausesBonusOut) /
          1000
      ) * 1000
    );

    // Calcola prima chi si ritira, così il target di ricambio estivo delle CPU è preciso
    const retiringIds = new Set<string>();
    for (const p of team.roster) {
      if (!p.loanedFromTeamId && shouldPlayerRetire(p)) {
        retiringIds.add(p.id);
      }
    }

    // Gestione contratti: i giocatori con 2-3 anni restano sotto contratto;
    // per le CPU i giocatori in scadenza (1 anno) generano un ricambio di 3-7 elementi/estate secondo lo stile del club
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
      // Gli stranieri più girovaghi possono liberarsi anche con un altro anno di contratto
      const canLeave = (p: Player) =>
        p.contractYears <= 1 ||
        (p.contractYears === 2 &&
          !isPlayerLocalForLeague(p, nextLeagueId) &&
          getPlayerMobility(p, nextLeagueId) >= 60);
      const expiring = eligible.filter(canLeave);
      const multiYear = eligible.filter((p) => !canLeave(p));
      const returningCount = (returningLoansByTeam.get(team.id) ?? []).length;

      const targetDepartures = getSummerTurnoverTarget(team, isPromoted || isRelegated);
      const maxSafeReleases = Math.max(0, eligible.length + returningCount - 7);
      const desiredReleases = Math.min(
        expiring.length,
        maxSafeReleases,
        Math.max(0, targetDepartures - retiringIds.size)
      );

      const ladder = getClubLadder({ leagueId: nextLeagueId, prestige: nextPrestige });
      const scoredExpiring = expiring
        .map((p) => {
          const isForeign = isPlayerForeignForLeague(p, nextLeagueId);
          let score = Math.random() * 24 + getPlayerMobility(p, nextLeagueId);
          if (p.shortTermGoal === 'vincere_titolo' && nextPrestige < 72) score += 8;

          if (p.age >= 32) score += 10;
          else if (p.age <= 22) score -= 10;

          if (p.overall < ladder[10]) score += 14;
          else if (p.overall > ladder[0] + 2) score += 18; // Troppo forte per la categoria
          else if (p.overall >= ladder[2]) score -= 10;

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
      if ((p.contractYears <= 1 || !isUser) && !keepIds.has(p.id)) {
        const released = resetPlayerForNewSeason(p, 1, archiveMeta, teamDevCtx);
        newlyFreeAgents.push({
          ...released,
          lastLeague: team.leagueId ?? nextLeagueId,
          individualFocus: 'Nessuno',
          trainingProgram: null,
          sixMonthExitClause: undefined,
          contractOption: undefined,
          promotionBonus: undefined,
          titleBonus: undefined,
          extendedSeasonYear: undefined,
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
        // Gestione opzioni sull'ultimo anno contrattuale (quando contractYears scende da 2 a 1)
        let optRelease = false;
        let nextOption = p.contractOption;
        if (p.contractYears === 2 && p.contractOption && p.contractOption !== 'none') {
          if (p.contractOption === 'player_option') {
            const optsIn = p.morale >= 58 && !isRelegated;
            if (!optsIn) {
              optRelease = true;
              if (isUser) {
                userOptionEvents.push(
                  `${p.firstName[0]}. ${p.lastName} ha esercitato l'opt-out dalla Player Option ed è diventato Free Agent.`
                );
              }
            } else if (isUser) {
              userOptionEvents.push(
                `${p.firstName[0]}. ${p.lastName} ha esercitato la Player Option restando al club per l'ultimo anno.`
              );
            }
            nextOption = 'none';
          } else if (p.contractOption === 'team_option') {
            if (isUser && options?.userRetainPlayerIds && !options.userRetainPlayerIds.has(p.id)) {
              optRelease = true;
              userOptionEvents.push(
                `Il club non ha esercitato la Team Option su ${p.firstName[0]}. ${p.lastName} (svincolato).`
              );
            } else if (isUser && options?.userRetainPlayerIds?.has(p.id)) {
              userOptionEvents.push(
                `Esercitata la Team Option (+1 anno) su ${p.firstName[0]}. ${p.lastName}.`
              );
            }
            nextOption = 'none';
          }
        }

        if (optRelease) {
          const released = resetPlayerForNewSeason(p, 1, archiveMeta, teamDevCtx);
          newlyFreeAgents.push({
            ...released,
            lastLeague: team.leagueId ?? nextLeagueId,
            individualFocus: 'Nessuno',
            trainingProgram: null,
            sixMonthExitClause: undefined,
            contractOption: undefined,
            promotionBonus: undefined,
            titleBonus: undefined,
            extendedSeasonYear: undefined,
            contractSignedDate: undefined,
            rosterSlot: 'reserve',
            targetMinutes: 0,
          });
          if (isUser) releasedUserPlayers.push(`${p.firstName[0]}. ${p.lastName}`);
        } else {
          const nextYears: 1 | 2 | 3 = p.contractYears === 3 ? 2 : 1;
          const resetP = resetPlayerForNewSeason(p, nextYears, archiveMeta, teamDevCtx);
          keptPlayers.push({
            ...resetP,
            contractOption: nextOption,
            promotionBonus: isPromoted ? undefined : p.promotionBonus,
            titleBonus: wonUserLeagueTitlePre ? undefined : p.titleBonus,
            buyoutClause: Math.round(resetP.salary * nextYears * 0.65),
          });
        }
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
    const returningYouthLoans = returningYouthLoansByTeam.get(team.id) ?? [];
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

    let nextLedger = team.financialLedger;
    if (isUser) {
      const seasonCloseDate = `${career.seasonYear + 1}-06-30`;
      const prevCash = getTeamCash(team);
      let runningCash = prevCash;
      if (prizeCash + promoTvCash > 0) {
        runningCash += prizeCash + promoTvCash;
        nextLedger = appendTeamLedgerEntry(
          { ...team, financialLedger: nextLedger },
          {
            date: seasonCloseDate,
            seasonYear: career.seasonYear,
            category: 'prize',
            label: isPromoted
              ? 'Premi piazzamento, coppe e diritti TV promozione'
              : 'Premi sportivi e piazzamento stagionale',
            amount: prizeCash + promoTvCash,
          },
          runningCash
        );
      }
      if (localSpBonuses.totalBonus > 0) {
        runningCash += localSpBonuses.totalBonus;
        nextLedger = appendTeamLedgerEntry(
          { ...team, financialLedger: nextLedger },
          {
            date: seasonCloseDate,
            seasonYear: career.seasonYear,
            category: 'sponsor',
            label: 'Bonus obiettivi sponsor locali',
            amount: localSpBonuses.totalBonus,
          },
          runningCash
        );
      }
      if (clausesBonusOut > 0) {
        runningCash = Math.max(0, runningCash - clausesBonusOut);
        nextLedger = appendTeamLedgerEntry(
          { ...team, financialLedger: nextLedger },
          {
            date: seasonCloseDate,
            seasonYear: career.seasonYear,
            category: 'signing_bonus',
            label: 'Premi promozione/titolo contrattuali giocatori',
            amount: -clausesBonusOut,
          },
          runningCash
        );
      }
    }

    return {
      ...teamWithHistory,
      leagueId: nextLeagueId,
      facilities: team.facilities?.ticketPrice
        ? {
            ...team.facilities,
            ticketPrice: rescaleTicketPriceForLeague(
              team.facilities.ticketPrice,
              team.leagueId,
              nextLeagueId
            ),
          }
        : team.facilities,
      lbaRosterFormat: nextLbaFormat,
      prestige: nextPrestige,
      budget: nextBudget,
      cash: Math.round(nextCash),
      localSponsors: [],
      lineupStats: [],
      financialLedger: nextLedger,
      roster: fixedRoster,
      youthRoster: [...agedYouth, ...returningYouthLoans, ...annualYouthIntake],
      marketTargetId: undefined,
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
  // Ogni estate arrivano volti nuovi di ogni livello, non solo quando il mercato è vuoto
  const extraFA = generateFreeAgents(Math.max(60, 120 - currentFaCount));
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
  const finalFreeAgents = trimFreeAgentPool(
    summerMarket.freeAgents,
    new Set([
      ...(career.shortlistPlayerIds ?? []),
      ...ncaaGraduates.map((p) => p.id),
      ...(userTeam?.roster ?? []).map((p) => p.id),
    ])
  );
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
  const nationalCupWinnerNames: Partial<Record<NationalCupId, string>> = {};
  for (const cup of Object.values(preFinalizedCups.nationalCups)) {
    if (cup?.winnerName) {
      nationalCupWinnerNames[cup.id] = cup.winnerName;
    }
  }
  const coppaWinner =
    nationalCupWinnerNames.ITA_LBA_CUP ?? career.coppaItalia?.winnerName;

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
            nationalCupWinnerNames,
            euroleagueChampionName: euroleagueWinner,
            eurocupChampionName: eurocupWinner,
          }
        : (() => {
            const cId = getNationalCupIdForLeague(leagueMeta.id);
            const cWin = cId ? nationalCupWinnerNames[cId] : undefined;
            return cWin ? { coppaItaliaWinnerName: cWin } : {};
          })()),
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

  // XP allenatore per raggiungimento obiettivo dirigenziale stagionale + chiusura stint storico
  const userFinalRank =
    userLeagueStandings.findIndex((s) => s.teamId === career.userTeamId) + 1;
  const currentObjective =
    career.boardObjective ?? getTeamBoardObjective(userTeam?.prestige ?? 72);
  const wonUserLeagueTitle = career.championTeamId === career.userTeamId;
  const userTrophies: string[] = [];
  if (wonUserLeagueTitle) {
    userTrophies.push(`Campione ${getLeagueConfig(userLeagueId).name}`);
  }
  for (const cup of Object.values(preFinalizedCups.nationalCups)) {
    if (cup?.winnerId === career.userTeamId) {
      userTrophies.push(cup.name);
    }
  }
  if (preFinalizedEuro.EL.championTeamId === career.userTeamId) {
    userTrophies.push('EuroLega');
  }
  if (preFinalizedEuro.EC.championTeamId === career.userTeamId) {
    userTrophies.push('EuroCup');
  }

  const baseExpProfile =
    career.managerProfile &&
    isBoardObjectiveMet(currentObjective, userFinalRank, wonUserLeagueTitle)
      ? awardManagerExperience({
          profile: career.managerProfile,
          xpGain: COACH_XP_SOURCES.boardObjectiveMet,
        }).profile
      : career.managerProfile;

  const nextManagerProfile = !career.observerMode
    ? finalizeSeasonInCoachHistory({
        profile: baseExpProfile,
        team: userTeam,
        nextTeamLeagueId: nextUserLeagueId,
        finishedSeasonYear: career.seasonYear,
        nextSeasonYear,
        finalRank: userFinalRank > 0 ? userFinalRank : undefined,
        trophies: userTrophies,
        promoted: promotedIds.has(career.userTeamId),
        relegated: relegatedIds.has(career.userTeamId),
      })
    : baseExpProfile;

  // Piazzamento finale LBA (campione in testa) per assegnare i posti italiani in EuroCup
  const lbaFinalOrder = career.teams
    .filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA')
    .map((t) => t.id)
    .sort((a, b) => {
      if (a === career.championTeamId) return -1;
      if (b === career.championTeamId) return 1;
      return (finalRankByTeam.get(a)?.rank ?? 99) - (finalRankByTeam.get(b)?.rank ?? 99);
    });
  const teamsWithEuroPromo = shouldPromoteEcWinner
    ? finalTeams.map((t) => {
        if (t.id === ecChampId) return { ...t, euroCup: 'EL' as const };
        if (t.id === elLastRow?.teamId) return { ...t, euroCup: 'EC' as const };
        return t;
      })
    : finalTeams;
  const finalTeamsWithEuroPromo = resetYouthStatsForNewSeason(
    reassignItalianEuroCupSpots(teamsWithEuroPromo, lbaFinalOrder)
  );
  const nextUserEuroCup = finalTeamsWithEuroPromo.find(
    (t) => t.id === career.userTeamId
  )?.euroCup;
  const europeNote =
    nextUserEuroCup && nextUserEuroCup !== userTeam?.euroCup
      ? `Traguardo europeo: la prossima stagione giocheremo in ${
          nextUserEuroCup === 'EL' ? 'EuroLega' : 'EuroCup'
        }!`
      : userTeam?.euroCup && !nextUserEuroCup
      ? 'Il piazzamento dello scorso campionato non è bastato: quest’anno non giocheremo le coppe europee.'
      : undefined;

  const clauseNoteMessages =
    !career.observerMode && (userOptionEvents.length > 0 || userPaidClausesCash > 0)
      ? [
          {
            id: `msg_clauses_${nextSeasonYear}_${Date.now()}`,
            category: 'dirigenza' as const,
            senderName: 'Direzione Amministrativa',
            senderRole: 'Contratti & Clausole',
            subject: `Riepilogo Clausole Contrattuali ${nextSeasonYear}/${String(
              nextSeasonYear + 1
            ).slice(-2)}`,
            body: [
              ...userOptionEvents,
              ...(userPaidClausesCash > 0
                ? [
                    `Corrisposti €${userPaidClausesCash.toLocaleString(
                      'it-IT'
                    )} dalla Cassa per bonus promozione/titolo contrattuali.`,
                  ]
                : []),
            ].join('\n'),
            date: nextStartDate,
            round: 1,
            read: false,
            actionTab: 'roster' as const,
            actionLabel: 'Vedi Roster',
          },
        ]
      : [];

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

  const clubNotes: string[] = [];
  if (europeNote) clubNotes.push(europeNote);
  if (userTeam && nextUserTeam.prestige !== userTeam.prestige) {
    clubNotes.push(
      `Dopo la scorsa stagione il prestigio del club ${
        nextUserTeam.prestige > userTeam.prestige ? 'sale' : 'scende'
      } da ${userTeam.prestige} a ${nextUserTeam.prestige}.`
    );
  }
  const arenaOffer = getArenaExpansionOffer(nextUserTeam);
  if (promotedIds.has(career.userTeamId) && arenaOffer) {
    clubNotes.push(
      `${nextUserTeam.arena} ha ${arenaOffer.currentCapacity.toLocaleString(
        'it-IT'
      )} posti, pochi per la nuova categoria: in Club & Strutture puoi ampliarlo fino a ${arenaOffer.newCapacity.toLocaleString(
        'it-IT'
      )}.`
    );
  }

  const nextBoardObjective = getTeamBoardObjective(nextUserTeam.prestige);
  const newSeasonBoardMsg = createNewSeasonBoardMessage({
    team: nextUserTeam,
    managerName: career.managerName,
    boardObjective: nextBoardObjective,
    leagueName: getLeagueConfig(nextUserLeagueId).name,
    seasonYear: nextSeasonYear,
    date: nextStartDate,
    promoted: promotedIds.has(career.userTeamId),
    relegated: relegatedIds.has(career.userTeamId),
    clubNotes,
  });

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
    coppaItalia: syncLegacyCoppaItalia(
      createInitialNationalCups(nextSeasonYear),
      nextSeasonYear
    ),
    nationalCups: createInitialNationalCups(nextSeasonYear),
    euroLeagues: createInitialEuroCompetitions(
      finalTeamsWithEuroPromo,
      nextSeasonYear,
      getNationalCupWeekDates(
        nextSeasonYear,
        getLeagueConfig(nextUserLeagueId).totalRounds
      ).cupWeekStart
    ),
    youthLeague: initYouthLeague(
      finalTeamsWithEuroPromo,
      nextUserLeagueId,
      nextSeasonYear,
      career.observerMode ? undefined : career.userTeamId
    ),
    managerProfile: nextManagerProfile,
    boardObjective: nextBoardObjective,
    boardConfidence: Math.max(60, Math.min(88, career.boardConfidence ?? 75)),
    incomingOffers: career.observerMode ? [] : endOfSeasonOffers.offers,
    incomingTradeProposals: [],
    tradeDeadlineHandledSeasonYear: undefined,
    pendingFreeAgentOffers: [],
    recentFreeAgentOutcomes: [],
    messages: career.observerMode
      ? []
      : [
          newSeasonBoardMsg,
          ...transitionMessages,
          ...jobOfferMsgs,
          ...clauseNoteMessages,
          ...(progressionReportMsg ? [progressionReportMsg] : []),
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
