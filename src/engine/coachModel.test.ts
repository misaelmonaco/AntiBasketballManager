import { describe, expect, it } from 'vitest';
import {
  COACH_ATTR_MAX,
  COACH_ATTR_MIN,
  COACHING_PHILOSOPHIES,
  CoachEntity,
  CoachingPhilosophy,
  generateCoach,
} from './coachModel';
import {
  awardManagerExperience,
  createDefaultManagerProfile,
  getMaxClubPrestigeForCoach,
  getTotalAttributePool,
  isBoardObjectiveMet,
  selectCrossLeagueJobSuitors,
} from './managerEngine';
import { generateLeagueTeams } from '../data/generator';
import {
  createCustomPlayFromTemplate,
  pickSituationalCustomPlay,
} from './customPlayEngine';
import {
  COACH_SKILL_TREE_NODES,
  computeCoachTreeBonuses,
  getCoachTitle,
  getXpForNextLevel,
  MAX_COACH_LEVEL,
  respecSkillTree,
  unlockSkillNode,
} from './managerSkillTree';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('coachModel', () => {
  it('valida e forza i range 1-20 su tutti gli attributi e 1-100 sulla reputazione', () => {
    const coach = new CoachEntity({
      id: 'c_test',
      name: 'Test Coach',
      age: 45,
      nationality: 'ITA',
      reputation: 150,
      contractYears: 2,
      salary: 100000,
      philosophy: CoachingPhilosophy.PRAGMATIC,
      technical: {
        offense: 99,
        defense: -5,
        tacticalAdjustments: 14,
        skillDevelopment: 0,
        conditioning: 25,
      },
      mental: {
        motivation: 12,
        rotationManagement: 22,
        discipline: -10,
        youthDevelopment: 18,
        talentEvaluation: 1,
      },
    });

    expect(coach.reputation).toBe(100);
    expect(coach.technical.offense).toBe(COACH_ATTR_MAX);
    expect(coach.technical.defense).toBe(COACH_ATTR_MIN);
    expect(coach.technical.skillDevelopment).toBe(COACH_ATTR_MIN);
    expect(coach.technical.conditioning).toBe(COACH_ATTR_MAX);
    expect(coach.mental.rotationManagement).toBe(COACH_ATTR_MAX);
    expect(coach.mental.discipline).toBe(COACH_ATTR_MIN);
  });

  it('espone tutte e 6 le filosofie con modificatori attributi e pesi tattici', () => {
    const keys = Object.values(CoachingPhilosophy);
    expect(keys).toHaveLength(6);

    for (const phil of keys) {
      const cfg = COACHING_PHILOSOPHIES[phil];
      expect(cfg).toBeDefined();
      expect(cfg.tacticalWeights.paceTendency).toBeGreaterThan(0.5);
      expect(cfg.tacticalWeights.threePointTendency).toBeGreaterThan(0.5);
      expect(cfg.tacticalWeights.benchUsageTendency).toBeGreaterThan(0.5);
      expect(cfg.tacticalWeights.starterFatigueMultiplier).toBeGreaterThan(0.5);
    }
  });

  it('genera coach procedurali coerenti per Rookie, Experienced e Legend', () => {
    const rookie = generateCoach('ROOKIE', CoachingPhilosophy.PLAYER_DEVELOPER, {
      rng: seededRng(101),
    });
    const legend = generateCoach('LEGEND', CoachingPhilosophy.PACE_AND_SPACE, {
      rng: seededRng(101),
    });

    expect(rookie.reputation).toBeLessThan(legend.reputation);
    expect(legend.salary).toBeGreaterThan(rookie.salary);
    expect(legend.technical.offense).toBeGreaterThanOrEqual(COACH_ATTR_MIN);
    expect(legend.technical.offense).toBeLessThanOrEqual(COACH_ATTR_MAX);
  });

  it('restituisce modificatori tattici float normalizzati tramite getTacticalModifiers()', () => {
    const coach = generateCoach('LEGEND', CoachingPhilosophy.GRIT_AND_GRIND, {
      rng: seededRng(42),
    });
    const mods = coach.getTacticalModifiers();

    expect(mods.defensiveEfficiency).toBeGreaterThan(1);
    expect(mods.paceFactor).toBeLessThan(1);
    expect(mods.timeoutImpact).toBeGreaterThan(0.8);
    expect(mods.timeoutImpact).toBeLessThan(1.3);
    expect(mods.developmentFactor).toBeGreaterThan(0.75);
  });

  it('evolve gli attributi a fine stagione con updateAttributes() restando nei limiti 1-20', () => {
    const youngCoach = generateCoach('ROOKIE', CoachingPhilosophy.MOTION_OFFENSE, {
      age: 34,
      rng: seededRng(7),
    });
    const initialRep = youngCoach.reputation;

    youngCoach.updateAttributes(
      { winPct: 0.72, overachieved: true, reachedFinals: true },
      seededRng(99)
    );

    expect(youngCoach.age).toBe(35);
    expect(youngCoach.reputation).toBeGreaterThan(initialRep);

    const allAttrs = [
      ...Object.values(youngCoach.technical),
      ...Object.values(youngCoach.mental),
    ];
    for (const val of allAttrs) {
      expect(val).toBeGreaterThanOrEqual(COACH_ATTR_MIN);
      expect(val).toBeLessThanOrEqual(COACH_ATTR_MAX);
    }
  });

  it('assegna XP allenatore, aggiorna record V-P e sblocca punti attributo ogni 100 XP', () => {
    const base = createDefaultManagerProfile('Marco Rossi');
    const step1 = awardManagerExperience({
      profile: base,
      xpGain: 60,
      wonGame: true,
    });
    expect(step1.pointsEarned).toBe(0);
    expect(step1.profile.xp).toBe(60);
    expect(step1.profile.careerWins).toBe(1);

    const step2 = awardManagerExperience({
      profile: step1.profile,
      xpGain: 55,
      wonGame: true,
      wonTrophy: true,
    });
    expect(step2.pointsEarned).toBe(1);
    expect(step2.profile.xp).toBe(15);
    expect(step2.profile.skillPoints).toBe(1);
    expect(step2.profile.trophiesWon).toBe(1);
    expect(
      getTotalAttributePool(
        step2.profile.background,
        step2.profile.earnedSkillPointsTotal
      )
    ).toBe(67);
  });

  it('filtra correttamente gli schemi del Quaderno Coach per situazione difensiva e clutch', () => {
    const zonePlay = {
      ...createCustomPlayFromTemplate('horns', 'Attacco Zona'),
      situation: 'vs_zone' as const,
      frequency: 'high' as const,
      active: true,
    };
    const clutchPlay = {
      ...createCustomPlayFromTemplate('box_set', 'Ultimo Tiro'),
      situation: 'clutch' as const,
      frequency: 'high' as const,
      active: true,
    };

    // In Q1 contro difesa a Uomo né vs_zone né clutch devono scattare
    for (let i = 0; i < 15; i++) {
      const picked = pickSituationalCustomPlay({
        plays: [zonePlay, clutchPlay],
        opponentDefense: 'Uomo',
        quarter: 1,
        clockRemaining: 480,
        scoreDiff: 0,
      });
      expect(picked).toBeUndefined();
    }
  });

  it('gestisce curva XP fino a livello 500, albero abilità a 27 nodi e Respec bilanciato', () => {
    expect(getXpForNextLevel(1)).toBe(100);
    expect(getXpForNextLevel(10)).toBeGreaterThan(400);
    expect(getXpForNextLevel(50)).toBeGreaterThan(3000);
    expect(getXpForNextLevel(100)).toBeGreaterThan(8000);
    expect(getXpForNextLevel(250)).toBeGreaterThan(25000);
    expect(getXpForNextLevel(MAX_COACH_LEVEL)).toBe(0);

    expect(getCoachTitle(1)).toBe('Esordiente');
    expect(getCoachTitle(10)).toBe('Emergente');
    expect(getCoachTitle(50)).toBe('Esperto');
    expect(getCoachTitle(100)).toBe('Maestro');
    expect(getCoachTitle(250)).toBe('Icona');
    expect(getCoachTitle(500)).toBe('Leggenda');

    expect(COACH_SKILL_TREE_NODES).toHaveLength(27);
    expect(COACH_SKILL_TREE_NODES.filter((n) => n.branch === 'allenamento')).toHaveLength(9);
    expect(COACH_SKILL_TREE_NODES.filter((n) => n.branch === 'affari')).toHaveLength(9);
    expect(COACH_SKILL_TREE_NODES.filter((n) => n.branch === 'tattica')).toHaveLength(9);
    expect(COACH_SKILL_TREE_NODES.filter((n) => n.isCapstone)).toHaveLength(3);

    const base = {
      ...createDefaultManagerProfile('Coach Tree'),
      level: 20,
      treePointsAvailable: 5,
    };

    // Tier 2 senza prerequisito deve essere bloccato
    const blocked = unlockSkillNode(base, 'tr_skill_mastery');
    expect(blocked.ok).toBe(false);

    // Sblocca Tier 1 e poi Tier 2
    const step1 = unlockSkillNode(base, 'tr_drill_eff');
    expect(step1.ok).toBe(true);
    const step2 = unlockSkillNode(step1.profile, 'tr_skill_mastery');
    expect(step2.ok).toBe(true);
    expect(step2.profile.treePointsSpent).toBe(2);
    expect(computeCoachTreeBonuses(step2.profile).drillEffectivenessPct).toBe(6);

    // Respec in stagione costa budget e imposta cooldown stagionale
    const respec1 = respecSkillTree({
      profile: step2.profile,
      seasonYear: 2026,
      clubBudget: 500_000,
      isOffseason: false,
    });
    expect(respec1.ok).toBe(true);
    expect(respec1.cost).toBe(25_000);
    expect(respec1.profile.treePointsAvailable).toBe(5);
    expect(respec1.profile.treePointsSpent).toBe(0);

    // Secondo Respec nella stessa stagione bloccato
    const stepAfter = unlockSkillNode(respec1.profile, 'tr_drill_eff');
    const respec2 = respecSkillTree({
      profile: stepAfter.profile,
      seasonYear: 2026,
      clubBudget: 500_000,
      isOffseason: false,
    });
    expect(respec2.ok).toBe(false);
  });

  it('scala il prestigio accessibile e sblocca offerte cross-lega per livello/reputazione', () => {
    const rookie = createDefaultManagerProfile('Coach Rookie');
    const veteran = {
      ...rookie,
      level: 95,
      reputation: 88,
      trophiesWon: 3,
    };

    expect(getMaxClubPrestigeForCoach(veteran)).toBeGreaterThan(
      getMaxClubPrestigeForCoach(rookie)
    );
    expect(isBoardObjectiveMet('Qualificazione Playoff', 6)).toBe(true);
    expect(isBoardObjectiveMet('Qualificazione Playoff', 11)).toBe(false);
    expect(isBoardObjectiveMet('Vincere lo Scudetto', 4, true)).toBe(true);

    const teams = generateLeagueTeams();
    const lbaClub = teams.find((t) => t.leagueId === 'ITA_LBA')!;
    const suitors = selectCrossLeagueJobSuitors({
      teams,
      userTeamId: lbaClub.id,
      currentLeagueId: 'ITA_LBA',
      boardConfidence: 84,
      profile: veteran,
    });
    expect(suitors.length).toBeGreaterThanOrEqual(1);
    expect(suitors[0].leagueId).not.toBe('ITA_LBA');
  });
});
