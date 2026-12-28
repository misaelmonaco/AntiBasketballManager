import {
  BoardObjective,
  CompetitionScoutingAssignment,
  InboxMessage,
  Player,
  ScheduledGame,
  ScoutAttributeSearchAssignment,
  ScoutingAssignment,
  Team,
} from '../types';
import { maybeGenerateSeasonalDilemma } from '../engine/dilemmaEventsEngine';
import {
  computeArenaMatchdayEconomics,
  getHomeGameCashCredit,
  getTeamCash,
  normalizeClubFacilities,
} from '../engine/facilitiesEngine';
import {
  createCompetitionScoutingReportMessage,
  createScoutingCompletedMessage,
} from '../engine/messagesEngine';
import {
  advanceCompetitionScoutingAssignments,
  advanceScoutAttributeSearches,
  SCOUT_ATTR_LABELS,
} from '../engine/scoutingEngine';
import { appendTeamLedgerEntry } from '../engine/financialLedgerEngine';
import { computeStandings } from '../engine/seasonEngine';

export interface DailyScoutingStepResult {
  remainingScouting: ScoutingAssignment[];
  nextCompetitionScouting: CompetitionScoutingAssignment[];
  nextAttributeSearches: ScoutAttributeSearchAssignment[];
  nextScouted: string[];
  individualUnlockedIds: string[];
  compUnlockedIds: string[];
  completedAttributeReports: ScoutAttributeSearchAssignment[];
}

export function stepScoutingAssignments(params: {
  activeScouting: ScoutingAssignment[];
  competitionScouting: CompetitionScoutingAssignment[];
  scoutAttributeSearches?: ScoutAttributeSearchAssignment[];
  scoutedPlayerIds: string[];
  teams: Team[];
  freeAgents: Player[];
  userTeamId: string;
  days: number;
  clearAllIndividual?: boolean;
}): DailyScoutingStepResult {
  const {
    activeScouting,
    competitionScouting,
    scoutAttributeSearches = [],
    scoutedPlayerIds,
    teams,
    freeAgents,
    userTeamId,
    days,
    clearAllIndividual = false,
  } = params;

  const remainingScouting: ScoutingAssignment[] = [];
  const individualUnlockedIds: string[] = [];

  if (clearAllIndividual) {
    for (const item of activeScouting) {
      individualUnlockedIds.push(item.playerId);
    }
  } else {
    for (const item of activeScouting) {
      const rem = item.daysRemaining - days;
      if (rem <= 0) {
        individualUnlockedIds.push(item.playerId);
      } else {
        remainingScouting.push({ ...item, daysRemaining: rem });
      }
    }
  }

  const userTeam = teams.find((t) => t.id === userTeamId);
  const scoutRating =
    userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;

  const compRes = advanceCompetitionScoutingAssignments({
    assignments: competitionScouting,
    days,
    teams,
    freeAgents,
    userTeamId,
    scoutedIds: [...scoutedPlayerIds, ...individualUnlockedIds],
    scoutRating,
  });

  const attrRes = advanceScoutAttributeSearches({
    searches: scoutAttributeSearches,
    days,
    teams,
    freeAgents,
    userTeamId,
    userLeagueId: userTeam?.leagueId,
    scoutRating,
  });

  const nextScouted = Array.from(
    new Set([
      ...scoutedPlayerIds,
      ...individualUnlockedIds,
      ...compRes.newlyScoutedIds,
    ])
  );

  return {
    remainingScouting,
    nextCompetitionScouting: compRes.assignments,
    nextAttributeSearches: attrRes.searches,
    nextScouted,
    individualUnlockedIds,
    compUnlockedIds: compRes.newlyScoutedIds,
    completedAttributeReports: attrRes.completedReports,
  };
}

export function buildScoutingInboxMessages(params: {
  individualUnlockedIds: string[];
  compUnlockedIds: string[];
  completedAttributeReports?: ScoutAttributeSearchAssignment[];
  teams: Team[];
  freeAgents: Player[];
  date: string;
  round: number;
}): InboxMessage[] {
  const {
    individualUnlockedIds,
    compUnlockedIds,
    completedAttributeReports = [],
    teams,
    freeAgents,
    date,
    round,
  } = params;
  if (
    individualUnlockedIds.length === 0 &&
    compUnlockedIds.length === 0 &&
    completedAttributeReports.length === 0
  ) {
    return [];
  }

  const allKnownPlayers = [...freeAgents, ...teams.flatMap((t) => t.roster)];
  const out: InboxMessage[] = [];

  for (const report of completedAttributeReports) {
    const criteriaLabel = report.criteria
      .map((c) => `${SCOUT_ATTR_LABELS[c.attribute]} ≥${c.minValue}`)
      .join(', ');
    const lines =
      report.results.length > 0
        ? report.results
            .map(
              (r, i) =>
                `${i + 1}. ${r.playerName} (${r.position}, ${r.age}a, ${r.teamName}) — Affinità ${r.matchScore}% • OVR ${r.estimatedOvr}`
            )
            .join('\n')
        : 'Nessun profilo trovato che soddisfi tutti i vincoli impostati.';
    out.push({
      id: `msg_attr_scout_${report.id}`,
      category: 'mercato',
      senderName: 'Osservatore Capo',
      senderRole: 'Report Ricerca Mirata',
      subject: `Report Osservatore (${report.results.length} profili): ${criteriaLabel}`,
      body: `Ricerca completata per ${
        report.position === 'ALL' ? 'tutti i ruoli' : report.position
      } (${criteriaLabel}).\n\n${lines}\n\nConsulta i dettagli completi nella scheda Mercato → Rete Scouting.`,
      date,
      round,
      read: false,
      urgent: false,
    });
  }

  for (const uid of individualUnlockedIds) {
    const scoutedP = allKnownPlayers.find((p) => p.id === uid);
    if (scoutedP) {
      out.push(
        createScoutingCompletedMessage({
          player: scoutedP,
          date,
          round,
        })
      );
    }
  }

  if (compUnlockedIds.length > 0) {
    const compPlayers = compUnlockedIds
      .map((uid) => allKnownPlayers.find((p) => p.id === uid))
      .filter((p): p is Player => Boolean(p));
    if (compPlayers.length > 0) {
      out.push(
        createCompetitionScoutingReportMessage({
          players: compPlayers,
          date,
          round,
        })
      );
    }
  }

  return out;
}

export function maybeCreateMatchdayDilemma(params: {
  teams: Team[];
  schedule: ScheduledGame[];
  userTeam: Team;
  round: number;
  lastDilemmaRound: number;
  date: string;
  boardConfidence: number;
  boardObjective?: BoardObjective;
  existingMessages: InboxMessage[];
}): { dilemmaMessage: InboxMessage | null; nextLastDilemmaRound: number } {
  const {
    teams,
    schedule,
    userTeam,
    round,
    lastDilemmaRound,
    date,
    boardConfidence,
    boardObjective,
    existingMessages,
  } = params;

  const leagueId = userTeam.leagueId ?? 'ITA_LBA';
  const leagueTeams = teams.filter(
    (t) => (t.leagueId ?? 'ITA_LBA') === leagueId
  );
  const leagueStandings = computeStandings(leagueTeams, schedule);
  const dilemmaMessage = maybeGenerateSeasonalDilemma({
    userTeam,
    standings: leagueStandings,
    round,
    lastDilemmaRound,
    date,
    boardConfidence,
    boardObjective: boardObjective ?? 'Qualificazione Playoff',
    existingMessages,
  });

  return {
    dilemmaMessage,
    nextLastDilemmaRound: dilemmaMessage ? round : lastDilemmaRound,
  };
}

/**
 * Registra gli incassi reali da botteghino e hospitality/store per le gare casalinghe dell'utente,
 * destinando alla Cassa la quota di utile netto definita in `getHomeGameCashCredit`.
 */
export function creditUserHomeMatchdayRevenue(params: {
  teams: Team[];
  schedule: ScheduledGame[];
  userTeamId: string;
  date?: string;
  seasonYear?: number;
}): Team[] {
  const { teams, schedule, userTeamId, date, seasonYear = 2026 } = params;
  const userTeam = teams.find((t) => t.id === userTeamId);
  if (!userTeam) return teams;

  const leagueId = userTeam.leagueId ?? 'ITA_LBA';
  const leagueStandings = computeStandings(
    teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === leagueId),
    schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueId)
  );
  const econ = computeArenaMatchdayEconomics({
    team: userTeam,
    standings: leagueStandings,
  });

  const cashInjection = getHomeGameCashCredit(econ);

  return teams.map((t) => {
    if (t.id !== userTeamId) return t;
    const curFac = normalizeClubFacilities(
      t.facilities,
      t.leagueId,
      t.prestige
    );
    const nextCash = getTeamCash(t) + cashInjection;
    return {
      ...t,
      cash: nextCash,
      financialLedger:
        cashInjection > 0
          ? appendTeamLedgerEntry(
              t,
              {
                date: date ?? `${seasonYear}-10-01`,
                seasonYear,
                category: 'matchday',
                label: `Incasso casalingo ${t.arena}`,
                amount: cashInjection,
              },
              nextCash
            )
          : t.financialLedger,
      facilities: {
        ...curFac,
        matchdayRevenueEarned:
          curFac.matchdayRevenueEarned + econ.gateRevenuePerGame,
        hospitalityRevenueEarned:
          curFac.hospitalityRevenueEarned + econ.hospitalityRevenuePerGame,
      },
    };
  });
}

