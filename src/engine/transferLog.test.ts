import { describe, expect, it } from 'vitest';
import { generateFreeAgents, generateLeagueTeams } from '../data/generator';
import { CareerSave, Player, Team } from '../types';
import { runCpuInSeasonMarket } from './cpuMarketEngine';
import { getPlayerBuyoutClause } from './scoutingEngine';
import { detectTransfers, rebuildTransferLog, recordTransfers } from './transferLogEngine';

const all = generateLeagueTeams();
const [a, b] = all;
const base = (teams: Team[], freeAgents: Player[] = []) =>
  ({ teams, freeAgents, seasonYear: 2026, currentDate: '2026-11-10' }) as CareerSave;
const withRosters = (rosterA: Player[], rosterB: Player[]) =>
  base([{ ...a, roster: rosterA }, { ...b, roster: rosterB }]);
const start = base([a, b]);
const [pa, ...restA] = a.roster;
const [pb, ...restB] = b.roster;

describe('Registro dei movimenti di mercato', () => {
  it('riconosce acquisto con clausola, scambio, svincolo e firma', () => {
    const [buy] = detectTransfers(start, withRosters(restA, [...b.roster, pa]));
    expect(buy).toMatchObject({
      kind: 'buyout',
      playerId: pa.id,
      fromTeamId: a.id,
      toTeamId: b.id,
      fee: getPlayerBuyoutClause(pa),
      date: '2026-11-10',
    });

    const swap = detectTransfers(start, withRosters([...restA, pb], [...restB, pa]));
    expect(swap.map((r) => r.kind)).toEqual(['swap', 'swap']);
    expect(swap.every((r) => !r.fee)).toBe(true);

    const [released] = detectTransfers(start, withRosters(restA, b.roster));
    expect(released).toMatchObject({ kind: 'released', fromTeamId: a.id });
    expect(released.toTeamId).toBeUndefined();

    const [signed] = detectTransfers(withRosters(restA, b.roster), start);
    expect(signed).toMatchObject({ kind: 'free', toTeamId: a.id });
    expect(signed.fromTeamId).toBeUndefined();
  });

  it('segue un prestito dall’andata al rientro o al riscatto', () => {
    const loaned = { ...pa, loanedFromTeamId: a.id };
    const during = withRosters(restA, [...b.roster, loaned]);
    expect(detectTransfers(start, during)[0].kind).toBe('loan');
    expect(detectTransfers(during, start)[0].kind).toBe('loan_return');
    expect(detectTransfers(during, withRosters(restA, [...b.roster, pa]))[0]).toMatchObject({
      kind: 'buyout',
      fromTeamId: a.id,
      toTeamId: b.id,
    });
  });

  it('in estate distingue chi è stato pagato da chi arriva a parametro zero, senza i ritirati', () => {
    const next = withRosters(restA, [...restB, pa]);
    const summer = (summerBuyouts: Map<string, number>) =>
      detectTransfers(start, next, { summerBuyouts, retiredIds: new Set([pb.id]) });
    expect(summer(new Map([[pa.id, 5000]]))).toMatchObject([{ kind: 'buyout', fee: 5000 }]);
    expect(summer(new Map())).toMatchObject([{ kind: 'free', fromTeamId: a.id }]);
  });

  it('non conta promozioni dal vivaio né cambi che non toccano le rose', () => {
    const youth = { ...pa, id: 'giovane' };
    const before = base([{ ...a, youthRoster: [youth] }, b]);
    const after = base([{ ...a, youthRoster: [], roster: [...a.roster, youth] }, b]);
    expect(detectTransfers(before, after)).toHaveLength(0);
    expect(recordTransfers(start, start)).toBe(start);
  });

  it('tiene la stagione in corso e la precedente, dal più recente', () => {
    const [old] = detectTransfers(start, withRosters(restA, b.roster));
    const next = {
      ...withRosters(restA, b.roster),
      transferLog: [{ ...old, seasonYear: 2025 }, { ...old, seasonYear: 2024 }],
    };
    expect(recordTransfers(start, next).transferLog?.map((r) => r.seasonYear)).toEqual([2026, 2025]);
  });

  it('ogni giocatore spostato dal mercato CPU ha il suo movimento, anche ricostruito', () => {
    let career = base(
      all.map((t) => ({
        ...t,
        roster: t.roster.map((p) => ({ ...p, seasonStats: { ...p.seasonStats, gamesPlayed: 9 } })),
      })),
      generateFreeAgents(140)
    );
    for (let round = 10; round < 18; round++) {
      const market = runCpuInSeasonMarket(career.teams, career.freeAgents, '', round);
      career = recordTransfers(career, {
        ...career,
        teams: market.teams,
        freeAgents: market.freeAgents,
      });
    }
    const log = career.transferLog!;
    const first = new Map(all.flatMap((t) => t.roster.map((p) => [p.id, t.id] as const)));
    for (const team of career.teams) {
      for (const p of team.roster) {
        if (first.get(p.id) === team.id) continue;
        expect(log.find((r) => r.playerId === p.id)?.toTeamId).toBe(team.id);
      }
    }
    // Gli svincolati firmati qui non hanno mai giocato, quindi non lasciano tappe da cui ricostruire
    const clubMoves = log.filter(
      (r) => ['buyout', 'loan', 'swap'].includes(r.kind) && first.has(r.playerId)
    );
    const rebuilt = rebuildTransferLog(career.teams, career.freeAgents, 2026);
    expect(clubMoves.length).toBeGreaterThan(0);
    for (const move of clubMoves) {
      expect(
        rebuilt.some((r) => r.playerId === move.playerId && r.fromTeamId === move.fromTeamId)
      ).toBe(true);
    }
  });
});
