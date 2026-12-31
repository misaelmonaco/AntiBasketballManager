import { beforeAll, describe, expect, it } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import { useGameStore } from '../store/gameStore';
import { CareerSave } from '../types';
import { createDefaultManagerProfile } from './managerEngine';
import { prepareUserMatch } from './liveMatch/matchSetup';
import { getNextUserMatch, getUserFixtures } from './nextUserMatch';

describe('Prossima partita dell’utente', () => {
  let career: CareerSave;

  beforeAll(async () => {
    // Bologna gioca anche l'EuroLega: tra due giornate di campionato ha gare infrasettimanali
    const bologna = generateLeagueTeams().find((t) => t.name === 'V nera Bologna')!;
    const profile = createDefaultManagerProfile('Marco Rossi');
    await useGameStore.getState().startNewCareer(bologna.id, profile, 'next');
    career = useGameStore.getState().career!;
  });

  it('è la stessa partita che si gioca davvero, coppe comprese', () => {
    const kinds = new Set<string>();
    for (let day = 0; day < 40; day += 1) {
      const next = getNextUserMatch(career);
      const setup = prepareUserMatch(career);
      expect(next).not.toBeNull();
      expect(next!.days).toBeGreaterThanOrEqual(0);
      expect(next!.date >= (career.currentDate ?? '')).toBe(true);
      kinds.add(next!.kind);
      if (setup.ok) {
        const { home, away, euroCupId } = setup.match;
        const opponentId = home.teamId === career.userTeamId ? away.teamId : home.teamId;
        expect(next!.opponent?.id).toBe(opponentId);
        expect(next!.isHome).toBe(home.teamId === career.userTeamId);
        expect(next!.kind === 'euro').toBe(Boolean(euroCupId));
      }
      useGameStore.getState().advanceOneDay(true);
      career = useGameStore.getState().career!;
    }
    expect([...kinds].sort()).toEqual(['euro', 'league']);
  });

  it('gli impegni in calendario partono dalla prossima partita e seguono le date', () => {
    const fixtures = getUserFixtures(career);
    const upcoming = fixtures.filter((f) => !f.score);
    const next = getNextUserMatch(career)!;
    expect(upcoming[0].opponentName).toBe(next.opponent!.name);
    expect(upcoming[0].isHome).toBe(next.isHome);
    expect(fixtures.some((f) => f.competition === 'EuroLega' && f.score)).toBe(true);
    const dates = fixtures.map((f) => f.date);
    expect(dates).toEqual([...dates].sort());
  });

  it('fuori dalla stagione non c’è nessuna partita', () => {
    expect(getNextUserMatch({ ...career, phase: 'offseason' })).toBeNull();
    expect(getNextUserMatch({ ...career, phase: 'finished' })).toBeNull();
  });
});
