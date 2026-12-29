import { describe, expect, it } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import { MatchState, Tactics, Team } from '../types';
import { registerFoul } from './matchState';
import { initMatchState, simulateFullMatch, simulateNextPossession } from './matchSimulator';
import { appendGameToSeries, createIncomingOfferNews } from './seasonRoundEngine';

const teams = generateLeagueTeams();
const lba = teams.filter((t) => t.leagueId === 'ITA_LBA');

function playToEnd(
  state: MatchState,
  home: Team,
  away: Team,
  ...bench: [boolean, boolean, { home: boolean; away: boolean }]
): void {
  for (let i = 0; i < 500 && !state.finished; i++) {
    simulateNextPossession(state, home, away, ...bench);
  }
}

describe('Motore partita: regole e panchina', () => {
  it('con i cambi manuali rimpiazza chi esce per 5 falli e finisce sempre la partita', () => {
    const [home, away] = lba;
    for (let i = 0; i < 10; i++) {
      const state = initMatchState(`foul_${i}`, 1, home, away);
      for (const p of state.away.players.filter((x) => x.onCourt)) p.fouls = 4;
      for (let n = 0; n < 500 && !state.finished; n++) {
        simulateNextPossession(state, home, away, true, false, { home: true, away: false });
        const eligible = state.away.players.filter((p) => !p.fouledOut).length;
        const onCourt = state.away.players.filter((p) => p.onCourt && !p.fouledOut).length;
        expect(onCourt).toBe(Math.min(5, eligible));
      }
      expect(state.finished).toBe(true);
    }
  });

  it('non lascia mai una squadra con meno di 2 giocatori utilizzabili', () => {
    const state = initMatchState('all_out', 1, lba[0], lba[1]);
    for (let i = 0; i < 6; i++) {
      for (const p of state.home.players) registerFoul(state.home, p);
    }
    expect(state.home.players.filter((p) => !p.fouledOut)).toHaveLength(2);
  });

  it("l'IA non modifica la difesa scelta dall'utente, né in casa né in trasferta", () => {
    const [home, away] = lba;
    for (const userSide of ['home', 'away'] as const) {
      const state = initMatchState(`ai_${userSide}`, 1, home, away);
      const other = userSide === 'home' ? 'away' : 'home';
      state[other].score = 40;
      const { defense, defensiveIntensity } = state[userSide].tactics;
      const rules = JSON.stringify(state[userSide].opponentPlayerRules);
      playToEnd(state, home, away, true, true, {
        home: userSide !== 'home',
        away: userSide !== 'away',
      });
      expect(state[userSide].tactics.defense).toBe(defense);
      expect(state[userSide].tactics.defensiveIntensity).toBe(defensiveIntensity);
      expect(JSON.stringify(state[userSide].opponentPlayerRules)).toBe(rules);
    }
  });

  it("un possesso non supera i 24 secondi, 14 dopo un rimbalzo offensivo o una rimessa", () => {
    const slow = (t: Team): Team => ({
      ...t,
      tactics: { ...t.tactics, pace: 'Controllo', offensiveAggression: 'Gestione cronometro' },
    });
    const [home, away] = [slow(lba[0]), slow(lba[1])];
    const state = initMatchState('clock', 1, home, away);
    while (!state.finished) {
      const { quarter, clockRemaining, possessionOrigin } = state;
      simulateNextPossession(state, home, away);
      if (state.quarter !== quarter) continue;
      const limit =
        possessionOrigin === 'offensive_rebound' || possessionOrigin === 'sideline_foul' ? 14 : 24;
      expect(clockRemaining - state.clockRemaining).toBeLessThanOrEqual(limit);
    }
  });

  it("l'inerzia è a somma zero e non satura per entrambe le squadre", () => {
    const state = simulateFullMatch('momentum', 1, lba[0], lba[1]);
    expect(state.home.momentum + state.away.momentum).toBeCloseTo(0, 5);
  });
});

describe('Motore partita: bilanciamento tattico', () => {
  const winRate = (patch: Partial<Tactics>, games = 400): number => {
    let wins = 0;
    for (let i = 0; i < games; i++) {
      const team = lba[i % lba.length];
      const tester: Team = { ...team, tactics: { ...team.tactics, ...patch } };
      const rival: Team = { ...team, id: `${team.id}_rival` };
      const atHome = i % 2 === 0;
      const res = simulateFullMatch('bal', 1, atHome ? tester : rival, atHome ? rival : tester);
      if (res.home.score > res.away.score === atHome) wins++;
    }
    return wins / games;
  };

  // Margine ampio (~4 deviazioni standard) per restare stabile con partite casuali
  it.each<[string, Partial<Tactics>]>([
    ['Motion', { offensiveFocus: 'Motion' }],
    ['Pressing', { defense: 'Pressing' }],
    ['Trap', { pnrCoverage: 'Trap' }],
    ['Raddoppia Stella', { opponentFocus: 'Raddoppia Stella' }],
  ])('%s non è una scelta dominante a parità di roster', (_, patch) => {
    const rate = winRate(patch);
    expect(rate).toBeGreaterThan(0.38);
    expect(rate).toBeLessThan(0.64);
  });
});

describe('Motore partita: punteggi realistici', () => {
  const averagePoints = (patch: Partial<Tactics>, games = 120): number => {
    let points = 0;
    for (let i = 0; i < games; i++) {
      const [home, away] = [lba[i % lba.length], lba[(i + 1) % lba.length]].map((t) => ({
        ...t,
        tactics: { ...t.tactics, ...patch },
      }));
      const res = simulateFullMatch('pts', 1, home, away);
      for (const side of [res.home, res.away]) {
        points += side.quarterScores.slice(0, 4).reduce((sum, q) => sum + q, 0);
      }
    }
    return points / (games * 2);
  };

  it('le scelte veloci non si sommano fino a punteggi fuori scala', () => {
    const fastest = averagePoints({
      pace: 'Run & Gun',
      defense: 'Pressing',
      offensiveFocus: 'Transizione',
      offensiveAggression: 'Tiro rapido',
    });
    expect(fastest).toBeGreaterThan(82);
    expect(fastest).toBeLessThan(98);
  });

  it('il ritmo controllato abbassa il punteggio restando credibile', () => {
    const slow = averagePoints({ pace: 'Controllo' });
    expect(slow).toBeGreaterThan(63);
    expect(slow).toBeLessThan(79);
  });
});

describe('Giornata condivisa tra partita live e calendario', () => {
  it('aggiorna la serie e proclama la vincitrice al numero di gare necessario', () => {
    const result = simulateFullMatch('po', 31, lba[0], lba[1], true);
    const winnerId =
      result.home.score > result.away.score ? result.home.teamId : result.away.teamId;
    const series = {
      id: 's1',
      stage: 'Quarti' as const,
      higherSeedId: lba[0].id,
      lowerSeedId: lba[1].id,
      higherSeedWins: 0,
      lowerSeedWins: 0,
      bestOf: 3 as const,
      games: [],
    };
    const first = appendGameToSeries(series, result, 's1_g1', '2027-05-01');
    expect(first.winnerId).toBeUndefined();
    const second = appendGameToSeries(first, result, 's1_g2', '2027-05-03');
    expect(second.winnerId).toBe(winnerId);
    expect(second.games).toHaveLength(2);
  });

  it('distingue una richiesta di prestito da un buyout', () => {
    const base = { playerName: 'M. Rossi', fromTeamName: 'Trieste', buyoutAmount: 90000 };
    type Offer = Parameters<typeof createIncomingOfferNews>[0];
    expect(createIncomingOfferNews({ ...base, offerType: 'loan' } as Offer, 5).title).toContain('Prestito');
    expect(createIncomingOfferNews({ ...base, offerType: 'buyout' } as Offer, 5).title).toContain('Buyout');
  });
});
