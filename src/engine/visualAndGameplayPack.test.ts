import { describe, expect, it } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import { buildGameSummaryBox } from '../store/storeHelpers';
import { simulateFullMatch } from './matchSimulator';
import {
  generateOpponentCoachForTeam,
  getCoachPortraitUrl,
  getOpponentCoachTacticalAdvice,
} from './opponentCoachesEngine';
import { migrateCareerSave } from './saveMigration';
import { applyMatchStatsToTeams } from './seasonEngine';

describe('Allenatori Avversari, Shot Chart & Migrazione Salvataggi', () => {
  const teams = generateLeagueTeams();
  const home = teams[0];
  const away = teams[1];

  it('assegna un profilo Head Coach coerente a ogni squadra della lega', () => {
    for (const team of teams) {
      expect(team.headCoach).toBeDefined();
      expect(team.headCoach!.rating).toBeGreaterThanOrEqual(55);
      expect(team.headCoach!.rating).toBeLessThanOrEqual(93);
      expect(getCoachPortraitUrl(team.headCoach!.portraitId)).toMatch(
        /^\/images\/coaches\/coach-[1-6]\.png$/
      );
      const advice = getOpponentCoachTacticalAdvice(team.headCoach!, team.name);
      expect(advice.length).toBeGreaterThan(25);
    }

    const eliteCoach = generateOpponentCoachForTeam({
      teamId: 'test_elite',
      prestige: 90,
      leagueId: 'ITA_LBA',
      tactics: home.tactics,
    });
    const lowerCoach = generateOpponentCoachForTeam({
      teamId: 'test_lower',
      prestige: 42,
      leagueId: 'ITA_B',
      tactics: home.tactics,
    });
    expect(eliteCoach.rating).toBeGreaterThan(lowerCoach.rating);
  });

  it('registra i tiri nello shotLog della partita e li accumula nello shotChart stagionale', () => {
    const finished = simulateFullMatch('g_test_1', 1, home, away);
    const shotLog = finished.shotLog ?? [];

    expect(shotLog.length).toBeGreaterThan(60);

    const twoPtShots = shotLog.filter((s) => s.pts === 2);
    const threePtShots = shotLog.filter((s) => s.pts === 3);
    expect(twoPtShots.length).toBeGreaterThan(20);
    expect(threePtShots.length).toBeGreaterThan(10);

    for (const shot of shotLog) {
      expect(shot.hx).toBeGreaterThanOrEqual(52);
      expect(shot.hx).toBeLessThanOrEqual(98);
      expect(shot.hy).toBeGreaterThanOrEqual(4);
      expect(shot.hy).toBeLessThanOrEqual(96);
    }

    const box = buildGameSummaryBox(finished);
    expect(box.shotLog?.length).toBe(shotLog.length);

    const updatedTeams = applyMatchStatsToTeams([home, away], finished);
    const totalPlayerShots = updatedTeams
      .flatMap((t) => t.roster)
      .reduce((sum, p) => sum + (p.seasonStats.shotChart?.length ?? 0), 0);

    expect(totalPlayerShots).toBe(shotLog.length);
  });

  it('rigenera headCoach e shotChart sui salvataggi legacy tramite migrateCareerSave', () => {
    const lbaTeams = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
    const legacyTeams = lbaTeams.map((t) => ({
      ...t,
      headCoach: undefined,
      roster: t.roster.map((p) => ({
        ...p,
        seasonStats: {
          ...p.seasonStats,
          shotChart: undefined as unknown as [],
        },
      })),
    }));

    const migrated = migrateCareerSave({
      version: 1,
      slotId: 'legacy_save_test',
      slotName: 'Test Slot',
      savedAt: new Date().toISOString(),
      managerName: 'Coach Test',
      userTeamId: legacyTeams[0].id,
      seasonYear: 2025,
      currentRound: 1,
      phase: 'regular',
      teams: legacyTeams,
      freeAgents: [],
      staffMarket: [],
      scoutedPlayerIds: [],
      activeScouting: [],
      incomingOffers: [],
      schedule: [],
      playoffs: [],
      news: [],
      messages: [],
    });

    expect(migrated.teams.every((t) => Boolean(t.headCoach))).toBe(true);
    expect(
      migrated.teams
        .flatMap((t) => t.roster)
        .every((p) => Array.isArray(p.seasonStats.shotChart))
    ).toBe(true);
  });
});
