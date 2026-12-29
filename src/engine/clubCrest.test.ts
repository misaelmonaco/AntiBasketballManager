import { describe, expect, it } from 'vitest';
import { ALL_TEAM_TEMPLATES } from '../data/teams';
import { CREST_SHAPES, getClubCrest } from './clubCrest';

describe('Stemmi dei club', () => {
  it('sono fissi e non dipendono da maiuscole o spazi', () => {
    expect(getClubCrest(' mir ')).toEqual(getClubCrest('MIR'));
  });

  it('usano tutte le forme senza che una prevalga', () => {
    const counts = CREST_SHAPES.map(
      (shape) =>
        ALL_TEAM_TEMPLATES.filter((t) => getClubCrest(t.shortName).shape === shape).length
    );
    const fairShare = ALL_TEAM_TEMPLATES.length / CREST_SHAPES.length;
    expect(Math.min(...counts)).toBeGreaterThan(fairShare * 0.6);
    expect(Math.max(...counts)).toBeLessThan(fairShare * 1.5);
  });

  it('nello stesso campionato non esistono due stemmi identici', () => {
    const seen = new Map<string, string>();
    const duplicates: string[] = [];
    for (const t of ALL_TEAM_TEMPLATES) {
      const { shape, pattern } = getClubCrest(t.shortName);
      const key = [t.leagueId, shape, pattern, t.primaryColor, t.secondaryColor].join('|');
      const other = seen.get(key);
      if (other) duplicates.push(`${other} = ${t.shortName}`);
      seen.set(key, t.shortName);
    }
    expect(duplicates).toEqual([]);
  });
});
