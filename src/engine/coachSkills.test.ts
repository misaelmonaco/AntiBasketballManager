import { describe, expect, it } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import { CareerSave } from '../types';
import {
  COACH_ATTRIBUTES,
  fitAttributesToPool,
  getCoachShotEdge,
  getPlayQualityMultiplier,
  getScoutingDaysSaved,
  getSkillTreeShotBonus,
  syncCoachSkills,
} from './coachSkills';
import {
  adjustManagerAttribute,
  createDefaultManagerProfile,
  getAutoAllocatedAttributes,
} from './managerEngine';
import { callTimeout, initMatchState, simulateNextPossession } from './matchSimulator';

const sum = (o: object) => Object.values(o).reduce((s, v) => s + v, 0);

describe('Attributi dell’allenatore', () => {
  it('attacco, difesa e tattica live spostano la precisione al tiro, 10 è neutro', () => {
    const neutral = { offense: 10, defense: 10, live: 10 };
    expect(getCoachShotEdge(undefined, undefined, true)).toBe(0);
    expect(getCoachShotEdge(neutral, undefined, true)).toBe(0);
    expect(getCoachShotEdge({ ...neutral, offense: 20 }, undefined, false)).toBeCloseTo(0.015);
    expect(getCoachShotEdge(undefined, { ...neutral, defense: 20 }, false)).toBeCloseTo(-0.015);
    const closer = { ...neutral, live: 20 };
    expect(getCoachShotEdge(closer, undefined, false)).toBe(0);
    expect(getCoachShotEdge(closer, undefined, true)).toBeGreaterThan(0);
  });

  it('le qualità del coach stanno solo sul club allenato e arrivano in partita', () => {
    const teams = generateLeagueTeams().slice(0, 3);
    const managerProfile = createDefaultManagerProfile('Marco Rossi');
    const base = { teams, userTeamId: teams[0].id, managerProfile } as CareerSave;
    const synced = syncCoachSkills(base);
    expect(synced.teams[0].coachSkills?.offense).toBe(managerProfile.attributes.offenseSpacing);
    expect(syncCoachSkills(synced)).toBe(synced);

    const moved = syncCoachSkills({ ...synced, userTeamId: teams[1].id });
    expect(moved.teams.map((t) => Boolean(t.coachSkills))).toEqual([false, true, false]);
    const watching = syncCoachSkills({ ...moved, observerMode: true });
    expect(watching.teams.some((t) => t.coachSkills)).toBe(false);

    const staminaAfterTimeout = (live: number) => {
      const home = { ...teams[0], coachSkills: { offense: 10, defense: 10, live } };
      const match = initMatchState('t', 1, home, teams[1]);
      match.home.players.forEach((p) => (p.stamina = 50));
      return callTimeout(match, 'home').home.players[0].stamina;
    };
    expect(staminaAfterTimeout(20)).toBeGreaterThan(staminaAfterTimeout(10));
  });

  it('i nodi tattici dell’Albero Abilità arrivano in partita', () => {
    const teams = generateLeagueTeams().slice(0, 2);
    const profile = createDefaultManagerProfile('Marco Rossi');
    const base = { teams, userTeamId: teams[0].id, managerProfile: profile } as CareerSave;
    expect(syncCoachSkills(base).teams[0].coachSkills).not.toHaveProperty('timeoutShotPct');

    const unlockedNodes = { tac_playbook_fast: 5, tac_timeout_ace: 4, tac_clutch_mentality: 3 };
    const synced = syncCoachSkills({
      ...syncCoachSkills(base),
      managerProfile: { ...profile, unlockedNodes },
    });
    const skills = synced.teams[0].coachSkills;
    expect(skills).toMatchObject({ playQualityPct: 50, timeoutShotPct: 8, clutchShotPct: 3 });
    expect(syncCoachSkills(synced)).toBe(synced);

    const calm = { isClutch: false, isPlayoff: false, afterTimeout: false };
    expect(getPlayQualityMultiplier(skills)).toBeCloseTo(1.5);
    expect(getPlayQualityMultiplier(undefined)).toBe(1);
    expect(getSkillTreeShotBonus(skills, calm)).toBe(0);
    expect(getSkillTreeShotBonus(skills, { ...calm, afterTimeout: true })).toBeCloseTo(0.08);
    expect(getSkillTreeShotBonus(skills, { ...calm, isClutch: true })).toBeCloseTo(0.03);
    expect(getSkillTreeShotBonus(skills, { ...calm, isPlayoff: true })).toBeCloseTo(0.0075);

    // Il vantaggio del timeout aspetta il primo attacco della squadra e poi finisce
    let match = callTimeout(initMatchState('t', 1, synced.teams[0], teams[1]), 'home');
    expect(match.home.afterTimeout).toBe(true);
    for (let i = 0; i < 20; i += 1) {
      match = simulateNextPossession(match, synced.teams[0], teams[1]);
    }
    expect(match.home.afterTimeout).toBe(false);
  });

  it('lo scouting guadagna giorni alle soglie dichiarate', () => {
    expect([10, 13, 14, 17, 18, 20].map(getScoutingDaysSaved)).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('ogni attributo descrive un effetto per tutti i valori', () => {
    for (const attribute of COACH_ATTRIBUTES) {
      for (let v = 1; v <= 20; v += 1) expect(attribute.effect(v)).not.toMatch(/NaN|undefined|^$/);
    }
  });

  it('spostare i punti rispetta limiti e disponibilità', () => {
    const attributes = getAutoAllocatedAttributes('balkan_sergeant', 66);
    expect(adjustManagerAttribute(attributes, 'youthDev', 8, 3).youthDev).toBe(
      attributes.youthDev + 3
    );
    expect(adjustManagerAttribute(attributes, 'youthDev', 5, 0)).toBe(attributes);
    expect(adjustManagerAttribute(attributes, 'youthDev', -50, 0).youthDev).toBe(1);
    expect(sum(fitAttributesToPool(attributes, 60))).toBe(60);
    expect(fitAttributesToPool(attributes, 72)).toEqual(attributes);
  });
});
