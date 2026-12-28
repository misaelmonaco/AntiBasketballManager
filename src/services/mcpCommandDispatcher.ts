import { getRoundDate } from '../engine/calendarUtils';
import {
  getTeamCash,
  normalizeClubFacilities,
} from '../engine/facilitiesEngine';
import {
  computePendingCapHold,
} from '../engine/freeAgencyEngine';
import { getChatTopicsForChannel } from '../engine/interactionChatEngine';
import {
  generateLocalSponsorOffers,
  MAX_LOCAL_SPONSORS,
} from '../engine/localSponsorsEngine';
import { TimeoutTacticalPlan } from '../engine/matchSimulator';
import { getEffectivePotential } from '../engine/playerProgressionEngine';
import {
  calculateWageBill,
  isPlayerLocalForLeague,
  validateRoster6Plus6,
} from '../engine/ratings';
import { computeStandings } from '../engine/seasonEngine';
import { useGameStore } from '../store/gameStore';
import { DashboardTab } from '../store/storeTypes';
import {
  CareerSave,
  ChatChannel,
  ChatTone,
  CompactPlayerBoxScore,
  CompetitionScoutFocus,
  CompetitionScoutTarget,
  ContractRole,
  DefenseType,
  DefensiveIntensity,
  EuropeanCupId,
  FacilityUpgradeKey,
  GameSummaryBox,
  IndividualTrainingDuration,
  IndividualTrainingFocus,
  LbaRosterFormat,
  LeagueId,
  MatchState,
  MatchTeamState,
  OffensiveAggression,
  OffensiveFocus,
  OpponentDefensiveFocus,
  PaceType,
  PickAndRollCoverage,
  Player,
  Position,
  ReboundPolicy,
  StaffRole,
  Team,
  TicketPricingStrategy,
  TrainingFocus,
  TrainingIntensity,
} from '../types';

export interface McpCommandResult {
  ok: boolean;
  data?: unknown;
  error?: string;
}

const ALLOWED_TABS: readonly DashboardTab[] = [
  'office',
  'messages',
  'roster',
  'rotations',
  'tactics',
  'training',
  'staff',
  'market',
  'free_agents',
  'search',
  'opponents',
  'calendar',
  'standings',
  'stats_center',
  'playoffs_hub',
  'euro_cups',
  'awards',
  'finances',
  'facilities',
];

function summarizePlayer(p: Player, leagueId?: LeagueId) {
  const gp = p.seasonStats.gamesPlayed;
  const avg = (total: number) => (gp > 0 ? Number((total / gp).toFixed(1)) : 0);
  return {
    id: p.id,
    name: `${p.firstName} ${p.lastName}`,
    position: p.primaryPosition,
    secondaryPosition: p.secondaryPosition ?? null,
    age: p.age,
    overall: p.overall,
    potential: getEffectivePotential(p),
    nationality: p.nationality,
    isLocal: isPlayerLocalForLeague(p, leagueId),
    salary: p.salary,
    contractYears: p.contractYears,
    rosterSlot: p.rosterSlot,
    targetMinutes: p.targetMinutes ?? 0,
    injuryWeeks: p.injuryWeeks,
    morale: p.morale,
    condition: p.condition,
    stats: {
      gp,
      ppg: avg(p.seasonStats.points),
      rpg: avg(p.seasonStats.rebounds),
      apg: avg(p.seasonStats.assists),
      pir: avg(p.seasonStats.pir),
    },
  };
}

function getLeagueStandingsForTeam(teams: Team[], schedule: NonNullable<ReturnType<typeof useGameStore.getState>['career']>['schedule'], leagueId: LeagueId) {
  return computeStandings(
    teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === leagueId),
    schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueId)
  );
}

function findPlayerAnywhere(
  career: CareerSave,
  playerId: string
): { player: Player; team: Team | null; isYouth: boolean; isFreeAgent: boolean } | null {
  for (const t of career.teams) {
    const first = t.roster.find((p) => p.id === playerId);
    if (first) {
      return { player: first, team: t, isYouth: false, isFreeAgent: false };
    }
    const youth = (t.youthRoster ?? []).find((p) => p.id === playerId);
    if (youth) {
      return { player: youth, team: t, isYouth: true, isFreeAgent: false };
    }
  }
  const fa = career.freeAgents.find((p) => p.id === playerId);
  if (fa) {
    return { player: fa, team: null, isYouth: false, isFreeAgent: true };
  }
  return null;
}

function summarizeMatchTeam(side: MatchTeamState) {
  const mapPlayer = (p: MatchTeamState['players'][number]) => ({
    playerId: p.playerId,
    name: p.name,
    position: p.position,
    points: p.points,
    rebounds: p.rebounds,
    assists: p.assists,
    fouls: p.fouls,
    fouledOut: p.fouledOut,
    stamina: Math.round(p.stamina),
    minutes: Number((p.secondsPlayed / 60).toFixed(1)),
  });
  return {
    teamId: side.teamId,
    name: side.name,
    shortName: side.shortName,
    score: side.score,
    quarterScores: side.quarterScores,
    teamFoulsThisQuarter: side.teamFoulsThisQuarter,
    timeoutsRemaining: side.timeoutsRemaining,
    tactics: {
      pace: side.tactics.pace,
      offensiveFocus: side.tactics.offensiveFocus,
      defense: side.tactics.defense,
      offensiveAggression: side.tactics.offensiveAggression ?? 'Normale',
      pnrCoverage: side.tactics.pnrCoverage ?? 'Hedge & Recover',
      defensiveIntensity: side.tactics.defensiveIntensity ?? 'Standard',
    },
    onCourt: side.players.filter((p) => p.onCourt).map(mapPlayer),
    bench: side.players.filter((p) => !p.onCourt).map(mapPlayer),
  };
}

function summarizeLiveMatch(match: MatchState | null, userTeamId: string) {
  if (!match) return null;
  const userSide =
    match.home.teamId === userTeamId
      ? 'home'
      : match.away.teamId === userTeamId
        ? 'away'
        : null;
  return {
    gameId: match.gameId,
    round: match.round,
    isPlayoff: match.isPlayoff,
    isFriendly: Boolean(match.isFriendly),
    euroCupId: match.euroCupId ?? null,
    nationalCupId: match.nationalCupId ?? null,
    nationalCupName: match.nationalCupName ?? null,
    nationalCupStage: match.nationalCupStage ?? null,
    quarter: match.quarter,
    clockRemaining: match.clockRemaining,
    possession: match.possession,
    finished: match.finished,
    userSide,
    home: summarizeMatchTeam(match.home),
    away: summarizeMatchTeam(match.away),
    recentPlayByPlay: match.playByPlay.slice(0, 10).map((e) => ({
      quarter: e.quarter,
      clock: e.clockRemaining,
      type: e.type,
      text: e.text,
      score: `${e.homeScore}-${e.awayScore}`,
    })),
  };
}

interface BoxScoreGameMeta {
  gameId: string;
  competition: string;
  round: number | null;
  date: string | null;
  homeTeamId: string;
  homeTeamName: string;
  homeShortName: string;
  homeScore: number;
  awayTeamId: string;
  awayTeamName: string;
  awayShortName: string;
  awayScore: number;
  summary?: GameSummaryBox;
}

function formatCompactBoxRow(p: CompactPlayerBoxScore) {
  return {
    playerId: p.playerId,
    name: p.name,
    position: p.position,
    isStarter: p.isStarter,
    min: p.minutes,
    pts: p.points,
    reb: p.rebounds,
    ast: p.assists,
    stl: p.steals,
    blk: p.blocks,
    tov: p.turnovers,
    pf: p.fouls,
    fg: `${p.fgm}/${p.fga}`,
    tp: `${p.tpm}/${p.tpa}`,
    ft: `${p.ftm}/${p.fta}`,
    pir: p.pir,
  };
}

function sortAndFormatBoxPlayers(players?: CompactPlayerBoxScore[]) {
  if (!players || players.length === 0) return [];
  return [...players]
    .sort((a, b) => b.points - a.points || b.pir - a.pir)
    .map(formatCompactBoxRow);
}

function formatBoxScoreFromSummary(
  meta: BoxScoreGameMeta,
  includeScoringPlays: boolean
) {
  const s = meta.summary;
  const hasPlayers = Boolean(s?.homePlayers?.length || s?.awayPlayers?.length);
  return {
    gameId: meta.gameId,
    isLive: false,
    competition: meta.competition,
    round: meta.round,
    date: meta.date,
    boxScoreAvailable: hasPlayers,
    ...(!hasPlayers
      ? {
          note: 'Tabellino dettagliato per giocatore non disponibile per questa gara; disponibili solo punteggio finale e marcatori principali.',
        }
      : {}),
    homeTeam: {
      id: meta.homeTeamId,
      name: meta.homeTeamName,
      shortName: meta.homeShortName,
      score: meta.homeScore,
    },
    awayTeam: {
      id: meta.awayTeamId,
      name: meta.awayTeamName,
      shortName: meta.awayShortName,
      score: meta.awayScore,
    },
    quarterScores: {
      home: s?.homeQuarterScores ?? [],
      away: s?.awayQuarterScores ?? [],
    },
    topScorers: s
      ? {
          home: s.homeTopScorer,
          away: s.awayTopScorer,
        }
      : null,
    homePlayers: sortAndFormatBoxPlayers(s?.homePlayers),
    awayPlayers: sortAndFormatBoxPlayers(s?.awayPlayers),
    ...(includeScoringPlays && s?.scoringPlays
      ? { scoringPlays: s.scoringPlays.slice(0, 40) }
      : {}),
  };
}

function formatBoxScoreFromLiveMatch(
  match: MatchState,
  includeScoringPlays: boolean
) {
  const mapSide = (side: MatchTeamState) =>
    [...side.players]
      .sort((a, b) => b.points - a.points || b.pir - a.pir)
      .map((p) => ({
        playerId: p.playerId,
        name: p.name,
        position: p.position,
        isStarter: p.isStarter,
        onCourt: p.onCourt,
        stamina: Math.round(p.stamina),
        fouledOut: p.fouledOut,
        min: Number((p.secondsPlayed / 60).toFixed(1)),
        pts: p.points,
        reb: p.rebounds,
        ast: p.assists,
        stl: p.steals,
        blk: p.blocks,
        tov: p.turnovers,
        pf: p.fouls,
        fg: `${p.fgm}/${p.fga}`,
        tp: `${p.tpm}/${p.tpa}`,
        ft: `${p.ftm}/${p.fta}`,
        pir: p.pir,
      }));

  const pickTop = (side: MatchTeamState) => {
    const top = [...side.players].sort((a, b) => b.points - a.points)[0];
    return top ? { name: top.name, points: top.points } : { name: '-', points: 0 };
  };

  return {
    gameId: match.gameId,
    isLive: true,
    finished: match.finished,
    quarter: match.quarter,
    clockRemaining: match.clockRemaining,
    competition: match.isFriendly
      ? 'FRIENDLY'
      : match.euroCupId
        ? match.euroCupId
        : match.nationalCupId
          ? match.nationalCupId
          : match.isPlayoff
            ? 'PLAYOFFS'
            : 'LEAGUE',
    round: match.round,
    date: match.euroMatchDate ?? match.nationalCupMatchDate ?? null,
    boxScoreAvailable: true,
    homeTeam: {
      id: match.home.teamId,
      name: match.home.name,
      shortName: match.home.shortName,
      score: match.home.score,
    },
    awayTeam: {
      id: match.away.teamId,
      name: match.away.name,
      shortName: match.away.shortName,
      score: match.away.score,
    },
    quarterScores: {
      home: match.home.quarterScores,
      away: match.away.quarterScores,
    },
    topScorers: {
      home: pickTop(match.home),
      away: pickTop(match.away),
    },
    homePlayers: mapSide(match.home),
    awayPlayers: mapSide(match.away),
    ...(includeScoringPlays
      ? {
          scoringPlays: match.playByPlay
            .filter((e) => e.pointsScored !== undefined)
            .slice(0, 40)
            .map((e) => ({
              q: e.quarter,
              clock: e.clockRemaining,
              pts: e.pointsScored!,
              scorer: e.scorerName ?? '',
              score: `${e.homeScore}-${e.awayScore}`,
            })),
        }
      : {}),
  };
}

function collectAllGameRecords(career: CareerSave) {
  const teamMap = new Map(career.teams.map((t) => [t.id, t]));
  const nameOf = (id: string) => teamMap.get(id)?.name ?? id;
  const shortOf = (id: string) => teamMap.get(id)?.shortName ?? id;

  type GameRecordEntry = BoxScoreGameMeta & { played: boolean };
  const entries: GameRecordEntry[] = [];

  for (const g of career.schedule) {
    entries.push({
      gameId: g.id,
      competition: g.leagueId ?? 'ITA_LBA',
      round: g.round,
      date: getRoundDate(career.seasonYear, g.round),
      homeTeamId: g.homeTeamId,
      homeTeamName: nameOf(g.homeTeamId),
      homeShortName: shortOf(g.homeTeamId),
      homeScore: g.homeScore ?? 0,
      awayTeamId: g.awayTeamId,
      awayTeamName: nameOf(g.awayTeamId),
      awayShortName: shortOf(g.awayTeamId),
      awayScore: g.awayScore ?? 0,
      summary: g.summary,
      played: g.played,
    });
  }

  for (const compId of ['EL', 'EC'] as const) {
    const comp = career.euroLeagues?.[compId];
    if (!comp) continue;
    for (const m of comp.matches ?? []) {
      entries.push({
        gameId: m.id,
        competition: compId,
        round: m.round,
        date: m.date ?? getRoundDate(career.seasonYear, m.round),
        homeTeamId: m.homeTeamId,
        homeTeamName: m.homeTeamName || nameOf(m.homeTeamId),
        homeShortName: m.homeShort || shortOf(m.homeTeamId),
        homeScore: m.homeScore ?? 0,
        awayTeamId: m.awayTeamId,
        awayTeamName: m.awayTeamName || nameOf(m.awayTeamId),
        awayShortName: m.awayShort || shortOf(m.awayTeamId),
        awayScore: m.awayScore ?? 0,
        summary: m.summary,
        played: m.played,
      });
    }
    for (const ko of comp.knockout ?? []) {
      const scoreParts = (ko.lastScore ?? '').split('-').map((n) => Number(n.trim()));
      const hs = Number.isFinite(scoreParts[0]) ? scoreParts[0] : 0;
      const as = Number.isFinite(scoreParts[1]) ? scoreParts[1] : 0;
      entries.push({
        gameId: ko.id,
        competition: `${compId} (${ko.stage})`,
        round: null,
        date: ko.date ?? null,
        homeTeamId: ko.homeTeamId,
        homeTeamName: ko.homeTeamName || nameOf(ko.homeTeamId),
        homeShortName: ko.homeShort || shortOf(ko.homeTeamId),
        homeScore: hs,
        awayTeamId: ko.awayTeamId,
        awayTeamName: ko.awayTeamName || nameOf(ko.awayTeamId),
        awayShortName: ko.awayShort || shortOf(ko.awayTeamId),
        awayScore: as,
        summary: ko.summary,
        played: Boolean(ko.winnerId || ko.summary),
      });
    }
  }

  const playoffSeries = [
    ...career.playoffs,
    ...(career.lbaPlayout ? [career.lbaPlayout] : []),
  ];
  for (const series of playoffSeries) {
    series.games.forEach((pg, idx) => {
      entries.push({
        gameId: pg.id ?? `${series.id}_g${idx + 1}`,
        competition: `PLAYOFFS (${series.stage})`,
        round: idx + 1,
        date: pg.date ?? null,
        homeTeamId: pg.homeTeamId,
        homeTeamName: nameOf(pg.homeTeamId),
        homeShortName: shortOf(pg.homeTeamId),
        homeScore: pg.homeScore,
        awayTeamId: pg.awayTeamId,
        awayTeamName: nameOf(pg.awayTeamId),
        awayShortName: shortOf(pg.awayTeamId),
        awayScore: pg.awayScore,
        summary: pg.summary,
        played: true,
      });
    });
  }

  for (const f of career.friendlies ?? []) {
    entries.push({
      gameId: f.id,
      competition: 'FRIENDLY',
      round: null,
      date: f.date,
      homeTeamId: f.homeTeamId,
      homeTeamName: nameOf(f.homeTeamId),
      homeShortName: shortOf(f.homeTeamId),
      homeScore: f.homeScore ?? 0,
      awayTeamId: f.awayTeamId,
      awayTeamName: nameOf(f.awayTeamId),
      awayShortName: shortOf(f.awayTeamId),
      awayScore: f.awayScore ?? 0,
      summary: f.summary,
      played: f.played,
    });
  }

  return entries;
}

function summarizeRotations(team: Team, leagueId: LeagueId) {
  const validation = validateRoster6Plus6(
    team.roster,
    leagueId,
    team.lbaRosterFormat ?? '6+6'
  );
  const toRow = (p: Player) => ({
    id: p.id,
    name: `${p.firstName} ${p.lastName}`,
    position: p.primaryPosition,
    secondaryPosition: p.secondaryPosition ?? null,
    starterSlot: p.starterSlot ?? null,
    benchOrder: p.benchOrder ?? null,
    overall: p.overall,
    isLocal: isPlayerLocalForLeague(p, leagueId),
    targetMinutes: p.targetMinutes ?? 0,
    rotationLocked: Boolean(p.rotationLocked),
    injuryWeeks: p.injuryWeeks,
  });
  const starters = team.roster.filter((p) => p.rosterSlot === 'starter').map(toRow);
  const bench = team.roster
    .filter((p) => p.rosterSlot === 'bench')
    .sort((a, b) => (a.benchOrder ?? 99) - (b.benchOrder ?? 99))
    .map(toRow);
  const reserves = team.roster.filter((p) => p.rosterSlot === 'reserve').map(toRow);
  const totalTargetMinutes = team.roster
    .filter((p) => p.rosterSlot !== 'reserve')
    .reduce((sum, p) => sum + (p.targetMinutes ?? 0), 0);
  const presets = ([0, 1, 2] as const).map((idx) => {
    const preset = team.rotationPresets?.[idx];
    return preset
      ? { slotIndex: idx, name: preset.name, savedAt: preset.savedAt }
      : { slotIndex: idx, name: null, savedAt: null };
  });

  return {
    lbaRosterFormat: team.lbaRosterFormat ?? '6+6',
    compliance: {
      valid: validation.valid,
      errors: validation.errors,
      activeCount: validation.activeCount,
      itaCount: validation.itaCount,
      foreignCount: validation.foreignCount,
    },
    totalTargetMinutes,
    starters,
    bench,
    reserves,
    rotationPresets: presets,
  };
}

/**
 * Esegue un comando MCP sullo stato vivo di Zustand (`useGameStore`) restituendo
 * viste compatte e strutturate pensate per la context window di un LLM.
 */
export async function executeMcpCommand(
  tool: string,
  args: Record<string, unknown> = {}
): Promise<McpCommandResult> {
  const state = useGameStore.getState();
  const { career } = state;

  if (!career) {
    return {
      ok: false,
      error: 'Nessuna carriera caricata nel gioco. Carica o crea una carriera prima di usare MCP.',
    };
  }

  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  if (!userTeam) {
    return {
      ok: false,
      error: 'Club utente non trovato nella carriera corrente (modalità osservatore attiva?).',
    };
  }

  const leagueId = userTeam.leagueId ?? 'ITA_LBA';

  switch (tool) {
    case 'get_career_overview': {
      const standings = getLeagueStandingsForTeam(career.teams, career.schedule, leagueId);
      const rankIdx = standings.findIndex((s) => s.teamId === userTeam.id);
      const myRow = rankIdx >= 0 ? standings[rankIdx] : undefined;
      const wageBill = calculateWageBill(userTeam.roster);
      const { heldSalary } = computePendingCapHold(career.pendingFreeAgentOffers);
      const unreadMessages = (career.messages ?? []).filter((m) => !m.read).length;

      return {
        ok: true,
        data: {
          seasonYear: career.seasonYear,
          currentDate: career.currentDate ?? null,
          phase: career.phase,
          currentRound: career.currentRound,
          club: {
            id: userTeam.id,
            name: userTeam.name,
            shortName: userTeam.shortName,
            city: userTeam.city,
            leagueId,
            euroCup: userTeam.euroCup ?? null,
            rank: rankIdx >= 0 ? rankIdx + 1 : null,
            record: myRow ? `${myRow.wins}-${myRow.losses}` : '0-0',
            cash: getTeamCash(userTeam),
            wageBudget: userTeam.budget,
            wageBill,
            freeCap: userTeam.budget - wageBill - heldSalary,
            chemistry: userTeam.chemistry,
          },
          boardObjective: career.boardObjective ?? null,
          boardConfidence: career.boardConfidence ?? 75,
          unreadMessages,
          incomingOffersCount: career.incomingOffers.length,
          pendingFreeAgentOffersCount: (career.pendingFreeAgentOffers ?? []).length,
        },
      };
    }

    case 'get_roster': {
      const includeYouth = args.includeYouth !== false;
      const validation = validateRoster6Plus6(
        userTeam.roster,
        leagueId,
        userTeam.lbaRosterFormat ?? '6+6'
      );
      return {
        ok: true,
        data: {
          leagueId,
          lbaRosterFormat: userTeam.lbaRosterFormat ?? '6+6',
          compliance: {
            valid: validation.valid,
            errors: validation.errors,
            activeCount: validation.activeCount,
            itaCount: validation.itaCount,
            foreignCount: validation.foreignCount,
            minIta: validation.minIta,
            maxForeign: validation.maxForeign,
          },
          firstTeam: userTeam.roster.map((p) => summarizePlayer(p, leagueId)),
          youthRoster: includeYouth
            ? (userTeam.youthRoster ?? []).map((p) => summarizePlayer(p, leagueId))
            : [],
        },
      };
    }

    case 'get_standings': {
      const euroCup = args.euroCup as EuropeanCupId | undefined;
      if (euroCup === 'EL' || euroCup === 'EC') {
        const comp = career.euroLeagues?.[euroCup];
        if (!comp) {
          return { ok: false, error: `Competizione europea ${euroCup} non trovata.` };
        }
        return {
          ok: true,
          data: {
            competition: comp.name,
            phase: comp.phase ?? 'regular',
            roundsPlayed: comp.roundsPlayed,
            totalRounds: comp.totalRounds,
            standings: comp.standings.slice(0, 32).map((row, idx) => ({
              pos: idx + 1,
              teamId: row.teamId,
              teamName: row.teamName,
              shortName: row.shortName,
              w: row.wins,
              l: row.losses,
              pf: row.pointsFor,
              pa: row.pointsAgainst,
            })),
          },
        };
      }

      const targetLeague = (args.leagueId as LeagueId | undefined) ?? leagueId;
      const rows = getLeagueStandingsForTeam(career.teams, career.schedule, targetLeague);
      return {
        ok: true,
        data: {
          leagueId: targetLeague,
          standings: rows.map((r, idx) => ({
            pos: idx + 1,
            teamId: r.teamId,
            teamName: r.teamName,
            shortName: r.shortName,
            played: r.played,
            wins: r.wins,
            losses: r.losses,
            pts: r.leaguePoints,
            diff: r.pointsFor - r.pointsAgainst,
          })),
        },
      };
    }

    case 'get_finances': {
      const wageBill = calculateWageBill(userTeam.roster);
      const staffBill = Object.values(userTeam.staff ?? {}).reduce(
        (sum, s) => sum + (s?.salary ?? 0),
        0
      );
      const { heldSalary, heldCash } = computePendingCapHold(
        career.pendingFreeAgentOffers
      );
      const standings = getLeagueStandingsForTeam(career.teams, career.schedule, leagueId);
      const facilities = normalizeClubFacilities(
        userTeam.facilities,
        leagueId,
        userTeam.prestige
      );
      const availableLocalSponsors = generateLocalSponsorOffers({
        team: userTeam,
        standings,
        seasonYear: career.seasonYear,
      });

      return {
        ok: true,
        data: {
          cash: getTeamCash(userTeam),
          wageBudget: userTeam.budget,
          wageBill,
          staffBill,
          freeCap: userTeam.budget - wageBill - heldSalary,
          pendingCapHold: { heldSalary, heldCash },
          mainSponsor: facilities.sponsorName
            ? { name: facilities.sponsorName, annualBonus: facilities.sponsorAnnualBonus ?? 0 }
            : null,
          localSponsorsActive: userTeam.localSponsors ?? [],
          localSponsorsSlotsMax: MAX_LOCAL_SPONSORS,
          availableLocalSponsors: availableLocalSponsors.slice(0, 3).map((d, idx) => ({
            index: idx,
            name: d.name,
            sector: d.sector,
            upfrontCash: d.upfrontCash,
            objectiveBonus: d.objectiveBonus,
            conditionLabel: d.conditionLabel,
          })),
          facilities: {
            arenaLevel: facilities.arenaLevel,
            trainingLevel: facilities.trainingLevel,
            youthLevel: facilities.youthLevel,
            medicalLevel: facilities.medicalLevel,
            hospitalityLevel: facilities.hospitalityLevel,
          },
          boardRequestUsedThisSeason:
            userTeam.lastBudgetRequestSeasonYear === career.seasonYear,
        },
      };
    }

    case 'search_free_agents': {
      const pos = args.position as Position | undefined;
      const minOvr = typeof args.minOverall === 'number' ? args.minOverall : 0;
      const maxAge = typeof args.maxAge === 'number' ? args.maxAge : 99;
      const maxSalary = typeof args.maxSalary === 'number' ? args.maxSalary : Infinity;
      const onlyLocal = Boolean(args.onlyLocal);
      const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      const limit = Math.max(
        1,
        Math.min(30, typeof args.limit === 'number' ? Math.round(args.limit) : 15)
      );

      const matches = career.freeAgents
        .filter((p) => {
          if (pos && p.primaryPosition !== pos && p.secondaryPosition !== pos) return false;
          if (p.overall < minOvr) return false;
          if (p.age > maxAge) return false;
          if (p.salary > maxSalary) return false;
          if (onlyLocal && !isPlayerLocalForLeague(p, leagueId)) return false;
          if (query) {
            const full = `${p.firstName} ${p.lastName}`.toLowerCase();
            if (!full.includes(query)) return false;
          }
          return true;
        })
        .sort((a, b) => b.overall - a.overall)
        .slice(0, limit);

      return {
        ok: true,
        data: {
          totalPool: career.freeAgents.length,
          count: matches.length,
          players: matches.map((p) => summarizePlayer(p, leagueId)),
        },
      };
    }

    case 'get_inbox_messages': {
      const onlyUnread = Boolean(args.onlyUnread);
      const limit = Math.max(
        1,
        Math.min(30, typeof args.limit === 'number' ? Math.round(args.limit) : 15)
      );
      const list = (career.messages ?? [])
        .filter((m) => (onlyUnread ? !m.read : true))
        .slice(0, limit)
        .map((m) => ({
          id: m.id,
          category: m.category,
          senderName: m.senderName,
          subject: m.subject,
          body: m.body,
          date: m.date,
          read: m.read,
          urgent: Boolean(m.urgent),
          choices: m.choices?.map((c) => ({ id: c.id, label: c.label })) ?? [],
          resolvedChoiceId: m.resolvedChoiceId ?? null,
        }));

      return { ok: true, data: { messages: list } };
    }

    case 'get_pending_offers': {
      return {
        ok: true,
        data: {
          incomingClubOffers: career.incomingOffers,
          pendingFreeAgentOffers: career.pendingFreeAgentOffers ?? [],
          recentFreeAgentOutcomes: (career.recentFreeAgentOutcomes ?? []).slice(0, 8),
        },
      };
    }

    case 'advance_days': {
      const days = Math.max(
        1,
        Math.min(7, typeof args.days === 'number' ? Math.round(args.days) : 1)
      );
      const logs: unknown[] = [];
      let stoppedByAlert: unknown = null;

      for (let i = 0; i < days; i++) {
        const res = useGameStore.getState().advanceOneDay(false);
        logs.push({
          dayIndex: i + 1,
          advanced: res.advanced,
          newDate: res.newDate,
          userMatchPlayed: res.userMatchPlayed ?? null,
          phaseChangedTo: res.phaseChangedTo ?? null,
        });
        if (!res.advanced && res.alert) {
          stoppedByAlert = res.alert;
          break;
        }
      }

      return {
        ok: true,
        data: {
          steps: logs,
          stoppedByAlert,
          currentDate: useGameStore.getState().career?.currentDate ?? null,
          phase: useGameStore.getState().career?.phase ?? null,
        },
      };
    }

    case 'set_tactics': {
      const patch: Partial<Team['tactics']> = {};
      if (args.pace) patch.pace = args.pace as PaceType;
      if (args.offensiveFocus) patch.offensiveFocus = args.offensiveFocus as OffensiveFocus;
      if (args.defense) patch.defense = args.defense as DefenseType;
      if (args.defensiveIntensity) {
        patch.defensiveIntensity = args.defensiveIntensity as DefensiveIntensity;
      }
      if (args.pnrCoverage) patch.pnrCoverage = args.pnrCoverage as PickAndRollCoverage;
      if (args.reboundPolicy) patch.reboundPolicy = args.reboundPolicy as ReboundPolicy;

      if (Object.keys(patch).length > 0) {
        state.updateTactics(patch);
      }
      if (
        args.rotationPresetSlot === 0 ||
        args.rotationPresetSlot === 1 ||
        args.rotationPresetSlot === 2
      ) {
        state.loadRotationPreset(args.rotationPresetSlot);
      }
      if (args.autoBalanceMinutes === true) {
        state.autoBalanceMinutes();
      }

      const updated = useGameStore.getState().getUserTeam();
      return {
        ok: true,
        data: {
          tactics: updated?.tactics,
          message: 'Tattiche / rotazioni aggiornate con successo.',
        },
      };
    }

    case 'negotiate_free_agent': {
      const playerId = String(args.playerId || '');
      const offeredSalary = Number(args.offeredSalary || 0);
      const yearsRaw = Number(args.contractYears || 1);
      const contractYears: 1 | 2 | 3 = yearsRaw === 3 ? 3 : yearsRaw === 2 ? 2 : 1;
      const promisedRole = args.promisedRole as ContractRole;
      const signingBonus = Number(args.signingBonus || 0);
      const sixMonthExitClause = Boolean(args.sixMonthExitClause);

      if (!playerId || offeredSalary <= 0 || !promisedRole) {
        return {
          ok: false,
          error: 'Parametri mancanti: servono playerId, offeredSalary (>0), contractYears e promisedRole.',
        };
      }

      const res = state.negotiateFreeAgent(
        playerId,
        offeredSalary,
        contractYears,
        promisedRole,
        signingBonus,
        sixMonthExitClause
      );
      return {
        ok: res.accepted,
        data: res.accepted ? res : undefined,
        error: res.accepted ? undefined : res.message,
      };
    }

    case 'withdraw_free_agent_offer': {
      const playerId = String(args.playerId || '');
      if (!playerId) {
        return { ok: false, error: 'playerId obbligatorio.' };
      }
      state.withdrawFreeAgentOffer(playerId);
      return {
        ok: true,
        data: { withdrawnPlayerId: playerId },
      };
    }

    case 'respond_incoming_offer': {
      const offerId = String(args.offerId || '');
      const action = String(args.action || '');
      if (!offerId || !['accept', 'reject', 'counter'].includes(action)) {
        return { ok: false, error: 'Parametri non validi (offerId e action: accept|reject|counter).' };
      }
      if (action === 'counter') {
        const amount = Number(args.counterAmount || 0);
        if (amount <= 0) {
          return { ok: false, error: 'Specifica counterAmount > 0 per rilanciare.' };
        }
        const res = state.counterIncomingOffer(offerId, amount);
        return {
          ok: res.status !== 'error',
          data: res.status !== 'error' ? res : undefined,
          error: res.status === 'error' ? res.message : undefined,
        };
      }
      state.respondToIncomingOffer(offerId, action === 'accept');
      return {
        ok: true,
        data: { offerId, action },
      };
    }

    case 'manage_finances': {
      const actionsApplied: string[] = [];
      if (typeof args.adjustBudgetDelta === 'number' && args.adjustBudgetDelta !== 0) {
        useGameStore.getState().adjustBudgetAllocation(args.adjustBudgetDelta);
        actionsApplied.push(`Ripartizione budget modificata di €${args.adjustBudgetDelta}`);
      }
      if (typeof args.signLocalSponsorIndex === 'number') {
        const curState = useGameStore.getState();
        const curTeam = curState.getUserTeam();
        const curCareer = curState.career;
        if (curTeam && curCareer) {
          const st = getLeagueStandingsForTeam(
            curCareer.teams,
            curCareer.schedule,
            curTeam.leagueId ?? 'ITA_LBA'
          );
          const offers = generateLocalSponsorOffers({
            team: curTeam,
            standings: st,
            seasonYear: curCareer.seasonYear,
          });
          const picked = offers[Math.round(args.signLocalSponsorIndex)];
          if (!picked) {
            return { ok: false, error: 'Indice partner locale non valido o nessuna offerta disponibile.' };
          }
          const signRes = curState.signLocalSponsor(picked);
          if (!signRes.ok) return { ok: false, error: signRes.message };
          actionsApplied.push(signRes.message);
        }
      }
      if (args.upgradeFacility) {
        const upgRes = useGameStore
          .getState()
          .upgradeFacility(args.upgradeFacility as FacilityUpgradeKey);
        if (!upgRes.ok) return { ok: false, error: upgRes.message };
        actionsApplied.push(upgRes.message);
      }
      if (args.requestBoardExtraBudget === true) {
        const reqRes = useGameStore.getState().requestBoardExtraBudget();
        actionsApplied.push(reqRes.message);
      }

      const freshTeam = useGameStore.getState().getUserTeam();
      return {
        ok: true,
        data: {
          actionsApplied,
          cash: freshTeam ? getTeamCash(freshTeam) : 0,
          wageBudget: freshTeam?.budget ?? 0,
        },
      };
    }

    case 'set_active_view': {
      const tab = args.tab as DashboardTab;
      if (!ALLOWED_TABS.includes(tab)) {
        return { ok: false, error: `Tab non valida: ${String(args.tab)}` };
      }
      state.setActiveTab(tab);
      return { ok: true, data: { activeTab: tab } };
    }

    case 'manage_rotations': {
      const action = String(args.action || 'get');
      const playerId = args.playerId ? String(args.playerId) : '';
      switch (action) {
        case 'get':
          break;
        case 'set_starter': {
          const pos = args.position as Position;
          if (!playerId || !['PG', 'SG', 'SF', 'PF', 'C'].includes(pos)) {
            return { ok: false, error: 'Specifica playerId e position (PG|SG|SF|PF|C).' };
          }
          if (!userTeam.roster.some((p) => p.id === playerId)) {
            return { ok: false, error: 'Giocatore non trovato in Prima Squadra.' };
          }
          state.assignPlayerToStarterSlot(playerId, pos);
          break;
        }
        case 'set_minutes': {
          const rawMinutes = Number(args.minutes);
          if (!playerId || !Number.isFinite(rawMinutes)) {
            return { ok: false, error: 'Specifica playerId e minutes (0..40).' };
          }
          if (!userTeam.roster.some((p) => p.id === playerId)) {
            return { ok: false, error: 'Giocatore non trovato in Prima Squadra.' };
          }
          const clamped = Math.max(0, Math.min(40, Math.round(rawMinutes)));
          state.updatePlayerTargetMinutes(playerId, clamped);
          break;
        }
        case 'toggle_matchday': {
          if (!playerId) return { ok: false, error: 'Specifica playerId.' };
          const res = state.togglePlayerMatchdaySquad(playerId);
          if (!res.ok) {
            return { ok: false, error: res.message ?? 'Impossibile aggiornare il referto.' };
          }
          break;
        }
        case 'swap': {
          const otherId = args.otherPlayerId ? String(args.otherPlayerId) : '';
          if (!playerId || !otherId) {
            return { ok: false, error: 'Specifica playerId e otherPlayerId.' };
          }
          state.swapRotationPlayers(playerId, otherId);
          break;
        }
        case 'auto_balance':
          state.autoBalanceMinutes();
          break;
        case 'auto_injuries':
          state.autoAdjustForInjuries();
          break;
        case 'save_preset':
        case 'load_preset':
        case 'delete_preset': {
          const slotIndex = Number(args.slotIndex);
          if (slotIndex !== 0 && slotIndex !== 1 && slotIndex !== 2) {
            return { ok: false, error: 'slotIndex deve essere 0, 1 oppure 2.' };
          }
          if (action === 'save_preset') {
            const customName =
              typeof args.presetName === 'string' ? args.presetName.trim() : undefined;
            state.saveRotationPreset(slotIndex, customName);
          } else if (action === 'load_preset') {
            state.loadRotationPreset(slotIndex);
          } else {
            state.deleteRotationPreset(slotIndex);
          }
          break;
        }
        case 'set_lba_format': {
          const lbaFormat = args.lbaFormat as LbaRosterFormat;
          if (lbaFormat !== '6+6' && lbaFormat !== '5+5') {
            return { ok: false, error: "lbaFormat deve essere '6+6' o '5+5'." };
          }
          state.setUserLbaRosterFormat(lbaFormat);
          break;
        }
        default:
          return { ok: false, error: `Azione manage_rotations non valida: ${action}` };
      }

      const freshTeam = useGameStore.getState().getUserTeam() ?? userTeam;
      return {
        ok: true,
        data: {
          ...summarizeRotations(freshTeam, freshTeam.leagueId ?? leagueId),
          toast: useGameStore.getState().toast,
        },
      };
    }

    case 'manage_roster_and_youth': {
      const action = String(args.action || '');
      const playerId = args.playerId ? String(args.playerId) : '';
      switch (action) {
        case 'promote_youth': {
          if (!playerId || !(userTeam.youthRoster ?? []).some((p) => p.id === playerId)) {
            return { ok: false, error: 'Giocatore U19 non trovato nelle giovanili del club.' };
          }
          state.promoteYouthPlayer(playerId);
          break;
        }
        case 'demote_to_youth': {
          if (!playerId || !userTeam.roster.some((p) => p.id === playerId)) {
            return { ok: false, error: 'Giocatore non trovato in Prima Squadra.' };
          }
          state.demoteToYouthRoster(playerId);
          break;
        }
        case 'call_up_youth_ita':
          state.callUpYouthItalianPlayer();
          break;
        case 'cut_player': {
          if (!playerId) return { ok: false, error: 'Specifica playerId.' };
          const res = state.cutPlayer(playerId);
          if (!res.ok) return { ok: false, error: res.message };
          return { ok: true, data: { message: res.message } };
        }
        case 'toggle_transfer_list': {
          if (!playerId || !userTeam.roster.some((p) => p.id === playerId)) {
            return { ok: false, error: 'Giocatore non trovato in Prima Squadra.' };
          }
          state.togglePlayerTransferList(playerId);
          break;
        }
        case 'toggle_loan_list': {
          if (!playerId || !userTeam.roster.some((p) => p.id === playerId)) {
            return { ok: false, error: 'Giocatore non trovato in Prima Squadra.' };
          }
          state.togglePlayerLoanList(playerId);
          break;
        }
        case 'exercise_exit_clause': {
          if (!playerId) return { ok: false, error: 'Specifica playerId.' };
          const res = state.exerciseSixMonthExitClause(playerId);
          if (!res.ok) return { ok: false, error: res.message };
          return { ok: true, data: { message: res.message } };
        }
        default:
          return { ok: false, error: `Azione manage_roster_and_youth non valida: ${action}` };
      }

      const freshTeam = useGameStore.getState().getUserTeam() ?? userTeam;
      return {
        ok: true,
        data: {
          firstTeamCount: freshTeam.roster.length,
          youthCount: (freshTeam.youthRoster ?? []).length,
          toast: useGameStore.getState().toast,
        },
      };
    }

    case 'search_players': {
      const targetLeague = args.leagueId as LeagueId | undefined;
      const targetTeamId = args.teamId ? String(args.teamId) : undefined;
      const includeOwnTeam = Boolean(args.includeOwnTeam);
      const includeYouth = Boolean(args.includeYouth);
      const pos = args.position as Position | undefined;
      const minOvr = typeof args.minOverall === 'number' ? args.minOverall : 0;
      const maxOvr = typeof args.maxOverall === 'number' ? args.maxOverall : 99;
      const maxAge = typeof args.maxAge === 'number' ? args.maxAge : 99;
      const maxSalary = typeof args.maxSalary === 'number' ? args.maxSalary : Infinity;
      const maxBuyout = typeof args.maxBuyout === 'number' ? args.maxBuyout : Infinity;
      const onlyLocal = Boolean(args.onlyLocal);
      const onlyExpiring = Boolean(args.onlyExpiring);
      const onlyTransferListed = Boolean(args.onlyTransferListed);
      const onlyLoanListed = Boolean(args.onlyLoanListed);
      const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      const limit = Math.max(
        1,
        Math.min(30, typeof args.limit === 'number' ? Math.round(args.limit) : 15)
      );

      interface PlayerSearchHit {
        player: Player;
        team: Team;
        isYouth: boolean;
      }
      const hits: PlayerSearchHit[] = [];

      for (const t of career.teams) {
        if (!includeOwnTeam && !targetTeamId && t.id === userTeam.id) continue;
        if (targetTeamId && t.id !== targetTeamId) continue;
        if (targetLeague && (t.leagueId ?? 'ITA_LBA') !== targetLeague) continue;

        const pools: Array<{ list: Player[]; isYouth: boolean }> = [
          { list: t.roster, isYouth: false },
          ...(includeYouth ? [{ list: t.youthRoster ?? [], isYouth: true }] : []),
        ];

        for (const pool of pools) {
          for (const p of pool.list) {
            if (pos && p.primaryPosition !== pos && p.secondaryPosition !== pos) continue;
            if (p.overall < minOvr || p.overall > maxOvr) continue;
            if (p.age > maxAge) continue;
            if (p.salary > maxSalary) continue;
            if (maxBuyout < Infinity && (p.buyoutClause ?? Infinity) > maxBuyout) continue;
            if (onlyLocal && !isPlayerLocalForLeague(p, leagueId)) continue;
            if (onlyExpiring && p.contractYears > 1) continue;
            if (onlyTransferListed && !p.onTransferList) continue;
            if (onlyLoanListed && !p.onLoanList) continue;
            if (query) {
              const full = `${p.firstName} ${p.lastName} ${t.name} ${t.shortName}`.toLowerCase();
              if (!full.includes(query)) continue;
            }
            hits.push({ player: p, team: t, isYouth: pool.isYouth });
          }
        }
      }

      hits.sort((a, b) => b.player.overall - a.player.overall);
      const sliced = hits.slice(0, limit).map(({ player, team, isYouth }) => ({
        ...summarizePlayer(player, leagueId),
        teamId: team.id,
        teamName: team.name,
        teamShortName: team.shortName,
        teamLeagueId: team.leagueId ?? 'ITA_LBA',
        isYouth,
        buyoutClause: player.buyoutClause ?? null,
        onTransferList: Boolean(player.onTransferList),
        onLoanList: Boolean(player.onLoanList),
      }));

      return {
        ok: true,
        data: {
          totalMatches: hits.length,
          count: sliced.length,
          players: sliced,
        },
      };
    }

    case 'get_player_details': {
      const playerId = String(args.playerId || '');
      if (!playerId) return { ok: false, error: 'playerId obbligatorio.' };
      const found = findPlayerAnywhere(career, playerId);
      if (!found) return { ok: false, error: `Giocatore ${playerId} non trovato.` };

      const { player: p, team, isYouth, isFreeAgent } = found;
      const isOwnTeam = team?.id === userTeam.id;
      const scouted = isOwnTeam || career.scoutedPlayerIds.includes(p.id);
      return {
        ok: true,
        data: {
          ...summarizePlayer(p, leagueId),
          heightCm: p.heightCm,
          weightKg: p.weightKg,
          birthDate: p.birthDate,
          naturalizedNationality: p.naturalizedNationality ?? null,
          formationCountry: p.formationCountry ?? (p.isItalianFormation ? 'ITA' : null),
          origin: {
            isFreeAgent,
            isYouth,
            isOwnTeam,
            teamId: team?.id ?? null,
            teamName: team?.name ?? 'Free Agent',
            leagueId: team?.leagueId ?? p.lastLeague ?? null,
          },
          scouted,
          contract: {
            salary: p.salary,
            contractYears: p.contractYears,
            promisedRole: p.promisedRole ?? null,
            buyoutClause: p.buyoutClause ?? null,
            sixMonthExitClause: Boolean(p.sixMonthExitClause),
            loanedFromTeamId: p.loanedFromTeamId ?? null,
            loanedFromTeamName: p.loanedFromTeamName ?? null,
            loanBuyoutOption: p.loanBuyoutOption ?? null,
            onTransferList: Boolean(p.onTransferList),
            onLoanList: Boolean(p.onLoanList),
          },
          mentalAndPhysical: {
            personality: p.personality,
            shortTermGoal: p.shortTermGoal ?? null,
            injuryProneness: p.injuryProneness,
            injuryDescription: p.injuryDescription ?? null,
            individualFocus: p.individualFocus ?? 'Nessuno',
            trainingProgram: p.trainingProgram ?? null,
          },
          attributes: p.attributes,
          seasonStats: p.seasonStats,
          recentGameLog: p.gameLog.slice(0, 5),
        },
      };
    }

    case 'renew_player_contract': {
      const playerId = String(args.playerId || '');
      const offeredSalary = Number(args.offeredSalary || 0);
      const yearsRaw = Number(args.contractYears || 1);
      const contractYears: 1 | 2 | 3 = yearsRaw === 3 ? 3 : yearsRaw === 2 ? 2 : 1;
      const promisedRole = args.promisedRole as ContractRole;
      const signingBonus = Number(args.signingBonus || 0);
      const sixMonthExitClause = Boolean(args.sixMonthExitClause);

      if (!playerId || offeredSalary <= 0 || !promisedRole) {
        return {
          ok: false,
          error: 'Parametri mancanti: servono playerId, offeredSalary (>0), contractYears e promisedRole.',
        };
      }
      const res = state.renewPlayerContract(
        playerId,
        offeredSalary,
        contractYears,
        promisedRole,
        signingBonus,
        sixMonthExitClause
      );
      return {
        ok: res.accepted,
        data: res.accepted ? res : undefined,
        error: res.accepted ? undefined : res.message,
      };
    }

    case 'buyout_rival_player': {
      const fromTeamId = String(args.fromTeamId || '');
      const playerId = String(args.playerId || '');
      const offeredSalary = Number(args.offeredSalary || 0);
      const yearsRaw = Number(args.contractYears || 1);
      const contractYears: 1 | 2 | 3 = yearsRaw === 3 ? 3 : yearsRaw === 2 ? 2 : 1;
      const promisedRole = args.promisedRole as ContractRole;
      const signingBonus = Number(args.signingBonus || 0);
      const sixMonthExitClause = Boolean(args.sixMonthExitClause);

      if (!fromTeamId || !playerId || offeredSalary <= 0 || !promisedRole) {
        return {
          ok: false,
          error:
            'Parametri mancanti: servono fromTeamId, playerId, offeredSalary (>0), contractYears e promisedRole.',
        };
      }
      const res = state.buyoutRivalPlayer(
        fromTeamId,
        playerId,
        offeredSalary,
        contractYears,
        promisedRole,
        signingBonus,
        sixMonthExitClause
      );
      return {
        ok: res.accepted,
        data: res.accepted ? res : undefined,
        error: res.accepted ? undefined : res.message,
      };
    }

    case 'propose_trade': {
      const rivalTeamId = String(args.rivalTeamId || '');
      const offeredPlayerId = String(args.offeredPlayerId || '');
      const requestedPlayerId = String(args.requestedPlayerId || '');
      const cashAdjustment = Number(args.cashAdjustment || 0);

      if (!rivalTeamId || !offeredPlayerId || !requestedPlayerId) {
        return {
          ok: false,
          error: 'Parametri mancanti: servono rivalTeamId, offeredPlayerId e requestedPlayerId.',
        };
      }
      const res = state.proposePlayerTrade(
        rivalTeamId,
        offeredPlayerId,
        requestedPlayerId,
        cashAdjustment
      );
      return {
        ok: res.accepted,
        data: res.accepted ? res : undefined,
        error: res.accepted ? undefined : res.message,
      };
    }

    case 'manage_loans': {
      const action = String(args.action || 'list_loans');
      if (action === 'list_loans') {
        const incoming = userTeam.roster
          .filter((p) => Boolean(p.loanedFromTeamId))
          .map((p) => ({
            ...summarizePlayer(p, leagueId),
            loanedFromTeamId: p.loanedFromTeamId,
            loanedFromTeamName: p.loanedFromTeamName ?? null,
            loanBuyoutOption: p.loanBuyoutOption ?? null,
          }));
        const outgoing = career.teams
          .filter((t) => t.id !== userTeam.id)
          .flatMap((t) =>
            t.roster
              .filter((p) => p.loanedFromTeamId === userTeam.id)
              .map((p) => ({
                ...summarizePlayer(p, leagueId),
                currentTeamId: t.id,
                currentTeamName: t.name,
                loanBuyoutOption: p.loanBuyoutOption ?? null,
              }))
          );
        return { ok: true, data: { incoming, outgoing } };
      }

      if (action === 'request_loan') {
        const fromTeamId = String(args.fromTeamId || '');
        const playerId = String(args.playerId || '');
        const salarySharePct =
          typeof args.salarySharePct === 'number' ? args.salarySharePct : 100;
        const buyoutOption =
          typeof args.buyoutOption === 'number' ? args.buyoutOption : undefined;
        if (!fromTeamId || !playerId) {
          return { ok: false, error: 'Specifica fromTeamId e playerId.' };
        }
        const res = state.requestPlayerLoan(
          fromTeamId,
          playerId,
          salarySharePct,
          buyoutOption
        );
        return {
          ok: res.accepted,
          data: res.accepted ? res : undefined,
          error: res.accepted ? undefined : res.message,
        };
      }

      if (action === 'exercise_buyout') {
        const playerId = String(args.playerId || '');
        if (!playerId) return { ok: false, error: 'Specifica playerId.' };
        const res = state.exerciseLoanBuyout(playerId);
        return {
          ok: res.ok,
          data: res.ok ? res : undefined,
          error: res.ok ? undefined : res.message,
        };
      }

      return { ok: false, error: `Azione manage_loans non valida: ${action}` };
    }

    case 'get_schedule': {
      const upcomingLimit = Math.max(
        1,
        Math.min(25, typeof args.upcomingLimit === 'number' ? Math.round(args.upcomingLimit) : 10)
      );
      const recentLimit = Math.max(
        1,
        Math.min(20, typeof args.recentLimit === 'number' ? Math.round(args.recentLimit) : 8)
      );
      const teamNameMap = new Map(career.teams.map((t) => [t.id, t]));
      const describeGame = (
        g: {
          id: string;
          round: number;
          date?: string;
          homeTeamId: string;
          awayTeamId: string;
          played: boolean;
          homeScore?: number;
          awayScore?: number;
        },
        competition: string
      ) => {
        const isHome = g.homeTeamId === userTeam.id;
        const oppId = isHome ? g.awayTeamId : g.homeTeamId;
        const opp = teamNameMap.get(oppId);
        return {
          id: g.id,
          competition,
          round: g.round,
          date: g.date ?? getRoundDate(career.seasonYear, g.round),
          isHome,
          opponentId: oppId,
          opponentName: opp?.name ?? oppId,
          opponentShortName: opp?.shortName ?? oppId,
          played: g.played,
          score: g.played ? `${g.homeScore ?? 0}-${g.awayScore ?? 0}` : null,
        };
      };

      const userLeagueGames = career.schedule.filter(
        (g) =>
          (g.leagueId ?? 'ITA_LBA') === leagueId &&
          (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
      );
      const upcomingLeagueGames = userLeagueGames
        .filter((g) => !g.played && g.round >= career.currentRound)
        .sort((a, b) => a.round - b.round)
        .slice(0, upcomingLimit)
        .map((g) => describeGame(g, leagueId));

      const upcomingEuroGames: unknown[] = [];
      if (career.euroLeagues && userTeam.euroCup) {
        const comp = career.euroLeagues[userTeam.euroCup];
        if (comp) {
          for (const m of comp.matches ?? []) {
            if (!m.played && (m.homeTeamId === userTeam.id || m.awayTeamId === userTeam.id)) {
              upcomingEuroGames.push(describeGame(m, userTeam.euroCup));
            }
          }
          for (const ko of comp.knockout ?? []) {
            if (!ko.winnerId && (ko.homeTeamId === userTeam.id || ko.awayTeamId === userTeam.id)) {
              upcomingEuroGames.push({
                id: ko.id,
                competition: `${userTeam.euroCup} (${ko.stage})`,
                label: ko.label,
                date: ko.date ?? null,
                isHome: ko.homeTeamId === userTeam.id,
                opponentId: ko.homeTeamId === userTeam.id ? ko.awayTeamId : ko.homeTeamId,
                opponentName:
                  ko.homeTeamId === userTeam.id ? ko.awayTeamName : ko.homeTeamName,
                seriesScore: `${ko.homeWins}-${ko.awayWins} (BO${ko.bestOf})`,
              });
            }
          }
        }
      }

      const upcomingFriendlies = (career.friendlies ?? [])
        .filter((f) => !f.played)
        .map((f) => {
          const isHome = f.homeTeamId === userTeam.id;
          const oppId = isHome ? f.awayTeamId : f.homeTeamId;
          const opp = teamNameMap.get(oppId);
          return {
            id: f.id,
            date: f.date,
            isHome,
            opponentId: oppId,
            opponentName: opp?.name ?? oppId,
          };
        });

      const activePlayoffSeries = [
        ...career.playoffs,
        ...(career.lbaPlayout ? [career.lbaPlayout] : []),
      ]
        .filter(
          (s) =>
            !s.winnerId && (s.higherSeedId === userTeam.id || s.lowerSeedId === userTeam.id)
        )
        .map((s) => ({
          id: s.id,
          stage: s.stage,
          bestOf: s.bestOf,
          higherSeedName: teamNameMap.get(s.higherSeedId)?.name ?? s.higherSeedId,
          lowerSeedName: teamNameMap.get(s.lowerSeedId)?.name ?? s.lowerSeedId,
          seriesScore: `${s.higherSeedWins}-${s.lowerSeedWins}`,
        }));

      const recentPool: Array<{
        id: string;
        competition: string;
        round: number | null;
        date: string;
        isHome: boolean;
        opponentId: string;
        opponentName: string;
        opponentShortName: string;
        played: boolean;
        score: string | null;
        hasBoxScore: boolean;
      }> = [];

      for (const g of userLeagueGames) {
        if (!g.played) continue;
        recentPool.push({
          ...describeGame(g, leagueId),
          hasBoxScore: Boolean(g.summary?.homePlayers?.length),
        });
      }

      if (career.euroLeagues && userTeam.euroCup) {
        const comp = career.euroLeagues[userTeam.euroCup];
        for (const m of comp?.matches ?? []) {
          if (
            m.played &&
            (m.homeTeamId === userTeam.id || m.awayTeamId === userTeam.id)
          ) {
            recentPool.push({
              ...describeGame(m, userTeam.euroCup),
              hasBoxScore: Boolean(m.summary?.homePlayers?.length),
            });
          }
        }
      }

      for (const f of career.friendlies ?? []) {
        if (!f.played) continue;
        const isHome = f.homeTeamId === userTeam.id;
        const oppId = isHome ? f.awayTeamId : f.homeTeamId;
        const opp = teamNameMap.get(oppId);
        recentPool.push({
          id: f.id,
          competition: 'FRIENDLY',
          round: null,
          date: f.date,
          isHome,
          opponentId: oppId,
          opponentName: opp?.name ?? oppId,
          opponentShortName: opp?.shortName ?? oppId,
          played: true,
          score: `${f.homeScore ?? 0}-${f.awayScore ?? 0}`,
          hasBoxScore: Boolean(f.summary?.homePlayers?.length),
        });
      }

      const recentResults = recentPool
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || (b.round ?? 0) - (a.round ?? 0)
        )
        .slice(0, recentLimit);

      return {
        ok: true,
        data: {
          currentDate: career.currentDate ?? null,
          phase: career.phase,
          currentRound: career.currentRound,
          upcomingLeagueGames,
          upcomingEuroGames: upcomingEuroGames.slice(0, upcomingLimit),
          upcomingFriendlies,
          activePlayoffSeries,
          recentResults,
        },
      };
    }

    case 'get_match_boxscore': {
      const gameId = args.gameId ? String(args.gameId).trim() : '';
      const includeScoringPlays = Boolean(args.includeScoringPlays);
      const currentLive = useGameStore.getState().liveMatch;

      if (!gameId) {
        if (currentLive) {
          return {
            ok: true,
            data: formatBoxScoreFromLiveMatch(currentLive, includeScoringPlays),
          };
        }
        const playedUserGames = collectAllGameRecords(career)
          .filter(
            (g) =>
              g.played &&
              (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
          )
          .sort(
            (a, b) =>
              (b.date ?? '').localeCompare(a.date ?? '') ||
              (b.round ?? 0) - (a.round ?? 0)
          );
        const latest = playedUserGames[0];
        if (!latest) {
          return {
            ok: false,
            error: 'Nessuna partita giocata trovata per il club.',
          };
        }
        return {
          ok: true,
          data: formatBoxScoreFromSummary(latest, includeScoringPlays),
        };
      }

      if (currentLive && currentLive.gameId === gameId) {
        return {
          ok: true,
          data: formatBoxScoreFromLiveMatch(currentLive, includeScoringPlays),
        };
      }

      const matchRecord = collectAllGameRecords(career).find(
        (g) => g.gameId === gameId
      );
      if (!matchRecord) {
        return { ok: false, error: `Partita ${gameId} non trovata.` };
      }
      if (!matchRecord.played) {
        return { ok: false, error: 'La partita non è ancora stata giocata.' };
      }
      return {
        ok: true,
        data: formatBoxScoreFromSummary(matchRecord, includeScoringPlays),
      };
    }

    case 'control_live_match': {
      const action = String(args.action || 'status');
      if (typeof args.autoSub === 'boolean') {
        state.setAutoSubUser(args.autoSub);
      }

      if (action === 'status') {
        const cur = useGameStore.getState().liveMatch;
        return {
          ok: true,
          data: {
            active: Boolean(cur),
            match: summarizeLiveMatch(cur, userTeam.id),
          },
        };
      }

      if (action === 'start') {
        if (state.liveMatch) {
          return { ok: false, error: 'Una partita live è già aperta.' };
        }
        const res = state.startUserMatch();
        if (!res.ok) return { ok: false, error: res.error ?? 'Impossibile avviare la partita.' };
        return {
          ok: true,
          data: {
            active: true,
            match: summarizeLiveMatch(useGameStore.getState().liveMatch, userTeam.id),
          },
        };
      }

      if (action === 'start_friendly') {
        const friendlyId = String(args.friendlyId || '');
        if (!friendlyId) return { ok: false, error: 'Specifica friendlyId.' };
        const res = state.startFriendlyMatch(friendlyId);
        if (!res.ok) return { ok: false, error: res.error ?? 'Impossibile avviare amichevole.' };
        return {
          ok: true,
          data: {
            active: true,
            match: summarizeLiveMatch(useGameStore.getState().liveMatch, userTeam.id),
          },
        };
      }

      const activeMatch = useGameStore.getState().liveMatch;
      if (!activeMatch) {
        return { ok: false, error: "Nessuna partita live aperta. Usa action: 'start' prima." };
      }

      if (action === 'complete_and_advance') {
        if (!activeMatch.finished) {
          return {
            ok: false,
            error: "La partita non è ancora terminata. Simula fino alla fine prima di confermare.",
          };
        }
        const finalSummary = `${activeMatch.home.shortName} ${activeMatch.home.score} - ${activeMatch.away.score} ${activeMatch.away.shortName}`;
        const finalBoxScore = formatBoxScoreFromLiveMatch(activeMatch, false);
        state.completeLiveMatchAndAdvance();
        const after = useGameStore.getState();
        return {
          ok: true,
          data: {
            gameId: activeMatch.gameId,
            completedMatch: finalSummary,
            boxScore: finalBoxScore,
            currentDate: after.career?.currentDate ?? null,
            phase: after.career?.phase ?? null,
            currentRound: after.career?.currentRound ?? null,
            toast: after.toast,
          },
        };
      }

      if (activeMatch.finished) {
        return {
          ok: false,
          error: "La partita è già terminata: usa action: 'complete_and_advance' per registrarla.",
        };
      }

      if (action === 'step_possession') {
        state.stepLiveMatch();
      } else if (action === 'simulate_quarter') {
        state.simulateNextQuarter();
      } else if (action === 'simulate_to_end') {
        state.simulateLiveMatchToEnd();
      } else if (action === 'timeout') {
        state.userCallTimeout();
        if (args.tactics && typeof args.tactics === 'object') {
          const curMatch = useGameStore.getState().liveMatch;
          if (curMatch) {
            const side =
              curMatch.home.teamId === userTeam.id ? curMatch.home : curMatch.away;
            const raw = args.tactics as Record<string, unknown>;
            const plan: TimeoutTacticalPlan = {
              pace: (raw.pace as PaceType) ?? side.tactics.pace,
              offensiveFocus:
                (raw.offensiveFocus as OffensiveFocus) ?? side.tactics.offensiveFocus,
              defense: (raw.defense as DefenseType) ?? side.tactics.defense,
              offensiveAggression:
                (raw.offensiveAggression as OffensiveAggression) ??
                side.tactics.offensiveAggression ??
                'Normale',
              reboundPolicy:
                (raw.reboundPolicy as ReboundPolicy) ?? side.tactics.reboundPolicy,
              pnrCoverage:
                (raw.pnrCoverage as PickAndRollCoverage) ?? side.tactics.pnrCoverage,
              defensiveIntensity:
                (raw.defensiveIntensity as DefensiveIntensity) ??
                side.tactics.defensiveIntensity,
              opponentFocus:
                (raw.opponentFocus as OpponentDefensiveFocus) ??
                side.tactics.opponentFocus,
              goToPlayerId:
                raw.goToPlayerId !== undefined
                  ? (raw.goToPlayerId as string | null)
                  : (side.goToPlayerId ?? null),
              secondaryOptionPlayerId:
                raw.secondaryOptionPlayerId !== undefined
                  ? (raw.secondaryOptionPlayerId as string | null)
                  : (side.secondaryOptionPlayerId ?? null),
              defensiveFocusPlayerId:
                raw.defensiveFocusPlayerId !== undefined
                  ? (raw.defensiveFocusPlayerId as string | null)
                  : (side.defensiveFocusPlayerId ?? null),
              defensiveMatchups: side.defensiveMatchups ?? {},
              opponentPlayerRules: side.opponentPlayerRules,
              nextAtoPlayId: side.nextAtoPlayId ?? null,
            };
            useGameStore.getState().userApplyTimeoutTactics(plan);
          }
        }
      } else if (action === 'substitute') {
        const outPlayerId = String(args.outPlayerId || '');
        const inPlayerId = String(args.inPlayerId || '');
        if (!outPlayerId || !inPlayerId) {
          return { ok: false, error: 'Specifica outPlayerId e inPlayerId.' };
        }
        state.userSubstitute(outPlayerId, inPlayerId);
      } else {
        return { ok: false, error: `Azione control_live_match non valida: ${action}` };
      }

      return {
        ok: true,
        data: {
          active: true,
          match: summarizeLiveMatch(useGameStore.getState().liveMatch, userTeam.id),
        },
      };
    }

    case 'manage_training': {
      const action = String(args.action || 'get');
      if (action === 'set_weekly_plan') {
        const patch: Partial<Team['training']> = {};
        if (args.focus) patch.focus = args.focus as TrainingFocus;
        if (args.intensity) patch.intensity = args.intensity as TrainingIntensity;
        if (Object.keys(patch).length === 0) {
          return { ok: false, error: 'Specifica focus e/o intensity per aggiornare il piano.' };
        }
        state.updateTrainingPlan(patch);
      } else if (action === 'start_individual_program') {
        const playerId = String(args.playerId || '');
        const focus = args.individualFocus as Exclude<IndividualTrainingFocus, 'Nessuno'>;
        const intensity = (args.intensity as TrainingIntensity) ?? 'Moderata';
        const duration = (args.duration as IndividualTrainingDuration) ?? '2_weeks';
        const targetPosition = args.targetPosition as Position | undefined;
        if (!playerId || !focus) {
          return { ok: false, error: 'Specifica playerId e individualFocus.' };
        }
        const res = state.startPlayerTrainingProgram({
          playerId,
          focus,
          intensity,
          duration,
          targetPosition,
        });
        if (!res.ok) return { ok: false, error: res.message };
      } else if (action === 'cancel_individual_program') {
        const playerId = String(args.playerId || '');
        if (!playerId) return { ok: false, error: 'Specifica playerId.' };
        state.cancelPlayerTrainingProgram(playerId);
      } else if (action !== 'get') {
        return { ok: false, error: `Azione manage_training non valida: ${action}` };
      }

      const freshTeam = useGameStore.getState().getUserTeam() ?? userTeam;
      const activePrograms = [...freshTeam.roster, ...(freshTeam.youthRoster ?? [])]
        .filter((p) => Boolean(p.trainingProgram))
        .map((p) => ({
          playerId: p.id,
          name: `${p.firstName} ${p.lastName}`,
          focus: p.trainingProgram!.focus,
          intensity: p.trainingProgram!.intensity,
          daysRemaining: Math.max(
            0,
            p.trainingProgram!.totalDays - p.trainingProgram!.daysCompleted
          ),
          targetPosition: p.trainingProgram!.targetPosition ?? null,
        }));

      return {
        ok: true,
        data: {
          weeklyPlan: freshTeam.training,
          activePrograms,
          toast: useGameStore.getState().toast,
        },
      };
    }

    case 'manage_staff': {
      const action = String(args.action || 'get');
      const roleFilter = args.role as StaffRole | undefined;
      if (action === 'hire') {
        const staffId = String(args.staffId || '');
        if (!staffId) return { ok: false, error: 'Specifica staffId da assumere.' };
        if (!career.staffMarket.some((s) => s.id === staffId)) {
          return { ok: false, error: `Membro staff ${staffId} non trovato nel mercato.` };
        }
        state.hireStaffMember(staffId);
      } else if (action === 'fire') {
        if (!roleFilter) return { ok: false, error: 'Specifica role da licenziare.' };
        if (!userTeam.staff[roleFilter]) {
          return { ok: false, error: `Nessuno staff presente nel ruolo ${roleFilter}.` };
        }
        state.fireStaffMember(roleFilter);
      } else if (action !== 'get') {
        return { ok: false, error: `Azione manage_staff non valida: ${action}` };
      }

      const freshState = useGameStore.getState();
      const freshTeam = freshState.getUserTeam() ?? userTeam;
      const market = (freshState.career?.staffMarket ?? [])
        .filter((s) => (roleFilter ? s.role === roleFilter : true))
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 20);

      return {
        ok: true,
        data: {
          currentStaff: freshTeam.staff,
          market,
          toast: freshState.toast,
        },
      };
    }

    case 'manage_scouting': {
      const action = String(args.action || 'get');
      if (action === 'scout_player') {
        const playerId = String(args.playerId || '');
        if (!playerId) return { ok: false, error: 'Specifica playerId.' };
        const found = findPlayerAnywhere(career, playerId);
        if (!found) return { ok: false, error: `Giocatore ${playerId} non trovato.` };
        const playerName = `${found.player.firstName} ${found.player.lastName}`;
        const originLabel = found.team?.name ?? 'Free Agent';
        state.startScoutingPlayer(playerId, playerName, originLabel);
      } else if (action === 'assign_competition') {
        const target = args.target as CompetitionScoutTarget;
        const focus = (args.focus as CompetitionScoutFocus) ?? 'all';
        if (!target) return { ok: false, error: 'Specifica target competizione.' };
        state.assignCompetitionScout(target, focus);
      } else if (action === 'remove_competition') {
        const assignmentId = String(args.assignmentId || '');
        if (!assignmentId) return { ok: false, error: 'Specifica assignmentId.' };
        state.removeCompetitionScout(assignmentId);
      } else if (action === 'toggle_shortlist') {
        const playerId = String(args.playerId || '');
        if (!playerId) return { ok: false, error: 'Specifica playerId.' };
        state.toggleShortlistPlayer(playerId);
      } else if (action !== 'get') {
        return { ok: false, error: `Azione manage_scouting non valida: ${action}` };
      }

      const freshCareer = useGameStore.getState().career ?? career;
      const shortlist = (freshCareer.shortlistPlayerIds ?? [])
        .map((id) => {
          const f = findPlayerAnywhere(freshCareer, id);
          if (!f) return null;
          return {
            id: f.player.id,
            name: `${f.player.firstName} ${f.player.lastName}`,
            position: f.player.primaryPosition,
            overall: f.player.overall,
            teamName: f.team?.name ?? 'Free Agent',
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      return {
        ok: true,
        data: {
          activeScouting: freshCareer.activeScouting,
          competitionScouting: freshCareer.competitionScouting ?? [],
          scoutedCount: freshCareer.scoutedPlayerIds.length,
          shortlist,
          toast: useGameStore.getState().toast,
        },
      };
    }

    case 'handle_inbox_and_talks': {
      const action = String(args.action || '');
      if (action === 'mark_all_read') {
        state.markAllMessagesRead();
        return { ok: true, data: { message: 'Tutti i messaggi segnati come letti.' } };
      }
      if (action === 'mark_read') {
        const messageId = String(args.messageId || '');
        if (!messageId) return { ok: false, error: 'Specifica messageId.' };
        state.markMessageRead(messageId);
        return { ok: true, data: { messageId, read: true } };
      }
      if (action === 'delete_message') {
        const messageId = String(args.messageId || '');
        if (!messageId) return { ok: false, error: 'Specifica messageId.' };
        state.deleteMessage(messageId);
        return { ok: true, data: { deletedMessageId: messageId } };
      }
      if (action === 'resolve_choice') {
        const messageId = String(args.messageId || '');
        const choiceId = String(args.choiceId || '');
        if (!messageId || !choiceId) {
          return { ok: false, error: 'Specifica messageId e choiceId.' };
        }
        const msg = (career.messages ?? []).find((m) => m.id === messageId);
        if (!msg) return { ok: false, error: 'Messaggio non trovato.' };
        if (msg.resolvedChoiceId) {
          return { ok: false, error: 'Messaggio già risolto in precedenza.' };
        }
        state.resolveMessageChoice(messageId, choiceId);
        const resolved = (useGameStore.getState().career?.messages ?? []).find(
          (m) => m.id === messageId
        );
        return {
          ok: true,
          data: {
            messageId,
            resolvedChoiceId: resolved?.resolvedChoiceId ?? choiceId,
            resolutionNote: resolved?.resolutionNote ?? useGameStore.getState().toast,
          },
        };
      }
      if (action === 'list_talk_topics') {
        const channel = (args.channel as ChatChannel) ?? 'player';
        if (!['player', 'board', 'media'].includes(channel)) {
          return { ok: false, error: "channel deve essere 'player', 'board' o 'media'." };
        }
        return {
          ok: true,
          data: { channel, topics: getChatTopicsForChannel(channel) },
        };
      }
      if (action === 'talk') {
        const channel = args.channel as ChatChannel;
        const topicId = String(args.topicId || '');
        const tone = (args.tone as ChatTone) ?? 'diplomatic';
        const playerId = args.playerId ? String(args.playerId) : undefined;
        if (!['player', 'board', 'media'].includes(channel) || !topicId) {
          return {
            ok: false,
            error: "Specifica channel ('player'|'board'|'media') e topicId.",
          };
        }
        const res = state.sendChatInteraction({
          channel,
          playerId,
          topicId,
          tone,
        });
        return {
          ok: res.ok,
          data: res.ok ? res : undefined,
          error: res.ok ? undefined : res.message,
        };
      }
      return { ok: false, error: `Azione handle_inbox_and_talks non valida: ${action}` };
    }

    case 'manage_club_and_save': {
      const action = String(args.action || '');
      if (action === 'update_tickets') {
        const price = Number(args.ticketPrice || 0);
        const strategy = (args.pricingStrategy as TicketPricingStrategy) ?? 'equilibrata';
        if (price <= 0) return { ok: false, error: 'Specifica ticketPrice > 0.' };
        state.updateTicketPricing(price, strategy);
        return {
          ok: true,
          data: { toast: useGameStore.getState().toast },
        };
      }
      if (action === 'update_identity') {
        const patch: {
          name?: string;
          shortName?: string;
          city?: string;
          arena?: string;
          primaryColor?: string;
          secondaryColor?: string;
        } = {};
        if (typeof args.name === 'string') patch.name = args.name;
        if (typeof args.shortName === 'string') patch.shortName = args.shortName;
        if (typeof args.city === 'string') patch.city = args.city;
        if (typeof args.arena === 'string') patch.arena = args.arena;
        if (typeof args.primaryColor === 'string') patch.primaryColor = args.primaryColor;
        if (typeof args.secondaryColor === 'string') patch.secondaryColor = args.secondaryColor;
        if (Object.keys(patch).length === 0) {
          return { ok: false, error: 'Specifica almeno un campo identità da aggiornare.' };
        }
        state.updateClubIdentity(patch);
        const updated = useGameStore.getState().getUserTeam() ?? userTeam;
        return {
          ok: true,
          data: {
            name: updated.name,
            shortName: updated.shortName,
            city: updated.city,
            arena: updated.arena,
            primaryColor: updated.primaryColor,
            secondaryColor: updated.secondaryColor,
          },
        };
      }
      if (action === 'schedule_friendly') {
        const opponentTeamId = String(args.opponentTeamId || '');
        const date = String(args.date || '');
        const isHome = args.isHome !== false;
        if (!opponentTeamId || !date) {
          return { ok: false, error: 'Specifica opponentTeamId e date (YYYY-MM-DD).' };
        }
        const res = state.scheduleFriendlyMatch(opponentTeamId, date, isHome);
        return {
          ok: res.ok,
          data: res.ok ? { message: res.message } : undefined,
          error: res.ok ? undefined : res.message,
        };
      }
      if (action === 'cancel_friendly') {
        const friendlyId = String(args.friendlyId || '');
        if (!friendlyId) return { ok: false, error: 'Specifica friendlyId.' };
        state.cancelFriendlyMatch(friendlyId);
        return { ok: true, data: { cancelledFriendlyId: friendlyId } };
      }
      if (action === 'start_season') {
        const res = state.startRegularSeasonFromOffseason();
        return {
          ok: res.ok,
          data: res.ok
            ? {
                phase: useGameStore.getState().career?.phase,
                currentDate: useGameStore.getState().career?.currentDate,
                currentRound: useGameStore.getState().career?.currentRound,
              }
            : undefined,
          error: res.ok ? undefined : res.error,
        };
      }
      if (action === 'save_career') {
        await state.saveCurrentCareer();
        const saved = useGameStore.getState().career;
        return {
          ok: true,
          data: {
            slotId: saved?.slotId ?? career.slotId,
            slotName: saved?.slotName ?? career.slotName,
            savedAt: saved?.savedAt ?? new Date().toISOString(),
          },
        };
      }
      return { ok: false, error: `Azione manage_club_and_save non valida: ${action}` };
    }

    default:
      return { ok: false, error: `Tool MCP non supportato: ${tool}` };
  }
}
