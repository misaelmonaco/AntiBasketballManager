import { describe, expect, it } from 'vitest';
import {
  archiveCurrentSeasonStint,
  computePlayerCareerSummary,
  createEmptySeasonStats,
  getCombinedSeasonStats,
  getPlayerLastLeague,
  getPlayerPreviousLeagues,
} from './careerStatsUtils';
import { Player } from '../types';

function makeTestPlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'p_test',
    firstName: 'Marco',
    lastName: 'Rossi',
    jerseyNumber: 7,
    age: 24,
    birthDate: '2002-05-10',
    heightCm: 196,
    weightKg: 90,
    nationality: 'ITA',
    isItalianFormation: true,
    primaryPosition: 'SG',
    secondaryPosition: 'SF',
    salary: 250000,
    contractYears: 2,
    condition: 95,
    morale: 80,
    personality: 'Professionista',
    injuryProneness: 20,
    injuryWeeks: 0,
    attributes: {
      twoPoint: 75,
      threePoint: 76,
      freeThrow: 80,
      finishing: 72,
      ballHandling: 74,
      passing: 70,
      perimeterDef: 72,
      postDef: 58,
      blocks: 50,
      steals: 70,
      rebounding: 62,
      athleticism: 75,
      stamina: 80,
      basketballIQ: 74,
    },
    overall: 74,
    rosterSlot: 'starter',
    minutePriority: 'Media',
    seasonStats: createEmptySeasonStats(),
    gameLog: [],
    careerHistory: [],
    ...overrides,
  };
}

describe('careerStatsUtils - split season stints', () => {
  it('archivia lo stint corrente su cambio squadra, azzera seasonStats e combina i totali stagionali', () => {
    const initial = makeTestPlayer({
      seasonStats: {
        ...createEmptySeasonStats(),
        gamesPlayed: 10,
        gamesStarted: 4,
        minutes: 200,
        points: 100,
        rebounds: 30,
        oreb: 5,
        dreb: 25,
        assists: 20,
        steals: 10,
        blocks: 2,
        turnovers: 8,
        fgm: 40,
        fga: 80,
        tpm: 10,
        tpa: 30,
        ftm: 10,
        fta: 12,
        pir: 110,
      },
    });

    const afterTransfer = archiveCurrentSeasonStint(initial, {
      id: 'team_a',
      name: 'Lupi Avellino',
      league: 'ITA_A2',
    });

    expect(afterTransfer.seasonStats.gamesPlayed).toBe(0);
    expect(afterTransfer.seasonStats.points).toBe(0);
    expect(afterTransfer.seasonStints).toHaveLength(1);
    expect(afterTransfer.seasonStints![0].teamName).toBe('Lupi Avellino');
    expect(afterTransfer.seasonStints![0].stats.points).toBe(100);

    const withSecondClub: Player = {
      ...afterTransfer,
      seasonStats: {
        ...createEmptySeasonStats(),
        gamesPlayed: 5,
        gamesStarted: 5,
        minutes: 150,
        points: 80,
        rebounds: 20,
        oreb: 4,
        dreb: 16,
        assists: 15,
        steals: 5,
        blocks: 3,
        turnovers: 7,
        fgm: 30,
        fga: 60,
        tpm: 10,
        tpa: 20,
        ftm: 10,
        fta: 10,
        pir: 90,
      },
    };

    const combined = getCombinedSeasonStats(withSecondClub);
    expect(combined.gamesPlayed).toBe(15);
    expect(combined.gamesStarted).toBe(9);
    expect(combined.points).toBe(180);
    expect(combined.minutes).toBe(350);
    expect(combined.fga).toBe(140);
    expect(combined.pir).toBe(200);

    const summary = computePlayerCareerSummary(
      withSecondClub.seasonStats,
      withSecondClub.careerHistory,
      withSecondClub.seasonStints
    );
    expect(summary.seasonsPlayed).toBe(1);
    expect(summary.totalGp).toBe(15);
    expect(summary.totalPts).toBe(180);
    expect(summary.ppg).toBeCloseTo(12.0, 2);
    expect(summary.fgPct).toBe(50);
  });

  it('non crea uno stint se il giocatore non ha ancora giocato partite nella squadra uscente', () => {
    const idlePlayer = makeTestPlayer();
    const afterCut = archiveCurrentSeasonStint(idlePlayer, {
      id: 'team_a',
      name: 'Lupi Avellino',
      league: 'ITA_A2',
    });
    expect(afterCut.seasonStints).toBeUndefined();
    expect(afterCut.seasonStats.gamesPlayed).toBe(0);
    expect(afterCut.lastLeague).toBe('ITA_A2');
    expect(getPlayerLastLeague(afterCut)).toBe('ITA_A2');
  });

  it('estrae tutte le leghe precedenti da stint, careerHistory e lastLeague', () => {
    const p = makeTestPlayer({
      lastLeague: 'ITA_B',
      careerHistory: [
        {
          seasonLabel: '2025/26',
          teamName: 'Pistoia Basket',
          league: 'ITA_A2',
          gamesPlayed: 20,
          ppg: 8.5,
          rpg: 3.1,
          apg: 2.0,
          pir: 9.2,
        },
      ],
      seasonStints: [
        {
          teamId: 't_lba',
          teamName: 'Brescia',
          league: 'ITA_LBA',
          stats: { ...createEmptySeasonStats(), gamesPlayed: 4 },
        },
      ],
    });
    expect(getPlayerPreviousLeagues(p)).toEqual(['ITA_LBA', 'ITA_A2', 'ITA_B']);
    expect(getPlayerLastLeague(p)).toBe('ITA_LBA');
  });
});
