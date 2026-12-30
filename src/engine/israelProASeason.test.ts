import { describe, expect, it } from 'vitest';
import { LeagueId } from '../types';
import { advanceDays, career, skipToRound, start, useFrozenGame } from './behaviourTestKit';
import { computeLeagueStandings } from './seasonEngine';
import { advanceCareerToNextSeason } from './seasonTransition';

useFrozenGame();

/** Dalle ultime giornate al titolo, poi il cambio stagione. */
async function playSeason(leagueId: LeagueId, clubs: number, series: number[]) {
  await start(leagueId, 31);
  skipToRound(undefined, true);
  advanceDays(150);
  const end = career();
  expect(end.phase).toBe('finished');
  const count = (stage: string) => end.playoffs.filter((s) => s.stage === stage).length;
  expect(['Play-In', 'Quarti', 'Semifinali', 'Finale'].map(count)).toEqual(series);
  const top10 = computeLeagueStandings(end.teams, end.schedule, leagueId).slice(0, 10);
  expect(top10.map((r) => r.teamId)).toContain(end.championTeamId);

  const own = end.teams.find((t) => t.id === end.userTeamId)!;
  const { nextCareer } = advanceCareerToNextSeason(end, {
    userRetainPlayerIds: new Set(own.roster.map((p) => p.id)),
  });
  expect(nextCareer.teams.filter((t) => t.leagueId === leagueId)).toHaveLength(clubs);
  expect(nextCareer.schedule.filter((g) => g.leagueId === leagueId)).toHaveLength(clubs * (clubs - 1));
}

describe('Stagione completa nelle nuove leghe', () => {
  it('Winner League israeliana', () => playSeason('ISR_WL', 14, [3, 4, 2, 1]), 90000);
  it('ProA tedesca', () => playSeason('GER_PROA', 18, [0, 4, 2, 1]), 90000);
});
