import { getEffectivePotential } from '../../engine/playerProgressionEngine';
import { isPlayerLocalForLeague } from '../../engine/ratings';
import { CareerSave, LeagueId, Player, Team } from '../../types';

export function summarizePlayer(p: Player, leagueId?: LeagueId) {
  const gp = p.seasonStats.gamesPlayed;
  const avg = (total: number) => (gp > 0 ? Number((total / gp).toFixed(1)) : 0);
  return {
    id: p.id,
    name: `${p.firstName} ${p.lastName}`,
    position: p.primaryPosition,
    secondaryPosition: p.secondaryPosition ?? null,
    age: p.age,
    overall: p.overall,
    potential: getEffectivePotential(p),
    nationality: p.nationality,
    isLocal: isPlayerLocalForLeague(p, leagueId),
    salary: p.salary,
    contractYears: p.contractYears,
    rosterSlot: p.rosterSlot,
    targetMinutes: p.targetMinutes ?? 0,
    injuryWeeks: p.injuryWeeks,
    morale: p.morale,
    condition: p.condition,
    stats: {
      gp,
      ppg: avg(p.seasonStats.points),
      rpg: avg(p.seasonStats.rebounds),
      apg: avg(p.seasonStats.assists),
      pir: avg(p.seasonStats.pir),
    },
  };
}

export function findPlayerAnywhere(
  career: CareerSave,
  playerId: string
): { player: Player; team: Team | null; isYouth: boolean; isFreeAgent: boolean } | null {
  for (const t of career.teams) {
    const first = t.roster.find((p) => p.id === playerId);
    if (first) {
      return { player: first, team: t, isYouth: false, isFreeAgent: false };
    }
    const youth = (t.youthRoster ?? []).find((p) => p.id === playerId);
    if (youth) {
      return { player: youth, team: t, isYouth: true, isFreeAgent: false };
    }
  }
  const fa = career.freeAgents.find((p) => p.id === playerId);
  if (fa) {
    return { player: fa, team: null, isYouth: false, isFreeAgent: true };
  }
  return null;
}
