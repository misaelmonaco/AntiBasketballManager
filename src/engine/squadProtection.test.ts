import { beforeAll, describe, expect, it } from 'vitest';
import { generateFreeAgents, generateLeagueTeams } from '../data/generator';
import { Player, Team } from '../types';
import { getLeagueLevel } from './clubIdentityEngine';
import { runCpuInSeasonMarket } from './cpuMarketEngine';
import { CpuTransferMove, runCpuTransferMarket } from './cpuTransferEngine';
import { isPlayerForeignForLeague } from './ratings';
import {
  acceptsKeyPlayerSale,
  countForeigners,
  countSeasonSales,
  findForeignReplacement,
  getForeignQuota,
  isKeyPlayer,
} from './squadProtectionEngine';

const withGames = (teams: Team[]): Team[] =>
  teams.map((t) => ({
    ...t,
    roster: t.roster.map((p) => ({ ...p, seasonStats: { ...p.seasonStats, gamesPlayed: 10 } })),
  }));

describe('Protezione della rosa dei club CPU', () => {
  const start = withGames(generateLeagueTeams());
  const agents = generateFreeAgents(140);
  const a2 = start.filter((t) => t.leagueId === 'ITA_A2');
  const moves: CpuTransferMove[] = [];
  let teams = start;

  beforeAll(() => {
    let pool = agents;
    for (let round = 5; round < 30; round++) {
      const res = runCpuTransferMarket(teams, '', round, pool);
      teams = res.teams;
      pool = [...pool.filter((p) => !res.signedIds.has(p.id)), ...res.released];
      moves.push(...res.moves);
    }
  });

  it('i big partono solo per un campionato superiore', () => {
    const keySales = moves.filter(
      (m) => m.kind !== 'loan' && isKeyPlayer(m.player, m.seller.roster)
    );
    for (const m of keySales) {
      expect(getLeagueLevel(m.buyer.leagueId)).toBeGreaterThan(getLeagueLevel(m.seller.leagueId));
    }
  });

  it('una pari categoria non basta mai, un campionato superiore solo a volte', () => {
    const stars = a2.map((t) => ({
      seller: t,
      player: [...t.roster].sort((a, b) => b.overall - a.overall)[0],
    }));
    const lba = start.find((t) => t.leagueId === 'ITA_LBA')!;
    const accepted = (buyer: Team) =>
      stars.filter((s) => acceptsKeyPlayerSale(s.player, s.seller, buyer)).length;
    expect(accepted(a2[0])).toBe(0);
    expect(accepted(lba)).toBeLessThan(stars.length * 0.75);
    const mercenary: Player = { ...stars[0].player, personality: 'Mercenario', morale: 40 };
    const ids = Array.from({ length: 200 }, (_, i) => ({ ...mercenary, id: `p${i}` }));
    const share = ids.filter((p) => acceptsKeyPlayerSale(p, stars[0].seller, lba)).length / 200;
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.8);
  });

  it('chi cede uno straniero e scende sotto quota firma subito il sostituto', () => {
    const buyouts = moves.filter((m) => m.kind === 'buyout');
    expect(buyouts.length).toBeGreaterThan(0);
    for (const m of buyouts) {
      const { seller, player } = m;
      const short =
        isPlayerForeignForLeague(player, seller.leagueId) &&
        countForeigners(seller, seller.roster) <= getForeignQuota(seller);
      expect(Boolean(m.replacement)).toBe(short);
      if (m.replacement) {
        expect(isPlayerForeignForLeague(m.replacement, seller.leagueId)).toBe(true);
      }
    }
  });

  it('nessun club cede più di uno straniero o di un big a stagione', () => {
    const foreignSales = new Map<string, number>();
    for (const m of moves.filter((x) => x.kind === 'buyout')) {
      if (!isPlayerForeignForLeague(m.player, m.seller.leagueId)) continue;
      foreignSales.set(m.seller.id, (foreignSales.get(m.seller.id) ?? 0) + 1);
    }
    expect(Math.max(0, ...foreignSales.values())).toBeLessThanOrEqual(1);
    expect(countSeasonSales(start).size).toBe(0);
  });

  it('senza svincolati adatti non c’è sostituto', () => {
    const seller = a2[0];
    const leaving = seller.roster.find((p) => isPlayerForeignForLeague(p, 'ITA_A2'))!;
    expect(findForeignReplacement(seller, leaving, [])).toBeNull();
  });

  it('una squadra di A2 rimasta senza stranieri ne riprende due in poche giornate', () => {
    const stripped = start.map((t) =>
      t.id === a2[0].id
        ? {
            ...t,
            budget: t.budget + 500000,
            roster: t.roster.filter((p) => !isPlayerForeignForLeague(p, 'ITA_A2')),
          }
        : t
    );
    let current = stripped;
    let pool = agents;
    for (let round = 5; round < 25; round++) {
      const res = runCpuInSeasonMarket(current, pool, '', round);
      current = res.teams;
      pool = res.freeAgents;
    }
    const club = current.find((t) => t.id === a2[0].id)!;
    expect(countForeigners(club, club.roster)).toBe(getForeignQuota(club));
  });
});
