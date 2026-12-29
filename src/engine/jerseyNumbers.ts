import { CareerSave, Player, Team } from '../types';

const COMMON_NUMBERS = 56; // 0-55: i numeri più usati; oltre si va solo se sono finiti
const MAX_NUMBERS = 100;

function isValidNumber(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n < MAX_NUMBERS;
}

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}

/** Parte sempre dallo stesso numero per lo stesso giocatore e prende il primo libero. */
function pickFreeNumber(playerId: string, taken: Set<number>): number {
  const start = hashId(playerId) % COMMON_NUMBERS;
  for (let i = 0; i < COMMON_NUMBERS; i++) {
    const n = (start + i) % COMMON_NUMBERS;
    if (!taken.has(n)) return n;
  }
  for (let n = COMMON_NUMBERS; n < MAX_NUMBERS; n++) {
    if (!taken.has(n)) return n;
  }
  return start;
}

/**
 * Toglie i numeri doppi in prima squadra. Chi portava già quel numero lo tiene, il nuovo arrivato
 * lo conserva solo se è libero; a parità vince il giocatore più forte. I numeri ritirati restano
 * fuori uso, tranne per la bandiera a cui sono dedicati. Senza correzioni restituisce la stessa squadra.
 */
export function assignJerseyNumbers(team: Team, previousRoster: Player[] = []): Team {
  const retired = new Map(
    (team.clubHistory?.retiredJerseys ?? []).map((r) => [r.jerseyNumber, r.playerId])
  );
  const mayWear = (p: Player) =>
    isValidNumber(p.jerseyNumber) &&
    (!retired.has(p.jerseyNumber) || retired.get(p.jerseyNumber) === p.id);

  const used = new Set<number>();
  const hasConflict = team.roster.some((p) => {
    if (!mayWear(p) || used.has(p.jerseyNumber)) return true;
    used.add(p.jerseyNumber);
    return false;
  });
  if (!hasConflict) return team;

  const previousNumbers = new Map(previousRoster.map((p) => [p.id, p.jerseyNumber]));
  const keepsNumber = (p: Player) => (previousNumbers.get(p.id) === p.jerseyNumber ? 0 : 1);
  const byPriority = [...team.roster].sort(
    (a, b) => keepsNumber(a) - keepsNumber(b) || b.overall - a.overall
  );

  const taken = new Set<number>(retired.keys());
  const owners = new Map<number, string>();
  for (const p of byPriority) {
    if (!mayWear(p) || owners.has(p.jerseyNumber)) continue;
    owners.set(p.jerseyNumber, p.id);
    taken.add(p.jerseyNumber);
  }

  const newNumbers = new Map<string, number>();
  for (const p of byPriority) {
    if (owners.get(p.jerseyNumber) === p.id) continue;
    const number = pickFreeNumber(p.id, taken);
    taken.add(number);
    newNumbers.set(p.id, number);
  }

  return {
    ...team,
    roster: team.roster.map((p) => {
      const number = newNumbers.get(p.id);
      return number === undefined ? p : { ...p, jerseyNumber: number };
    }),
  };
}

/** Controlla solo le rose cambiate rispetto a `previous`: si può chiamare a ogni aggiornamento. */
export function keepJerseyNumbersUnique(career: CareerSave, previous: CareerSave | null): CareerSave {
  if (previous && career.teams === previous.teams) return career;
  const samePrevious = previous?.slotId === career.slotId ? previous : null;
  const previousTeams = new Map((samePrevious?.teams ?? []).map((t) => [t.id, t]));

  let changed = false;
  const teams = career.teams.map((team) => {
    const before = previousTeams.get(team.id);
    if (before && before.roster === team.roster && before.clubHistory === team.clubHistory) {
      return team;
    }
    const fixed = assignJerseyNumbers(team, before?.roster);
    if (fixed !== team) changed = true;
    return fixed;
  });
  return changed ? { ...career, teams } : career;
}

const SURNAME_PARTICLES = new Set([
  'da', 'dal', 'dalla', 'de', 'dei', 'del', 'della', 'delle', 'di', 'do', 'dos', 'el', 'la', 'le', 'lo',
  'san', 'van', 'von', 'der', 'den', 'mc', 'st.',
]);
const MAX_SHIRT_NAME = 12;

/** Cognome da stampare sulla maglia: se è troppo lungo resta la prima parte (con De, Van, ...). */
export function getShirtName(lastName: string): string {
  const words = lastName.trim().split(/\s+/);
  let name = words[0] ?? '';
  let complete = !SURNAME_PARTICLES.has(name.toLowerCase());
  for (const word of words.slice(1)) {
    const longer = `${name} ${word}`;
    if (complete && longer.length > MAX_SHIRT_NAME) break;
    name = longer;
    complete = complete || !SURNAME_PARTICLES.has(word.toLowerCase());
  }
  if (name.length > MAX_SHIRT_NAME + 2 && name.includes('-')) name = name.split('-')[0];
  return name.toUpperCase();
}
