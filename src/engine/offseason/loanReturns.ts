import { getLeagueConfig } from '../../data/teams';
import { Player } from '../../types';
import { resetPlayerForNewSeason } from './playerSeasonReset';
import { SeasonContext } from './seasonContext';

export interface LoanReturns {
  roster: Map<string, Player[]>;
  youth: Map<string, Player[]>;
}

/** Fa rientrare al club proprietario tutti i giocatori in prestito. */
export function collectLoanReturns({ career, finishedSeasonLabel }: SeasonContext): LoanReturns {
  const returns: LoanReturns = { roster: new Map(), youth: new Map() };
  const add = (byTeam: Map<string, Player[]>, ownerId: string, player: Player) =>
    byTeam.set(ownerId, [...(byTeam.get(ownerId) ?? []), player]);

  for (const team of career.teams) {
    const teamLeagueName = getLeagueConfig(team.leagueId).name;
    for (const p of team.roster) {
      if (!p.loanedFromTeamId) continue;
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
      const joinsYouth = returnToYouth && progressed.age <= 19 && progressed.overall < 64;
      const restored: Player = {
        ...progressed,
        salary: p.loanOriginalSalary ?? p.salary,
        loanedFromTeamId: undefined,
        loanedFromTeamName: undefined,
        loanOriginalSalary: undefined,
        loanBuyoutOption: undefined,
        loanReturnToYouth: undefined,
        rotationLocked: undefined,
        rosterSlot: joinsYouth ? 'reserve' : 'bench',
      };
      add(joinsYouth ? returns.youth : returns.roster, p.loanedFromTeamId, restored);
    }
  }
  return returns;
}
