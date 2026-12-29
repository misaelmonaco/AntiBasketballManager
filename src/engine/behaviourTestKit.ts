import { afterAll, beforeAll, beforeEach, vi } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import { useGameStore } from '../store/gameStore';
import { CareerSave, ScheduledGame, Team } from '../types';
import { getRoundDate } from './calendarUtils';

/** Strumenti comuni ai test di confronto del comportamento (`*Snapshot.test.ts`). */

const realRandom = Math.random;

export function seedRandom(seed: number): void {
  let s = seed;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fingerprint(value: unknown): string {
  const text = JSON.stringify(value) ?? 'undefined';
  let a = 2166136261;
  let b = 5381;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = (Math.imul(b, 33) + c) | 0;
  }
  return `${(a >>> 0).toString(16)}-${(b >>> 0).toString(16)}-${text.length}`;
}

/** Un'impronta per ogni sezione del salvataggio, così si vede subito quale parte è cambiata. */
export function describeCareer(career: CareerSave): Record<string, string> {
  return Object.fromEntries(
    Object.entries(career)
      .filter(([, value]) => value !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => [
        key,
        value !== null && typeof value === 'object' ? fingerprint(value) : String(value),
      ])
  );
}

export const store = useGameStore;
export const career = () => store.getState().career!;

export async function start(
  leagueId: string,
  seed: number,
  accepts: (team: Team) => boolean = () => true
): Promise<void> {
  seedRandom(seed);
  const team = generateLeagueTeams().find((t) => t.leagueId === leagueId && accepts(t))!;
  await store.getState().startNewCareer(team.id, 'Coach Test', 'impronta');
}

export function advanceDays(days: number): void {
  for (let i = 0; i < days && career().phase !== 'finished'; i++) {
    const { firingContext } = store.getState();
    if (firingContext) {
      store.getState().acceptCoachingJobAfterFiring(firingContext.recommendedTeamIds[0]);
    }
    if (!store.getState().advanceOneDay(true).advanced) {
      store.getState().autoFixUserRoster();
      store.getState().advanceOneDay(true);
    }
  }
}

/**
 * Porta il campionato alla vigilia di una giornata (l'ultima, se non indicata) con risultati
 * inventati, senza simulare. Con `userWins` l'utente arriva in testa alla classifica.
 */
export function skipToRound(target?: number, userWins = false): void {
  const c = career();
  const own = c.teams.find((t) => t.id === c.userTeamId)!.leagueId;
  const last = Math.max(...c.schedule.filter((g) => g.leagueId === own).map((g) => g.round));
  const round = target ?? last;
  const schedule = c.schedule.map((g): ScheduledGame => {
    if (g.round >= round || g.played) return g;
    const homeScore = 70 + Math.floor(Math.random() * 25);
    const awayScore = 69 + Math.floor(Math.random() * 25);
    if (userWins && (g.homeTeamId === c.userTeamId || g.awayTeamId === c.userTeamId)) {
      const isHome = g.homeTeamId === c.userTeamId;
      return { ...g, played: true, homeScore: isHome ? 99 : 60, awayScore: isHome ? 60 : 99 };
    }
    return {
      ...g,
      played: true,
      homeScore,
      awayScore: awayScore === homeScore ? awayScore + 1 : awayScore,
    };
  });
  store.setState({
    career: {
      ...c,
      schedule,
      currentRound: round,
      currentDate: getRoundDate(c.seasonYear, round, last),
    },
  });
}

/** Orologio fermo e numeri casuali ripristinati a fine file. */
export function useFrozenGame(): void {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-01T10:00:00Z') });
  });
  beforeEach(() => {
    vi.setSystemTime(new Date('2026-09-01T10:00:00Z'));
  });
  afterAll(() => {
    Math.random = realRandom;
    vi.useRealTimers();
  });
}
