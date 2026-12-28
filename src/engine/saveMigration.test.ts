import { describe, expect, it } from 'vitest';
import {
  generateFreeAgents,
  generateLeagueTeams,
  generateSchedule,
} from '../data/generator';
import { parseAndMigrateCareerSave } from '../services/saveService';
import { getNationalCupWeekDates } from './calendarUtils';
import { createInitialEuroCompetitions } from './competitionsEngine';
import { CURRENT_SAVE_VERSION, migrateCareerSave } from './saveMigration';
import type { CareerSave } from '../types';

function makeMinimalLegacyV1Json() {
  const teams = generateLeagueTeams();
  const lba = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
  const schedule = generateSchedule(teams);
  const freeAgents = generateFreeAgents(12);
  const userTeamId = lba[0].id;

  // Simula un salvataggio v1 esportato in JSON privo di tutti i campi introdotti successivamente
  const strippedTeams = teams.map((t) => {
    const copy = { ...t } as Record<string, unknown>;
    delete copy.clubHistory;
    delete copy.localSponsors;
    delete copy.rotationPresets;
    delete copy.facilities;
    delete copy.cash;
    return copy;
  });

  return {
    version: 1,
    slotId: 'legacy_v1_slot',
    slotName: 'Salvataggio v1 Legacy',
    savedAt: '2026-10-12T10:00:00.000Z',
    managerName: 'Coach Storico',
    userTeamId,
    seasonYear: 2026,
    currentRound: 5,
    phase: 'regular',
    teams: strippedTeams,
    freeAgents,
    scoutedPlayerIds: [],
    activeScouting: [],
    incomingOffers: [],
    schedule,
    playoffs: [],
    news: [],
  };
}

describe('Retrocompatibilità Salvataggi JSON (migrateCareerSave)', () => {
  it('1. Migra un salvataggio JSON v1 minimale popolando tutti i nuovi moduli e portando version a CURRENT_SAVE_VERSION', () => {
    const legacyJson = JSON.parse(JSON.stringify(makeMinimalLegacyV1Json()));
    const migrated = parseAndMigrateCareerSave(legacyJson);

    expect(migrated).not.toBeNull();
    expect(migrated!.version).toBeGreaterThanOrEqual(CURRENT_SAVE_VERSION);
    expect(migrated!.nationalCups?.ITA_LBA_CUP).toBeDefined();
    expect(migrated!.nationalCups?.ITA_B_CUP).toBeDefined();
    expect(migrated!.coppaItalia).toBeDefined();
    expect(migrated!.youthLeague?.standings.length).toBeGreaterThanOrEqual(8);
    expect(migrated!.euroLeagues?.EL.standings).toHaveLength(20);
    expect(migrated!.euroLeagues?.EC.standings).toHaveLength(32);
    expect(Array.isArray(migrated!.incomingTradeProposals)).toBe(true);
    expect(Array.isArray(migrated!.pendingFreeAgentOffers)).toBe(true);
    expect(migrated!.managerProfile).toBeDefined();
    expect(migrated!.teams[0].facilities).toBeDefined();
    expect(typeof migrated!.teams[0].cash).toBe('number');
  });

  it('2. Mantiene la Coppa Italia legacy avviata sincronizzandola in nationalCups e riallinea Eurocoppe senza cupBreakMonday', () => {
    const teams = generateLeagueTeams();
    const lba = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
    const schedule = generateSchedule(teams);
    const userTeamId = lba[0].id;
    const cupWeek = getNationalCupWeekDates(2026, 30);

    // Simula vecchie Eurocoppe prive di cupBreakMonday con una gara proprio nella settimana di Coppa
    const legacyEuros = createInitialEuroCompetitions(teams, 2026, cupWeek.cupWeekStart);
    const unshiftedEL = {
      ...legacyEuros.EL,
      cupBreakMonday: undefined,
      matches: [
        {
          id: 'legacy_overlap_match',
          round: 14,
          date: cupWeek.quarterfinalsDate,
          homeTeamId: legacyEuros.EL.standings[0].teamId,
          homeTeamName: legacyEuros.EL.standings[0].teamName,
          homeShort: legacyEuros.EL.standings[0].shortName,
          awayTeamId: legacyEuros.EL.standings[1].teamId,
          awayTeamName: legacyEuros.EL.standings[1].teamName,
          awayShort: legacyEuros.EL.standings[1].shortName,
          played: false,
        },
        ...(legacyEuros.EL.matches ?? []).slice(1),
      ],
    };

    const legacyMidSeason = JSON.parse(
      JSON.stringify({
        ...makeMinimalLegacyV1Json(),
        teams,
        schedule,
        userTeamId,
        currentDate: '2026-11-10',
        coppaItalia: {
          seasonYear: 2026,
          started: true,
          finished: true,
          winnerId: lba[0].id,
          winnerName: lba[0].name,
          matches: [
            {
              id: 'legacy_ci_final',
              stage: 'Finale',
              homeTeamId: lba[0].id,
              homeTeamName: lba[0].name,
              homeShort: lba[0].shortName,
              awayTeamId: lba[1].id,
              awayTeamName: lba[1].name,
              awayShort: lba[1].shortName,
              played: true,
              homeScore: 88,
              awayScore: 79,
              winnerId: lba[0].id,
            },
          ],
        },
        euroLeagues: {
          EL: unshiftedEL,
          EC: { ...legacyEuros.EC, cupBreakMonday: undefined },
        },
      })
    ) as CareerSave;

    const migrated = migrateCareerSave(legacyMidSeason);
    expect(migrated.nationalCups?.ITA_LBA_CUP?.started).toBe(true);
    expect(migrated.nationalCups?.ITA_LBA_CUP?.finished).toBe(true);
    expect(migrated.nationalCups?.ITA_LBA_CUP?.winnerId).toBe(lba[0].id);
    expect(migrated.coppaItalia?.winnerId).toBe(lba[0].id);

    // La gara europea che cadeva nei Quarti di Coppa è stata spostata fuori dalla cupWeek
    const shiftedMatch = migrated.euroLeagues?.EL.matches?.find(
      (m) => m.id === 'legacy_overlap_match'
    );
    expect(shiftedMatch?.date).toBeDefined();
    expect(shiftedMatch!.date! > cupWeek.finalDate).toBe(true);
    expect(migrated.euroLeagues?.EL.cupBreakMonday).toBe(cupWeek.cupWeekStart);
  });

  it('3. Normalizza senza errori campi opzionali parziali o corrotti (clausole, youthStats, clubHistory, pendingFreeAgentOffers)', () => {
    const base = migrateCareerSave(
      JSON.parse(JSON.stringify(makeMinimalLegacyV1Json())) as CareerSave
    );
    const corrupted = {
      ...base,
      teams: base.teams.map((t, idx) =>
        idx === 0
          ? {
              ...t,
              clubHistory: {} as CareerSave['teams'][number]['clubHistory'],
              roster: t.roster.map((p, pIdx) =>
                pIdx === 0
                  ? {
                      ...p,
                      contractOption: 'invalid_opt' as never,
                      promotionBonus: Number.NaN,
                      titleBonus: -500,
                    }
                  : p
              ),
              youthRoster: (t.youthRoster ?? []).map((yp, yIdx) =>
                yIdx === 0
                  ? {
                      ...yp,
                      youthStats: { gamesPlayed: 4 } as never,
                    }
                  : yp
              ),
            }
          : t
      ),
      pendingFreeAgentOffers: [
        {
          id: 'bid_legacy',
          playerId: base.freeAgents[0].id,
          playerName: 'Test Player',
          playerPosition: 'PG',
          playerOverall: 75,
          playerAge: 26,
          offeredSalary: 120_000,
          contractYears: 2,
          promisedRole: 'Titolare fisso',
          signingBonus: 0,
          userInterestScore: 70,
          minRequiredScore: 58,
          daysRemaining: undefined as unknown as number,
          totalDays: 3,
          createdDate: '2026-07-02',
          rivalOffers: undefined as unknown as [],
        },
      ],
    } as CareerSave;

    const clean = migrateCareerSave(corrupted);
    const firstPlayer = clean.teams[0].roster[0];
    expect(firstPlayer.contractOption).toBeUndefined();
    expect(firstPlayer.promotionBonus).toBeUndefined();
    expect(firstPlayer.titleBonus).toBeUndefined();

    const firstYouth = clean.teams[0].youthRoster![0];
    expect(firstYouth.youthStats?.gamesPlayed).toBe(4);
    expect(firstYouth.youthStats?.points).toBe(0);

    expect(Array.isArray(clean.teams[0].clubHistory?.retiredJerseys)).toBe(true);
    expect(clean.teams[0].clubHistory?.allTimeLeaders).toEqual({});
    expect(Array.isArray(clean.pendingFreeAgentOffers?.[0].rivalOffers)).toBe(true);
    expect(clean.pendingFreeAgentOffers?.[0].daysRemaining).toBe(1);
  });

  it('4. Migrazione v3 -> v4 inizializza careerHistory dallo schedule giocato e preserva lineupStats e financialLedger', () => {
    const legacy = JSON.parse(JSON.stringify(makeMinimalLegacyV1Json())) as CareerSave;
    legacy.version = 3;
    const userTeamId = legacy.userTeamId;
    legacy.schedule = legacy.schedule.map((g, idx) =>
      idx === 0 && (g.homeTeamId === userTeamId || g.awayTeamId === userTeamId)
        ? {
            ...g,
            played: true,
            homeScore: g.homeTeamId === userTeamId ? 88 : 75,
            awayScore: g.awayTeamId === userTeamId ? 88 : 75,
          }
        : g
    );
    legacy.teams[0].lineupStats = [
      {
        lineupKey: 'p1|p2|p3|p4|p5',
        playerIds: ['p1', 'p2', 'p3', 'p4', 'p5'],
        playerNames: ['A', 'B', 'C', 'D', 'E'],
        secondsPlayed: 320,
        possessions: 14,
        pointsFor: 22,
        pointsAgainst: 16,
      },
    ];
    legacy.teams[0].financialLedger = [
      {
        id: 'led_1',
        date: '2026-10-04',
        seasonYear: 2026,
        category: 'matchday',
        label: 'Botteghino test',
        amount: 25000,
        cashAfter: 525000,
      },
    ];

    const migrated = migrateCareerSave(legacy);
    expect(migrated.version).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.managerProfile?.careerHistory?.length).toBeGreaterThanOrEqual(1);
    expect(migrated.managerProfile?.careerHistory?.[0].teamId).toBe(userTeamId);
    expect(migrated.managerProfile?.careerHistory?.[0].outcome).toBe('in_corso');
    expect(migrated.teams[0].lineupStats).toHaveLength(1);
    expect(migrated.teams[0].financialLedger).toHaveLength(1);
  });
});
