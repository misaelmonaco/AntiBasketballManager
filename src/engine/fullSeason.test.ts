import { describe, expect, it } from 'vitest';
import { generateLeagueTeams, generateSchedule } from '../data/generator';
import { useGameStore } from '../store/gameStore';
import { CareerSave } from '../types';
import { simulateFullMatch } from './matchSimulator';
import {
  autoFixRosterLineup,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
  validateRoster6Plus6,
} from './ratings';
import { compactCareerMatchDetails, packSaveData, unpackSaveData } from './saveCompaction';
import { getGamesDueForRound, markGamePlayed } from './seasonRoundEngine';

const teams = generateLeagueTeams();
const lba = teams.filter((t) => t.leagueId === 'ITA_LBA');
const a2 = teams.filter((t) => t.leagueId === 'ITA_A2');

describe('Calendario dei campionati', () => {
  it('completa anche i campionati con più giornate di quello dell’utente', () => {
    let schedule = generateSchedule([...lba, ...a2]);
    const lbaRounds = Math.max(
      ...schedule.filter((g) => g.leagueId === 'ITA_LBA').map((g) => g.round)
    );
    for (let round = 1; round <= lbaRounds; round++) {
      const due = getGamesDueForRound(schedule, round, lbaRounds);
      expect(due.filter((g) => g.leagueId === 'ITA_LBA').every((g) => g.round === round)).toBe(
        true
      );
      const ids = new Set(due.map((g) => g.id));
      schedule = schedule.map((g) => (ids.has(g.id) ? { ...g, played: true } : g));
    }
    expect(schedule.filter((g) => !g.played)).toHaveLength(0);
  });
});

describe('Referto LBA 6+6 con infortunati', () => {
  it('non blocca il club quando un italiano infortunato lascia solo stranieri in eccesso', () => {
    const base = lba[0].roster;
    const local = base.find((p) => isPlayerLocalForLeague(p, 'ITA_LBA'))!;
    const foreign = base.find((p) => isPlayerForeignForLeague(p, 'ITA_LBA'))!;
    const roster = [
      ...Array.from({ length: 6 }, (_, i) => ({ ...local, id: `i${i}`, injuryWeeks: i ? 0 : 3 })),
      ...Array.from({ length: 8 }, (_, i) => ({ ...foreign, id: `f${i}`, injuryWeeks: 0 })),
    ];
    const fixed = autoFixRosterLineup(roster, 'ITA_LBA', '6+6');
    expect(validateRoster6Plus6(fixed, 'ITA_LBA', '6+6').errors).toEqual([]);
  });
});

describe('Peso dei salvataggi', () => {
  const play = (home: (typeof teams)[number], away: (typeof teams)[number], detail?: string) =>
    markGamePlayed(
      {
        id: `${home.id}_${away.id}`,
        leagueId: home.leagueId,
        round: 1,
        homeTeamId: home.id,
        awayTeamId: away.id,
        played: false,
      },
      simulateFullMatch('g', 1, home, away),
      detail
    );

  it('impacchetta e ricostruisce i dati senza perdite, e accetta quelli vecchi', () => {
    const data = {
      game: play(lba[0], lba[1]),
      few: [{ a: 1 }],
      mixed: [{ a: 1 }, { b: 2 }, { a: 3 }],
      empty: [],
      nil: [{ a: null }, { a: 1 }, { a: [1, 2] }],
    };
    const plain = JSON.parse(JSON.stringify(data));
    const packed = JSON.stringify(packSaveData(data));
    expect(unpackSaveData(JSON.parse(packed))).toEqual(plain);
    expect(unpackSaveData(plain)).toEqual(plain);
    expect(packed.length).toBeLessThan(JSON.stringify(data).length * 0.6);
  });

  it('conserva cronaca e tiri solo per il campionato dell’utente, mai toccando il tabellino', () => {
    const career = {
      teams,
      userTeamId: lba[0].id,
      schedule: [play(lba[0], lba[1]), play(lba[2], lba[3]), play(a2[0], a2[1])],
    } as unknown as CareerSave;
    const [mine, sameLeague, other] = compactCareerMatchDetails(career).schedule;
    expect(mine.summary?.shotLog?.length).toBeGreaterThan(0);
    expect(sameLeague.summary?.scoringPlays?.length).toBeGreaterThan(0);
    expect(other.summary?.shotLog).toBeUndefined();
    expect(other.summary?.homePlayers?.length).toBeGreaterThan(5);
    expect(play(a2[0], a2[1], 'ITA_LBA').summary?.scoringPlays).toBeUndefined();
  });
});

describe('Simula al 40’', () => {
  it('con i cambi automatici disattivati tiene in campo il quintetto dell’utente', async () => {
    const store = useGameStore;
    await store.getState().startNewCareer(lba[0].id, 'Coach Test', 'test');
    const career = store.getState().career!;
    const game = career.schedule.find(
      (g) => g.homeTeamId === lba[0].id && g.leagueId === 'ITA_LBA'
    )!;
    const home = career.teams.find((t) => t.id === game.homeTeamId)!;
    const away = career.teams.find((t) => t.id === game.awayTeamId)!;
    const { initMatchState } = await import('./matchState');
    store.setState({ liveMatch: initMatchState('t', 1, home, away), autoSubUser: false });
    store.getState().simulateLiveMatchToEnd();
    const done = store.getState().liveMatch!;
    expect(done.finished).toBe(true);
    const used = (ps: typeof done.home.players) => ps.filter((p) => p.secondsPlayed > 0).length;
    const fouledOut = done.home.players.filter((p) => p.fouledOut).length;
    expect(used(done.home.players)).toBeLessThanOrEqual(5 + fouledOut);
    expect(used(done.away.players)).toBeGreaterThan(7);
  });
});
