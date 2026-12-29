import { PlayerAttributes, Position } from '../types';

/** Specialità di un giocatore generato: sposta gli attributi, non l'Overall complessivo. */
type Archetype = Partial<Record<keyof PlayerAttributes, number>>;

const SHOOTER: Archetype = { threePoint: 13, freeThrow: 9, finishing: -8, athleticism: -5, rebounding: -4 };
const SLASHER: Archetype = { finishing: 11, athleticism: 11, threePoint: -12, freeThrow: -8 };
const STOPPER: Archetype = { perimeterDef: 13, steals: 11, stamina: 5, threePoint: -9, twoPoint: -7 };
const PLAYMAKER: Archetype = { passing: 11, basketballIQ: 9, ballHandling: 6, athleticism: -9, blocks: -4 };
const SCORER: Archetype = { twoPoint: 10, threePoint: 6, finishing: 6, perimeterDef: -12, passing: -6 };
const REBOUNDER: Archetype = { rebounding: 11, stamina: 6, athleticism: 5, threePoint: -9, passing: -6 };
const RIM_PROTECTOR: Archetype = { blocks: 13, postDef: 8, twoPoint: -9, freeThrow: -11, passing: -5 };
const STRETCH_BIG: Archetype = { threePoint: 18, freeThrow: 9, rebounding: -9, blocks: -9, postDef: -6 };
const POST_SCORER: Archetype = { twoPoint: 10, finishing: 9, freeThrow: 4, perimeterDef: -9, athleticism: -8 };

const ARCHETYPES: Record<Position, Archetype[]> = {
  PG: [PLAYMAKER, SHOOTER, STOPPER, SLASHER, SCORER],
  SG: [SHOOTER, SCORER, STOPPER, SLASHER, PLAYMAKER],
  SF: [STOPPER, SHOOTER, SLASHER, SCORER, REBOUNDER],
  PF: [STRETCH_BIG, REBOUNDER, POST_SCORER, SLASHER, RIM_PROTECTOR],
  C: [RIM_PROTECTOR, REBOUNDER, POST_SCORER, STRETCH_BIG],
};

export function pickArchetype(position: Position, rng: () => number = Math.random): Archetype {
  const pool = ARCHETYPES[position];
  return pool[Math.floor(rng() * pool.length)];
}

/** Quanti punti può ancora crescere un giovane: quasi tutti poco o il giusto, pochissimi tanto. */
export function rollYouthGap(rng: () => number = Math.random): number {
  const roll = rng();
  const [min, max] = roll < 0.42 ? [3, 8] : roll < 0.78 ? [8, 14] : roll < 0.96 ? [14, 20] : [20, 27];
  return Math.round(min + rng() * (max - min));
}

/** Livello di partenza di un giovane rispetto alla media del vivaio. */
export function rollYouthTierShift(rng: () => number = Math.random): number {
  return Math.round((rng() + rng() + rng() - 1.5) * 8);
}

export type FreeAgentKind = 'regular' | 'veteran' | 'gamble' | 'fragile' | 'gem';

export function rollFreeAgentKind(rng: () => number = Math.random): FreeAgentKind {
  const roll = rng();
  if (roll < 0.2) return 'veteran';
  if (roll < 0.38) return 'gamble';
  if (roll < 0.46) return 'fragile';
  if (roll < 0.48) return 'gem';
  return 'regular';
}
