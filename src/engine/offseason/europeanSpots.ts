import { Team } from '../../types';
import { reassignItalianEuroCupSpots } from '../competitionsEngine';
import { SeasonContext } from './seasonContext';
import { SeasonResults } from './seasonResults';

/** Ultima di EuroLega che lascia il posto a chi ha vinto l'EuroCup, se non è già in EuroLega. */
export function findReplacedEuroLeagueClub({ euro }: SeasonResults) {
  const winnerId = euro.EC.championTeamId;
  if (!winnerId || euro.EL.standings.some((r) => r.teamId === winnerId)) return undefined;
  return euro.EL.standings.at(-1);
}

/** Assegna le coppe europee: promozione dall'EuroCup e posti italiani dal piazzamento in LBA. */
export function assignEuropeanSpots(
  { career }: SeasonContext,
  results: SeasonResults,
  teams: Team[]
): Team[] {
  const replaced = findReplacedEuroLeagueClub(results);
  const afterPromotion = replaced
    ? teams.map((t) => {
        if (t.id === results.euro.EC.championTeamId) return { ...t, euroCup: 'EL' as const };
        if (t.id === replaced.teamId) return { ...t, euroCup: 'EC' as const };
        return t;
      })
    : teams;

  // Piazzamento finale LBA, campione in testa
  const rankOf = (id: string) =>
    id === career.championTeamId ? 0 : results.finalRankByTeam.get(id)?.rank ?? 99;
  const lbaFinalOrder = career.teams
    .filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA')
    .map((t) => t.id)
    .sort((a, b) => rankOf(a) - rankOf(b));
  return reassignItalianEuroCupSpots(afterPromotion, lbaFinalOrder);
}
