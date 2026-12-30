import { getTeamCash, normalizeClubFacilities } from '../../engine/facilitiesEngine';
import { computePendingCapHold } from '../../engine/freeAgencyEngine';
import { generateLocalSponsorOffers, MAX_LOCAL_SPONSORS } from '../../engine/localSponsorsEngine';
import { calculateWageBill, validateRoster6Plus6 } from '../../engine/ratings';
import { computeLeagueStandings } from '../../engine/seasonEngine';
import { DashboardTab } from '../../store/storeTypes';
import { EuropeanCupId, LeagueId } from '../../types';
import { fail, McpCommandResult, McpContext } from './mcpContext';
import { summarizePlayer } from './playerSummaries';

/** Riassunto della carriera e del club. */
export function getCareerOverview({ career, userTeam, leagueId }: McpContext): McpCommandResult {
  const standings = computeLeagueStandings(career.teams, career.schedule, leagueId);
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

/** Prima squadra e giovanili con la regolarità del referto. */
export function getRoster({ userTeam, leagueId, args }: McpContext): McpCommandResult {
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

/** Classifica di un campionato o di una coppa europea. */
export function getStandings({ career, leagueId, args }: McpContext): McpCommandResult {
  const euroCup = args.euroCup as EuropeanCupId | undefined;
  if (euroCup === 'EL' || euroCup === 'EC') {
    const comp = career.euroLeagues?.[euroCup];
    if (!comp) {
      return fail(`Competizione europea ${euroCup} non trovata.`);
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
  const rows = computeLeagueStandings(career.teams, career.schedule, targetLeague);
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

/** Cassa, ingaggi, sponsor e strutture. */
export function getFinances({ career, userTeam, leagueId }: McpContext): McpCommandResult {
  const wageBill = calculateWageBill(userTeam.roster);
  const staffBill = Object.values(userTeam.staff ?? {}).reduce(
    (sum, s) => sum + (s?.salary ?? 0),
    0
  );
  const { heldSalary, heldCash } = computePendingCapHold(
    career.pendingFreeAgentOffers
  );
  const standings = computeLeagueStandings(career.teams, career.schedule, leagueId);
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
  'transfers',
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

/** Apre una schermata del gioco. */
export function setActiveView({ state, args }: McpContext): McpCommandResult {
  const tab = args.tab as DashboardTab;
  if (!ALLOWED_TABS.includes(tab)) {
    return fail(`Tab non valida: ${String(args.tab)}`);
  }
  state.setActiveTab(tab);
  return { ok: true, data: { activeTab: tab } };
}
