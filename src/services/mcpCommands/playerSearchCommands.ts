import { isPlayerLocalForLeague } from '../../engine/ratings';
import { LeagueId, Player, Position, Team } from '../../types';
import { fail, McpCommandResult, McpContext, readLimit } from './mcpContext';
import { findPlayerAnywhere, summarizePlayer } from './playerSummaries';

/** Cerca tra gli svincolati. */
export function searchFreeAgents({ career, leagueId, args }: McpContext): McpCommandResult {
  const pos = args.position as Position | undefined;
  const minOvr = typeof args.minOverall === 'number' ? args.minOverall : 0;
  const maxAge = typeof args.maxAge === 'number' ? args.maxAge : 99;
  const maxSalary = typeof args.maxSalary === 'number' ? args.maxSalary : Infinity;
  const onlyLocal = Boolean(args.onlyLocal);
  const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
  const limit = readLimit(args.limit, 15, 30);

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

/** Cerca tra i giocatori sotto contratto. */
export function searchPlayers({ career, userTeam, leagueId, args }: McpContext): McpCommandResult {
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
  const limit = readLimit(args.limit, 15, 30);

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

/** Scheda completa di un giocatore. */
export function getPlayerDetails({ career, userTeam, leagueId, args }: McpContext): McpCommandResult {
  const playerId = String(args.playerId || '');
  if (!playerId) return fail('playerId obbligatorio.');
  const found = findPlayerAnywhere(career, playerId);
  if (!found) return fail(`Giocatore ${playerId} non trovato.`);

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
