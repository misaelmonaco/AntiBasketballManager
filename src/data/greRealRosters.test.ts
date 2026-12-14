import { describe, expect, it } from 'vitest';
import { createInitialEuroCompetitions } from '../engine/competitionsEngine';
import { isPlayerEligibleForSlot } from '../engine/ratings';
import { generateLeagueTeams, generateSchedule } from './generator';
import { GRE_REAL_ROSTERS } from './greRealRosters';

describe('Greek Basket League (GRE_GBL) — Roster Reali & Club Fittizi', () => {
  const allTeams = generateLeagueTeams();
  const greTeams = allTeams.filter((t) => t.leagueId === 'GRE_GBL');

  it('carica tutte le 12 squadre greche con i nomi fittizi richiesti e 177 giocatori totali', () => {
    expect(greTeams.length).toBe(12);

    const expectedNames: Record<string, string> = {
      gre_olympiacos: 'Piraeus Reds',
      gre_panathinaikos: 'Athens Greens',
      gre_aek: 'Athens Yellows',
      gre_paok: 'Thessaloniki Blacks',
      gre_aris: 'Thessaloniki Gods',
      gre_peristeri: 'West Athens Peristeri',
      gre_promitheas: 'Patras Flames',
      gre_kolossos: 'Rhodes Colossus',
      gre_maroussi: 'North Athens Maroussi',
      gre_karditsa: 'Thessaly Karditsa',
      gre_lavrio: 'Attica Lavrio',
      gre_panionios: 'Nea Smyrni Panthers',
    };

    for (const [id, name] of Object.entries(expectedNames)) {
      const team = greTeams.find((t) => t.id === id);
      expect(team).toBeDefined();
      expect(team!.name).toBe(name);
      expect(team!.roster.length).toBe(GRE_REAL_ROSTERS[id].length);
    }

    const totalPlayers = greTeams.reduce((s, t) => s + t.roster.length, 0);
    expect(totalPlayers).toBe(177);

    for (const p of greTeams.flatMap((t) => t.roster)) {
      expect(p.age).toBeGreaterThanOrEqual(15);
      expect(p.age).toBeLessThanOrEqual(42);
      expect(p.potential).toBeGreaterThanOrEqual(p.overall);
    }
  });

  it('genera un calendario Berger a 22 giornate con alternanza perfetta C/T per il club utente in Grecia', () => {
    const userId = 'gre_panathinaikos';
    const schedule = generateSchedule(greTeams, userId);
    expect(schedule.length).toBe(12 * 11);

    const userGames = schedule
      .filter((g) => g.homeTeamId === userId || g.awayTeamId === userId)
      .sort((a, b) => a.round - b.round);
    expect(userGames.length).toBe(22);

    for (let i = 1; i < userGames.length; i++) {
      const prevHome = userGames[i - 1].homeTeamId === userId;
      const currHome = userGames[i].homeTeamId === userId;
      expect(currHome).not.toBe(prevHome);
    }
  });

  it('inizializza EuroLega (20) ed EuroCup (32) con i club greci qualificati', () => {
    const euro = createInitialEuroCompetitions(allTeams);
    expect(euro.EL.standings).toHaveLength(20);
    expect(euro.EC.standings).toHaveLength(32);
  });

  it('costruisce quintetti base posizionali coerenti (nessun PG da Centro) su Piraeus Reds e tutta la lega greca', () => {
    for (const team of greTeams) {
      const starters = team.roster.filter((p) => p.rosterSlot === 'starter');
      expect(starters).toHaveLength(5);
      for (const s of starters) {
        expect(s.starterSlot).toBeDefined();
        expect(isPlayerEligibleForSlot(s, s.starterSlot!)).toBe(true);
      }
    }

    const oly = greTeams.find((t) => t.id === 'gre_olympiacos')!;
    const olyCenter = oly.roster.find(
      (p) => p.rosterSlot === 'starter' && p.starterSlot === 'C'
    );
    expect(olyCenter).toBeDefined();
    expect(['C', 'PF']).toContain(olyCenter!.primaryPosition);
  });
});
