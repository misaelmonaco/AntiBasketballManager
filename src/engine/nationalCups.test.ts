import { describe, expect, it } from 'vitest';
import { validateRoster6Plus6 } from './ratings';
import { generateFreeAgents, generateLeagueTeams, generateSchedule } from '../data/generator';
import { getLeagueConfig } from '../data/teams';
import {
  getHalfwayRoundForLeague,
  getNationalCupWeekDates,
  getRoundDate,
} from './calendarUtils';
import { createInitialEuroCompetitions } from './competitionsEngine';
import {
  createInitialNationalCups,
  getNextUserNationalCupMatch,
  initializeNationalCupsIfReady,
  NATIONAL_CUPS_CATALOG,
  simulateNationalCupMatchesForDate,
} from './nationalCupEngine';
import { simulateFullMatch } from './matchSimulator';
import { computeStandings } from './seasonEngine';
import { initYouthLeague } from './youthLeagueEngine';
import { useGameStore } from '../store/gameStore';
import type { CareerSave } from '../types';

function utcDayOf(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

describe('Coppe Nazionali di Categoria — Sosta Settimanale & Final Eight LIVE', () => {
  it('1. Calcola settimana Final Eight (Mar/Gio/Dom) senza sovrapposizioni con campionato né Eurocoppe su tutte le lunghezze di lega', () => {
    for (const totalRounds of [22, 26, 30, 34, 38]) {
      const week = getNationalCupWeekDates(2026, totalRounds);
      expect(week.halfwayRound).toBe(getHalfwayRoundForLeague(totalRounds));
      expect(utcDayOf(week.quarterfinalsDate)).toBe(2); // Martedì
      expect(utcDayOf(week.semifinalsDate)).toBe(4); // Giovedì
      expect(utcDayOf(week.finalDate)).toBe(0); // Domenica

      // Nessuna giornata di regular season cade dentro la settimana di Coppa
      for (let r = 1; r <= totalRounds; r++) {
        const rd = getRoundDate(2026, r, totalRounds);
        const insideCupWeek = rd >= week.cupWeekStart && rd <= week.finalDate;
        expect(insideCupWeek).toBe(false);
      }

      // Nessuna gara EuroLega o EuroCup cade dentro la settimana di Coppa della lega
      const teams = generateLeagueTeams();
      const euros = createInitialEuroCompetitions(teams, 2026, week.cupWeekStart);
      for (const comp of [euros.EL, euros.EC]) {
        for (const m of comp.matches ?? []) {
          if (!m.date) continue;
          const overlap = m.date >= week.cupWeekStart && m.date <= week.finalDate;
          expect(overlap).toBe(false);
        }
      }
    }
  });

  it('2. Serie B Nazionale: qualifica le prime 4 del Girone A + prime 4 del Girone B con incroci ai Quarti dopo G17', () => {
    const teams = generateLeagueTeams();
    const rawSchedule = generateSchedule(teams);

    // Simula i primi 17 turni di ITA_B e ITA_B2
    const teamMap = new Map(teams.map((t) => [t.id, t]));
    const schedule = rawSchedule.map((g) => {
      if (
        (g.leagueId === 'ITA_B' || g.leagueId === 'ITA_B2') &&
        g.round <= 17
      ) {
        const sim = simulateFullMatch(
          g.id,
          g.round,
          teamMap.get(g.homeTeamId)!,
          teamMap.get(g.awayTeamId)!,
          false
        );
        return {
          ...g,
          played: true,
          homeScore: sim.home.score,
          awayScore: sim.away.score,
        };
      }
      return g;
    });

    const bWeek = getNationalCupWeekDates(2026, getLeagueConfig('ITA_B').totalRounds);
    const res = initializeNationalCupsIfReady({
      teams,
      schedule,
      currentDate: bWeek.halfwaySunday,
      seasonYear: 2026,
      observerMode: true,
    });

    const bCup = res.nationalCups.ITA_B_CUP;
    expect(bCup.started).toBe(true);
    expect(bCup.halfwayRound).toBe(17);
    expect(bCup.matches).toHaveLength(4);
    expect(utcDayOf(bCup.quarterfinalsDate!)).toBe(2);
    expect(utcDayOf(bCup.semifinalsDate!)).toBe(4);
    expect(utcDayOf(bCup.finalDate!)).toBe(0);

    const top4A = new Set(
      computeStandings(
        teams.filter((t) => t.leagueId === 'ITA_B'),
        schedule.filter((g) => g.leagueId === 'ITA_B')
      )
        .slice(0, 4)
        .map((r) => r.teamId)
    );
    const top4B = new Set(
      computeStandings(
        teams.filter((t) => t.leagueId === 'ITA_B2'),
        schedule.filter((g) => g.leagueId === 'ITA_B2')
      )
        .slice(0, 4)
        .map((r) => r.teamId)
    );

    const qfTeamIds = bCup.matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]);
    expect(qfTeamIds.filter((id) => top4A.has(id))).toHaveLength(4);
    expect(qfTeamIds.filter((id) => top4B.has(id))).toHaveLength(4);
    // Verifica incroci Gir. A vs Gir. B in ogni Quarto
    for (const qf of bCup.matches) {
      const homeInA = top4A.has(qf.homeTeamId);
      const awayInB = top4B.has(qf.awayTeamId);
      const homeInB = top4B.has(qf.homeTeamId);
      const awayInA = top4A.has(qf.awayTeamId);
      expect((homeInA && awayInB) || (homeInB && awayInA)).toBe(true);
    }
  });

  it('3. Progressione Mar -> Gio -> Dom e giocabilità LIVE con stesse regole di referto del campionato', () => {
    expect(NATIONAL_CUPS_CATALOG.length).toBe(13);

    const teams = generateLeagueTeams();
    const lbaTeams = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
    const rawSchedule = generateSchedule(teams);
    const teamMap = new Map(teams.map((t) => [t.id, t]));

    // Simula le prime 15 giornate LBA
    const schedule = rawSchedule.map((g) => {
      if ((g.leagueId ?? 'ITA_LBA') === 'ITA_LBA' && g.round <= 15) {
        const sim = simulateFullMatch(
          g.id,
          g.round,
          teamMap.get(g.homeTeamId)!,
          teamMap.get(g.awayTeamId)!,
          false
        );
        return {
          ...g,
          played: true,
          homeScore: sim.home.score,
          awayScore: sim.away.score,
        };
      }
      return g;
    });

    const lbaTop8 = computeStandings(
      lbaTeams,
      schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === 'ITA_LBA')
    ).slice(0, 8);
    // Prende come utente la prima delle otto con il referto in regola (non tutti i roster reali lo sono col 6+6)
    const userTeamId = lbaTop8.find(
      (row) => validateRoster6Plus6(teamMap.get(row.teamId)!.roster, 'ITA_LBA').valid
    )!.teamId;
    const lbaWeek = getNationalCupWeekDates(2026, 30);

    const initCups = initializeNationalCupsIfReady({
      nationalCups: createInitialNationalCups(2026),
      teams,
      schedule,
      currentDate: lbaWeek.halfwaySunday,
      seasonYear: 2026,
      userTeamId,
      observerMode: false,
    });

    const lbaCup = initCups.nationalCups.ITA_LBA_CUP;
    expect(lbaCup.started).toBe(true);
    expect(lbaCup.finished).toBe(false);
    expect(lbaCup.matches).toHaveLength(4);
    expect(lbaCup.matches.every((m) => m.date === lbaWeek.quarterfinalsDate)).toBe(true);

    // Simula Martedì (solo Quarti) -> sblocca Semifinali di Giovedì
    const tuesdaySim = simulateNationalCupMatchesForDate({
      nationalCups: initCups.nationalCups,
      teams,
      currentDate: lbaWeek.quarterfinalsDate,
      observerMode: true,
    });
    const afterTueCup = tuesdaySim.nationalCups.ITA_LBA_CUP;
    expect(afterTueCup.matches.filter((m) => m.stage === 'Quarti' && m.played)).toHaveLength(4);
    expect(afterTueCup.matches.filter((m) => m.stage === 'Semifinali' && !m.played)).toHaveLength(2);
    expect(afterTueCup.finished).toBe(false);

    const rawEuros = createInitialEuroCompetitions(teams, 2026, lbaWeek.cupWeekStart);
    const syncedEuros = {
      EL: {
        ...rawEuros.EL,
        matches: (rawEuros.EL.matches ?? []).map((m) =>
          m.date && m.date <= lbaWeek.halfwaySunday ? { ...m, played: true } : m
        ),
      },
      EC: {
        ...rawEuros.EC,
        matches: (rawEuros.EC.matches ?? []).map((m) =>
          m.date && m.date <= lbaWeek.halfwaySunday ? { ...m, played: true } : m
        ),
      },
    };

    // Verifica flusso LIVE tramite store (utente gioca Quarto di Finale)
    const career: CareerSave = {
      version: 5,
      slotId: 'slot_ncup_live',
      slotName: 'Test National Cup LIVE',
      savedAt: '2027-01-10T10:00:00.000Z',
      managerName: 'Coach Coppa',
      seasonYear: 2026,
      currentRound: 16,
      currentDate: lbaWeek.halfwaySunday,
      phase: 'regular',
      userTeamId,
      teams,
      freeAgents: generateFreeAgents(20),
      staffMarket: [],
      schedule,
      friendlies: [],
      playoffs: [],
      coppaItalia: {
        seasonYear: 2026,
        started: true,
        finished: false,
        matches: lbaCup.matches,
      },
      nationalCups: initCups.nationalCups,
      euroLeagues: syncedEuros,
      incomingOffers: [],
      incomingTradeProposals: [],
      pendingFreeAgentOffers: [],
      recentFreeAgentOutcomes: [],
      activeScouting: [],
      scoutedPlayerIds: [],
      messages: [],
      news: [],
      awardsHistory: [],
      youthLeague: initYouthLeague(teams, 'ITA_LBA', 2026, userTeamId),
    };

    useGameStore.setState({ career, liveMatch: null, screen: 'dashboard' });

    const nextCupInfo = getNextUserNationalCupMatch(useGameStore.getState().career!);
    expect(nextCupInfo).not.toBeNull();
    expect(nextCupInfo!.cupId).toBe('ITA_LBA_CUP');
    expect(nextCupInfo!.match.stage).toBe('Quarti');

    // Forza rosa non conforme 6+6 (solo 4 attivi) per verificare che la Coppa applichi le regole di lega
    useGameStore.setState((s) => ({
      career: s.career
        ? {
            ...s.career,
            teams: s.career.teams.map((t) =>
              t.id === userTeamId
                ? {
                    ...t,
                    roster: t.roster.map((p, idx) => ({
                      ...p,
                      rosterSlot: idx < 4 ? ('starter' as const) : ('reserve' as const),
                    })),
                  }
                : t
            ),
          }
        : null,
    }));
    const rejectedStart = useGameStore.getState().startUserMatch();
    expect(rejectedStart.ok).toBe(false);

    // Ripristina rosa conforme e gioca LIVE il Quarto di Finale
    useGameStore.setState({ career, liveMatch: null, screen: 'dashboard', rosterComplianceModalOpen: false });
    const started = useGameStore.getState().startUserMatch();
    expect(started.ok).toBe(true);
    expect(useGameStore.getState().liveMatch?.nationalCupId).toBe('ITA_LBA_CUP');
    expect(useGameStore.getState().liveMatch?.nationalCupStage).toBe('Quarti');

    useGameStore.getState().simulateLiveMatchToEnd();
    useGameStore.getState().completeLiveMatchAndAdvance();

    const postCareer = useGameStore.getState().career!;
    const postCup = postCareer.nationalCups!.ITA_LBA_CUP!;
    expect(postCup.matches.filter((m) => m.stage === 'Quarti' && m.played)).toHaveLength(4);
    expect(postCup.matches.filter((m) => m.stage === 'Semifinali')).toHaveLength(2);
    expect(postCup.matches.some((m) => m.stage === 'Quarti' && Boolean(m.summary))).toBe(true);
    expect(postCareer.currentDate).toBe(lbaWeek.quarterfinalsDate);
    expect(postCareer.currentRound).toBe(16); // Il campionato non è avanzato!
  });
});
