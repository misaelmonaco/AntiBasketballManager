import { describe, expect, it } from 'vitest';
import { generateFreeAgents, generateYouthIntakePlayers } from '../data/generator';
import { Player } from '../types';
import { getClubLadder, getClubMaxOverall } from './clubIdentityEngine';
import { trimFreeAgentPool } from './freeAgentPoolEngine';
import { calculateOverall } from './ratings';

const batch = (times: number): Player[] =>
  Array.from({ length: times }, () => generateFreeAgents(140)).flat();

describe('Varietà di svincolati, giovani e livelli', () => {
  it('gli svincolati comprendono veterani, scommesse, fisici fragili e qualche talento raro', () => {
    const agents = batch(5);
    const share = (test: (p: Player) => boolean) => agents.filter(test).length / agents.length;
    expect(share((p) => p.age >= 32)).toBeGreaterThan(0.1);
    expect(share((p) => p.age <= 23 && (p.potential ?? 0) >= p.overall + 8)).toBeGreaterThan(0.03);
    expect(share((p) => p.injuryProneness >= 78)).toBeGreaterThan(0.03);
    const gems = share((p) => p.age <= 20 && (p.potential ?? 0) >= 84);
    expect(gems).toBeGreaterThan(0);
    expect(gems).toBeLessThan(0.08);
  });

  it('la metà italiana del mercato resta invariata e OVR e attributi restano coerenti', () => {
    const agents = generateFreeAgents(140);
    expect(agents.filter((p) => p.isItalianFormation)).toHaveLength(70);
    for (const p of agents) {
      expect(p.overall).toBe(calculateOverall(p.attributes, p.primaryPosition));
      expect(p.potential ?? p.overall).toBeGreaterThanOrEqual(p.overall);
    }
  });

  it('i giovani non hanno tutti lo stesso margine di crescita', () => {
    const youth = Array.from({ length: 150 }, () =>
      generateYouthIntakePlayers(60, 2, 2027, 2, 'ITA_A2')
    ).flat();
    const gaps = youth.map((p) => (p.potential ?? 0) - p.overall);
    expect(gaps.filter((g) => g <= 10).length).toBeGreaterThan(60);
    expect(gaps.filter((g) => g >= 18).length).toBeGreaterThan(5);
    expect(gaps.filter((g) => g >= 18).length).toBeLessThan(110);
  });

  it('lo sfoltimento degli svincolati conserva tutte le fasce e chi è protetto', () => {
    const pool = batch(8);
    const old = pool.reduce((a, b) => (b.age > a.age ? b : a));
    const kept = trimFreeAgentPool(pool, new Set([old.id]));
    expect(kept.length).toBeLessThanOrEqual(451);
    expect(kept.some((p) => p.id === old.id)).toBe(true);
    expect(kept.filter((p) => p.overall <= 57).length).toBeGreaterThan(80);
    expect(new Set(kept.map((p) => p.id)).size).toBe(kept.length);
  });

  it('il livello atteso rispetta categoria e prestigio', () => {
    const b2 = getClubLadder({ leagueId: 'ITA_B2_A', prestige: 47 });
    const lba = getClubLadder({ leagueId: 'ITA_LBA', prestige: 80 });
    expect(b2[0]).toBeLessThan(lba[9]);
    expect(b2[0] - b2[9]).toBeGreaterThan(7);
    expect(getClubMaxOverall({ leagueId: 'ITA_LBA', prestige: 92 })).toBeGreaterThan(
      getClubMaxOverall({ leagueId: 'ITA_LBA', prestige: 73 })
    );
  });
});
