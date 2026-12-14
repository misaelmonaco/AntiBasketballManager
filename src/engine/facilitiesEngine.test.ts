import { describe, expect, it } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import { creditUserHomeMatchdayRevenue } from '../store/progressionHelpers';
import {
  computeArenaMatchdayEconomics,
  getFacilityUpgradeCost,
  getMedicalFacilityModifiers,
  getTrainingFacilityMultiplier,
  getYouthFacilityBonusOvr,
  normalizeClubFacilities,
} from './facilitiesEngine';

describe('Sistema Strutture, Campi di Allenamento e Biglietteria Dinamica', () => {
  const teams = generateLeagueTeams();
  const lbaTeam = teams.find((t) => t.leagueId === 'ITA_LBA')!;
  const a2Team = teams.find((t) => t.leagueId === 'ITA_A2')!;

  it('scala i costi di potenziamento strutture in base alla categoria del club', () => {
    const lbaCost = getFacilityUpgradeCost('arenaLevel', 2, 'ITA_LBA');
    const a2Cost = getFacilityUpgradeCost('arenaLevel', 2, 'ITA_A2');
    const bCost = getFacilityUpgradeCost('arenaLevel', 2, 'ITA_B');

    expect(lbaCost).toBeGreaterThan(a2Cost);
    expect(a2Cost).toBeGreaterThan(bCost);
  });

  it('modula affluenza, fattore campo e ricavi in base a prezzo biglietto e strategia', () => {
    const cheapPopular = computeArenaMatchdayEconomics({
      team: lbaTeam,
      overrideTicketPrice: 14,
      overrideStrategy: 'popolare',
    });
    const expensivePremium = computeArenaMatchdayEconomics({
      team: lbaTeam,
      overrideTicketPrice: 52,
      overrideStrategy: 'premium',
    });

    expect(cheapPopular.occupancyRate).toBeGreaterThan(
      expensivePremium.occupancyRate
    );
    expect(cheapPopular.expectedAttendance).toBeGreaterThan(
      expensivePremium.expectedAttendance
    );
    expect(cheapPopular.homeCourtShotBonus).toBeGreaterThan(
      expensivePremium.homeCourtShotBonus
    );
    expect(expensivePremium.hospitalityPerSpectator).toBeGreaterThan(
      cheapPopular.hospitalityPerSpectator
    );
  });

  it('applica bonus progressivi da Campo di Allenamento, Centro Medico e Giovanili', () => {
    const lvl1Team = {
      ...a2Team,
      facilities: normalizeClubFacilities(
        { trainingLevel: 1, medicalLevel: 1, youthLevel: 1 },
        'ITA_A2',
        65
      ),
    };
    const lvl5Team = {
      ...a2Team,
      facilities: normalizeClubFacilities(
        { trainingLevel: 5, medicalLevel: 5, youthLevel: 5 },
        'ITA_A2',
        65
      ),
    };

    expect(getTrainingFacilityMultiplier(lvl5Team)).toBeGreaterThan(
      getTrainingFacilityMultiplier(lvl1Team)
    );
    expect(
      getMedicalFacilityModifiers(lvl5Team).injuryRiskMultiplier
    ).toBeLessThan(getMedicalFacilityModifiers(lvl1Team).injuryRiskMultiplier);
    expect(
      getMedicalFacilityModifiers(lvl5Team).weeklyConditionBonus
    ).toBeGreaterThan(
      getMedicalFacilityModifiers(lvl1Team).weeklyConditionBonus
    );
    expect(getYouthFacilityBonusOvr(lvl5Team)).toBe(8);
  });

  it('accredita incassi da botteghino, hospitality e quota cassa dopo una gara casalinga', () => {
    const beforeCash = lbaTeam.cash ?? 0;
    const beforeBudget = lbaTeam.budget;
    const updatedTeams = creditUserHomeMatchdayRevenue({
      teams,
      schedule: [],
      userTeamId: lbaTeam.id,
    });
    const afterTeam = updatedTeams.find((t) => t.id === lbaTeam.id)!;

    expect(afterTeam.cash ?? 0).toBeGreaterThan(beforeCash);
    expect(afterTeam.budget).toBe(beforeBudget);
    expect(afterTeam.facilities?.matchdayRevenueEarned ?? 0).toBeGreaterThan(0);
    expect(afterTeam.facilities?.hospitalityRevenueEarned ?? 0).toBeGreaterThan(
      0
    );
  });
});
