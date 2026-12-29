import { LEAGUES } from '../../data/teams';
import { StandingRow } from '../../types';
import { finalizeEuroCompetitionsIfNeeded } from '../competitionsEngine';
import { finalizeUnfinishedNationalCups, getNationalCupPrizeCash } from '../nationalCupEngine';
import { computeLeagueStandings, computeStandings } from '../seasonEngine';
import { SeasonContext } from './seasonContext';

export interface SeasonResults {
  finalRankByTeam: Map<string, { rank: number; total: number }>;
  /** Piazzamento che il prestigio faceva prevedere */
  expectedRankByTeam: Map<string, number>;
  leagueChampionIds: Set<string>;
  prizeCashByTeam: Map<string, number>;
  budgetPctByTeam: Map<string, number>;
  nationalCups: ReturnType<typeof finalizeUnfinishedNationalCups>['nationalCups'];
  euro: ReturnType<typeof finalizeEuroCompetitionsIfNeeded>;
  userStandingsRow?: StandingRow;
  userWonLeague: boolean;
}

/** Classifiche finali, coppe concluse e premi: campionati, Coppe Nazionali, EuroLega ed EuroCup. */
export function computeSeasonResults({ career, userLeagueId }: SeasonContext): SeasonResults {
  const prizeCashByTeam = new Map<string, number>();
  const budgetPctByTeam = new Map<string, number>();
  const addPrize = (teamId: string | undefined, cashDelta: number, budgetPctDelta = 0) => {
    if (!teamId) return;
    prizeCashByTeam.set(teamId, (prizeCashByTeam.get(teamId) ?? 0) + cashDelta);
    if (budgetPctDelta !== 0) {
      budgetPctByTeam.set(teamId, (budgetPctByTeam.get(teamId) ?? 0) + budgetPctDelta);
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
  const { nationalCups } = finalizeUnfinishedNationalCups({
    nationalCups: career.nationalCups,
    teams: career.teams,
    schedule: career.schedule,
    seasonYear: career.seasonYear,
  });
  for (const cup of Object.values(nationalCups)) {
    if (cup?.winnerId) {
      addPrize(cup.winnerId, getNationalCupPrizeCash(cup.id), 0.02);
    }
  }
  const euro = finalizeEuroCompetitionsIfNeeded(
    career.euroLeagues,
    career.teams,
    career.seasonYear
  );
  for (const row of euro.EL.standings) {
    addPrize(row.teamId, 600_000, 0.02);
  }
  if (euro.EL.championTeamId) {
    addPrize(euro.EL.championTeamId, 1_000_000, 0.05);
  }
  for (const row of euro.EC.standings) {
    addPrize(row.teamId, 200_000, 0.01);
  }
  if (euro.EC.championTeamId) {
    addPrize(euro.EC.championTeamId, 450_000, 0.04);
  }

  return {
    finalRankByTeam,
    expectedRankByTeam,
    leagueChampionIds,
    prizeCashByTeam,
    budgetPctByTeam,
    nationalCups,
    euro,
    userStandingsRow: computeLeagueStandings(career.teams, career.schedule, userLeagueId).find(
      (r) => r.teamId === career.userTeamId
    ),
    userWonLeague: career.championTeamId === career.userTeamId,
  };
}
