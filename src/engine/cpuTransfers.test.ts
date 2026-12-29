import { beforeAll, describe, expect, it } from 'vitest';
import { generateFreeAgents, generateLeagueTeams } from '../data/generator';
import { Player, Team } from '../types';
import { getPlayerMobility, getSummerTurnoverTarget } from './clubIdentityEngine';
import { runCpuInSeasonMarket } from './cpuMarketEngine';
import { runCpuTransferMarket } from './cpuTransferEngine';
import { getTeamCash } from './facilitiesEngine';
import { generateMarketRumors } from './marketRumorsEngine';
import { isPlayerForeignForLeague, isPlayerLocalForLeague } from './ratings';

const played = (teams: Team[]): Team[] =>
  teams.map((t) => ({
    ...t,
    roster: t.roster.map((p) => ({
      ...p,
      seasonStats: { ...p.seasonStats, gamesPlayed: 10, minutes: (p.targetMinutes ?? 0) * 10 },
    })),
  }));

describe('Mercato tra club CPU e voci', () => {
  let start: Team[];
  let user: Team;
  let after: Team[];
  let kinds: Set<string>;

  beforeAll(() => {
    start = played(generateLeagueTeams());
    user = start.find((t) => t.leagueId === 'ITA_LBA')!;
    after = start;
    kinds = new Set();
    for (let round = 10; round < 22; round++) {
      const res = runCpuTransferMarket(after, user.id, round);
      after = res.teams;
      res.moves.forEach((m) => kinds.add(m.kind));
    }
  });

  it('muove giocatori con acquisti e prestiti senza duplicarli né toccare la squadra utente', () => {
    expect(kinds.has('buyout')).toBe(true);
    expect(kinds.has('loan')).toBe(true);
    const ids = after.flatMap((t) => t.roster.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(after.find((t) => t.id === user.id)).toBe(user);
  });

  it('sposta il denaro delle clausole da un club all’altro, senza crearne', () => {
    const total = (teams: Team[]) => teams.reduce((s, t) => s + getTeamCash(t), 0);
    expect(total(after)).toBe(total(start));
    expect(after.every((t) => getTeamCash(t) >= 0)).toBe(true);
  });

  it('non porta stranieri in Serie B2', () => {
    const b2 = after.filter((t) => t.leagueId?.startsWith('ITA_B2_'));
    expect(b2.length).toBeGreaterThan(0);
    expect(
      b2.some((t) => t.roster.some((p) => isPlayerForeignForLeague(p, t.leagueId)))
    ).toBe(false);
  });

  it('chi viene svincolato per fare posto finisce tra i Free Agent', () => {
    const agents = generateFreeAgents(40);
    let teams = start;
    let pool = agents;
    for (let round = 10; round < 16; round++) {
      const res = runCpuInSeasonMarket(teams, pool, user.id, round);
      teams = res.teams;
      pool = res.freeAgents;
    }
    const present = new Set([...teams.flatMap((t) => t.roster), ...pool].map((p) => p.id));
    const everyone = [...start.flatMap((t) => t.roster), ...agents];
    expect(everyone.filter((p) => !present.has(p.id))).toHaveLength(0);
  });

  it('gli stranieri cambiano squadra più facilmente dei locali, le bandiere quasi mai', () => {
    const roster = start.filter((t) => t.leagueId === 'ITA_LBA').flatMap((t) => t.roster);
    const neutral = (p: Player): Player => ({
      ...p,
      personality: 'Professionista',
      shortTermGoal: undefined,
      morale: 70,
    });
    const foreign = neutral(roster.find((p) => !isPlayerLocalForLeague(p, 'ITA_LBA'))!);
    const local = neutral(roster.find((p) => isPlayerLocalForLeague(p, 'ITA_LBA'))!);
    const loyal: Player = { ...local, personality: 'Fedele alla maglia' };
    const mobility = [foreign, local, loyal].map((p) => getPlayerMobility(p, 'ITA_LBA'));
    expect(mobility[0]).toBeGreaterThan(mobility[1]);
    expect(mobility[1]).toBeGreaterThan(mobility[2]);
    for (const t of start) {
      const target = getSummerTurnoverTarget(t, false);
      expect(target).toBeGreaterThanOrEqual(3);
      expect(target).toBeLessThanOrEqual(7);
    }
  });

  it('le voci sono di più tipi, con al massimo due giocatori per club', () => {
    const rumors = generateMarketRumors({
      teams: after,
      userTeam: user,
      seasonYear: 2026,
      currentRound: 21,
    });
    expect(new Set(rumors.map((r) => r.type)).size).toBeGreaterThanOrEqual(3);
    const perClub = new Map<string, number>();
    rumors.forEach((r) => perClub.set(r.team.id, (perClub.get(r.team.id) ?? 0) + 1));
    expect(Math.max(...perClub.values())).toBeLessThanOrEqual(2);
  });

  it('un interesse annunciato compare tra le voci solo in stagione regolare', () => {
    const base = { teams: after, userTeam: user, seasonYear: 2026, currentRound: 21 };
    expect(generateMarketRumors(base).some((r) => r.type === 'linked')).toBe(true);
    expect(
      generateMarketRumors({ ...base, phase: 'playoffs' }).some((r) => r.type === 'linked')
    ).toBe(false);
  });
});
