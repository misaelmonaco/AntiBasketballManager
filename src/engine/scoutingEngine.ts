import { getScoutingDaysSaved } from './coachSkills';
import { LEAGUES } from '../data/teams';
import {
  CompetitionScoutingAssignment,
  CompetitionScoutTarget,
  LeagueId,
  Player,
  ScoutAttributeMatch,
  ScoutAttributeSearchAssignment,
  ScoutAttrKey,
  Tactics,
  Team,
} from '../types';
import { getEffectivePotential } from './playerProgressionEngine';
import { isPlayerLocalForLeague } from './ratings';

export * from './transferEvaluationEngine';

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getScoutingDurationDays(
  scoutRating: number,
  managerScouting = 10,
  scoutingReductionPct = 0
): number {
  let days = 7;
  if (scoutRating >= 82) days = 4;
  else if (scoutRating >= 72) days = 5;
  else if (scoutRating >= 62) days = 6;
  days = Math.max(3, days - getScoutingDaysSaved(managerScouting));
  if (scoutingReductionPct > 0) {
    days = Math.max(2, Math.round(days * (1 - scoutingReductionPct / 100)));
  }
  return days;
}

/**
 * Calcola un intervallo di stima deterministico (Fog of War) basato sul livello dello scout.
 */
export function getAttributeEstimate(
  trueVal: number,
  playerId: string,
  attrKey: string,
  scoutRating: number
): { min: number; max: number } {
  const spread = Math.max(3, Math.round(14 - (scoutRating - 45) * 0.22)); // 4..13
  const h = hashStr(`${playerId}_${attrKey}`);
  const offset = (h % (spread + 1)) - Math.floor(spread / 2);
  const center = Math.max(35, Math.min(98, trueVal + Math.round(offset * 0.45)));
  const half = Math.ceil(spread / 2);
  return {
    min: Math.max(35, center - half),
    max: Math.min(99, center + half),
  };
}

export function getSalaryEstimate(
  trueSalary: number,
  playerId: string,
  scoutRating: number
): { min: number; max: number } {
  const pctSpread = Math.max(0.08, 0.28 - (scoutRating - 50) * 0.004);
  if (trueSalary < 60000) {
    // Serie B, B2 e leghe minori: passi più piccoli, altrimenti sembrerebbero tutti da 40k in su
    const step = trueSalary < 15000 ? 500 : 1000;
    const shift = ((hashStr(playerId) % 3) - 1) * step;
    const low = Math.max(step, Math.floor((trueSalary * (1 - pctSpread)) / step) * step + shift);
    const high = Math.ceil((trueSalary * (1 + pctSpread)) / step) * step + shift;
    return { min: low, max: Math.max(low + step, high) };
  }
  const min = Math.max(
    40000,
    Math.round((trueSalary * (1 - pctSpread)) / 5000) * 5000
  );
  const max = Math.round((trueSalary * (1 + pctSpread)) / 5000) * 5000;
  const h = (hashStr(playerId) % 3) - 1;
  return {
    min: Math.max(40000, min + h * 5000),
    max: Math.max(min + 10000, max + h * 5000),
  };
}

export interface InstantScoutEvaluation {
  score: number; // 0..99
  grade: 'S' | 'A+' | 'A' | 'B+' | 'B' | 'C';
  isExact: boolean;
  fitBonus: number;
}

export function computeInstantScoutScore(params: {
  player: Player;
  isScouted: boolean;
  scoutRating: number;
  userTactics?: Tactics;
}): InstantScoutEvaluation {
  const { player, isScouted, scoutRating, userTactics } = params;
  const a = player.attributes;

  const ageBonus =
    player.age <= 21 ? 3 : player.age <= 24 ? 1 : player.age >= 33 ? -2 : 0;
  const potGap = Math.max(0, getEffectivePotential(player) - player.overall);
  const potentialBonus = Math.min(4, Math.round(potGap * 0.28));

  let fitBonus = 0;
  if (userTactics) {
    if (userTactics.offensiveFocus === 'Tiro da 3' && a.threePoint >= 76) {
      fitBonus += 3;
    }
    if (
      userTactics.offensiveFocus === 'Pick & Roll' &&
      (a.passing >= 75 || a.finishing >= 77)
    ) {
      fitBonus += 2;
    }
    if (userTactics.offensiveFocus === 'Motion' && a.basketballIQ >= 76) {
      fitBonus += 2;
    }
    if (userTactics.pace === 'Run & Gun' && a.athleticism >= 77) {
      fitBonus += 2;
    }
    if (
      (userTactics.defense === 'Pressing' ||
        userTactics.defense === 'Cambio Sistematico') &&
      a.perimeterDef >= 75
    ) {
      fitBonus += 2;
    }
  }

  let rawScore = player.overall + ageBonus + potentialBonus + Math.min(4, fitBonus);

  if (!isScouted) {
    const maxErr = Math.max(2, Math.round(9 - (scoutRating - 45) * 0.13));
    const h = (hashStr(`instant_${player.id}`) % (maxErr * 2 + 1)) - maxErr;
    rawScore += h;
  }

  const score = Math.max(40, Math.min(99, Math.round(rawScore)));
  const grade: InstantScoutEvaluation['grade'] =
    score >= 86
      ? 'S'
      : score >= 80
      ? 'A+'
      : score >= 74
      ? 'A'
      : score >= 68
      ? 'B+'
      : score >= 61
      ? 'B'
      : 'C';

  return {
    score,
    grade,
    isExact: isScouted,
    fitBonus,
  };
}

export type PlayerTraitId =
  | 'shooter_3pt'
  | 'playmaker'
  | 'slasher'
  | 'lockdown'
  | 'rim_protector'
  | 'rebounder'
  | 'athlete'
  | 'motor';

export interface PlayerTraitBadgeInfo {
  id: PlayerTraitId;
  label: string;
  shortLabel: string;
  description: string;
  tone: 'orange' | 'sky' | 'emerald' | 'amber' | 'purple' | 'rose';
}

export function getPlayerTraitBadges(
  player: Player,
  isScouted = true,
  scoutRating = 65
): PlayerTraitBadgeInfo[] {
  const val = (key: keyof Player['attributes']) => {
    if (isScouted) return player.attributes[key];
    const est = getAttributeEstimate(
      player.attributes[key],
      player.id,
      key,
      scoutRating
    );
    return est.min + 2;
  };

  const out: PlayerTraitBadgeInfo[] = [];

  if (val('threePoint') >= 77) {
    out.push({
      id: 'shooter_3pt',
      label: 'Cecchino da 3 Punti',
      shortLabel: '3PT',
      description: 'Specialista affidabile dall’arco dei 6,75m, apre il campo.',
      tone: 'orange',
    });
  }
  if (val('passing') >= 75 && val('basketballIQ') >= 74) {
    out.push({
      id: 'playmaker',
      label: 'Regista & Visione',
      shortLabel: 'REGIA',
      description:
        'Lettura superiore di Pick & Roll, passaggi smarcanti e poche perse.',
      tone: 'sky',
    });
  }
  if (val('finishing') >= 77 && val('ballHandling') >= 70) {
    out.push({
      id: 'slasher',
      label: 'Penetratore al Ferro',
      shortLabel: 'FERRO',
      description:
        'Batte l’uomo dal palleggio, chiude nel traffico e lucra tiri liberi.',
      tone: 'amber',
    });
  }
  if (val('perimeterDef') >= 76 && val('steals') >= 71) {
    out.push({
      id: 'lockdown',
      label: 'Lucchetto Perimetrale',
      shortLabel: 'LOCK',
      description:
        'Difensore asfissiante sulla palla e sulle linee di passaggio.',
      tone: 'emerald',
    });
  }
  if (val('blocks') >= 74 && val('postDef') >= 74) {
    out.push({
      id: 'rim_protector',
      label: 'Protettore del Ferro',
      shortLabel: 'STOP',
      description:
        'Ancora difensiva nel pitturato che intimidisce le penetrazioni.',
      tone: 'rose',
    });
  }
  if (val('rebounding') >= 77) {
    out.push({
      id: 'rebounder',
      label: 'Dominatore a Rimbalzo',
      shortLabel: 'REB',
      description:
        'Controlla i tabelloni difensivi e garantisce secondi possessi.',
      tone: 'purple',
    });
  }
  if (val('athleticism') >= 79) {
    out.push({
      id: 'athlete',
      label: 'Atleta Esplosivo',
      shortLabel: 'ATL',
      description: 'Verticalità e velocità d’élite in transizione.',
      tone: 'amber',
    });
  }
  if (val('stamina') >= 83 && out.length < 4) {
    out.push({
      id: 'motor',
      label: 'Motore Infinito',
      shortLabel: 'STAM',
      description:
        'Tenuta atletica elevatissima anche con minutaggi pesanti.',
      tone: 'emerald',
    });
  }

  return out.slice(0, 4);
}

export function getCompetitionTargetLabel(target: CompetitionScoutTarget): string {
  if (target === 'FREE_AGENTS') return 'Mercato Svincolati (Free Agents)';
  return LEAGUES.find((l) => l.id === target)?.name ?? target;
}

export function getCompetitionCycleDays(
  scoutRating: number,
  managerScouting = 10,
  scoutingReductionPct = 0
): number {
  let d = 6;
  if (scoutRating >= 80) d = 4;
  else if (scoutRating >= 68) d = 5;
  d = Math.max(3, d - getScoutingDaysSaved(managerScouting));
  if (scoutingReductionPct > 0) {
    d = Math.max(2, Math.round(d * (1 - scoutingReductionPct / 100)));
  }
  return d;
}

export function advanceCompetitionScoutingAssignments(params: {
  assignments: CompetitionScoutingAssignment[];
  days: number;
  teams: Team[];
  freeAgents: Player[];
  userTeamId: string;
  scoutedIds: string[];
  scoutRating: number;
}): {
  assignments: CompetitionScoutingAssignment[];
  newlyScoutedIds: string[];
  discoveredSummary: string[];
} {
  const {
    assignments,
    days,
    teams,
    freeAgents,
    userTeamId,
    scoutedIds,
    scoutRating,
  } = params;

  if (!assignments || assignments.length === 0) {
    return { assignments: [], newlyScoutedIds: [], discoveredSummary: [] };
  }

  const knownSet = new Set(scoutedIds);
  const newlyScoutedIds: string[] = [];
  const discoveredSummary: string[] = [];
  const batchSize = scoutRating >= 78 ? 3 : 2;

  const nextAssignments = assignments.map((asg) => {
    const rem = asg.daysRemaining - days;
    if (rem > 0) {
      return { ...asg, daysRemaining: rem };
    }

    const pool: Player[] =
      asg.target === 'FREE_AGENTS'
        ? freeAgents
        : teams
            .filter(
              (t) =>
                t.id !== userTeamId && (t.leagueId ?? 'ITA_LBA') === asg.target
            )
            .flatMap((t) => t.roster);

    const matching = pool
      .filter((p) => {
        if (knownSet.has(p.id)) return false;
        if (asg.focus === 'u23' && p.age > 23) return false;
        if (asg.focus === 'ita' && !p.isItalianFormation) return false;
        if (
          asg.focus === 'bargain' &&
          p.contractYears > 1 &&
          asg.target !== 'FREE_AGENTS'
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.overall - a.overall);

    const fallback =
      matching.length > 0 ? matching : pool.filter((p) => !knownSet.has(p.id));

    const picked = fallback.slice(0, batchSize);
    const names: string[] = [];
    for (const p of picked) {
      knownSet.add(p.id);
      newlyScoutedIds.push(p.id);
      names.push(
        `${p.firstName[0]}. ${p.lastName} (${p.primaryPosition}, OVR ${p.overall})`
      );
    }

    if (names.length > 0) {
      discoveredSummary.push(`${asg.targetLabel}: ${names.join(', ')}`);
    }

    return {
      ...asg,
      daysRemaining: asg.cycleDays,
      discoveredCount: asg.discoveredCount + picked.length,
      lastDiscoveredNames: names.length > 0 ? names : asg.lastDiscoveredNames,
    };
  });

  return {
    assignments: nextAssignments,
    newlyScoutedIds,
    discoveredSummary,
  };
}

export const SCOUT_ATTR_LABELS: Record<ScoutAttrKey, string> = {
  threePoint: 'Tiro da 3',
  twoPoint: 'Tiro da 2',
  finishing: 'Finalizzazione',
  passing: 'Passaggi',
  ballHandling: 'Ball Handling',
  perimeterDef: 'Difesa Perimetrale',
  postDef: 'Difesa Interna',
  blocks: 'Stoppate',
  steals: 'Palle Rubate',
  rebounding: 'Rimbalzi',
  athleticism: 'Atletismo',
  basketballIQ: 'QI Cestistico',
};

export function getAttributeSearchDays(
  scoutRating: number,
  managerScouting = 10,
  scoutingReductionPct = 0
): number {
  let days = 5;
  if (scoutRating >= 82) days = 2;
  else if (scoutRating >= 70) days = 3;
  else if (scoutRating >= 60) days = 4;
  days = Math.max(2, days - getScoutingDaysSaved(managerScouting));
  if (scoutingReductionPct > 0) {
    days = Math.max(1, Math.round(days * (1 - scoutingReductionPct / 100)));
  }
  return days;
}

export function runScoutAttributeSearch(params: {
  assignment: ScoutAttributeSearchAssignment;
  teams: Team[];
  freeAgents: Player[];
  userTeamId: string;
  userLeagueId?: LeagueId;
  scoutRating: number;
}): ScoutAttributeMatch[] {
  const { assignment, teams, freeAgents, userTeamId, userLeagueId, scoutRating } = params;

  type Candidate = {
    player: Player;
    teamId: string | null;
    teamName: string;
    leagueId: LeagueId | 'FREE_AGENTS';
  };

  const pool: Candidate[] = [];
  if (assignment.pool !== 'FREE_AGENTS') {
    for (const t of teams) {
      if (t.id === userTeamId) continue;
      for (const p of t.roster) {
        pool.push({
          player: p,
          teamId: t.id,
          teamName: t.name,
          leagueId: t.leagueId ?? 'ITA_LBA',
        });
      }
    }
  }
  if (assignment.pool === 'ALL' || assignment.pool === 'FREE_AGENTS' || assignment.pool === 'LOCAL_ONLY') {
    for (const fa of freeAgents) {
      pool.push({
        player: fa,
        teamId: null,
        teamName: 'Svincolato (Free Agent)',
        leagueId: 'FREE_AGENTS',
      });
    }
  }

  const maxResults = scoutRating >= 78 ? 6 : 4;
  const scored: (ScoutAttributeMatch & { rawSort: number })[] = [];

  for (const item of pool) {
    const p = item.player;
    if (
      assignment.position !== 'ALL' &&
      p.primaryPosition !== assignment.position &&
      p.secondaryPosition !== assignment.position
    ) {
      continue;
    }
    if (assignment.pool === 'LOCAL_ONLY' && !isPlayerLocalForLeague(p, userLeagueId)) {
      continue;
    }
    if (assignment.maxAge !== null && p.age > assignment.maxAge) continue;
    if (assignment.maxSalary !== null && p.salary > assignment.maxSalary) continue;

    // Valuta aderenza ai criteri sugli attributi
    const criteria = assignment.criteria;
    let totalRatio = 0;
    let allMet = true;
    const summaryParts: string[] = [];

    for (const c of criteria) {
      const val = p.attributes[c.attribute];
      if (val < c.minValue) allMet = false;
      const ratio = Math.min(1.25, val / Math.max(40, c.minValue));
      totalRatio += ratio;
      summaryParts.push(`${SCOUT_ATTR_LABELS[c.attribute]} ${val}`);
    }

    // Tolleranza leggera se nessuno rispetta tutte le soglie al 100%, ma penalità se sotto soglia
    const avgRatio = criteria.length > 0 ? totalRatio / criteria.length : 1;
    if (!allMet && avgRatio < 0.88) continue;

    const matchScore = Math.max(
      45,
      Math.min(99, Math.round((allMet ? 78 : 60) + (avgRatio - 0.85) * 65))
    );
    const est = getAttributeEstimate(p.overall, p.id, 'overall', scoutRating);

    scored.push({
      playerId: p.id,
      playerName: `${p.firstName} ${p.lastName}`,
      teamId: item.teamId,
      teamName: item.teamName,
      leagueId: item.leagueId,
      position: p.primaryPosition,
      age: p.age,
      nationality: p.nationality,
      isItalianFormation: p.isItalianFormation,
      estimatedOvr: `${est.min}–${est.max}`,
      salary: p.salary,
      matchScore,
      matchedSummary: summaryParts.join(' • '),
      rawSort: matchScore * 100 + p.overall + (scoutRating >= 75 ? 5 : 0),
    });
  }

  return scored
    .sort((a, b) => b.rawSort - a.rawSort)
    .slice(0, maxResults)
    .map(({ rawSort: _r, ...rest }) => rest);
}

export function advanceScoutAttributeSearches(params: {
  searches: ScoutAttributeSearchAssignment[];
  days: number;
  teams: Team[];
  freeAgents: Player[];
  userTeamId: string;
  userLeagueId?: LeagueId;
  scoutRating: number;
}): {
  searches: ScoutAttributeSearchAssignment[];
  completedReports: ScoutAttributeSearchAssignment[];
} {
  const { searches, days, teams, freeAgents, userTeamId, userLeagueId, scoutRating } = params;
  if (!searches || searches.length === 0) {
    return { searches: [], completedReports: [] };
  }

  const completedReports: ScoutAttributeSearchAssignment[] = [];
  const nextSearches = searches.map((s) => {
    if (s.status === 'completed') return s;
    const rem = s.daysRemaining - days;
    if (rem > 0) {
      return { ...s, daysRemaining: rem };
    }
    const results = runScoutAttributeSearch({
      assignment: s,
      teams,
      freeAgents,
      userTeamId,
      userLeagueId,
      scoutRating,
    });
    const completed: ScoutAttributeSearchAssignment = {
      ...s,
      daysRemaining: 0,
      status: 'completed',
      results,
    };
    completedReports.push(completed);
    return completed;
  });

  return { searches: nextSearches, completedReports };
}
