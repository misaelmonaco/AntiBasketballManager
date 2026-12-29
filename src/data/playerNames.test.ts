import { beforeEach, describe, expect, it } from 'vitest';
import { store, start, career, useFrozenGame } from '../engine/behaviourTestKit';
import { advanceCareerToNextSeason } from '../engine/seasonTransition';
import { ALL_NATIONALITIES, Player } from '../types';
import { NAME_POOLS, pickPlayerName, registerUsedPlayerNames, resetUsedPlayerNames } from './playerNames';

const countBy = (values: string[]) => {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts;
};
const most = (values: string[]) => Math.max(...countBy(values).values());
const fullName = (p: Pick<Player, 'firstName' | 'lastName'>) => `${p.firstName} ${p.lastName}`;

describe('nomi dei giocatori inventati', () => {
  useFrozenGame();
  beforeEach(resetUsedPlayerNames);

  it('ogni nazionalità ha un elenco ampio e senza refusi', () => {
    for (const nat of ALL_NATIONALITIES) {
      const { first, last } = NAME_POOLS[nat];
      expect(first.length, `nomi ${nat}`).toBeGreaterThanOrEqual(20);
      expect(last.length, `cognomi ${nat}`).toBeGreaterThanOrEqual(14);
      for (const n of [...first, ...last]) expect(n, nat).toMatch(/^\p{Lu}[\p{L}’\- ]+$/u);
    }
    for (const nat of ['ITA', 'USA', 'FRA', 'ESP', 'GER', 'GRE', 'TUR'] as const) {
      expect(NAME_POOLS[nat].last.length, nat).toBeGreaterThanOrEqual(150);
    }
  });

  it('i cognomi si distribuiscono su tutto l’elenco e i nomi completi non si ripetono', () => {
    const picked = Array.from({ length: 1000 }, () => pickPlayerName('ITA'));
    expect(new Set(picked.map(fullName)).size).toBe(1000);
    expect(most(picked.map((p) => p.lastName))).toBeLessThanOrEqual(4);
  });

  it('un cognome già molto presente nella carriera esce di rado', () => {
    registerUsedPlayerNames(
      NAME_POOLS.ITA.first.slice(0, 30).map((firstName) => ({ firstName, lastName: 'Moretti' }))
    );
    const picked = Array.from({ length: 300 }, () => pickPlayerName('ITA').lastName);
    expect(picked).not.toContain('Moretti');
  });

  it('dopo tre estati i nuovi arrivati restano vari, anche ripartendo da un salvataggio', async () => {
    await start('ITA_LBA', 11);
    const known = new Set(
      [...career().teams.flatMap((t) => [...t.roster, ...(t.youthRoster ?? [])]), ...career().freeAgents].map((p) => p.id)
    );
    for (let i = 0; i < 3; i++) {
      resetUsedPlayerNames(); // come dopo aver chiuso e riaperto il gioco
      store.setState({ career: advanceCareerToNextSeason(career()).nextCareer });
    }
    const all = [
      ...career().teams.flatMap((t) => [...t.roster, ...(t.youthRoster ?? [])]),
      ...career().freeAgents,
    ];
    const fresh = all.filter((p) => !known.has(p.id));
    expect(fresh.length).toBeGreaterThan(500);
    const italians = fresh.filter((p) => p.nationality === 'ITA').map((p) => p.lastName);
    expect(most(italians)).toBeLessThanOrEqual(6);
    const existing = countBy(all.map(fullName));
    expect(fresh.filter((p) => existing.get(fullName(p))! > 1).map(fullName)).toEqual([]);
  });
});
