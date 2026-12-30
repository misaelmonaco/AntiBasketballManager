import { ABA_LEAGUE_ID, ABA_OFFICIAL_GROUPS } from '../data/abaLeague';
import { ScheduledGame, StandingRow, Team } from '../types';

/**
 * Stagione regolare della ABA League: due gironi da 10 (18 giornate), poi Top 8 e Play-Out con
 * i punti portati dietro (12 giornate). I playoff sono in `playoffFormats.ts`.
 * Il girone o la fase di ogni partita sta nel suo id: nessun campo in più nei salvataggi.
 */
export type AbaPool = 'A' | 'B' | 'TOP8' | 'PLAYOUT';

export const ABA_TOTAL_ROUNDS = 30;
const QUALIFIED_PER_GROUP = 4;
/** Le 8 partite della Top 8 stanno nelle 12 giornate del Play-Out: nelle altre 4 si riposa. */
const TOP8_ROUND_OFFSETS = [1, 2, 4, 5, 7, 8, 10, 12];
const POOL_CODES: Record<AbaPool, string> = { A: 'A', B: 'B', TOP8: 'T', PLAYOUT: 'P' };
const POOL_BY_CODE = new Map(
  (Object.entries(POOL_CODES) as [AbaPool, string][]).map(([pool, code]) => [code, pool])
);

export function getAbaGamePrefix(pool: AbaPool): string {
  return `g_${ABA_LEAGUE_ID}_${POOL_CODES[pool]}`;
}

function getAbaGamePool(game: ScheduledGame): AbaPool | undefined {
  const match = /^g_ADR_ABA_([ABTP])_/.exec(game.id);
  return match ? POOL_BY_CODE.get(match[1]) : undefined;
}

/** Club di ogni girone o fase, letti dal calendario. Le fasi non ancora iniziate restano vuote. */
export function getAbaPools(schedule: ScheduledGame[]): Record<AbaPool, Set<string>> {
  const pools: Record<AbaPool, Set<string>> = {
    A: new Set(),
    B: new Set(),
    TOP8: new Set(),
    PLAYOUT: new Set(),
  };
  for (const g of schedule) {
    const pool = getAbaGamePool(g);
    if (!pool) continue;
    pools[pool].add(g.homeTeamId).add(g.awayTeamId);
  }
  return pools;
}

/** Gironi della prima fase: quelli ufficiali al debutto, poi sorteggio per fasce di prestigio. */
export function drawAbaGroups(teams: Team[], isFirstSeason: boolean): Record<'A' | 'B', string[]> {
  const groups: Record<'A' | 'B', string[]> = { A: [], B: [] };
  const undrawn: Team[] = [];
  for (const t of teams) {
    const official = (['A', 'B'] as const).find((g) => ABA_OFFICIAL_GROUPS[g].includes(t.id));
    if (isFirstSeason && official) groups[official].push(t.id);
    else undrawn.push(t);
  }
  const ranked = [...undrawn].sort((a, b) => b.prestige - a.prestige);
  for (let i = 0; i < ranked.length; i += 2) {
    const pair = ranked.slice(i, i + 2);
    if (Math.random() < 0.5) pair.reverse();
    for (const t of pair) {
      (groups.A.length <= groups.B.length ? groups.A : groups.B).push(t.id);
    }
  }
  return groups;
}

/**
 * Ordina la classifica generale secondo la formula: prima chi è in zona Top 8 (o già in Top 8),
 * poi gli altri. Dentro ogni blocco resta l'ordine per punti ricevuto.
 */
export function orderAbaStandings(rows: StandingRow[], schedule: ScheduledGame[]): StandingRow[] {
  const pools = getAbaPools(schedule);
  if (pools.A.size === 0) return rows;
  const top =
    pools.TOP8.size > 0
      ? pools.TOP8
      : new Set(
          [pools.A, pools.B].flatMap((group) =>
            rows
              .filter((r) => group.has(r.teamId))
              .slice(0, QUALIFIED_PER_GROUP)
              .map((r) => r.teamId)
          )
        );
  return [
    ...rows.filter((r) => top.has(r.teamId)),
    ...rows.filter((r) => !top.has(r.teamId)),
  ];
}

/** Ogni squadra affronta in casa e fuori tutte quelle dell'altro girone. */
function buildCrossGames(
  pool: AbaPool,
  groupA: string[],
  groupB: string[],
  toRound: (leg: number) => number
): ScheduledGame[] {
  const size = Math.max(groupA.length, groupB.length);
  const games: ScheduledGame[] = [];
  for (let leg = 0; leg < size * 2; leg++) {
    const shift = leg % size;
    const isReturn = leg >= size;
    const groupAIsHome = (shift % 2 === 0) !== isReturn;
    const round = toRound(leg);
    for (let i = 0; i < size; i++) {
      const a = groupA[i];
      const b = groupB[(i + shift) % size];
      if (!a || !b) continue;
      games.push({
        id: `${getAbaGamePrefix(pool)}_r${round}_${i + 1}`,
        leagueId: ABA_LEAGUE_ID,
        round,
        homeTeamId: groupAIsHome ? a : b,
        awayTeamId: groupAIsHome ? b : a,
        played: false,
      });
    }
  }
  return games;
}

/** Partite di Top 8 e Play-Out, appena i gironi sono finiti. `undefined` se non è il momento. */
export function createAbaSecondStage(
  standings: StandingRow[],
  schedule: ScheduledGame[]
): ScheduledGame[] | undefined {
  const firstStage = schedule.filter((g) => g.leagueId === ABA_LEAGUE_ID);
  if (firstStage.length === 0 || firstStage.some((g) => !g.played)) return undefined;
  const pools = getAbaPools(firstStage);
  if (pools.TOP8.size > 0) return undefined;

  const ranked = (group: Set<string>) =>
    standings.filter((r) => group.has(r.teamId)).map((r) => r.teamId);
  const a = ranked(pools.A);
  const b = ranked(pools.B);
  if (Math.min(a.length, b.length) < QUALIFIED_PER_GROUP) return undefined;

  const lastRound = Math.max(...firstStage.map((g) => g.round));
  return [
    ...buildCrossGames(
      'TOP8',
      a.slice(0, QUALIFIED_PER_GROUP),
      b.slice(0, QUALIFIED_PER_GROUP),
      (leg) => lastRound + TOP8_ROUND_OFFSETS[leg]
    ),
    ...buildCrossGames(
      'PLAYOUT',
      a.slice(QUALIFIED_PER_GROUP),
      b.slice(QUALIFIED_PER_GROUP),
      (leg) => lastRound + leg + 1
    ),
  ];
}
