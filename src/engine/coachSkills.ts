import { CareerSave, CoachMatchSkills, ManagerAttributes, ManagerProfile } from '../types';
import { computeCoachTreeBonuses } from './managerSkillTree';

/**
 * Effetti degli attributi dell'allenatore (1-20, 10 = neutro). Le formule del gioco e i testi
 * mostrati al giocatore leggono gli stessi valori, così la schermata dichiara solo effetti veri.
 */

/** Precisione al tiro (propria o concessa) per ogni punto sopra o sotto 10. */
const SHOT_PER_POINT = 0.0015;
/** Precisione al tiro negli ultimi 3 minuti per ogni punto di Tattica Live. */
const CLUTCH_PER_POINT = 0.002;
/** Energia recuperata in più a ogni timeout per punto di Tattica Live. */
const TIMEOUT_STAMINA_PER_POINT = 0.4;
/** Quota di Mentalità Vincente che ai playoff vale anche fuori dal finale. */
const PLAYOFF_CLUTCH_SHARE = 0.25;
/** Crescita settimanale degli Under 22 per punto di Sviluppo Giovani. */
export const YOUTH_GROWTH_PER_POINT = 0.025;

/** Vantaggio al tiro di chi attacca, dato dal confronto tra i due allenatori. */
export function getCoachShotEdge(
  offense: CoachMatchSkills | undefined,
  defense: CoachMatchSkills | undefined,
  isClutch: boolean
): number {
  const over = (value: number | undefined) => (value ?? 10) - 10;
  return (
    (over(offense?.offense) - over(defense?.defense)) * SHOT_PER_POINT +
    (isClutch ? (over(offense?.live) - over(defense?.live)) * CLUTCH_PER_POINT : 0)
  );
}

/** Precisione al tiro data dai nodi "Timeout Chirurgici" e "Mentalità Vincente". */
export function getSkillTreeShotBonus(
  skills: CoachMatchSkills | undefined,
  moment: { isClutch: boolean; isPlayoff: boolean; afterTimeout: boolean }
): number {
  const clutchShare = moment.isClutch ? 1 : moment.isPlayoff ? PLAYOFF_CLUTCH_SHARE : 0;
  return (
    ((skills?.clutchShotPct ?? 0) * clutchShare +
      (moment.afterTimeout ? skills?.timeoutShotPct ?? 0 : 0)) /
    100
  );
}

/** Moltiplicatore della resa degli schemi personali ("Lavagna Veloce"). */
export function getPlayQualityMultiplier(skills: CoachMatchSkills | undefined): number {
  return 1 + (skills?.playQualityPct ?? 0) / 100;
}

export function getTimeoutStaminaBonus(skills: CoachMatchSkills | undefined): number {
  return Math.round(((skills?.live ?? 10) - 10) * TIMEOUT_STAMINA_PER_POINT);
}

/** Morale in più dopo ogni partita dato dalla gestione dello spogliatoio. */
export function getLockerRoomMoraleBonus(lockerRoom: number, won: boolean): number {
  return (lockerRoom >= 12 ? 1 : 0) + (!won && lockerRoom >= 17 ? 1 : 0);
}

/** Giorni risparmiati su osservazioni, reti di scouting e ricerche mirate. */
export function getScoutingDaysSaved(scoutingMarket: number): number {
  return scoutingMarket >= 18 ? 2 : scoutingMarket >= 14 ? 1 : 0;
}

function getMatchSkills(profile: ManagerProfile): CoachMatchSkills {
  const { attributes } = profile;
  const tree = computeCoachTreeBonuses(profile);
  return {
    offense: attributes.offenseSpacing,
    defense: attributes.defenseOrg,
    live: attributes.liveTactics,
    ...(tree.tacticsLearnBonusPct ? { playQualityPct: tree.tacticsLearnBonusPct } : {}),
    ...(tree.timeoutExecutionBonusPct ? { timeoutShotPct: tree.timeoutExecutionBonusPct } : {}),
    ...(tree.clutchBonusPct ? { clutchShotPct: tree.clutchBonusPct } : {}),
  };
}

const MATCH_SKILL_KEYS: (keyof CoachMatchSkills)[] = [
  'offense',
  'defense',
  'live',
  'playQualityPct',
  'timeoutShotPct',
  'clutchShotPct',
];

/** Porta sul club dell'utente le qualità da partita del suo allenatore e le toglie agli altri. */
export function syncCoachSkills(career: CareerSave): CareerSave {
  const profile = career.observerMode ? undefined : career.managerProfile;
  const skills = profile?.attributes ? getMatchSkills(profile) : undefined;
  let changed = false;
  const teams = career.teams.map((team) => {
    const wanted = team.id === career.userTeamId ? skills : undefined;
    const current = team.coachSkills;
    if (MATCH_SKILL_KEYS.every((key) => current?.[key] === wanted?.[key])) return team;
    changed = true;
    const { coachSkills: _previous, ...rest } = team;
    return wanted ? { ...rest, coachSkills: wanted } : rest;
  });
  return changed ? { ...career, teams } : career;
}

export interface CoachAttributeInfo {
  key: keyof ManagerAttributes;
  label: string;
  summary: string;
  /** Effetto concreto del valore attuale. */
  effect: (value: number) => string;
  /** Per gli attributi a soglie: cosa si ottiene al prossimo gradino. */
  next?: (value: number) => string | undefined;
}

const signed = (n: number, digits = 1) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('it-IT', { maximumFractionDigits: digits })}`;

const nextStep = (value: number, steps: [number, string][]) => {
  const step = steps.find(([threshold]) => value < threshold);
  return step && `Da ${step[0]}: ${step[1]}`;
};

export const COACH_ATTRIBUTES: CoachAttributeInfo[] = [
  {
    key: 'offenseSpacing',
    label: 'Attacco & Spaziature',
    summary: 'Precisione al tiro della tua squadra in ogni partita',
    effect: (v) => (v === 10 ? 'Neutro' : `${signed((v - 10) * SHOT_PER_POINT * 100, 2)}% al tiro`),
  },
  {
    key: 'defenseOrg',
    label: 'Organizzazione Difensiva',
    summary: 'Precisione al tiro concessa agli avversari',
    effect: (v) =>
      v === 10 ? 'Neutro' : `${signed((10 - v) * SHOT_PER_POINT * 100, 2)}% al tiro avversario`,
  },
  {
    key: 'liveTactics',
    label: 'Tattica Live & Timeout',
    summary: 'Finali punto a punto ed energia recuperata nei timeout',
    effect: (v) => {
      if (v === 10) return 'Neutro';
      const stamina = getTimeoutStaminaBonus({ offense: 10, defense: 10, live: v });
      const clutch = `${signed((v - 10) * CLUTCH_PER_POINT * 100)}% ai tiri e in difesa nel finale`;
      return stamina ? `${clutch} • ${signed(stamina)} energia a timeout` : clutch;
    },
  },
  {
    key: 'lockerRoom',
    label: 'Gestione Spogliatoio',
    summary: 'Morale dopo le partite ed esito dei colloqui',
    effect: (v) => {
      if (v >= 17) return 'Morale +1 a partita, +2 dopo una sconfitta • colloqui molto efficaci';
      if (v >= 14) return 'Morale +1 a partita • colloqui molto efficaci';
      if (v >= 12) return 'Morale +1 a partita • colloqui più efficaci';
      return v >= 11 ? 'Colloqui più efficaci' : 'Nessun bonus';
    },
    next: (v) =>
      nextStep(v, [
        [11, 'colloqui più efficaci'],
        [12, 'morale +1 a partita'],
        [14, 'colloqui molto efficaci'],
        [17, 'sconfitte più leggere'],
      ]),
  },
  {
    key: 'youthDev',
    label: 'Sviluppo Giovani',
    summary: 'Crescita in allenamento e fascino sui giovani da ingaggiare',
    effect: (v) =>
      (v === 10 ? 'Neutro' : `${signed((v - 10) * YOUTH_GROWTH_PER_POINT * 100)}% crescita Under 22`) +
      (v >= 14 ? ' • attira i giovani' : ''),
    next: (v) => nextStep(v, [[14, 'i giovani firmano più volentieri']]),
  },
  {
    key: 'scoutingMarket',
    label: 'Scouting',
    summary: 'Durata di osservazioni e ricerche degli osservatori',
    effect: (v) => {
      const days = getScoutingDaysSaved(v);
      return days === 0 ? 'Nessun bonus' : days === 1 ? '−1 giorno a osservazione' : '−2 giorni a osservazione';
    },
    next: (v) =>
      nextStep(v, [
        [14, '−1 giorno a osservazione'],
        [18, '−2 giorni a osservazione'],
      ]),
  },
];

/** Riduce gli attributi, partendo dal più alto, finché rientrano nei punti disponibili. */
export function fitAttributesToPool(attributes: ManagerAttributes, pool: number): ManagerAttributes {
  const next = { ...attributes };
  const keys = Object.keys(next) as (keyof ManagerAttributes)[];
  let excess = keys.reduce((sum, k) => sum + next[k], 0) - pool;
  while (excess > 0) {
    const highest = keys.reduce((best, k) => (next[k] > next[best] ? k : best));
    if (next[highest] <= 1) break;
    next[highest] -= 1;
    excess -= 1;
  }
  return next;
}
