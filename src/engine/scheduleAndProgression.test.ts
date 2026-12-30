import { describe, expect, it } from 'vitest';
import {
  generateFreeAgents,
  generateLeagueTeams,
  generateNcaaFreeAgents,
  generateSchedule,
  generateYouthIntakePlayers,
} from '../data/generator';
import { Team } from '../types';
import { initMatchState, simulateNextPossession } from './matchSimulator';
import {
  applySeasonAgeAndDevelopment,
  buildOffseasonProgressionReportMessage,
  generateInitialPotential,
  getEffectivePotential,
  getPotentialEstimate,
} from './playerProgressionEngine';
import { LEAGUES } from '../data/teams';
import { CURRENT_SAVE_VERSION, migrateCareerSave } from './saveMigration';
import { computeStandings, createLbaPlayoutSeries, createPlayoffQuarterfinals } from './seasonEngine';
import { computeSeasonMovements } from './seasonTransition';
import {
  generateOffersForLoanList,
  generateOffersForTransferList,
} from './transferEvaluationEngine';
import {
  advanceDailyIndividualTrainingPrograms,
  createIndividualTrainingProgram,
} from './trainingProgramEngine';
import { getScoutingDurationDays } from './scoutingEngine';
import {
  autoFillAndBalanceUserRotation,
  calculateOverall,
  getLocalFilterLabelForLeague,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
  validateRoster6Plus6,
} from './ratings';
import { addDays } from './calendarUtils';
import { runCpuOffseasonWave } from './cpuMarketEngine';
import { evaluateDynamicContractProposal } from './contractNegotiationEngine';
import { useGameStore } from '../store/gameStore';

describe('Calendario Berger, Simulazione per Quarti, Potenziale & Dinamica Overall', () => {
  const teams = generateLeagueTeams();
  const lbaTeams = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');

  it('genera un calendario Berger con alternanza perfetta Casa/Trasferta per la squadra utente e zero strisce da 3 per tutta la lega', () => {
    const userTeamId = lbaTeams[3].id;
    const schedule = generateSchedule(lbaTeams, userTeamId);
    const totalRounds = (lbaTeams.length - 1) * 2;

    expect(schedule.length).toBe((lbaTeams.length * (lbaTeams.length - 1)));

    // 1. La squadra prioritaria (utente) ha alternanza 100% rigorosa C-T-C-T su tutte le 30 giornate
    const userGames = schedule
      .filter((g) => g.homeTeamId === userTeamId || g.awayTeamId === userTeamId)
      .sort((a, b) => a.round - b.round);
    expect(userGames.length).toBe(totalRounds);
    for (let i = 1; i < userGames.length; i++) {
      const prevHome = userGames[i - 1].homeTeamId === userTeamId;
      const currHome = userGames[i].homeTeamId === userTeamId;
      expect(currHome).not.toBe(prevHome);
    }

    // 2. Nessuna squadra della lega ha mai 3 partite consecutive in casa o 3 consecutive in trasferta
    for (const team of lbaTeams) {
      const tGames = schedule
        .filter((g) => g.homeTeamId === team.id || g.awayTeamId === team.id)
        .sort((a, b) => a.round - b.round);
      expect(tGames.length).toBe(totalRounds);

      let maxStreak = 1;
      let currStreak = 1;
      for (let i = 1; i < tGames.length; i++) {
        const prevHome = tGames[i - 1].homeTeamId === team.id;
        const currHome = tGames[i].homeTeamId === team.id;
        if (currHome === prevHome) {
          currStreak += 1;
          maxStreak = Math.max(maxStreak, currStreak);
        } else {
          currStreak = 1;
        }
      }
      expect(maxStreak).toBeLessThanOrEqual(2);
    }
  });

  it('permette di simulare un singolo quarto alla volta fermandosi alla sirena di fine periodo', () => {
    const home = lbaTeams[0];
    const away = lbaTeams[1];
    const state = initMatchState('q_test_1', 1, home, away);

    expect(state.quarter).toBe(1);

    // Simula solo il 1° quarto
    let safety = 0;
    while (!state.finished && state.quarter === 1 && safety < 220) {
      simulateNextPossession(state, home, away, true);
      safety += 1;
    }

    expect(state.finished).toBe(false);
    expect(state.quarter).toBe(2);
    expect(state.clockRemaining).toBe(600);
    expect(state.home.quarterScores[0] + state.away.quarterScores[0]).toBeGreaterThan(15);
    expect(state.home.quarterScores[1]).toBe(0);
    expect(state.away.quarterScores[1]).toBe(0);
  });

  it('gestisce Potenziale, crescita giovani con minuti e declino fisico dei veterani 33+', () => {
    const youngPot = generateInitialPotential({ age: 19, overall: 66, seedKey: 'u19_a' });
    const vetPot = generateInitialPotential({ age: 33, overall: 77, seedKey: 'vet_a' });
    expect(youngPot).toBeGreaterThan(66);
    expect(vetPot).toBe(77);

    const basePlayer = lbaTeams[0].roster[0];

    // Giovane 20enne ad alto potenziale che gioca 26 min/gara -> cresce
    const youngStar = {
      ...basePlayer,
      id: 'young_star_test',
      age: 20,
      overall: 68,
      potential: 84,
      personality: 'Professionista' as const,
      seasonStats: {
        ...basePlayer.seasonStats,
        gamesPlayed: 28,
        minutes: 28 * 26,
        pir: 28 * 14,
      },
    };
    const youngRes = applySeasonAgeAndDevelopment({
      player: youngStar,
      trainingLevel: 4,
      scoutRating: 80,
      managerYouthDev: 16,
      isUserTeam: true,
      rng: () => 0.55,
    });
    expect(youngRes.ovrDelta).toBeGreaterThan(0);
    expect(youngRes.player.overall).toBeGreaterThan(youngStar.overall);
    expect(youngRes.player.lastOvrDelta).toBe(youngRes.ovrDelta);

    // Veterano 35enne -> calo OVR centrato su atletismo/stamina, tiro da 3 preservato
    const vetAttrs = {
      ...basePlayer.attributes,
      athleticism: 78,
      stamina: 80,
      threePoint: 84,
      freeThrow: 86,
    };
    const veteran = {
      ...basePlayer,
      id: 'vet_decline_test',
      age: 35,
      attributes: vetAttrs,
      overall: basePlayer.overall,
      potential: basePlayer.overall,
    };
    let seed = 13;
    const detRng = () => {
      seed = (seed * 37 + 17) % 100;
      return seed / 100;
    };
    const vetRes = applySeasonAgeAndDevelopment({
      player: veteran,
      medicalLevel: 1,
      fitnessRating: 60,
      rng: detRng,
    });
    expect(vetRes.ovrDelta).toBeLessThan(0);
    expect(vetRes.player.attributes.athleticism).toBeLessThan(veteran.attributes.athleticism);
    expect(vetRes.player.attributes.threePoint).toBe(veteran.attributes.threePoint);
    expect(vetRes.player.attributes.freeThrow).toBe(veteran.attributes.freeThrow);

    // Fog of war potenziale + report offseason
    const est = getPotentialEstimate(youngStar, 75);
    expect(est.min).toBeGreaterThanOrEqual(youngStar.overall);
    expect(est.max).toBeGreaterThanOrEqual(est.min);

    const report = buildOffseasonProgressionReportMessage({
      teamName: lbaTeams[0].name,
      seasonYear: 2027,
      date: '2027-07-01',
      roster: [youngRes.player, vetRes.player],
    });
    expect(report).not.toBeNull();
    expect(report!.body).toContain('GIOCATORI IN CRESCITA');
    expect(report!.body).toContain('CALI ANAGRAFICI');
  });

  it('rigenera automaticamente potential nei salvataggi legacy tramite migrateCareerSave', () => {
    const legacyTeams = lbaTeams.map((t) => ({
      ...t,
      roster: t.roster.map((p) => ({
        ...p,
        potential: undefined,
      })),
    }));

    const migrated = migrateCareerSave({
      version: 1,
      slotId: 'legacy_pot_test',
      slotName: 'Legacy Pot',
      savedAt: new Date().toISOString(),
      managerName: 'Coach Test',
      userTeamId: legacyTeams[0].id,
      seasonYear: 2026,
      currentRound: 1,
      phase: 'regular',
      teams: legacyTeams,
      freeAgents: [],
      staffMarket: [],
      scoutedPlayerIds: [],
      activeScouting: [],
      incomingOffers: [],
      schedule: [],
      playoffs: [],
      news: [],
      messages: [],
    });

    for (const p of migrated.teams.flatMap((t) => t.roster)) {
      expect(typeof p.potential).toBe('number');
      expect(getEffectivePotential(p)).toBeGreaterThanOrEqual(p.overall);
    }
  });

  it('fa crescere autonomamente il Vivaio U19 senza malus tribuna e avanza i piani individuali U19', () => {
    const team = lbaTeams[0];
    // OVR coerente con le abilità: il motore lo ricalcola da lì, un valore imposto falserebbe la crescita
    const youth = team.youthRoster![0];
    const youthOverall = calculateOverall(youth.attributes, youth.primaryPosition);
    const u19 = {
      ...youth,
      age: 18,
      overall: youthOverall,
      potential: youthOverall + 18,
      seasonStats: {
        ...team.youthRoster![0].seasonStats,
        gamesPlayed: 0,
        minutes: 0,
      },
    };

    let rngStep = 0.13;
    // 1. In offseason con isYouthSquad=true cresce e NON perde potenziale anche con 0 gare in Prima Squadra
    const offseasonYouth = applySeasonAgeAndDevelopment({
      player: u19,
      youthLevel: 4,
      trainingLevel: 3,
      isYouthSquad: true,
      // Sequenza fissa ma varia: con un valore costante i punti finirebbero tutti su una sola abilità
      rng: () => (rngStep = (rngStep + 0.37) % 1),
    });
    expect(offseasonYouth.ovrDelta).toBeGreaterThan(0);
    expect(offseasonYouth.potDelta).toBeGreaterThanOrEqual(0);

    // 2. Programma individuale assegnato a un giocatore in youthRoster avanza e si completa regolarmente
    const progRes = createIndividualTrainingProgram(u19, {
      focus: 'Tiro da 3',
      intensity: 'Moderata',
      duration: '1_week',
      startDate: '2026-10-01',
    });
    expect(progRes.ok).toBe(true);

    let simTeams: Team[] = [
      {
        ...team,
        youthRoster: [{ ...u19, trainingProgram: progRes.program! }],
      },
    ];
    let completedCount = 0;
    for (let d = 1; d <= 7; d++) {
      const step = advanceDailyIndividualTrainingPrograms({
        teams: simTeams,
        userTeamId: team.id,
        currentDate: `2026-10-0${d + 1}`,
        round: 1,
        managerYouthDev: 15,
      });
      simTeams = step.teams;
      completedCount += step.completedSummaries.length;
    }

    expect(completedCount).toBe(1);
    const afterU19 = simTeams[0].youthRoster![0];
    expect(afterU19.trainingProgram).toBeNull();
    expect(afterU19.attributes.threePoint).toBeGreaterThan(u19.attributes.threePoint);
  });

  it('rispetta la gerarchia italiana: B2 (3 Conference / 6 gironi, PO Bo3, 4 promosse), B-A/B-B (PO 1-8 + ultime 2 giù), A2 (1ª + PO 2-9, 19ª-20ª giù) e LBA (16ª + Playout 14ª vs 15ª)', () => {
    const b2A = LEAGUES.find((l) => l.id === 'ITA_B2_A')!;
    const bA = LEAGUES.find((l) => l.id === 'ITA_B')!;
    const bB = LEAGUES.find((l) => l.id === 'ITA_B2')!;

    expect(b2A.name).toBe('Serie B2 (Nord • Gir. A)');
    expect(b2A.shortName).toBe('B2-A');
    expect(b2A.playoffTeams).toBe(8);
    expect(b2A.teamsCount).toBe(15);
    expect(b2A.relegationSpots).toBe(0);

    expect(bA.playoffTeams).toBe(8);
    expect(bA.promotionSpots).toBe(1);
    expect(bA.relegationSpots).toBe(2);
    expect(bB.playoffTeams).toBe(8);
    expect(bB.promotionSpots).toBe(1);
    expect(bB.relegationSpots).toBe(2);

    const lbaStandings = computeStandings(
      lbaTeams,
      generateSchedule(lbaTeams, lbaTeams[0].id)
    );
    expect(createPlayoffQuarterfinals(lbaStandings, 'ITA_B2_A')).toEqual([]);

    const playout = createLbaPlayoutSeries(lbaStandings);
    expect(playout).toBeDefined();
    expect(playout!.stage).toBe('Playout');
    expect(playout!.bestOf).toBe(3);
    expect(playout!.higherSeedId).toBe(lbaStandings[13].teamId);
    expect(playout!.lowerSeedId).toBe(lbaStandings[14].teamId);

    const movements = computeSeasonMovements(teams, [], 'ITA_LBA', lbaStandings[0].teamId, {
      ...playout!,
      winnerId: playout!.lowerSeedId, // 15ª vince il playout -> 14ª retrocede
    });

    expect(movements.promotedToLba).toHaveLength(2);
    expect(movements.relegatedFromLba).toHaveLength(2);
    expect(movements.relegatedFromLba.map((t) => t.id)).toContain(lbaStandings[15].teamId);
    expect(movements.relegatedFromLba.map((t) => t.id)).toContain(lbaStandings[13].teamId);
    expect(movements.relegatedFromLba.map((t) => t.id)).not.toContain(lbaStandings[14].teamId);

    expect(movements.promotedToA2).toHaveLength(2);
    expect(movements.relegatedFromA2).toHaveLength(2);
    expect(movements.promotedToB).toHaveLength(4);
    expect(movements.relegatedFromB).toHaveLength(4);
  });

  it('generateYouthIntakePlayers genera 2 nuovi giovani tra 17 e 18 anni per la nuova stagione', () => {
    const intake = generateYouthIntakePlayers(72, 2, 2027, 2);
    expect(intake).toHaveLength(2);
    for (const yp of intake) {
      expect(yp.age).toBeGreaterThanOrEqual(17);
      expect(yp.age).toBeLessThanOrEqual(18);
      expect(yp.birthDate.endsWith(`/${2027 - yp.age}`)).toBe(true);
      expect(yp.targetMinutes).toBe(0);
      expect(yp.potential).toBeGreaterThanOrEqual(yp.overall);
    }
  });

  it('esclude i giocatori in prestito dalle offerte di buyout e genera offerte di prestito per la Lista Prestiti', () => {
    const userTeam = lbaTeams[0];
    const rivalWithCap = lbaTeams.slice(1).map((t) => ({
      ...t,
      budget: t.budget + 2_000_000,
    }));
    const loanedPlayer = {
      ...userTeam.roster[0],
      onTransferList: true,
      loanedFromTeamId: 'other_club',
      loanedFromTeamName: 'Other Club',
    };
    const ownLoanListed = {
      ...userTeam.roster[1],
      loanedFromTeamId: undefined,
      onTransferList: false,
      onLoanList: true,
      overall: 74,
      salary: 60000,
      isItalianFormation: true,
    };
    const modifiedUserTeam = {
      ...userTeam,
      roster: [loanedPlayer, ownLoanListed, ...userTeam.roster.slice(2)],
    };

    const buyoutOffers = generateOffersForTransferList(
      [modifiedUserTeam, ...rivalWithCap],
      modifiedUserTeam,
      5,
      [],
      2
    );
    expect(buyoutOffers.some((o) => o.playerId === loanedPlayer.id)).toBe(false);

    const loanOffers = generateOffersForLoanList(
      [modifiedUserTeam, ...rivalWithCap],
      modifiedUserTeam,
      5,
      [],
      2
    );
    expect(loanOffers.length).toBeGreaterThanOrEqual(1);
    expect(loanOffers[0].offerType).toBe('loan');
    expect(loanOffers[0].playerId).toBe(ownLoanListed.id);
    expect(loanOffers[0].buyoutAmount).toBe(0);
    expect([50, 75, 100]).toContain(loanOffers[0].loanSalarySharePct);
  });

  it('previene omonimie tra giocatori giovanili e free agent autogenerati', () => {
    const freshTeams = generateLeagueTeams();
    const freshFreeAgents = generateFreeAgents(170);
    const allGeneratedYouthAndFa = [
      ...freshTeams.flatMap((t) => t.youthRoster ?? []),
      ...freshFreeAgents,
    ];
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const p of allGeneratedYouthAndFa) {
      const key = `${p.firstName.trim().toLowerCase()} ${p.lastName.trim().toLowerCase()}`;
      if (seen.has(key)) duplicates.push(key);
      seen.add(key);
    }
    expect(duplicates).toEqual([]);
  });

  it('rende disponibili i 146 prospetti NCAA del CSV tra il 2° e il 5° anno di simulazione', () => {
    expect(generateNcaaFreeAgents(2026)).toHaveLength(0);
    expect(generateNcaaFreeAgents(2031)).toHaveLength(0);

    const y2 = generateNcaaFreeAgents(2027);
    const y3 = generateNcaaFreeAgents(2028);
    const y4 = generateNcaaFreeAgents(2029);
    const y5 = generateNcaaFreeAgents(2030);

    expect(y2.length).toBeGreaterThan(30);
    expect(y3.length).toBeGreaterThan(30);
    expect(y4.length).toBeGreaterThan(30);
    expect(y5.length).toBeGreaterThan(30);
    expect(y2.length + y3.length + y4.length + y5.length).toBe(146);
  });

  it('migra salvataggi JSON legacy mantenendo retrocompatibilità per offerte, prestiti e nuovi campi', () => {
    const teams = generateLeagueTeams().slice(0, 2);
    const legacyRaw = {
      version: 1,
      slotId: 'legacy_slot',
      slotName: 'Save Vecchio',
      savedAt: '2026-10-01T10:00:00.000Z',
      managerName: 'Coach',
      seasonYear: 2026,
      currentRound: 1,
      phase: 'regular',
      userTeamId: teams[0].id,
      teams: teams.map((t) => ({
        ...t,
        roster: t.roster.map((p) => {
          const copy = { ...p };
          delete copy.onLoanList;
          delete copy.trainingProgram;
          return copy;
        }),
      })),
      freeAgents: [],
      schedule: [],
      playoffs: [],
      incomingOffers: [
        {
          id: 'old_offer_1',
          fromTeamId: teams[1].id,
          fromTeamName: teams[1].name,
          playerId: teams[0].roster[0].id,
          playerName: `${teams[0].roster[0].firstName} ${teams[0].roster[0].lastName}`,
          buyoutAmount: 50000,
          round: 1,
        },
      ],
      news: [],
      messages: [],
      scoutedPlayerIds: [],
      activeScouting: [],
    };

    const migrated = migrateCareerSave(legacyRaw as unknown as Parameters<typeof migrateCareerSave>[0]);
    expect(migrated.version).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.incomingOffers[0].offerType).toBe('buyout');
    expect(migrated.teams[0].roster[0].onLoanList).toBe(false);
    expect(migrated.lbaPlayout).toBeUndefined();
  });

  it('applica i bonus albero su scouting e training e permette il riscatto di un giocatore in prestito', async () => {
    const baseDays = getScoutingDurationDays(50, 10, 0);
    const reducedDays = getScoutingDurationDays(50, 10, 25);
    expect(reducedDays).toBeLessThan(baseDays);

    const singleRolePlayer = {
      ...teams[0].roster[0],
      primaryPosition: 'PG' as const,
      secondaryPosition: null,
    };
    const baseProg = createIndividualTrainingProgram(singleRolePlayer, {
      focus: 'Nuovo Ruolo',
      intensity: 'Intensa',
      duration: '1_month',
      startDate: '2026-10-01',
      targetPosition: 'SG',
      roleLearnDiscountPct: 0,
    });
    const discountedProg = createIndividualTrainingProgram(singleRolePlayer, {
      focus: 'Nuovo Ruolo',
      intensity: 'Intensa',
      duration: '1_month',
      startDate: '2026-10-01',
      targetPosition: 'SG',
      roleLearnDiscountPct: 30,
    });
    expect(baseProg.ok).toBe(true);
    expect(discountedProg.ok).toBe(true);
    expect(discountedProg.program!.totalDays).toBeLessThan(baseProg.program!.totalDays);

    // Test exerciseLoanBuyout tramite store
    await useGameStore
      .getState()
      .startNewCareer(lbaTeams[0].id, 'Coach Test', 'Buyout Option Slot');
    const careerBefore = useGameStore.getState().career!;
    const userTeam = careerBefore.teams.find((t) => t.id === careerBefore.userTeamId)!;
    const parentTeam = careerBefore.teams.find((t) => t.id !== careerBefore.userTeamId)!;
    const loanedTarget = {
      ...parentTeam.roster[0],
      id: 'loaned_buyout_test_p',
      loanedFromTeamId: parentTeam.id,
      loanedFromTeamName: parentTeam.name,
      loanOriginalSalary: parentTeam.roster[0].salary,
      loanBuyoutOption: 85_000,
    };
    const parentCashBefore = parentTeam.cash ?? 0;
    const userCashBefore = (userTeam.cash ?? 0) + 200_000;
    const userBudgetBefore = userTeam.budget;

    useGameStore.setState({
      career: {
        ...careerBefore,
        teams: careerBefore.teams.map((t) =>
          t.id === userTeam.id
            ? { ...t, cash: userCashBefore, roster: [...t.roster, loanedTarget] }
            : t
        ),
      },
    });

    const res = useGameStore.getState().exerciseLoanBuyout('loaned_buyout_test_p');
    expect(res.ok).toBe(true);

    const careerAfter = useGameStore.getState().career!;
    const updatedUser = careerAfter.teams.find((t) => t.id === userTeam.id)!;
    const updatedParent = careerAfter.teams.find((t) => t.id === parentTeam.id)!;
    const redeemed = updatedUser.roster.find((p) => p.id === 'loaned_buyout_test_p')!;
    expect(redeemed.loanedFromTeamId).toBeUndefined();
    expect(redeemed.loanBuyoutOption).toBeUndefined();
    expect(updatedUser.cash).toBe(userCashBefore - 85_000);
    expect(updatedUser.budget).toBe(userBudgetBefore);
    expect(updatedParent.cash).toBe(parentCashBefore + 85_000);
  });

  it('genera giovani del vivaio con nazionalità locale coerente con il campionato estero o italiano', () => {
    const expectations = [
      { leagueId: 'ITA_LBA' as const, nat: 'ITA' as const },
      { leagueId: 'FRA_LNB' as const, nat: 'FRA' as const },
      { leagueId: 'GRE_GBL' as const, nat: 'GRE' as const },
      { leagueId: 'TUR_BSL' as const, nat: 'TUR' as const },
      { leagueId: 'ESP_ACB' as const, nat: 'ESP' as const },
    ];

    for (const { leagueId, nat } of expectations) {
      const sampleTeam = teams.find((t) => t.leagueId === leagueId)!;
      const youth = sampleTeam.youthRoster ?? [];
      expect(youth.length).toBeGreaterThanOrEqual(6);
      const localCount = youth.filter((p) => p.nationality === nat).length;
      expect(localCount).toBeGreaterThanOrEqual(6);

      const intake = generateYouthIntakePlayers(sampleTeam.prestige, 2, 2027, 2, leagueId);
      expect(intake[0].nationality).toBe(nat);
      expect(intake[0].isItalianFormation).toBe(true);
    }
  });

  it('filtra formazione locale per lega, riempie/blocca rotazioni e simula amichevoli pre-stagione', async () => {
    // 1. Filtro formazione locale dinamico
    expect(getLocalFilterLabelForLeague('TUR_BSL')).toBe('Solo Formazione Locale (TUR)');
    expect(getLocalFilterLabelForLeague('ITA_LBA')).toBe('Solo Formazione ITA');
    expect(
      isPlayerLocalForLeague({ nationality: 'TUR', isItalianFormation: false }, 'TUR_BSL')
    ).toBe(true);
    expect(
      isPlayerLocalForLeague({ nationality: 'ITA', isItalianFormation: true }, 'TUR_BSL')
    ).toBe(false);

    // 2. Bilanciamento automatico con slot vuoti e giocatore bloccato
    const baseRoster = lbaTeams[0].roster.map((p, idx) => ({
      ...p,
      injuryWeeks: 0,
      rosterSlot: idx === 0 ? ('starter' as const) : ('reserve' as const),
      starterSlot: idx === 0 ? ('PG' as const) : undefined,
      targetMinutes: idx === 0 ? 32 : 0,
      rotationLocked: idx === 0,
    }));
    const balanced = autoFillAndBalanceUserRotation(baseRoster, 'ITA_LBA', '6+6');
    const lockedPg = balanced.find((p) => p.id === baseRoster[0].id)!;
    expect(lockedPg.rosterSlot).toBe('starter');
    expect(lockedPg.starterSlot).toBe('PG');
    expect(lockedPg.targetMinutes).toBe(32);
    expect(balanced.filter((p) => p.rosterSlot === 'starter')).toHaveLength(5);
    expect(balanced.filter((p) => p.rosterSlot !== 'reserve')).toHaveLength(12);
    expect(balanced.reduce((s, p) => s + (p.targetMinutes ?? 0), 0)).toBe(200);

    // 3. Organizzazione e simulazione amichevole pre-stagione
    await useGameStore
      .getState()
      .startNewCareer(lbaTeams[0].id, 'Coach Friendly', 'Friendly Slot');
    const c0 = useGameStore.getState().career!;
    const offseasonDate = `${c0.seasonYear}-08-15`;
    useGameStore.setState({
      career: { ...c0, phase: 'offseason', currentDate: offseasonDate },
    });
    const friendlyDate = addDays(offseasonDate, 2);
    const opp = lbaTeams[1];
    const schedRes = useGameStore.getState().scheduleFriendlyMatch(opp.id, friendlyDate, true);
    expect(schedRes.ok).toBe(true);

    // Avanza 2 giorni per simulare l'amichevole
    useGameStore.getState().advanceOneDay(true);
    useGameStore.getState().advanceOneDay(true);
    const cAfter = useGameStore.getState().career!;
    const playedFriendly = (cAfter.friendlies ?? []).find((f) => f.date === friendlyDate)!;
    expect(playedFriendly.played).toBe(true);
    expect(playedFriendly.summary).toBeDefined();
    // Le statistiche ufficiali di Regular Season non devono essere sporcate
    const userAfter = cAfter.teams.find((t) => t.id === cAfter.userTeamId)!;
    expect(userAfter.roster.every((p) => p.seasonStats.gamesPlayed === 0)).toBe(true);
  });

  it('include l’Osservatore nello staff ed esegue ricerche mirate per attributi', async () => {
    await useGameStore
      .getState()
      .startNewCareer(lbaTeams[0].id, 'Coach Scout', 'Scout Attr Slot');
    const c0 = useGameStore.getState().career!;
    const userTeam = c0.teams.find((t) => t.id === c0.userTeamId)!;
    expect(userTeam.staff.scout).not.toBeNull();

    const startRes = useGameStore.getState().startAttributeScoutSearch({
      position: 'PG',
      pool: 'ALL',
      maxAge: null,
      maxSalary: null,
      criteria: [{ attribute: 'threePoint', minValue: 70 }],
    });
    expect(startRes.ok).toBe(true);

    const activeSearch = useGameStore.getState().career!.scoutAttributeSearches![0];
    expect(activeSearch.status).toBe('active');

    useGameStore.getState().advanceScoutingDays(activeSearch.daysRemaining);
    const completed = useGameStore.getState().career!.scoutAttributeSearches![0];
    expect(completed.status).toBe('completed');
    expect(completed.results.length).toBeGreaterThanOrEqual(1);
    expect(completed.results[0].matchScore).toBeGreaterThanOrEqual(45);
  });

  it('sconta le pretese dei Free Agent invenduti in offseason e li fa firmare alle squadre CPU', () => {
    const richTeam = {
      ...lbaTeams[1],
      roster: lbaTeams[1].roster.slice(0, 12),
      budget: lbaTeams[1].budget + 2_000_000,
    };
    const bigFa = {
      ...lbaTeams[0].roster[0],
      id: 'fa_big_discount_test',
      overall: 83,
      salary: 900_000,
      isItalianFormation: true,
      nationality: 'ITA' as const,
      injuryWeeks: 0,
    };
    const res = runCpuOffseasonWave({
      teams: [lbaTeams[0], richTeam],
      freeAgents: [bigFa],
      userTeamId: lbaTeams[0].id,
      currentDate: '2026-09-08',
    });
    const updatedRich = res.teams.find((t) => t.id === richTeam.id)!;
    expect(updatedRich.roster.some((p) => p.id === 'fa_big_discount_test')).toBe(true);
    expect(res.freeAgents.some((p) => p.id === 'fa_big_discount_test')).toBe(false);
  });

  it('supporta contratti a 3 anni e clausola di uscita gratuita dopo 6 mesi', async () => {
    const samplePlayer = lbaTeams[0].roster[0];
    const withoutClause = evaluateDynamicContractProposal({
      player: samplePlayer,
      team: lbaTeams[1],
      offeredSalary: samplePlayer.salary,
      contractYears: 3,
      promisedRole: 'Titolare fisso',
      sixMonthExitClause: false,
    });
    const withClause = evaluateDynamicContractProposal({
      player: samplePlayer,
      team: lbaTeams[1],
      offeredSalary: samplePlayer.salary,
      contractYears: 3,
      promisedRole: 'Titolare fisso',
      sixMonthExitClause: true,
    });
    expect(withClause.minAcceptableSalary).toBeLessThanOrEqual(
      withoutClause.minAcceptableSalary
    );

    await useGameStore
      .getState()
      .startNewCareer(lbaTeams[0].id, 'Coach 3Y', '3Y Clause Slot');
    const c0 = useGameStore.getState().career!;
    const userTeam = c0.teams.find((t) => t.id === c0.userTeamId)!;
    const signedDate = '2026-08-01';
    const target = {
      ...userTeam.roster[0],
      id: 'exit_clause_test_player',
      contractYears: 3 as const,
      sixMonthExitClause: true,
      contractSignedDate: signedDate,
    };

    useGameStore.setState({
      career: {
        ...c0,
        currentDate: '2026-10-15',
        teams: c0.teams.map((t) =>
          t.id === userTeam.id ? { ...t, roster: [...t.roster, target] } : t
        ),
      },
    });

    // Prima di 6 mesi deve essere bloccata
    const earlyRes = useGameStore.getState().exerciseSixMonthExitClause(target.id);
    expect(earlyRes.ok).toBe(false);

    // Dopo 180+ giorni si esercita a costo zero
    useGameStore.setState({
      career: {
        ...useGameStore.getState().career!,
        currentDate: '2027-02-10',
      },
    });
    const okRes = useGameStore.getState().exerciseSixMonthExitClause(target.id);
    expect(okRes.ok).toBe(true);
    const cAfter = useGameStore.getState().career!;
    expect(cAfter.freeAgents.some((p) => p.id === target.id)).toBe(true);
  });

  it('riconosce i giocatori naturalizzati nella lega di appartenenza (es. Larkin USA/TUR)', () => {
    const turTeams = teams.filter((t) => t.leagueId === 'TUR_BSL');
    const larkin = turTeams
      .flatMap((t) => t.roster)
      .find((p) => p.firstName === 'Shane' && p.lastName === 'Larkin');
    expect(larkin).toBeDefined();
    expect(larkin!.nationality).toBe('USA');
    expect(larkin!.naturalizedNationality).toBe('TUR');
    expect(isPlayerLocalForLeague(larkin!, 'TUR_BSL')).toBe(true);
    expect(isPlayerLocalForLeague(larkin!, 'ITA_LBA')).toBe(false);
  });

  it('applica la regola Liga Endesa ACB (min 4 formati, max 2 extracomunitari extra-Europa/Cotonou)', () => {
    // Europeo (FRA) e Cotonou (SEN) non occupano slot extra-UE in ESP_ACB; USA sì
    expect(
      isPlayerForeignForLeague(
        { nationality: 'FRA', isItalianFormation: false },
        'ESP_ACB'
      )
    ).toBe(false);
    expect(
      isPlayerForeignForLeague(
        { nationality: 'SEN', isItalianFormation: false },
        'ESP_ACB'
      )
    ).toBe(false);
    expect(
      isPlayerForeignForLeague(
        { nationality: 'USA', isItalianFormation: false },
        'ESP_ACB'
      )
    ).toBe(true);

    const espTeams = teams.filter((t) => t.leagueId === 'ESP_ACB');
    expect(espTeams).toHaveLength(18);
    for (const t of espTeams) {
      const val = validateRoster6Plus6(t.roster, 'ESP_ACB');
      expect(val.valid).toBe(true);
      expect(val.foreignCount).toBeLessThanOrEqual(2);
      expect(val.itaCount).toBeGreaterThanOrEqual(4);
    }
  });
});
