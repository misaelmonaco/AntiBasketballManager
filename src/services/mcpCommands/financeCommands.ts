import { getTeamCash } from '../../engine/facilitiesEngine';
import { generateLocalSponsorOffers } from '../../engine/localSponsorsEngine';
import { computeLeagueStandings } from '../../engine/seasonEngine';
import { useGameStore } from '../../store/gameStore';
import { FacilityUpgradeKey } from '../../types';
import { fail, McpCommandResult, McpContext } from './mcpContext';

/** Budget, sponsor locali, strutture e richieste alla dirigenza. */
export function manageFinances({ args }: McpContext): McpCommandResult {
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
      const st = computeLeagueStandings(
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
        return fail('Indice partner locale non valido o nessuna offerta disponibile.');
      }
      const signRes = curState.signLocalSponsor(picked);
      if (!signRes.ok) return fail(signRes.message);
      actionsApplied.push(signRes.message);
    }
  }
  if (args.upgradeFacility) {
    const upgRes = useGameStore
      .getState()
      .upgradeFacility(args.upgradeFacility as FacilityUpgradeKey);
    if (!upgRes.ok) return fail(upgRes.message);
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
