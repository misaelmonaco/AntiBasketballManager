import { clamp } from '../utils/math';

export interface SeasonPrestigeInput {
  prestige: number;
  isPromoted: boolean;
  isRelegated: boolean;
  /** Posizione finale in campionato (1 = primo) */
  finalRank?: number;
  /** Posizione attesa in base al prestigio di inizio stagione (1 = club più prestigioso) */
  expectedRank?: number;
  totalTeams?: number;
  wonLeague: boolean;
  nationalCupsWon: number;
  wonEuroLeague: boolean;
  wonEuroCup: boolean;
}

/**
 * Prestigio del club per la stagione successiva. Conta quanto il piazzamento supera
 * o delude le attese, quindi un club già ai vertici cresce solo vincendo trofei.
 */
export function computeNextSeasonPrestige(input: SeasonPrestigeInput): number {
  const trophies =
    (input.wonLeague ? 2 : 0) +
    input.nationalCupsWon +
    (input.wonEuroLeague ? 4 : 0) +
    (input.wonEuroCup ? 3 : 0);

  let delta: number;
  if (input.isPromoted) {
    delta = 5 + input.nationalCupsWon;
  } else if (input.isRelegated) {
    delta = -4 + trophies;
  } else {
    const { finalRank, expectedRank, totalTeams } = input;
    const overAchievement =
      finalRank && expectedRank && totalTeams && totalTeams > 1
        ? ((expectedRank - finalRank) / (totalTeams - 1)) * 4
        : 0;
    delta = Math.round(overAchievement) + trophies;
  }
  return clamp(input.prestige + clamp(delta, -4, 9), 35, 98);
}
