import { describe, expect, it } from 'vitest';
import { generateLeagueTeams, generateSchedule } from '../data/generator';
import { getLeagueConfig } from '../data/teams';
import { LeagueId, PlayoffSeries, StandingRow, Team } from '../types';
import { getSeriesPoints, resolveSeriesWinner } from './playoffFormats';
import { isPlayerLocalForLeague, validateRoster6Plus6 } from './ratings';
import {
  checkAndAdvancePlayoffs,
  computeLeagueStandings,
  createPlayoffQuarterfinals,
  getNextPlayoffGameTeams,
  getSeriesGameLabel,
} from './seasonEngine';

const allTeams = generateLeagueTeams();
const inLeague = (id: LeagueId) => allTeams.filter((t) => t.leagueId === id);

/** Gioca tutto il tabellone facendo passare sempre la meglio piazzata. */
function playBracket(leagueId: LeagueId) {
  const standings: StandingRow[] = computeLeagueStandings(
    inLeague(leagueId),
    generateSchedule(inLeague(leagueId)),
    leagueId
  );
  let playoffs = createPlayoffQuarterfinals(standings, leagueId);
  let champion: string | undefined;
  for (let i = 0; i < 8 && !champion; i++) {
    const played = playoffs.map((s): PlayoffSeries => ({ ...s, winnerId: s.winnerId ?? s.higherSeedId }));
    const result = checkAndAdvancePlayoffs(played, standings);
    playoffs = result.playoffs;
    champion = result.championTeamId;
  }
  return { playoffs, champion, seed: (rank: number) => standings[rank - 1].teamId };
}

const bestOf = (playoffs: PlayoffSeries[], stage: PlayoffSeries['stage']) =>
  playoffs.filter((s) => s.stage === stage).map((s) => s.bestOf);

const seriesWith = (series: PlayoffSeries, scores: [number, number][]): PlayoffSeries =>
  scores.reduce<PlayoffSeries>((s, [homeScore, awayScore]) => {
    const { homeTeamId, awayTeamId } = getNextPlayoffGameTeams(s);
    return { ...s, games: [...s.games, { homeTeamId, awayTeamId, homeScore, awayScore }] };
  }, series);

describe('Winner League israeliana e ProA tedesca', () => {
  it.each<[LeagueId, number, 'ISR' | 'GER']>([
    ['ISR_WL', 14, 'ISR'],
    ['GER_PROA', 18, 'GER'],
  ])('%s: club, calendario, referti validi e nessun doppione', (leagueId, clubs, country) => {
    const teams = inLeague(leagueId);
    expect(teams).toHaveLength(clubs);
    const schedule = generateSchedule(teams);
    expect(schedule).toHaveLength(clubs * (clubs - 1));
    expect(Math.max(...schedule.map((g) => g.round))).toBe(getLeagueConfig(leagueId).totalRounds);
    for (const t of teams) {
      expect(validateRoster6Plus6(t.roster, leagueId).valid).toBe(true);
      expect(new Set(t.roster.map((p) => p.jerseyNumber)).size).toBe(t.roster.length);
    }
    const key = (p: Team['roster'][number]) => `${p.firstName} ${p.lastName} ${p.birthDate}`;
    const own = teams.flatMap((t) => t.roster.map(key));
    expect(new Set(own).size).toBe(own.length);
    const others = allTeams.filter((t) => t.leagueId !== leagueId).flatMap((t) => t.roster.map(key));
    expect(others.filter((k) => own.includes(k))).toEqual([]);
    expect(isPlayerLocalForLeague({ nationality: country, isItalianFormation: true }, leagueId)).toBe(true);
    expect(isPlayerLocalForLeague({ nationality: 'USA', isItalianFormation: false }, leagueId)).toBe(false);
  });

  it('Israele: Play-In 7ª–10ª, quarti al meglio delle 3, poi al meglio delle 5 con campo alternato', () => {
    const { playoffs, champion, seed } = playBracket('ISR_WL');
    expect(bestOf(playoffs, 'Play-In')).toEqual([1, 1, 1]);
    expect(bestOf(playoffs, 'Quarti')).toEqual([3, 3, 3, 3]);
    expect(bestOf(playoffs, 'Semifinali')).toEqual([5, 5]);
    expect(bestOf(playoffs, 'Finale')).toEqual([5]);
    expect(champion).toBe(seed(1));
    const final = playoffs.find((s) => s.stage === 'Finale')!;
    const homes = [0, 1, 2, 3, 4].map((n) =>
      getNextPlayoffGameTeams({ ...final, games: Array(n).fill(null) }).homeTeamId
    );
    expect(homes).toEqual([seed(1), seed(2), seed(1), seed(2), seed(1)]);
  });

  it('ProA: finale andata e ritorno a somma punti, ritorno in casa della più alta', () => {
    const { playoffs, champion, seed } = playBracket('GER_PROA');
    expect(bestOf(playoffs, 'Play-In')).toEqual([]);
    expect(bestOf(playoffs, 'Quarti')).toEqual([5, 5, 5, 5]);
    expect(bestOf(playoffs, 'Semifinali')).toEqual([5, 5]);
    expect(bestOf(playoffs, 'Finale')).toEqual([2]);
    expect(champion).toBe(seed(1));

    const final = { ...playoffs.find((s) => s.stage === 'Finale')!, winnerId: undefined };
    expect(getSeriesGameLabel(final)).toBe('Playoff Finale • Andata');
    const firstLeg = seriesWith(final, [[90, 80]]);
    expect(firstLeg.games[0].homeTeamId).toBe(seed(2));
    expect(resolveSeriesWinner(firstLeg)).toBeUndefined();
    expect(getSeriesGameLabel(firstLeg)).toBe('Playoff Finale • Ritorno');
    // La più alta vince il ritorno di 5: una vittoria a testa, ma passa l'altra ai punti
    const upset = seriesWith(final, [[90, 80], [85, 80]]);
    expect(getSeriesPoints(upset)).toEqual({ higher: 165, lower: 170 });
    expect(resolveSeriesWinner(upset)).toBe(seed(2));
    expect(resolveSeriesWinner(seriesWith(final, [[90, 80], [91, 80]]))).toBe(seed(1));
    expect(resolveSeriesWinner(seriesWith(final, [[90, 80], [90, 80]]))).toBe(seed(1));
  });
});
