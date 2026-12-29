import { Player } from '../types';

/** Quanti svincolati restano sul mercato per fascia di OVR a fine estate. */
const BANDS: Array<{ upTo: number; keep: number }> = [
  { upTo: 51, keep: 50 },
  { upTo: 57, keep: 90 },
  { upTo: 63, keep: 100 },
  { upTo: 68, keep: 90 },
  { upTo: 73, keep: 70 },
  { upTo: 78, keep: 35 },
  { upTo: 99, keep: 15 },
];

/**
 * Sfoltisce gli svincolati mantenendo tutte le fasce di livello.
 * Tenere solo i migliori riempiva il mercato di giocatori identici e gonfiava le leghe minori.
 * In ogni fascia lascia il basket prima chi è più avanti con gli anni.
 */
export function trimFreeAgentPool(
  pool: Player[],
  protectedIds: ReadonlySet<string>,
  rng: () => number = Math.random
): Player[] {
  const kept = pool.filter((p) => protectedIds.has(p.id));
  let from = -Infinity;
  for (const { upTo, keep } of BANDS) {
    const band = pool
      .filter((p) => p.overall > from && p.overall <= upTo && !protectedIds.has(p.id))
      .map((player) => ({ player, order: Math.max(0, player.age - 24) + rng() * 10 }))
      .sort((a, b) => a.order - b.order)
      .slice(0, keep);
    kept.push(...band.map((b) => b.player));
    from = upTo;
  }
  return kept.sort((a, b) => b.overall - a.overall);
}
