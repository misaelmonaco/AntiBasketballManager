import { describe, expect, it } from 'vitest';
import {
  ALL_ROLES,
  computeManDefenders,
  computePlayReadLevel,
  PLAY_READ_START,
  createCustomPlayFromTemplate,
  getEffectiveSteps,
  mirrorCustomPlay,
} from './customPlayEngine';

describe('Lavagna tattica', () => {
  it('specchia tutte le fasi senza toccare lo schema originale', () => {
    const play = createCustomPlayFromTemplate('motion_flex');
    const before = JSON.stringify(play);
    const mirrored = mirrorCustomPlay(play);
    expect(JSON.stringify(play)).toBe(before);

    const original = getEffectiveSteps(play);
    const flipped = getEffectiveSteps(mirrored);
    expect(flipped).toHaveLength(original.length);
    original.forEach((step, i) => {
      for (const role of ALL_ROLES) {
        expect(flipped[i].positions[role].x).toBeCloseTo(step.positions[role].x, 1);
        expect(flipped[i].positions[role].y).toBeCloseTo(100 - step.positions[role].y, 1);
      }
    });
  });

  it('due specchiature riportano alle posizioni di partenza', () => {
    const play = createCustomPlayFromTemplate('horns');
    const twice = getEffectiveSteps(mirrorCustomPlay(mirrorCustomPlay(play)));
    getEffectiveSteps(play).forEach((step, i) => {
      for (const role of ALL_ROLES) {
        expect(twice[i].positions[role].y).toBeCloseTo(step.positions[role].y, 1);
      }
    });
  });

  it('ogni difensore sta più vicino al canestro del proprio uomo sul perimetro', () => {
    const { positions } = getEffectiveSteps(createCustomPlayFromTemplate('horns'))[0];
    const defenders = computeManDefenders(positions, 'PG');
    const toHoop = (p: { x: number; y: number }) => Math.hypot(94 - p.x, 50 - p.y);
    for (const role of ALL_ROLES) {
      if (toHoop(positions[role]) < 20) continue;
      expect(toHoop(defenders[role])).toBeLessThan(toHoop(positions[role]));
    }
  });

  it('la difesa legge uno schema solo quando viene ripetuto', () => {
    expect(computePlayReadLevel(0)).toBe(0);
    expect(computePlayReadLevel(PLAY_READ_START)).toBe(0);
    expect(computePlayReadLevel(11)).toBeGreaterThan(0);
    expect(computePlayReadLevel(11)).toBeLessThan(computePlayReadLevel(14));
    expect(computePlayReadLevel(60)).toBe(1);
  });
});
