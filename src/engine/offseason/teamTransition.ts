import { shouldPlayerRetire } from '../../data/generator';
import { getLeagueConfig } from '../../data/teams';
import { Team } from '../../types';
import { updateClubHistoryAtSeasonEnd } from '../clubHistoryEngine';
import { rescaleTicketPriceForLeague } from '../facilitiesEngine';
import { autoBalanceRotationMinutes, autoFixRosterLineup } from '../ratings';
import { settleSeniorContracts } from './contractExpiries';
import { LoanReturns } from './loanReturns';
import { SeasonContext, SeasonDepartures } from './seasonContext';
import { SeasonResults } from './seasonResults';
import { closeUserLedger, computeTeamFinances } from './teamFinances';
import { createTeamSeason } from './teamSeason';
import { createYouthIntake, settleYouthContracts } from './youthTransition';

/** Porta un club nella stagione nuova: categoria, conti, contratti, vivaio e nuova leva. */
export function transitionTeam(
  ctx: SeasonContext,
  results: SeasonResults,
  loanReturns: LoanReturns,
  departures: SeasonDepartures,
  team: Team
): Team {
  const season = createTeamSeason(ctx, results, team);
  const { isUser, nextLeagueId, nextLbaFormat, nextPrestige } = season;
  const finances = computeTeamFinances(season);
  if (isUser) departures.userPaidClausesCash = finances.clausesBonusOut;

  // Prima i ritiri, così il ricambio estivo dei club CPU ne tiene conto
  const retiringIds = new Set(
    team.roster.filter((p) => !p.loanedFromTeamId && shouldPlayerRetire(p)).map((p) => p.id)
  );
  const returningLoans = loanReturns.roster.get(team.id) ?? [];
  const keptPlayers = settleSeniorContracts(season, departures, retiringIds, returningLoans);
  const roster = autoBalanceRotationMinutes(
    autoFixRosterLineup([...keptPlayers, ...returningLoans], nextLeagueId, nextLbaFormat ?? '6+6')
  );
  const keptYouth = settleYouthContracts(season, departures);
  const youthIntake = createYouthIntake(season);

  const { userStandingsRow } = results;
  const teamWithHistory =
    isUser && userStandingsRow
      ? updateClubHistoryAtSeasonEnd(
          team,
          userStandingsRow.wins,
          userStandingsRow.losses,
          ctx.finishedSeasonLabel,
          getLeagueConfig(ctx.userLeagueId).name
        )
      : team;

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
    budget: finances.budget,
    cash: finances.cash,
    localSponsors: [],
    lineupStats: [],
    financialLedger: isUser ? closeUserLedger(season, finances) : team.financialLedger,
    roster,
    youthRoster: [...keptYouth, ...(loanReturns.youth.get(team.id) ?? []), ...youthIntake],
    marketTargetId: undefined,
    chemistry: Math.round(70 + (team.chemistry - 70) * 0.4),
  };
}
