import { describe, expect, it } from 'vitest';
import { placeNameLabels } from '../components/match/courtLabels';
import { ALL_TEAM_TEMPLATES } from '../data/teams';
import { Player } from '../types';
import { createEmptySeasonStats, getLeaderMinGames } from './careerStatsUtils';
import { getColorDistance, getContrastRatio, getMatchKits } from './matchKits';

describe('Maglie in campo', () => {
  it('tiene i colori dei club quando sono già diversi', () => {
    const kits = getMatchKits(
      { primaryColor: '#dc2626', secondaryColor: '#ffffff' },
      { primaryColor: '#1d4ed8', secondaryColor: '#ffffff' }
    );
    expect([kits.home.shirt, kits.away.shirt]).toEqual(['#dc2626', '#1d4ed8']);
  });

  it('distingue ogni coppia di club, con numeri leggibili', () => {
    const colors = [
      ...new Map(
        ALL_TEAM_TEMPLATES.map((t) => [`${t.primaryColor}${t.secondaryColor}`, t])
      ).values(),
    ];
    let closest = Infinity;
    let weakest = Infinity;
    for (const home of colors) {
      for (const away of colors) {
        const kits = getMatchKits(home, away);
        closest = Math.min(closest, getColorDistance(kits.home.shirt, kits.away.shirt));
        weakest = Math.min(
          weakest,
          getContrastRatio(kits.home.shirt, kits.home.number),
          getContrastRatio(kits.away.shirt, kits.away.number)
        );
      }
    }
    expect(closest).toBeGreaterThanOrEqual(0.24);
    expect(weakest).toBeGreaterThanOrEqual(3);
  });
});

describe('Nomi sul campo', () => {
  const bounds = { width: 640, height: 340 };
  const anchor = (id: string, px: number, py: number, optional = false) => ({
    id,
    px,
    py,
    width: 44,
    optional,
  });

  it('non accavalla i nomi di giocatori vicini', () => {
    const labels = placeNameLabels(
      [anchor('a', 300, 150), anchor('b', 318, 156), anchor('c', 306, 176)],
      bounds
    );
    expect(labels).toHaveLength(3);
    for (const a of labels) {
      for (const b of labels) {
        if (a.id === b.id) continue;
        expect(Math.abs(a.x - b.x) >= 44 || Math.abs(a.y - b.y) >= 11).toBe(true);
      }
    }
  });

  it('non esce dal campo e tiene la posizione precedente se è libera', () => {
    expect(placeNameLabels([anchor('a', 300, 335)], bounds)[0].slot).toBe(1);
    expect(placeNameLabels([anchor('a', 300, 150)], bounds, new Map([['a', 2]]))[0].slot).toBe(2);
  });
});

describe('Presenze minime nelle classifiche individuali', () => {
  const withGames = (gamesPlayed: number) =>
    ({ seasonStats: { ...createEmptySeasonStats(), gamesPlayed } }) as Player;

  it('chiede metà delle partite di chi ha giocato di più', () => {
    expect(getLeaderMinGames([])).toBe(1);
    expect(getLeaderMinGames([withGames(1), withGames(0)])).toBe(1);
    expect(getLeaderMinGames([withGames(7), withGames(1)])).toBe(4);
    expect(getLeaderMinGames([withGames(30)])).toBe(15);
  });
});
