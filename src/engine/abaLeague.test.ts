import { describe, expect, it } from 'vitest';
import { ABA_LEAGUE_ID, ABA_OFFICIAL_GROUPS } from '../data/abaLeague';
import { generateLeagueTeams, generateSchedule } from '../data/generator';
import { PlayoffSeries, ScheduledGame, Team } from '../types';
import { createAbaSecondStage, getAbaPools } from './abaLeagueFormat';
import {
  checkAndAdvancePlayoffs,
  computeLeagueStandings,
  createPlayoffQuarterfinals,
  getNextPlayoffGameTeams,
} from './seasonEngine';
import { getGamesDueForRound } from './seasonRoundEngine';
import { isPlayerLocalForLeague, validateRoster6Plus6 } from './ratings';

const allTeams = generateLeagueTeams();
const teams = allTeams.filter((t) => t.leagueId === ABA_LEAGUE_ID);
const strength = new Map(teams.map((t, i) => [t.id, 100 - i]));

/** Risultato fisso: vince la squadra più forte, senza simulare la partita. */
function play(game: ScheduledGame): ScheduledGame {
  const home = strength.get(game.homeTeamId)!;
  const away = strength.get(game.awayTeamId)!;
  return { ...game, played: true, homeScore: home, awayScore: away };
}

const standingsOf = (schedule: ScheduledGame[], list: Team[] = teams) =>
  computeLeagueStandings(list, schedule, ABA_LEAGUE_ID);

function playFirstStage() {
  const schedule = generateSchedule(teams).map(play);
  const games = createAbaSecondStage(standingsOf(schedule), schedule)!;
  return { schedule, games };
}

const gamesPerTeam = (games: ScheduledGame[], id: string) =>
  games.filter((g) => g.homeTeamId === id || g.awayTeamId === id);

describe('ABA League', () => {
  it('ha i 20 club ufficiali, senza doppioni nelle altre leghe', () => {
    expect(teams).toHaveLength(20);
    expect(new Set(teams.map((t) => t.id))).toEqual(
      new Set([...ABA_OFFICIAL_GROUPS.A, ...ABA_OFFICIAL_GROUPS.B])
    );
    expect(new Set(allTeams.map((t) => t.id)).size).toBe(allTeams.length);
    const key = (p: Team['roster'][number]) => `${p.firstName} ${p.lastName} ${p.birthDate}`;
    const abaPlayers = new Set(teams.flatMap((t) => t.roster.map(key)));
    const others = allTeams.filter((t) => t.leagueId !== ABA_LEAGUE_ID);
    expect(others.flatMap((t) => t.roster.map(key)).filter((k) => abaPlayers.has(k))).toEqual([]);
    for (const t of teams) expect(validateRoster6Plus6(t.roster, t.leagueId).valid).toBe(true);
  });

  it('considera locali i giocatori dei paesi ABA e non gli altri', () => {
    expect(isPlayerLocalForLeague({ nationality: 'CRO', isItalianFormation: true }, 'ADR_ABA')).toBe(true);
    expect(isPlayerLocalForLeague({ nationality: 'ITA', isItalianFormation: true }, 'ADR_ABA')).toBe(false);
    expect(isPlayerLocalForLeague({ nationality: 'USA', isItalianFormation: false }, 'ADR_ABA')).toBe(false);
  });

  it('prima fase: due gironi ufficiali da 18 giornate', () => {
    const schedule = generateSchedule(teams);
    const pools = getAbaPools(schedule);
    expect([...pools.A].sort()).toEqual([...ABA_OFFICIAL_GROUPS.A].sort());
    expect([...pools.B].sort()).toEqual([...ABA_OFFICIAL_GROUPS.B].sort());
    expect(schedule).toHaveLength(180);
    expect(Math.max(...schedule.map((g) => g.round))).toBe(18);
    expect(createAbaSecondStage(standingsOf(schedule), schedule)).toBeUndefined();
  });

  it('dalla seconda stagione i gironi si sorteggiano e restano da 10', () => {
    const pools = getAbaPools(generateSchedule(teams, undefined, false));
    expect(pools.A.size).toBe(10);
    expect(pools.B.size).toBe(10);
  });

  it('seconda fase: Top 8 da 8 partite e Play-Out da 12, con i punti dei gironi', () => {
    const { schedule, games } = playFirstStage();
    const full = [...schedule, ...games];
    const pools = getAbaPools(full);
    expect(pools.TOP8.size).toBe(8);
    expect(pools.PLAYOUT.size).toBe(12);
    for (const t of teams) {
      const mine = gamesPerTeam(games, t.id);
      expect(mine).toHaveLength(pools.TOP8.has(t.id) ? 8 : 12);
      expect(mine.filter((g) => g.homeTeamId === t.id)).toHaveLength(mine.length / 2);
      expect(new Set(mine.map((g) => g.round)).size).toBe(mine.length);
      expect(mine.every((g) => pools.A.has(g.homeTeamId) !== pools.A.has(g.awayTeamId))).toBe(true);
    }
    expect(Math.max(...games.map((g) => g.round))).toBe(30);
    expect(new Set(full.map((g) => g.id)).size).toBe(full.length);

    const before = standingsOf(schedule);
    const after = standingsOf(full);
    expect(after.slice(0, 8).every((r) => pools.TOP8.has(r.teamId))).toBe(true);
    for (const row of after) {
      expect(row.leaguePoints).toBe(before.find((r) => r.teamId === row.teamId)!.leaguePoints);
    }
    expect(createAbaSecondStage(after, full.map(play))).toBeUndefined();
  });

  it('finisce insieme ai campionati con meno giornate', () => {
    for (const userRounds of [22, 26, 30, 34, 38]) {
      let schedule = generateSchedule(teams);
      for (let round = 1; round <= userRounds; round++) {
        const due = new Set(getGamesDueForRound(schedule, round, userRounds).map((g) => g.id));
        schedule = schedule.map((g) => (due.has(g.id) ? play(g) : g));
        schedule.push(...(createAbaSecondStage(standingsOf(schedule), schedule) ?? []));
      }
      expect(schedule).toHaveLength(180 + 32 + 72);
      expect(schedule.every((g) => g.played)).toBe(true);
    }
  });

  it('Play-In, quarti al meglio delle 3 e Final Four a gara secca', () => {
    const { schedule, games } = playFirstStage();
    const standings = standingsOf([...schedule, ...games.map(play)]);
    const seed = (rank: number) => standings[rank - 1].teamId;
    let playoffs = createPlayoffQuarterfinals(standings, ABA_LEAGUE_ID);
    // Passano sempre le sfavorite: così si controllano anche gli accoppiamenti
    const win = (s: PlayoffSeries): PlayoffSeries =>
      s.winnerId ? s : { ...s, winnerId: s.lowerSeedId };
    const step = () => {
      const result = checkAndAdvancePlayoffs(playoffs.map(win), standings);
      playoffs = result.playoffs;
      return result.championTeamId;
    };
    const pairs = (stage: PlayoffSeries['stage']) =>
      playoffs.filter((s) => s.stage === stage).map((s) => [s.higherSeedId, s.lowerSeedId]);

    expect(pairs('Play-In')).toEqual([[seed(7), seed(8)], [seed(9), seed(10)]]);
    expect(getNextPlayoffGameTeams(playoffs[0]).homeTeamId).toBe(seed(7));
    step();
    expect(pairs('Play-In')[2]).toEqual([seed(7), seed(10)]);
    expect(pairs('Quarti')).toEqual([]);
    step();
    expect(pairs('Quarti')).toEqual([
      [seed(1), seed(10)],
      [seed(4), seed(5)],
      [seed(2), seed(8)],
      [seed(3), seed(6)],
    ]);
    step();
    expect(pairs('Semifinali')).toEqual([[seed(5), seed(10)], [seed(6), seed(8)]]);
    step();
    expect(pairs('Finale')).toEqual([[seed(8), seed(10)]]);
    expect(playoffs.map((s) => s.bestOf)).toEqual([1, 1, 1, 3, 3, 3, 3, 1, 1, 1]);
    expect(step()).toBe(seed(10));
  });
});
