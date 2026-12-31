import { describe, expect, it } from 'vitest';
import { generateFreeAgents, generateLeagueTeams } from '../data/generator';
import { Player } from '../types';
import {
  EMPTY_PLAYER_FILTERS,
  EMPTY_SEARCH_SCOPE,
  indexPlayers,
  matchesPlayerFilters,
  matchesSearchScope,
  midpoint,
  PlayerFilterContext,
  PlayerFilters,
  getVisibleAttribute,
  getVisibleOverall,
  getVisiblePotential,
  getVisibleSalary,
  sortIndexedPlayers,
} from './playerFilters';
import {
  describeActiveFilters,
  formatSalaryEstimate,
  getFilterHighlights,
  getSearchPresets,
} from './playerFilterLabels';
import { getSalaryEstimate } from './scoutingEngine';

const teams = generateLeagueTeams();
const user = teams.find((t) => t.leagueId === 'ITA_LBA')!;
const all = indexPlayers({ teams, freeAgents: generateFreeAgents(), userTeamId: user.id });
const makeCtx = (scoutedIds: string[] = []): PlayerFilterContext => ({
  scoutRating: 60,
  scoutedIds: new Set(scoutedIds),
  shortlistIds: new Set(),
  leagueId: 'ITA_LBA',
});
const ctx = makeCtx();
const search = (patch: Partial<PlayerFilters>, context = ctx) =>
  all.filter((item) => matchesPlayerFilters(item, { ...EMPTY_PLAYER_FILTERS, ...patch }, context));
const withPlayer = (patch: Partial<Player>) => {
  const item = all.find((i) => !i.isUserClub && i.clubId)!;
  return { ...item, player: { ...item.player, ...patch } };
};
const matches = (patch: Partial<Player>, filters: Partial<PlayerFilters>) =>
  matchesPlayerFilters(withPlayer(patch), { ...EMPTY_PLAYER_FILTERS, ...filters }, ctx);

describe('Filtri giocatori', () => {
  it('senza filtri mostra tutti, club e svincolati', () => {
    expect(search({})).toHaveLength(all.length);
    expect(all.some((i) => i.clubId === null)).toBe(true);
  });

  it('combina ruolo, età, altezza e nazionalità', () => {
    const found = search({ positions: ['PF', 'C'], includeSecondary: false, maxAge: 25, minHeight: 205 });
    expect(found.length).toBeGreaterThan(0);
    for (const { player: p } of found) {
      expect(['PF', 'C']).toContain(p.primaryPosition);
      expect(p.age).toBeLessThanOrEqual(25);
      expect(p.heightCm).toBeGreaterThanOrEqual(205);
    }
    expect(matches({ nationality: 'USA', naturalizedNationality: 'TUR' }, { nationality: 'TUR' })).toBe(true);
    expect(matches({ nationality: 'USA', naturalizedNationality: undefined }, { nationality: 'TUR' })).toBe(false);
  });

  it('usa le stime per chi non è osservato e i valori esatti per chi lo è', () => {
    const filters = { minOverall: 65, minPotential: 70, maxSalary: 200_000, attributes: [{ attribute: 'passing' as const, min: 60 }] };
    const found = search(filters);
    expect(found.length).toBeGreaterThan(0);
    for (const item of found) {
      expect(midpoint(getVisibleOverall(item, ctx))).toBeGreaterThanOrEqual(65);
      expect(midpoint(getVisiblePotential(item, ctx))).toBeGreaterThanOrEqual(70);
      expect(midpoint(getVisibleSalary(item, ctx))).toBeLessThanOrEqual(200_000);
      expect(midpoint(getVisibleAttribute(item, 'passing', ctx))).toBeGreaterThanOrEqual(60);
    }
    const known = makeCtx(all.map((i) => i.player.id));
    for (const { player: p } of search(filters, known)) {
      expect(p.overall).toBeGreaterThanOrEqual(65);
      expect(p.attributes.passing).toBeGreaterThanOrEqual(60);
      expect(p.salary).toBeLessThanOrEqual(200_000);
    }
  });

  it('filtra per medie stagionali, infortuni e contratto', () => {
    const { seasonStats } = withPlayer({}).player;
    const stats = { ...seasonStats, gamesPlayed: 10, points: 155 };
    expect(matches({ seasonStats: stats }, { minPoints: 15, minGames: 10 })).toBe(true);
    expect(matches({ seasonStats: stats }, { minPoints: 16 })).toBe(false);
    expect(matches({ seasonStats: { ...stats, gamesPlayed: 0 } }, { minPoints: 1 })).toBe(false);
    expect(matches({ injuryWeeks: 2 }, { onlyHealthy: true })).toBe(false);
    expect(matches({ contractYears: 1 }, { contract: 'EXPIRING' })).toBe(true);
    expect(matches({ contractYears: 1 }, { contract: 'MULTI' })).toBe(false);
    expect(search({ contract: 'EXPIRING' }).some((i) => i.clubId === null)).toBe(true);
  });

  it('cerca nomi senza badare ad accenti e maiuscole', () => {
    expect(matches({ firstName: 'Šarūnas', lastName: 'Đoković' }, { query: ' sarunas dok' })).toBe(true);
    expect(matches({ firstName: 'Šarūnas', lastName: 'Đoković' }, { query: 'zzz' })).toBe(false);
  });

  it('cerca le parole in qualunque ordine, anche con il club', () => {
    const name = { firstName: "D'Angelo", lastName: 'Smith-Rivera' };
    for (const query of ['smith dangelo', "d'angelo smith", 'rivera', 'SmithRivera D']) {
      expect(matches(name, { query }), query).toBe(true);
    }
    expect(matches(name, { query: `smith ${withPlayer({}).clubName}` })).toBe(true);
    expect(matches(name, { query: 'smith zzz' })).toBe(false);
  });

  it('trova anche la propria squadra e i giovani, e restringe per club', () => {
    const scoped = (patch: Partial<typeof EMPTY_SEARCH_SCOPE>) =>
      all.filter((i) => matchesSearchScope(i, { ...EMPTY_SEARCH_SCOPE, ...patch }));
    const youth = user.youthRoster ?? [];
    expect(youth.length).toBeGreaterThan(0);
    expect(scoped({})).toHaveLength(all.length);
    expect(scoped({ who: 'MINE' })).toHaveLength(user.roster.length + youth.length);
    expect(scoped({ who: 'MINE', squad: 'YOUTH' })).toHaveLength(youth.length);
    expect(scoped({ clubId: user.id, squad: 'FIRST' })).toHaveLength(user.roster.length);
    expect(scoped({ who: 'OTHERS' }).some((i) => i.isUserClub || !i.clubId)).toBe(false);
    expect(scoped({ who: 'FREE_AGENTS' }).every((i) => i.clubId === null)).toBe(true);
    expect(matches({ loanedFromTeamId: 'x' }, { contract: 'LOAN' })).toBe(true);
    expect(matches({ loanedFromTeamId: undefined }, { contract: 'LOAN' })).toBe(false);
  });

  it('ordina per valore visibile senza alterare la lista di partenza', () => {
    const before = all.map((i) => i.player.id);
    const heights = sortIndexedPlayers(all, 'height', 'desc', ctx).map((i) => i.player.heightCm);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
    const overalls = sortIndexedPlayers(all, 'overall', 'desc', ctx).map((i) => midpoint(getVisibleOverall(i, ctx)));
    expect(overalls).toEqual([...overalls].sort((a, b) => b - a));
    expect(all.map((i) => i.player.id)).toEqual(before);
  });

  it('ogni etichetta toglie solo il proprio filtro', () => {
    const filters: PlayerFilters = {
      ...EMPTY_PLAYER_FILTERS,
      minAge: 20,
      maxAge: 25,
      trait: 'playmaker',
      attributes: [
        { attribute: 'passing', min: 70 },
        { attribute: 'steals', min: 65 },
      ],
    };
    const labels = { local: 'Solo italiani', country: String };
    const active = describeActiveFilters(filters, labels);
    expect(active.map((a) => a.label)).toEqual([
      'Età 20–25',
      'Passaggi da 70',
      'Palle rubate da 65',
      'Regista',
    ]);
    for (const { id, clear } of active) {
      const rest = describeActiveFilters({ ...filters, ...clear }, labels).map((a) => a.id);
      expect(rest).toEqual(active.map((a) => a.id).filter((other) => other !== id));
    }
    expect(describeActiveFilters(EMPTY_PLAYER_FILTERS, labels)).toEqual([]);
  });

  it('le ricerche pronte trovano qualcuno in alto e in basso', () => {
    for (const [overall, salary] of [[75, 220_000], [52, 5_500]]) {
      for (const preset of getSearchPresets(overall, salary)) {
        expect(search(preset.filters).length, `${preset.id} ${overall}`).toBeGreaterThan(0);
      }
    }
  });

  it('mostra in riga i valori filtrati che non hanno una colonna', () => {
    const item = withPlayer({ heightCm: 201 });
    const filters = { ...EMPTY_PLAYER_FILTERS, minHeight: 200, attributes: [{ attribute: 'threePoint' as const, min: 60 }] };
    expect(getFilterHighlights(item, filters, 'overall', ctx, ['threePoint'])).toEqual(['201 cm']);
  });

  it('stima gli ingaggi bassi con cifre credibili', () => {
    for (const id of ['a', 'b', 'c', 'd']) {
      const est = getSalaryEstimate(5_000, id, 60);
      expect(est.min).toBeGreaterThan(0);
      expect(est.min).toBeLessThan(est.max);
      expect(est.max).toBeLessThan(9_000);
    }
    expect(formatSalaryEstimate({ min: 4500, max: 6500 })).toBe('4,5-6,5k €');
  });
});
