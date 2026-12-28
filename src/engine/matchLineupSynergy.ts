import { CourtActionType, Player, Position, Tactics } from '../types';
import { clamp, pickWeighted, randBetween } from '../utils/math';

export interface LineupTacticalSynergy {
  shootersCount: number;
  bestPlaymakerScore: number;
  hasNaturalHandler: boolean;
  rimAnchorScore: number;
  reboundPower: number;
  /** Modificatore spaziature su tiri interni/penetrazioni */
  spacingInsideMod: number;
  /** Modificatore palle perse da costruzione quintetto + regia + sistema */
  turnoverMod: number;
  /** Modificatore qualità tiro generale da playmaking e coerenza tattica */
  shotQualityMod: number;
  /** Bonus/malus specifico sul tiro da 3 da allineamento tattico */
  threeTacticalMod: number;
  /** Bonus/malus specifico sul tiro da 2 da allineamento tattico */
  twoTacticalMod: number;
  /** Effetto della protezione del ferro difensiva sui tiri interni avversari */
  oppInsideDefenseMod: number;
  /** Effetto della protezione del ferro sulla probabilità di stoppata */
  blockBonusMod: number;
  /** Valutazione sintetica 0-100 dell'equilibrio tattico del quintetto */
  tacticalBalanceScore: number;
}

/**
 * Valuta la coerenza strutturale del quintetto in campo (spaziature, regia, taglia interna)
 * e l'allineamento tra gli attributi dei 5 giocatori e il sistema tattico scelto dall'allenatore.
 */
export function computeLineupTacticalSynergy(
  onCourtPlayers: Player[],
  tactics: Pick<Tactics, 'pace' | 'offensiveFocus' | 'defense'>
): LineupTacticalSynergy {
  if (onCourtPlayers.length === 0) {
    return {
      shootersCount: 2,
      bestPlaymakerScore: 72,
      hasNaturalHandler: true,
      rimAnchorScore: 72,
      reboundPower: 70,
      spacingInsideMod: 0,
      turnoverMod: 0,
      shotQualityMod: 0,
      threeTacticalMod: 0,
      twoTacticalMod: 0,
      oppInsideDefenseMod: 0,
      blockBonusMod: 0,
      tacticalBalanceScore: 70,
    };
  }

  const playerAttrMean = (p: Player) => {
    const a = p.attributes;
    return (
      a.threePoint +
      a.twoPoint +
      a.freeThrow +
      a.passing +
      a.ballHandling +
      a.finishing +
      a.perimeterDef +
      a.postDef +
      a.blocks +
      a.steals +
      a.athleticism +
      a.rebounding +
      a.stamina +
      a.basketballIQ
    ) / 14;
  };
  const avgAttrLevel =
    onCourtPlayers.reduce((sum, p) => sum + playerAttrMean(p), 0) /
    onCourtPlayers.length;
  const tierRef = clamp(avgAttrLevel, 45, 76);

  const shooterThreshold = Math.max(50, tierRef - 2);
  const stretchBigThreshold = Math.max(53, tierRef + 1);

  const shootersCount = onCourtPlayers.filter(
    (p) => p.attributes.threePoint >= shooterThreshold
  ).length;
  const stretchBigBonus = onCourtPlayers.some(
    (p) =>
      (p.primaryPosition === 'PF' || p.primaryPosition === 'C') &&
      p.attributes.threePoint >= stretchBigThreshold
  )
    ? 0.008
    : 0;

  let spacingInsideMod = stretchBigBonus;
  let turnoverMod = 0;
  if (shootersCount >= 4) {
    spacingInsideMod += 0.026;
    turnoverMod -= 0.008;
  } else if (shootersCount === 3) {
    spacingInsideMod += 0.01;
  } else if (shootersCount <= 1) {
    spacingInsideMod -= 0.036;
    turnoverMod += 0.014;
  }

  const playmakerScores = onCourtPlayers.map(
    (p) => p.attributes.ballHandling * 0.55 + p.attributes.passing * 0.45
  );
  const bestPlaymakerScore = Math.max(...playmakerScores);
  const hasNaturalHandler = onCourtPlayers.some(
    (p) =>
      p.primaryPosition === 'PG' ||
      p.secondaryPosition === 'PG' ||
      p.attributes.ballHandling >= Math.max(54, tierRef + 3)
  );

  let shotQualityMod = 0;
  if (bestPlaymakerScore >= tierRef + 5 && hasNaturalHandler) {
    turnoverMod -= 0.014;
    shotQualityMod += 0.015;
  } else if (bestPlaymakerScore < tierRef - 5 || !hasNaturalHandler) {
    turnoverMod += bestPlaymakerScore < tierRef - 8 ? 0.022 : 0.013;
    shotQualityMod -= 0.015;
  }

  const rimScores = onCourtPlayers.map(
    (p) =>
      p.attributes.blocks * 0.52 +
      p.attributes.postDef * 0.48 +
      clamp((p.heightCm - 202) * 0.45, -4, 6)
  );
  const rimAnchorScore = Math.max(...rimScores);

  let oppInsideDefenseMod = 0;
  let blockBonusMod = 0;
  if (rimAnchorScore >= tierRef + 5) {
    oppInsideDefenseMod = -0.028;
    blockBonusMod = 0.016;
  } else if (rimAnchorScore >= tierRef) {
    oppInsideDefenseMod = -0.012;
    blockBonusMod = 0.006;
  } else if (rimAnchorScore < tierRef - 8) {
    oppInsideDefenseMod = 0.028;
    blockBonusMod = -0.01;
  }

  const reboundPower =
    onCourtPlayers.reduce(
      (acc, p) =>
        acc +
        p.attributes.rebounding * 0.72 +
        p.attributes.athleticism * 0.28 +
        clamp((p.heightCm - 198) * 0.22, -3, 4),
      0
    ) / onCourtPlayers.length;

  const avgThree =
    onCourtPlayers.reduce((s, p) => s + p.attributes.threePoint, 0) /
    onCourtPlayers.length;
  const avgRun =
    onCourtPlayers.reduce(
      (s, p) => s + p.attributes.athleticism * 0.55 + p.attributes.stamina * 0.45,
      0
    ) / onCourtPlayers.length;
  const avgIQPass =
    onCourtPlayers.reduce(
      (s, p) => s + p.attributes.basketballIQ * 0.55 + p.attributes.passing * 0.45,
      0
    ) / onCourtPlayers.length;
  const bestInteriorFinisher = Math.max(
    ...onCourtPlayers.map(
      (p) =>
        p.attributes.finishing * 0.65 +
        p.attributes.twoPoint * 0.35 +
        (p.primaryPosition === 'C' || p.primaryPosition === 'PF' ? 4 : -2)
    )
  );

  let threeTacticalMod = 0;
  let twoTacticalMod = 0;

  if (tactics.offensiveFocus === 'Tiro da 3') {
    if (avgThree >= tierRef && shootersCount >= 3) threeTacticalMod += 0.022;
    else if (avgThree < tierRef - 6 || shootersCount <= 1) threeTacticalMod -= 0.024;
  } else if (tactics.offensiveFocus === 'Gioco interno') {
    if (bestInteriorFinisher >= tierRef + 4) twoTacticalMod += 0.022;
    else if (bestInteriorFinisher < tierRef - 5) twoTacticalMod -= 0.022;
  } else if (tactics.offensiveFocus === 'Motion') {
    if (avgIQPass >= tierRef) {
      shotQualityMod += 0.012;
      turnoverMod -= 0.004;
    } else if (avgIQPass < tierRef - 6) {
      shotQualityMod -= 0.016;
      turnoverMod += 0.011;
    }
  } else if (tactics.offensiveFocus === 'Pick & Roll') {
    if (bestPlaymakerScore >= tierRef + 1 && bestInteriorFinisher >= tierRef + 2) {
      twoTacticalMod += 0.02;
    } else if (bestPlaymakerScore < tierRef - 5 || bestInteriorFinisher < tierRef - 5) {
      twoTacticalMod -= 0.016;
    }
  }

  if (
    tactics.pace === 'Run & Gun' ||
    tactics.pace === 'Ritmo Alto' ||
    tactics.offensiveFocus === 'Transizione'
  ) {
    if (avgRun >= tierRef + 1) {
      shotQualityMod += 0.006;
    } else if (avgRun < tierRef - 6) {
      shotQualityMod -= 0.018;
      turnoverMod += 0.01;
    }
  }

  const rawBalance =
    68 +
    (shootersCount - 2) * 5 +
    (bestPlaymakerScore - tierRef) * 0.65 +
    (rimAnchorScore - (tierRef - 2)) * 0.55 +
    (shotQualityMod + threeTacticalMod + twoTacticalMod - turnoverMod) * 260;

  return {
    shootersCount,
    bestPlaymakerScore,
    hasNaturalHandler,
    rimAnchorScore,
    reboundPower,
    spacingInsideMod,
    turnoverMod,
    shotQualityMod,
    threeTacticalMod,
    twoTacticalMod,
    oppInsideDefenseMod,
    blockBonusMod,
    tacticalBalanceScore: clamp(Math.round(rawBalance), 25, 99),
  };
}

interface ShotZoneSpec {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  weight: number;
  zoneLabel: string;
}

export function pickShotLocation(params: {
  isThree: boolean;
  actionType: CourtActionType;
  shooterPos: Position;
  isAttackLeft: boolean;
}): { x: number; y: number; zoneLabel: string } {
  const { isThree, actionType, shooterPos, isAttackLeft } = params;
  const isGuard = shooterPos === 'PG' || shooterPos === 'SG';
  const isBig = shooterPos === 'PF' || shooterPos === 'C';

  let zones: ShotZoneSpec[];
  if (isThree) {
    zones = [
      { xMin: 88, xMax: 93, yMin: 6, yMax: 12, weight: isGuard ? 1.1 : isBig ? 0.5 : 1.35, zoneLabel: "dall'angolo" },
      { xMin: 88, xMax: 93, yMin: 88, yMax: 94, weight: isGuard ? 1.1 : isBig ? 0.5 : 1.35, zoneLabel: "dall'angolo" },
      { xMin: 70, xMax: 76, yMin: 14, yMax: 24, weight: isGuard ? 1.3 : 1.0, zoneLabel: 'a 45°' },
      { xMin: 70, xMax: 76, yMin: 76, yMax: 86, weight: isGuard ? 1.3 : 1.0, zoneLabel: 'a 45°' },
      { xMin: 66, xMax: 71, yMin: 27, yMax: 38, weight: isGuard ? 1.25 : 0.9, zoneLabel: 'dallo slot' },
      { xMin: 66, xMax: 71, yMin: 62, yMax: 73, weight: isGuard ? 1.25 : 0.9, zoneLabel: 'dallo slot' },
      { xMin: 64, xMax: 69, yMin: 42, yMax: 58, weight: shooterPos === 'PG' || isBig ? 1.4 : 0.85, zoneLabel: 'dalla punta' },
    ];
  } else if (actionType === 'drive' || actionType === 'fastbreak') {
    zones = [
      { xMin: 89, xMax: 94, yMin: 43, yMax: 57, weight: 1.5, zoneLabel: 'al ferro' },
      { xMin: 85, xMax: 91, yMin: 34, yMax: 43, weight: 1.0, zoneLabel: 'dal lato sinistro' },
      { xMin: 85, xMax: 91, yMin: 57, yMax: 66, weight: 1.0, zoneLabel: 'dal lato destro' },
      { xMin: 81, xMax: 86, yMin: 41, yMax: 59, weight: isGuard ? 1.1 : 0.7, zoneLabel: 'in floater' },
    ];
  } else if (actionType === 'post_up') {
    zones = [
      { xMin: 86, xMax: 92, yMin: 32, yMax: 42, weight: 1.15, zoneLabel: 'dal post basso' },
      { xMin: 86, xMax: 92, yMin: 58, yMax: 68, weight: 1.15, zoneLabel: 'dal post basso' },
      { xMin: 84, xMax: 89, yMin: 44, yMax: 56, weight: 0.9, zoneLabel: 'a centro area' },
    ];
  } else if (actionType === 'pick_and_roll') {
    zones = [
      { xMin: 88, xMax: 93, yMin: 43, yMax: 57, weight: isBig ? 1.6 : 0.9, zoneLabel: 'sul roll al ferro' },
      { xMin: 79, xMax: 85, yMin: 42, yMax: 58, weight: 1.0, zoneLabel: 'sullo short roll' },
      { xMin: 75, xMax: 81, yMin: 30, yMax: 41, weight: isGuard ? 1.25 : 0.45, zoneLabel: 'dal gomito' },
      { xMin: 75, xMax: 81, yMin: 59, yMax: 70, weight: isGuard ? 1.25 : 0.45, zoneLabel: 'dal gomito' },
    ];
  } else {
    zones = [
      { xMin: 75, xMax: 80, yMin: 28, yMax: 39, weight: 1.15, zoneLabel: 'dal gomito' },
      { xMin: 75, xMax: 80, yMin: 61, yMax: 72, weight: 1.15, zoneLabel: 'dal gomito' },
      { xMin: 74, xMax: 79, yMin: 43, yMax: 57, weight: 1.05, zoneLabel: 'dalla lunetta' },
      { xMin: 85, xMax: 91, yMin: 17, yMax: 28, weight: 0.9, zoneLabel: 'dalla linea di fondo' },
      { xMin: 85, xMax: 91, yMin: 72, yMax: 83, weight: 0.9, zoneLabel: 'dalla linea di fondo' },
    ];
  }

  const chosen = pickWeighted(
    zones,
    zones.map((z) => z.weight)
  );
  const rawX = randBetween(chosen.xMin, chosen.xMax);
  const x = Number((isAttackLeft ? rawX : 100 - rawX).toFixed(1));
  const y = Number(randBetween(chosen.yMin, chosen.yMax).toFixed(1));
  return { x, y, zoneLabel: chosen.zoneLabel };
}
