import { describe, expect, it } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import {
  BuyoutFilters,
  buildBuyoutTargets,
  evaluateBuyoutAffordability,
  filterBuyoutTargets,
  getBuyoutPrice,
  sortBuyoutTargets,
} from './buyoutMarketEngine';
import { EMPTY_PLAYER_FILTERS, PlayerFilterContext } from './playerFilters';

const teams = generateLeagueTeams().filter((t) => t.leagueId === 'ITA_LBA');
const user = teams[0];
const build = (scoutedIds: string[] = []) =>
  buildBuyoutTargets({
    teams,
    userTeamId: user.id,
    scoutedIds,
    scoutRating: 65,
    discountPct: 0,
    freeCap: 400_000,
    cash: 600_000,
  });
const NO_FILTERS: BuyoutFilters = {
  leagueId: 'ALL',
  teamId: 'ALL',
  onlyAffordable: false,
  player: EMPTY_PLAYER_FILTERS,
};
const CTX: PlayerFilterContext = {
  scoutRating: 65,
  scoutedIds: new Set(),
  shortlistIds: new Set(),
  leagueId: 'ITA_LBA',
};

describe('Mercato buyout', () => {
  it('valuta la sostenibilità con la stessa regola del pagamento', () => {
    const base = { price: 500_000, salary: 200_000, freeCap: 300_000, cash: 450_000, sellerRosterSize: 14 };
    // 450k di cassa + 100k di margine residuo coprono la clausola
    expect(evaluateBuyoutAffordability(base)).toEqual({ status: 'ok' });
    expect(evaluateBuyoutAffordability({ ...base, cash: 350_000 })).toEqual({
      status: 'funds',
      missing: 50_000,
    });
    expect(evaluateBuyoutAffordability({ ...base, salary: 340_000 })).toEqual({
      status: 'wage',
      missing: 40_000,
    });
    expect(evaluateBuyoutAffordability({ ...base, sellerRosterSize: 10 })).toEqual({
      status: 'locked',
    });
  });

  it('applica lo sconto del coach e non propone i giocatori del proprio club', () => {
    const player = teams[1].roster[0];
    expect(getBuyoutPrice(player, 10)).toBe(Math.round(getBuyoutPrice(player) * 0.9));
    expect(build().some((t) => t.team.id === user.id)).toBe(false);
  });

  it('mostra stime per chi non è osservato e valori esatti per chi lo è', () => {
    const player = teams[1].roster[0];
    const find = (scouted: string[]) => build(scouted).find((t) => t.player.id === player.id)!;
    expect(find([]).overall.max).toBeGreaterThan(find([]).overall.min);
    expect(find([player.id]).overall).toEqual({ min: player.overall, max: player.overall });
    expect(find([player.id]).salary).toEqual({ min: player.salary, max: player.salary });
  });

  it('combina i filtri e ignora gli accenti nella ricerca', () => {
    const targets = build();
    const sample = { ...targets[0], player: { ...targets[0].player, lastName: 'Gudurić' } };
    const search = (query: string) =>
      filterBuyoutTargets(
        [sample],
        { ...NO_FILTERS, player: { ...EMPTY_PLAYER_FILTERS, query } },
        CTX
      ).length;
    expect(search('guduric')).toBe(1);
    expect(search('zzz')).toBe(0);

    const filtered = filterBuyoutTargets(
      targets,
      {
        ...NO_FILTERS,
        onlyAffordable: true,
        player: { ...EMPTY_PLAYER_FILTERS, positions: ['C'], maxBuyout: 500_000 },
      },
      CTX
    );
    expect(filtered.length).toBeGreaterThan(0);
    for (const t of filtered) {
      expect([t.player.primaryPosition, t.player.secondaryPosition]).toContain('C');
      expect(t.price).toBeLessThanOrEqual(500_000);
      expect(t.affordability.status).toBe('ok');
    }
  });

  it('ordina per clausola senza alterare la lista di partenza', () => {
    const targets = build();
    const before = targets.map((t) => t.player.id);
    const prices = sortBuyoutTargets(targets, 'price', 'asc').map((t) => t.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(targets.map((t) => t.player.id)).toEqual(before);
  });
});
