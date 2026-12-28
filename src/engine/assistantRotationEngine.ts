import { Player, Position, RosterSlot, Tactics, Team } from '../types';
import { clamp } from '../utils/math';
import {
  getForeignLimitForLeague,
  isPlayerEligibleForSlot,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
  normalizeTeamRotationSlots,
} from './ratings';

export type AssistantRotationDepth = 8 | 9 | 10 | 11 | 12;

export interface AssistantRotationResult {
  roster: Player[];
  summary: string;
  assistantRating: number;
  rotationSize: AssistantRotationDepth;
}

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

function deterministicSeededSigned(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const unit = (Math.abs(h) % 10000) / 10000; // 0..1
  return unit * 2 - 1; // -1..+1
}

function computeTacticalFitScore(player: Player, tactics: Tactics): number {
  let fit = 0;
  const a = player.attributes;
  if (tactics.offensiveFocus === 'Tiro da 3') {
    fit += (a.threePoint - 68) * 0.11;
  } else if (tactics.offensiveFocus === 'Gioco interno') {
    fit += ((a.twoPoint + a.finishing + a.rebounding) / 3 - 68) * 0.1;
  } else if (tactics.offensiveFocus === 'Pick & Roll') {
    fit += ((a.passing + a.ballHandling + a.finishing) / 3 - 68) * 0.1;
  } else if (tactics.offensiveFocus === 'Motion') {
    fit += ((a.basketballIQ + a.passing) / 2 - 68) * 0.11;
  } else if (tactics.offensiveFocus === 'Transizione') {
    fit += (a.athleticism - 68) * 0.11;
  } else if (tactics.offensiveFocus === 'Isolamento') {
    fit += ((a.ballHandling + a.twoPoint + a.finishing) / 3 - 68) * 0.1;
  }

  if (tactics.defense === 'Pressing' || tactics.pnrCoverage === 'Trap') {
    fit += ((a.perimeterDef + a.steals + a.stamina) / 3 - 68) * 0.08;
  } else if (tactics.defense === 'Zona 2-3') {
    fit += ((a.postDef + a.rebounding) / 2 - 68) * 0.08;
  }
  return clamp(fit, -3.5, 4.5);
}

function scorePlayerForVice(params: {
  player: Player;
  teamId: string;
  tactics: Tactics;
  assistantRating: number;
  targetPos?: Position;
}): number {
  const { player, teamId, tactics, assistantRating, targetPos } = params;
  const q = clamp((assistantRating - 50) / 45, 0, 1);
  const noiseAmp = (1 - q) * 8.5;
  const noise =
    deterministicSeededSigned(`${teamId}_${player.id}_${assistantRating}`) * noiseAmp;

  const tacticalWeight = 0.25 + q * 0.75;
  const tacticalFit = computeTacticalFitScore(player, tactics) * tacticalWeight;
  const conditionBonus = ((player.condition - 88) / 12) * (0.4 + q * 1.4);
  const staminaBonus = ((player.attributes.stamina - 70) / 15) * (0.2 + q * 0.9);

  let posFit = 0;
  if (targetPos) {
    if (player.primaryPosition === targetPos) {
      posFit = 0;
    } else if (player.secondaryPosition === targetPos) {
      posFit = -(2.8 - q * 1.1);
    } else {
      posFit = -16;
    }
  }

  return player.overall + tacticalFit + conditionBonus + staminaBonus + posFit + noise;
}

const STARTER_BASE_MINUTES: Record<AssistantRotationDepth, number> = {
  8: 31,
  9: 29,
  10: 27,
  11: 25,
  12: 24,
};

/**
 * Calcola una rotazione completa (convocati a referto conformi alle quote, quintetto titolare,
 * ordine panchina e distribuzione esatta dei 200 minuti) scalata sulla valutazione (VAL) del Vice.
 */
export function computeAssistantRotation(params: {
  team: Team;
  rotationSize: AssistantRotationDepth;
  assistantRating?: number;
  assistantName?: string;
}): AssistantRotationResult {
  const { team, rotationSize } = params;
  const assistant = team.staff?.assistant_coach;
  const assistantRating = clamp(
    Math.round(params.assistantRating ?? assistant?.rating ?? 58),
    50,
    99
  );
  const assistantName =
    params.assistantName ??
    (assistant
      ? `${assistant.firstName} ${assistant.lastName}`
      : 'Vice Allenatore');
  const q = clamp((assistantRating - 50) / 45, 0, 1);

  const { minIta, maxForeign, maxActive } = getForeignLimitForLeague(
    team.leagueId,
    team.lbaRosterFormat ?? '6+6'
  );

  // 1. Mantieni i giocatori attivi bloccati manualmente
  const lockedActive = team.roster.filter(
    (p) => p.rotationLocked && p.rosterSlot !== 'reserve' && p.injuryWeeks === 0
  );
  const lockedIds = new Set(lockedActive.map((p) => p.id));

  const occupiedStarterSlots = new Set<Position>();
  const lockedStarters = new Map<Position, Player>();
  for (const p of lockedActive) {
    if (p.rosterSlot === 'starter') {
      const slot = p.starterSlot ?? p.primaryPosition;
      if (!occupiedStarterSlots.has(slot)) {
        occupiedStarterSlots.add(slot);
        lockedStarters.set(slot, p);
      }
    }
  }

  // 2. Seleziona il pool dei convocati a referto (fino a maxActive) rispettando quote ITA/STR e copertura ruoli
  const activeList: Player[] = [...lockedActive];
  const activeIds = new Set<string>(lockedIds);
  let foreignCount = lockedActive.filter((p) =>
    isPlayerForeignForLeague(p, team.leagueId)
  ).length;
  let itaCount = lockedActive.filter((p) =>
    isPlayerLocalForLeague(p, team.leagueId)
  ).length;

  const unlockedHealthy = team.roster
    .filter((p) => !lockedIds.has(p.id) && p.injuryWeeks === 0)
    .sort(
      (a, b) =>
        scorePlayerForVice({
          player: b,
          teamId: team.id,
          tactics: team.tactics,
          assistantRating,
        }) -
        scorePlayerForVice({
          player: a,
          teamId: team.id,
          tactics: team.tactics,
          assistantRating,
        })
    );

  const canAddActive = (p: Player): boolean => {
    if (activeIds.has(p.id) || activeList.length >= maxActive) return false;
    const isForeign = isPlayerForeignForLeague(p, team.leagueId);
    if (isForeign && foreignCount >= maxForeign) return false;
    const remainingSlotsAfter = maxActive - activeList.length - 1;
    const localAfter = itaCount + (isPlayerLocalForLeague(p, team.leagueId) ? 1 : 0);
    if (localAfter + remainingSlotsAfter < minIta) return false;
    return true;
  };

  const pushActive = (p: Player) => {
    activeList.push(p);
    activeIds.add(p.id);
    if (isPlayerForeignForLeague(p, team.leagueId)) foreignCount += 1;
    if (isPlayerLocalForLeague(p, team.leagueId)) itaCount += 1;
  };

  // 2a. Assicura almeno 1 giocatore per ciascuno dei 5 ruoli prima di riempire gli slot residui
  for (const pos of POSITIONS) {
    const alreadyCovered = activeList.some((p) => isPlayerEligibleForSlot(p, pos));
    if (alreadyCovered) continue;
    const bestForPos = unlockedHealthy
      .filter((p) => isPlayerEligibleForSlot(p, pos) && canAddActive(p))
      .sort(
        (a, b) =>
          scorePlayerForVice({
            player: b,
            teamId: team.id,
            tactics: team.tactics,
            assistantRating,
            targetPos: pos,
          }) -
          scorePlayerForVice({
            player: a,
            teamId: team.id,
            tactics: team.tactics,
            assistantRating,
            targetPos: pos,
          })
      )[0];
    if (bestForPos) pushActive(bestForPos);
  }

  // 2b. Se mancano ancora giocatori di formazione locale, dai priorità ai locali
  const missingIta = Math.max(0, minIta - itaCount);
  if (missingIta > 0) {
    for (const p of unlockedHealthy) {
      if (itaCount >= minIta || activeList.length >= maxActive) break;
      if (isPlayerLocalForLeague(p, team.leagueId) && canAddActive(p)) {
        pushActive(p);
      }
    }
  }

  // 2c. Completa i convocati a referto per valutazione del Vice (privilegiando profondità ruoli se VAL alto)
  while (activeList.length < maxActive) {
    const nextCandidate = unlockedHealthy.find((p) => canAddActive(p));
    if (!nextCandidate) break;
    pushActive(nextCandidate);
  }

  // 3. Seleziona il Quintetto Base (5 titolari sui 5 ruoli)
  const starterSlotByPlayerId = new Map<string, Position>();
  for (const [slot, pl] of lockedStarters.entries()) {
    starterSlotByPlayerId.set(pl.id, slot);
  }

  const unlockedPoolForStarters = activeList.filter(
    (p) =>
      !(p.rotationLocked && p.rosterSlot === 'bench') &&
      !starterSlotByPlayerId.has(p.id)
  );
  const openSlots = POSITIONS.filter((pos) => !lockedStarters.has(pos));

  // Assegna prima i ruoli più rari per evitare buchi di ruolo nel quintetto
  const orderedOpenSlots = [...openSlots].sort((a, b) => {
    const countA = unlockedPoolForStarters.filter((p) =>
      isPlayerEligibleForSlot(p, a)
    ).length;
    const countB = unlockedPoolForStarters.filter((p) =>
      isPlayerEligibleForSlot(p, b)
    ).length;
    return countA - countB;
  });

  for (const pos of orderedOpenSlots) {
    const candidates = unlockedPoolForStarters
      .filter((p) => !starterSlotByPlayerId.has(p.id))
      .sort(
        (a, b) =>
          scorePlayerForVice({
            player: b,
            teamId: team.id,
            tactics: team.tactics,
            assistantRating,
            targetPos: pos,
          }) -
          scorePlayerForVice({
            player: a,
            teamId: team.id,
            tactics: team.tactics,
            assistantRating,
            targetPos: pos,
          })
      );
    if (candidates[0]) {
      starterSlotByPlayerId.set(candidates[0].id, pos);
    }
  }

  // 4. Ordina la Panchina (6°–12° uomo) bilanciando valore assoluto e cambi ruolo scoperti
  const benchRaw = activeList.filter((p) => !starterSlotByPlayerId.has(p.id));
  const targetBenchRotCount = Math.max(0, Math.min(rotationSize, activeList.length) - 5);
  const orderedBench: Player[] = [];
  const usedBenchIds = new Set<string>();

  // Prima i bloccati in panchina rispettando il loro ordine
  for (const bp of [...benchRaw]
    .filter((p) => p.rotationLocked)
    .sort((a, b) => (a.benchOrder ?? 99) - (b.benchOrder ?? 99))) {
    orderedBench.push(bp);
    usedBenchIds.add(bp.id);
  }

  const coveredBackupPositions = new Set<Position>(
    orderedBench.map((p) => p.primaryPosition)
  );
  while (orderedBench.length < benchRaw.length) {
    const remainingBench = benchRaw.filter((p) => !usedBenchIds.has(p.id));
    if (remainingBench.length === 0) break;

    const isSixthManSlot = orderedBench.length === 0;
    const withinTargetDepth = orderedBench.length < targetBenchRotCount;
    const best = [...remainingBench].sort((a, b) => {
      const baseA = scorePlayerForVice({
        player: a,
        teamId: team.id,
        tactics: team.tactics,
        assistantRating,
      });
      const baseB = scorePlayerForVice({
        player: b,
        teamId: team.id,
        tactics: team.tactics,
        assistantRating,
      });
      const covBonusA =
        !isSixthManSlot && withinTargetDepth && !coveredBackupPositions.has(a.primaryPosition)
          ? 2.2 * q
          : 0;
      const covBonusB =
        !isSixthManSlot && withinTargetDepth && !coveredBackupPositions.has(b.primaryPosition)
          ? 2.2 * q
          : 0;
      return baseB + covBonusB - (baseA + covBonusA);
    })[0];

    orderedBench.push(best);
    usedBenchIds.add(best.id);
    coveredBackupPositions.add(best.primaryPosition);
  }

  const benchOrderMap = new Map<string, number>();
  orderedBench.forEach((p, idx) => benchOrderMap.set(p.id, idx));

  // 5. Distribuzione esatta dei 200/200 minuti sul numero di uomini scelto (8..12)
  const effectiveRotationSize = Math.min(rotationSize, activeList.length);
  const maxActiveBenchIdx = Math.max(0, effectiveRotationSize - 5) - 1;

  const minutesMap = new Map<string, number>();
  let lockedSum = 0;
  for (const p of activeList) {
    if (p.rotationLocked) {
      const kept = clamp(Math.round(p.targetMinutes ?? 0), 0, 40);
      minutesMap.set(p.id, kept);
      lockedSum += kept;
    }
  }

  const rotationUnlocked: Player[] = [];
  for (const p of activeList) {
    if (p.rotationLocked) continue;
    const isStarter = starterSlotByPlayerId.has(p.id);
    const bIdx = benchOrderMap.get(p.id) ?? 99;
    if (isStarter || bIdx <= maxActiveBenchIdx) {
      rotationUnlocked.push(p);
    } else {
      minutesMap.set(p.id, 0);
    }
  }

  const targetPool = Math.max(0, 200 - lockedSum);
  if (rotationUnlocked.length > 0 && targetPool > 0) {
    const starterBase = STARTER_BASE_MINUTES[rotationSize];
    const weights = new Map<string, number>();
    let totalWeight = 0;

    for (const p of rotationUnlocked) {
      const isStarter = starterSlotByPlayerId.has(p.id);
      const bIdx = benchOrderMap.get(p.id) ?? 0;
      const baseMin = isStarter
        ? starterBase
        : Math.max(6, Math.round((40 - starterBase) * 1.15 - bIdx * 2.1));
      const viceScore = scorePlayerForVice({
        player: p,
        teamId: team.id,
        tactics: team.tactics,
        assistantRating,
        targetPos: starterSlotByPlayerId.get(p.id),
      });
      const ovrMult = 0.78 + Math.max(0, viceScore - 55) * (0.008 + q * 0.006);
      const w = Math.max(1, baseMin * ovrMult);
      weights.set(p.id, w);
      totalWeight += w;
    }

    let assignedSum = 0;
    for (const p of rotationUnlocked) {
      const raw =
        totalWeight > 0
          ? Math.round(((weights.get(p.id) ?? 1) / totalWeight) * targetPool)
          : Math.round(targetPool / rotationUnlocked.length);
      const clampedMin = clamp(raw, 4, 38);
      minutesMap.set(p.id, clampedMin);
      assignedSum += clampedMin;
    }

    // Correggi eventuali arrotondamenti per chiudere esattamente a 200 minuti
    const sortedByWeight = [...rotationUnlocked].sort(
      (a, b) => (weights.get(b.id) ?? 0) - (weights.get(a.id) ?? 0)
    );
    let diff = targetPool - assignedSum;
    let cursor = 0;
    let safety = 0;
    while (diff !== 0 && sortedByWeight.length > 0 && safety < 240) {
      const candidate = sortedByWeight[cursor % sortedByWeight.length];
      const cur = minutesMap.get(candidate.id) ?? 0;
      if (diff > 0 && cur < 39) {
        minutesMap.set(candidate.id, cur + 1);
        diff -= 1;
      } else if (diff < 0 && cur > 4) {
        minutesMap.set(candidate.id, cur - 1);
        diff += 1;
      }
      cursor += 1;
      safety += 1;
    }
  }

  // 6. Ricomponi il roster completo
  const finalRoster = team.roster.map((p) => {
    if (!activeIds.has(p.id)) {
      return {
        ...p,
        rosterSlot: 'reserve' as RosterSlot,
        starterSlot: undefined,
        benchOrder: undefined,
        targetMinutes: 0,
      };
    }
    const sSlot = starterSlotByPlayerId.get(p.id);
    if (sSlot) {
      return {
        ...p,
        rosterSlot: 'starter' as RosterSlot,
        starterSlot: sSlot,
        benchOrder: undefined,
        targetMinutes: minutesMap.get(p.id) ?? p.targetMinutes ?? 24,
      };
    }
    return {
      ...p,
      rosterSlot: 'bench' as RosterSlot,
      starterSlot: undefined,
      benchOrder: benchOrderMap.get(p.id) ?? 0,
      targetMinutes: minutesMap.get(p.id) ?? 0,
    };
  });

  const summary = `Vice ${assistantName} (VAL ${assistantRating}): rotazione a ${effectiveRotationSize} giocatori (${activeList.length} a referto, 200/200 min).`;

  return {
    roster: normalizeTeamRotationSlots(finalRoster),
    summary,
    assistantRating,
    rotationSize,
  };
}
