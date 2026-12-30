import { describe, expect, it } from 'vitest';
import { getAbaPools } from './abaLeagueFormat';
import { advanceDays, career, skipToRound, start, useFrozenGame } from './behaviourTestKit';
import { computeLeagueStandings } from './seasonEngine';
import { advanceCareerToNextSeason } from './seasonTransition';

useFrozenGame();

const abaGames = () => career().schedule.filter((g) => g.leagueId === 'ADR_ABA');

/** Dall'ultima giornata dei gironi al titolo, poi il cambio stagione. */
async function playSeason(seed: number, userWins: boolean) {
  await start('ADR_ABA', seed);
  skipToRound(undefined, userWins);
  expect(career().currentRound).toBe(18);
  for (let i = 0; i < 20 && getAbaPools(abaGames()).TOP8.size === 0; i++) advanceDays(1);
  const pools = getAbaPools(abaGames());
  expect([pools.TOP8.size, pools.PLAYOUT.size]).toEqual([8, 12]);
  expect(career().phase).toBe('regular');
  expect(pools.TOP8.has(career().userTeamId)).toBe(userWins);
  expect(career().news.some((n) => n.title.includes('Top 8 e Play-Out'))).toBe(true);

  advanceDays(230);
  const end = career();
  expect(end.phase).toBe('finished');
  expect(abaGames().every((g) => g.played)).toBe(true);
  expect(abaGames()).toHaveLength(180 + 32 + 72);
  const count = (stage: string) => end.playoffs.filter((s) => s.stage === stage).length;
  expect(['Play-In', 'Quarti', 'Semifinali', 'Finale'].map(count)).toEqual([3, 4, 2, 1]);
  const top10 = computeLeagueStandings(end.teams, end.schedule, 'ADR_ABA').slice(0, 10);
  expect(top10.map((r) => r.teamId)).toContain(end.championTeamId);

  const own = end.teams.find((t) => t.id === end.userTeamId)!;
  const { nextCareer } = advanceCareerToNextSeason(end, {
    userRetainPlayerIds: new Set(own.roster.map((p) => p.id)),
  });
  const next = getAbaPools(nextCareer.schedule);
  expect([next.A.size, next.B.size, next.TOP8.size]).toEqual([10, 10, 0]);
}

describe('Stagione completa in ABA League', () => {
  it('da squadra in Top 8', () => playSeason(31, true), 90000);
});
