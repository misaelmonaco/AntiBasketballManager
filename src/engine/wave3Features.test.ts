import { describe, expect, it } from 'vitest';
import { generateFreeAgents, generateLeagueTeams } from '../data/generator';
import {
  computeClubProjectAppeal,
  evaluateDynamicContractProposal,
} from './contractNegotiationEngine';
import {
  applyDilemmaChoiceEffects,
  maybeGenerateSeasonalDilemma,
} from './dilemmaEventsEngine';
import { computeLineupTacticalSynergy } from './matchSimulator';
import {
  advanceCompetitionScoutingAssignments,
  computeInstantScoutScore,
  getPlayerTraitBadges,
} from './scoutingEngine';
import { computeStandings } from './seasonEngine';

describe('Wave 3 — Contratti Dinamici, Scouting Competizioni, Dilemmi e Simulazione', () => {
  const teams = generateLeagueTeams();
  const userTeam = teams[0];
  const freeAgents = generateFreeAgents(24);

  it('valuta personalità, obiettivi a breve termine, controproposte e bonus firma nelle trattative', () => {
    const mercenary = {
      ...freeAgents[0],
      overall: 80,
      salary: 200_000,
      personality: 'Mercenario' as const,
      shortTermGoal: 'massimizzare_ingaggio' as const,
    };
    const loyal = {
      ...mercenary,
      id: 'loyal_test',
      personality: 'Fedele alla maglia' as const,
      shortTermGoal: 'stabilita_familiare' as const,
      morale: 85,
    };

    const lowOfferMercenary = evaluateDynamicContractProposal({
      player: mercenary,
      team: userTeam,
      offeredSalary: 195_000,
      contractYears: 1,
      promisedRole: 'Titolare fisso',
      roundNumber: 1,
    });
    expect(lowOfferMercenary.accepted).toBe(false);
    expect(lowOfferMercenary.status).toBe('counter_offer');
    expect(lowOfferMercenary.counterOffer).toBeDefined();

    // Con bonus alla firma e adeguamento alla controproposta accetta
    const counter = lowOfferMercenary.counterOffer!;
    const acceptedWithBonus = evaluateDynamicContractProposal({
      player: mercenary,
      team: userTeam,
      offeredSalary: counter.salary - 15_000,
      contractYears: counter.years,
      promisedRole: counter.role,
      signingBonus: 25_000,
      roundNumber: 2,
    });
    expect(acceptedWithBonus.accepted).toBe(true);

    // Il giocatore fedele in rinnovo biennale chiede sensibilmente meno del mercenario
    const loyalEval = evaluateDynamicContractProposal({
      player: loyal,
      team: userTeam,
      offeredSalary: 200_000,
      contractYears: 2,
      promisedRole: 'Titolare fisso',
      isRenewal: true,
    });
    expect(loyalEval.minAcceptableSalary).toBeLessThan(
      lowOfferMercenary.minAcceptableSalary
    );

    const appeal = computeClubProjectAppeal({
      player: mercenary,
      team: userTeam,
      clubRank: 1,
      totalTeams: 16,
      coachReputation: 82,
    });
    expect(appeal.score).toBeGreaterThanOrEqual(50);
  });

  it('calcola punteggio complessivo scout, icone forza e avanza lo scouting su intere competizioni', () => {
    const sniperLock = {
      ...freeAgents[0],
      overall: 79,
      attributes: {
        ...freeAgents[0].attributes,
        threePoint: 86,
        perimeterDef: 82,
        steals: 78,
        passing: 79,
        basketballIQ: 80,
      },
    };

    const exactScore = computeInstantScoutScore({
      player: sniperLock,
      isScouted: true,
      scoutRating: 75,
      userTactics: { ...userTeam.tactics, offensiveFocus: 'Tiro da 3' },
    });
    expect(exactScore.isExact).toBe(true);
    expect(exactScore.score).toBeGreaterThanOrEqual(78);

    const badges = getPlayerTraitBadges(sniperLock, true, 75);
    const ids = badges.map((b) => b.id);
    expect(ids).toContain('shooter_3pt');
    expect(ids).toContain('lockdown');
    expect(ids).toContain('playmaker');

    const compRes = advanceCompetitionScoutingAssignments({
      assignments: [
        {
          id: 'comp_fa_1',
          target: 'FREE_AGENTS',
          targetLabel: 'Mercato Svincolati',
          focus: 'all',
          daysRemaining: 1,
          cycleDays: 5,
          discoveredCount: 0,
        },
      ],
      days: 1,
      teams,
      freeAgents,
      userTeamId: userTeam.id,
      scoutedIds: [],
      scoutRating: 80,
    });

    expect(compRes.newlyScoutedIds.length).toBe(3);
    expect(compRes.assignments[0].discoveredCount).toBe(3);
    expect(compRes.assignments[0].daysRemaining).toBe(5);
  });

  it('genera dilemmi stagionali e applica effetti immediati su budget, fiducia, morale, strutture e condizione', () => {
    const standings = computeStandings(
      teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === (userTeam.leagueId ?? 'ITA_LBA')),
      []
    );
    const dilemma = maybeGenerateSeasonalDilemma({
      userTeam,
      standings,
      round: 4,
      lastDilemmaRound: 0,
      date: '2026-10-25',
      boardConfidence: 75,
      boardObjective: 'Qualificazione Playoff',
      existingMessages: [],
      rng: () => 0.85, // Seleziona candidato sponsor/tifosi deterministico
    });

    expect(dilemma).not.toBeNull();
    expect(dilemma!.choices && dilemma!.choices.length).toBeGreaterThanOrEqual(2);

    const applied = applyDilemmaChoiceEffects({
      effects: {
        budgetDelta: 50_000,
        confidenceDelta: 6,
        teamMoraleDelta: 5,
        teamConditionDelta: -4,
        chemistryDelta: 4,
        upgradeFacility: 'medicalLevel',
        newBoardObjective: 'Semifinale Playoff',
      },
      teams,
      userTeamId: userTeam.id,
      boardConfidence: 70,
      boardObjective: 'Qualificazione Playoff',
    });

    const updatedClub = applied.teams.find((t) => t.id === userTeam.id)!;
    expect(updatedClub.budget).toBe(userTeam.budget + 50_000);
    expect(applied.boardConfidence).toBe(76);
    expect(applied.boardObjective).toBe('Semifinale Playoff');
    expect(updatedClub.chemistry).toBe(Math.min(100, userTeam.chemistry + 4));
    expect(updatedClub.facilities?.medicalLevel).toBe(
      Math.min(5, (userTeam.facilities?.medicalLevel ?? 2) + 1)
    );
  });

  it('premia spaziature, regia ed equilibri tattici nel motore di simulazione', () => {
    const baseFive = userTeam.roster.slice(0, 5);
    const spacedShooters = baseFive.map((p, idx) => ({
      ...p,
      primaryPosition: (['PG', 'SG', 'SF', 'PF', 'C'] as const)[idx],
      heightCm: idx === 4 ? 210 : 196,
      attributes: {
        ...p.attributes,
        threePoint: 82,
        ballHandling: idx === 0 ? 85 : 74,
        passing: idx === 0 ? 84 : 72,
        blocks: idx === 4 ? 83 : 60,
        postDef: idx === 4 ? 82 : 65,
      },
    }));

    const cloggedNoPG = baseFive.map((p) => ({
      ...p,
      primaryPosition: 'PF' as const,
      heightCm: 195,
      attributes: {
        ...p.attributes,
        threePoint: 52,
        ballHandling: 55,
        passing: 54,
        blocks: 52,
        postDef: 55,
      },
    }));

    const eliteSynergy = computeLineupTacticalSynergy(spacedShooters, {
      pace: 'Bilanciato',
      offensiveFocus: 'Tiro da 3',
      defense: 'Uomo',
    });
    const poorSynergy = computeLineupTacticalSynergy(cloggedNoPG, {
      pace: 'Bilanciato',
      offensiveFocus: 'Tiro da 3',
      defense: 'Uomo',
    });

    expect(eliteSynergy.spacingInsideMod).toBeGreaterThan(poorSynergy.spacingInsideMod);
    expect(eliteSynergy.turnoverMod).toBeLessThan(poorSynergy.turnoverMod);
    expect(eliteSynergy.threeTacticalMod).toBeGreaterThan(poorSynergy.threeTacticalMod);
    expect(eliteSynergy.oppInsideDefenseMod).toBeLessThan(poorSynergy.oppInsideDefenseMod);
    expect(eliteSynergy.tacticalBalanceScore).toBeGreaterThan(
      poorSynergy.tacticalBalanceScore
    );
  });
});
