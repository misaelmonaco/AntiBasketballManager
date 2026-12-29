import { beforeAll, describe, expect, it } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import { CareerSave, Player, Team } from '../types';
import { useGameStore } from '../store/gameStore';
import { assignJerseyNumbers, getShirtName, keepJerseyNumbersUnique } from './jerseyNumbers';
import { getClubKit, getContrastRatio } from './matchKits';

const numbers = (team: Team) => team.roster.map((p) => p.jerseyNumber);
const isUnique = (team: Team) => new Set(numbers(team)).size === team.roster.length;

describe('numeri di maglia', () => {
  let teams: Team[];
  let base: Team;
  beforeAll(() => {
    teams = generateLeagueTeams();
    base = assignJerseyNumbers(teams[0]);
  });

  const withNewcomer = (overrides: Partial<Player>) => {
    const newcomer = { ...base.roster[0], id: 'nuovo', overall: 99, ...overrides };
    return { ...base, roster: [newcomer, ...base.roster] };
  };

  it('nessuna squadra ha numeri doppi, e chi è già a posto non viene toccato', () => {
    for (const team of teams) {
      const fixed = assignJerseyNumbers(team);
      expect(isUnique(fixed), team.name).toBe(true);
      expect(assignJerseyNumbers(fixed)).toBe(fixed);
      expect(assignJerseyNumbers(team)).toEqual(fixed);
    }
  });

  it('il nuovo arrivato cede il numero a chi lo portava già, anche se è più forte', () => {
    const wanted = base.roster[3].jerseyNumber;
    const fixed = assignJerseyNumbers(withNewcomer({ jerseyNumber: wanted }), base.roster);
    expect(isUnique(fixed)).toBe(true);
    expect(fixed.roster[0].jerseyNumber).not.toBe(wanted);
    expect(fixed.roster.slice(1)).toEqual(base.roster);
  });

  it('un numero ritirato resta solo alla bandiera a cui è dedicato', () => {
    const legend = base.roster[2];
    const honored: Team = {
      ...base,
      clubHistory: {
        retiredJerseys: [
          {
            jerseyNumber: legend.jerseyNumber,
            playerId: legend.id,
            playerName: legend.lastName,
            position: legend.primaryPosition,
            retiredSeasonLabel: '2026/27',
            seasonsWithClub: 9,
            totalPoints: 1,
            totalGames: 1,
          },
        ],
      },
    };
    expect(assignJerseyNumbers(honored)).toBe(honored);
    const withoutLegend = honored.roster.filter((p) => p.id !== legend.id);
    const newcomer = { ...legend, id: 'nuovo' };
    const fixed = assignJerseyNumbers({ ...honored, roster: [...withoutLegend, newcomer] });
    expect(numbers(fixed)).not.toContain(legend.jerseyNumber);
  });

  it('ricontrolla solo le rose cambiate', () => {
    const before = { slotId: 'a', teams: [base, teams[1]] } as CareerSave;
    expect(keepJerseyNumbersUnique(before, before)).toBe(before);
    const joined = withNewcomer({ jerseyNumber: base.roster[5].jerseyNumber });
    const after = keepJerseyNumbersUnique({ ...before, teams: [joined, teams[1]] }, before);
    expect(isUnique(after.teams[0])).toBe(true);
    expect(after.teams[1]).toBe(teams[1]);
  });

  it('lo store tiene i numeri unici in ogni squadra', async () => {
    await useGameStore.getState().startNewCareer(base.id, 'Coach Test', 'numeri');
    const { career } = useGameStore.getState();
    expect(career!.teams.filter((t) => !isUnique(t)).map((t) => t.name)).toEqual([]);
  });

  it('i cognomi stanno sulla maglia e il numero si legge su ogni divisa', () => {
    expect(getShirtName('Rossi')).toBe('ROSSI');
    expect(getShirtName('De Nicolao')).toBe('DE NICOLAO');
    expect(getShirtName('Fonio Fracchia Gabriele')).toBe('FONIO');
    expect(getShirtName('Della Valle Marco Antonio')).toBe('DELLA VALLE');
    for (const team of teams) {
      const kit = getClubKit(team);
      expect(getContrastRatio(kit.shirt, kit.number), team.name).toBeGreaterThanOrEqual(3);
      for (const p of team.roster) expect(getShirtName(p.lastName).length).toBeLessThanOrEqual(18);
    }
  });
});
