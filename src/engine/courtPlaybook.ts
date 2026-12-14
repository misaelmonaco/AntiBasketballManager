import { DefenseType, MatchState, OffensivePlayId, PlayerBoxScore, Position } from '../types';
import {
  ALL_ROLES,
  CUSTOM_PLAY_MOVE_END,
  evaluateCustomPlayBallAt,
  getBallCarrierAtStep,
  getEffectiveScreens,
  getEffectiveSteps,
} from './customPlayEngine';

export interface Vec2 {
  x: number; // 0..100
  y: number; // 0..100
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function quadBezier(p0: Vec2, p1: Vec2, p2: Vec2, t: number): Vec2 {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

export function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function clampCoord(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const PLAY_LABELS: Record<OffensivePlayId, string> = {
  pick_and_roll_centrale: 'Pick & Roll Centrale',
  horns: 'Horns (Corna)',
  spain_pnr: 'Spain Pick & Roll',
  floppy: 'Floppy / Staggered',
  drive_kick_3pt: 'Drive & Kick 3PT',
  high_low: 'High-Low Post',
  transizione: 'Transizione 3 Corsie',
};

function resolveActorIndex(
  players: PlayerBoxScore[],
  targetId: string | undefined,
  fallback: number
): number {
  if (targetId) {
    const idx = players.findIndex((p) => p.playerId === targetId);
    if (idx !== -1) return idx;
  }
  return Math.min(Math.max(0, fallback), Math.max(0, players.length - 1));
}

function getSelectedVariant(match: MatchState): number {
  const v = match.visual;
  const attTeam = v.attackSide === 'home' ? match.home : match.away;
  const playbook = attTeam.tactics.playbook;
  if (playbook && playbook.length > 0) {
    const pick = playbook[match.possessionCount % playbook.length];
    if (v.actionType === 'pick_and_roll') {
      if (pick === 'horns') return 1;
      if (pick === 'spain_pnr') return 2;
      if (pick === 'pick_and_roll_centrale') return 0;
    }
    if (v.actionType === 'three_shot') {
      if (pick === 'floppy') return 1;
      if (pick === 'drive_kick_3pt') return 0;
    }
  }
  return match.possessionCount % 3;
}

export function getActiveSchemeName(match: MatchState): string {
  const v = match.visual;
  const attTeam = v.attackSide === 'home' ? match.home : match.away;
  if (v.customPlayId) {
    const custom = attTeam.tactics.customPlays?.find((p) => p.id === v.customPlayId);
    if (custom) return `★ ${custom.name}`;
  }
  const offFocus = attTeam.tactics.offensiveFocus;
  const playbook = attTeam.tactics.playbook;
  const variant = getSelectedVariant(match);
  const inCorner = v.ballY <= 15 || v.ballY >= 85;

  switch (v.actionType) {
    case 'pick_and_roll':
      if (variant === 1) return PLAY_LABELS.horns;
      if (variant === 2) return PLAY_LABELS.spain_pnr;
      if (match.possessionCount % 4 === 3) return 'Pick & Pop';
      return offFocus === 'Pick & Roll' ? PLAY_LABELS.pick_and_roll_centrale : 'Pick & Roll';
    case 'three_shot':
      if (offFocus === 'Motion' && variant === 2) return 'Motion Extrapass 3PT';
      if (inCorner && variant === 0) return 'Hammer / Angolo';
      if (variant === 1) return PLAY_LABELS.floppy;
      if (variant === 2) return 'Extra Pass Perimetrale';
      return PLAY_LABELS.drive_kick_3pt;
    case 'two_shot':
      if (offFocus === 'Motion') return 'Motion Tagli & Uscite';
      if (offFocus === 'Isolamento') return 'Isolamento Midrange';
      return variant === 1 ? 'Uscita dai Blocchi Mid' : 'Pull-Up Midrange';
    case 'drive':
      if (offFocus === 'Isolamento') return 'Isolamento 1vs1 al Ferro';
      return variant === 1 ? 'Taglio Backdoor' : 'Isolamento & Penetrazione';
    case 'post_up':
      return playbook?.includes('high_low') || variant !== 0
        ? PLAY_LABELS.high_low
        : 'Isolamento Post Basso';
    case 'fastbreak':
      return PLAY_LABELS.transizione;
    case 'steal':
      return 'Recupero Difensivo';
    case 'turnover':
      return 'Palla Persa';
    case 'freethrow':
      return 'Tiri Liberi';
    case 'timeout':
      return 'Timeout';
    default:
      return 'Circolazione Palla';
  }
}

function buildAlignment(
  templateIdx: number,
  fx: (xFromLeft: number) => number,
  fy: (y: number) => number
): Vec2[] {
  switch (templateIdx % 4) {
    case 0: // Horns (1-4 High)
      return [
        { x: fx(62), y: fy(50) },
        { x: fx(90), y: fy(11) },
        { x: fx(90), y: fy(89) },
        { x: fx(74), y: fy(34) },
        { x: fx(74), y: fy(66) },
      ];
    case 1: // 4-Out 1-In
      return [
        { x: fx(62), y: fy(42) },
        { x: fx(73), y: fy(15) },
        { x: fx(90), y: fy(87) },
        { x: fx(70), y: fy(76) },
        { x: fx(85), y: fy(58) },
      ];
    case 2: // 5-Out Motion
      return [
        { x: fx(63), y: fy(50) },
        { x: fx(72), y: fy(18) },
        { x: fx(89), y: fy(12) },
        { x: fx(72), y: fy(82) },
        { x: fx(89), y: fy(88) },
      ];
    default: // 2-1-2 Post Split
      return [
        { x: fx(64), y: fy(36) },
        { x: fx(66), y: fy(68) },
        { x: fx(89), y: fy(13) },
        { x: fx(78), y: fy(50) },
        { x: fx(87), y: fy(62) },
      ];
  }
}

function buildDefenseForScheme(
  offPos: Vec2[],
  defScheme: DefenseType,
  fx: (xFromLeft: number) => number,
  hoopX: number,
  hoopY: number,
  ballCarrierIdx: number,
  phaseProgress: number
): Vec2[] {
  if (defScheme === 'Zona 2-3') {
    const anchors: Vec2[] = [
      { x: fx(73), y: 38 },
      { x: fx(73), y: 62 },
      { x: fx(87), y: 24 },
      { x: fx(87), y: 76 },
      { x: fx(89), y: 50 },
    ];
    const focus = offPos[ballCarrierIdx] ?? { x: fx(75), y: 50 };
    return anchors.map((a, idx) => ({
      x: lerp(a.x, focus.x, idx === 4 ? 0.14 : 0.22 * phaseProgress),
      y: lerp(a.y, focus.y, idx === 4 ? 0.12 : 0.22 * phaseProgress),
    }));
  }

  if (defScheme === 'Zona 3-2') {
    const anchors: Vec2[] = [
      { x: fx(69), y: 50 },
      { x: fx(75), y: 24 },
      { x: fx(75), y: 76 },
      { x: fx(86), y: 36 },
      { x: fx(86), y: 64 },
    ];
    const focus = offPos[ballCarrierIdx] ?? { x: fx(75), y: 50 };
    return anchors.map((a) => ({
      x: lerp(a.x, focus.x, 0.2 * phaseProgress),
      y: lerp(a.y, focus.y, 0.2 * phaseProgress),
    }));
  }

  if (defScheme === 'Zona 1-3-1') {
    const anchors: Vec2[] = [
      { x: fx(66), y: 50 },
      { x: fx(74), y: 22 },
      { x: fx(77), y: 50 },
      { x: fx(74), y: 78 },
      { x: fx(89), y: 50 },
    ];
    const focus = offPos[ballCarrierIdx] ?? { x: fx(75), y: 50 };
    return anchors.map((a, idx) => ({
      x: lerp(a.x, focus.x, idx === 4 ? 0.1 : 0.22 * phaseProgress),
      y: lerp(a.y, focus.y, idx === 4 ? 0.35 : 0.22 * phaseProgress),
    }));
  }

  if (defScheme === 'Box-and-One') {
    const boxAnchors: Vec2[] = [
      { x: fx(74), y: 34 },
      { x: fx(74), y: 66 },
      { x: fx(86), y: 34 },
      { x: fx(86), y: 66 },
    ];
    const focus = offPos[ballCarrierIdx] ?? { x: fx(75), y: 50 };
    const boxPos = boxAnchors.map((a) => ({
      x: lerp(a.x, focus.x, 0.16 * phaseProgress),
      y: lerp(a.y, focus.y, 0.16 * phaseProgress),
    }));
    const dx = hoopX - focus.x;
    const dy = hoopY - focus.y;
    const chaser = {
      x: clampCoord(focus.x + dx * 0.15, 6, 94),
      y: clampCoord(focus.y + dy * 0.15, 7, 93),
    };
    return [...boxPos, chaser];
  }

  const tightFactor =
    defScheme === 'Pressing'
      ? 0.85
      : defScheme === 'Cambio Sistematico'
      ? 0.78
      : 0.72;
  return offPos.map((op, i) => {
    const gap = i === ballCarrierIdx ? 0.16 : 0.24 * (1 / tightFactor);
    const dx = hoopX - op.x;
    const dy = hoopY - op.y;
    return {
      x: clampCoord(op.x + dx * gap, 6, 94),
      y: clampCoord(op.y + dy * gap, 7, 93),
    };
  });
}

function makeMissedRimBounce(
  hoopX: number,
  hoopY: number,
  shooterPos: Vec2,
  fx: (xFromLeft: number) => number,
  rt: number
): Vec2 {
  const rebX = fx(83);
  const rebY = shooterPos.y < 50 ? 60 : 40;
  return {
    x: lerp(hoopX, rebX, rt),
    y: lerp(hoopY, rebY, rt),
  };
}

export interface PlayKeyframes {
  offStart: Vec2[];
  offMid: Vec2[];
  offEnd: Vec2[];
  defStart: Vec2[];
  defMid: Vec2[];
  defEnd: Vec2[];
  offFrames?: Vec2[][];
  defFrames?: Vec2[][];
  ballAt: (t: number, offPos: Vec2[], defPos: Vec2[]) => { x: number; y: number; scale: number; trail?: Vec2[] };
  screenMarker?: { x: number; y: number; active: boolean };
  screenMarkers?: { x: number; y: number; tStart: number; tEnd: number }[];
  rimFlash?: 'made' | 'miss' | null;
}

/**
 * Calcola le posizioni target (start -> mid -> end) per tutti i 10 giocatori in campo e la palla,
 * utilizzando i veri ID di tiratore/assistman, le coordinate reali del tiro e rotazioni difensive.
 */
export function computePlayKeyframes(match: MatchState): PlayKeyframes {
  const v = match.visual;
  const attackRight = v.attackSide === 'home';
  const fx = (xFromLeft: number) => (attackRight ? xFromLeft : 100 - xFromLeft);
  const hoopX = fx(94.5);
  const hoopY = 50;

  const attTeam = attackRight ? match.home : match.away;
  const defTeam = attackRight ? match.away : match.home;
  const defScheme = defTeam.tactics.defense;
  const attPlayers = attTeam.players.filter((p) => p.onCourt).slice(0, 5);
  const variant = getSelectedVariant(match);

  const shotSpot: Vec2 = {
    x: clampCoord(v.ballX, 5, 95),
    y: clampCoord(v.ballY, 6, 94),
  };

  const flipY = shotSpot.y === 50 ? match.possessionCount % 2 === 1 : shotSpot.y > 50;
  const fy = (y: number) => (flipY ? 100 - y : y);

  // 0. SCHEMA PERSONALIZZATO DISEGNATO DALL'UTENTE
  if (v.customPlayId) {
    const customPlay = attTeam.tactics.customPlays?.find((cp) => cp.id === v.customPlayId);
    if (customPlay) {
      // Mappa ogni ruolo PG..C ad un indice univoco [0..4] tra i 5 giocatori in campo
      const roleToIdx = {} as Record<Position, number>;
      const usedIndices = new Set<number>();
      for (const role of ALL_ROLES) {
        const matchIdx = attPlayers.findIndex(
          (p, i) => !usedIndices.has(i) && p.position === role
        );
        if (matchIdx !== -1) {
          roleToIdx[role] = matchIdx;
          usedIndices.add(matchIdx);
        }
      }
      for (const role of ALL_ROLES) {
        if (roleToIdx[role] === undefined) {
          const freeIdx = [0, 1, 2, 3, 4].find((i) => !usedIndices.has(i)) ?? 0;
          roleToIdx[role] = freeIdx;
          usedIndices.add(freeIdx);
        }
      }

      const steps = getEffectiveSteps(customPlay);
      const segCount = Math.max(1, steps.length - 1);
      const offFrames: Vec2[][] = steps.map((st) => {
        const frame: Vec2[] = Array.from({ length: 5 }, () => ({ x: fx(70), y: 50 }));
        for (const role of ALL_ROLES) {
          const idx = roleToIdx[role];
          const pt = st.positions[role];
          frame[idx] = { x: fx(pt.x), y: pt.y };
        }
        return frame;
      });

      const initIdx = roleToIdx[customPlay.initialBallHandler] ?? 0;
      const shootIdx = roleToIdx[customPlay.shooterRole] ?? initIdx;
      const defFrames: Vec2[][] = offFrames.map((offFrame, fIdx) => {
        const carrierRole = getBallCarrierAtStep(customPlay, fIdx);
        const carrierIdx = roleToIdx[carrierRole] ?? initIdx;
        return buildDefenseForScheme(
          offFrame,
          defScheme,
          fx,
          hoopX,
          hoopY,
          carrierIdx,
          fIdx / segCount
        );
      });

      const midFrameIdx = Math.floor((offFrames.length - 1) / 2);
      const offStart = offFrames[0];
      const offMid = offFrames[midFrameIdx];
      const offEnd = offFrames[offFrames.length - 1];
      const defStart = defFrames[0];
      const defMid = defFrames[midFrameIdx];
      const defEnd = defFrames[defFrames.length - 1];

      const effectiveScreens = getEffectiveScreens(customPlay);
      const segDur = CUSTOM_PLAY_MOVE_END / segCount;
      const screenMarkers = effectiveScreens.map((sc) => {
        const sIdx = roleToIdx[sc.screener] ?? 0;
        const frameIdx = Math.min(offFrames.length - 1, sc.stepIndex);
        const segIdx = Math.max(0, sc.stepIndex - 1);
        const markerPos = offFrames[frameIdx][sIdx] ?? offEnd[sIdx];
        return {
          x: markerPos.x,
          y: markerPos.y,
          tStart: segIdx * segDur + 0.12 * segDur,
          tEnd: Math.min(0.9, (segIdx + 1) * segDur + 0.12 * segDur),
        };
      });
      const firstScreenMarker = screenMarkers[0];
      const isTurn = v.actionType === 'turnover' || v.actionType === 'steal';

      return {
        offStart,
        offMid,
        offEnd,
        defStart,
        defMid,
        defEnd,
        offFrames,
        defFrames,
        screenMarkers,
        screenMarker: firstScreenMarker
          ? { x: firstScreenMarker.x, y: firstScreenMarker.y, active: true }
          : undefined,
        rimFlash: isTurn ? null : v.made ? 'made' : 'miss',
        ballAt: (t, offPos) => {
          const res = evaluateCustomPlayBallAt(
            customPlay,
            t,
            (r) => offPos[roleToIdx[r]] ?? offPos[initIdx] ?? { x: fx(70), y: 50 },
            { x: hoopX, y: hoopY },
            { isTurnover: isTurn, moveEnd: CUSTOM_PLAY_MOVE_END }
          );
          if (res.phase === 'post_shot' && !isTurn && !v.made) {
            const shooterPos = offPos[shootIdx] ?? shotSpot;
            return {
              ...makeMissedRimBounce(
                hoopX,
                hoopY,
                shooterPos,
                fx,
                clamp01((t - 0.94) / 0.06)
              ),
              scale: 1,
            };
          }
          return {
            x: res.x,
            y: res.y,
            scale: res.phase === 'post_shot' && v.made ? 0.9 : res.scale,
            trail: res.trail,
          };
        },
      };
    }
  }

  const shooterIdx = resolveActorIndex(
    attPlayers,
    v.shooterId,
    match.possessionCount % 5
  );
  let passerIdx = resolveActorIndex(
    attPlayers,
    v.passerId,
    shooterIdx === 0 ? 1 : 0
  );
  if (passerIdx === shooterIdx && attPlayers.length > 1) {
    passerIdx = shooterIdx === 0 ? 1 : 0;
  }

  const baseOff = buildAlignment(match.possessionCount + variant, fx, fy);

  // Helper per animare gli altri compagni fuori palla verso spaziature dinamiche / tagli
  const animateTeammates = (
    start: Vec2[],
    customMid: Partial<Record<number, Vec2>>,
    customEnd: Partial<Record<number, Vec2>>
  ): { mid: Vec2[]; end: Vec2[] } => {
    const mid = start.map((p, idx) => {
      if (customMid[idx]) return customMid[idx]!;
      const shiftX = idx >= 3 ? fx(lerp(attackRight ? p.x : 100 - p.x, 82, 0.25)) : p.x + (attackRight ? 3 : -3);
      const shiftY = clampCoord(p.y + (idx % 2 === 0 ? -5 : 5), 10, 90);
      return { x: clampCoord(shiftX, 8, 92), y: shiftY };
    });
    const end = mid.map((p, idx) => {
      if (customEnd[idx]) return customEnd[idx]!;
      if (idx === 4) {
        return { x: lerp(p.x, fx(86), 0.35), y: lerp(p.y, 50, 0.3) };
      }
      return {
        x: clampCoord(p.x + (idx % 2 === 0 ? (attackRight ? 2 : -2) : (attackRight ? -2 : 2)), 8, 92),
        y: clampCoord(p.y + (p.y < 50 ? -3 : 3), 8, 92),
      };
    });
    return { mid, end };
  };

  // 1. PICK & ROLL / HORNS / SPAIN P&R / PICK & POP
  if (v.actionType === 'pick_and_roll') {
    const handlerIdx = passerIdx;
    const screenerIdx = shooterIdx === handlerIdx ? (attPlayers.length > 4 ? 4 : 1) : shooterIdx;
    const backScreenerIdx =
      [0, 1, 2, 3, 4].find((i) => i !== handlerIdx && i !== screenerIdx) ?? 2;
    const offStart = baseOff.map((p) => ({ ...p }));
    const handlerStart = offStart[handlerIdx];
    const screenPt: Vec2 = {
      x: lerp(handlerStart.x, fx(72), 0.5),
      y: lerp(handlerStart.y, shotSpot.y, 0.45),
    };
    const driveMid: Vec2 = {
      x: fx(74),
      y: lerp(screenPt.y, shotSpot.y < 50 ? 62 : 38, 0.35),
    };

    const { mid: offMid, end: offEnd } = animateTeammates(
      offStart,
      {
        [handlerIdx]: driveMid,
        [screenerIdx]: screenPt,
        ...(variant === 2 ? { [backScreenerIdx]: { x: fx(80), y: 50 } } : {}),
      },
      {
        [handlerIdx]:
          shooterIdx === handlerIdx
            ? shotSpot
            : { x: fx(80), y: clampCoord(shotSpot.y < 50 ? 64 : 36, 15, 85) },
        [screenerIdx]: shooterIdx === screenerIdx ? shotSpot : { x: fx(88), y: 50 },
        ...(variant === 2 ? { [backScreenerIdx]: { x: fx(76), y: fy(22) } } : {}),
      }
    );

    const defStart = buildDefenseForScheme(offStart, defScheme, fx, hoopX, hoopY, handlerIdx, 0);
    const defMid = buildDefenseForScheme(offMid, defScheme, fx, hoopX, hoopY, handlerIdx, 0.6);
    const defEnd = buildDefenseForScheme(offEnd, defScheme, fx, hoopX, hoopY, shooterIdx, 1);

    return {
      offStart,
      offMid,
      offEnd,
      defStart,
      defMid,
      defEnd,
      screenMarker: { x: screenPt.x, y: screenPt.y, active: true },
      rimFlash: v.made ? 'made' : v.made === false ? 'miss' : null,
      ballAt: (t, offPos) => {
        if (t < 0.46) {
          const bounce = Math.abs(Math.sin(t * 20)) * 0.14;
          return { x: offPos[handlerIdx].x, y: offPos[handlerIdx].y, scale: 1 + bounce };
        }
        if (t < 0.7 && handlerIdx !== shooterIdx) {
          const pt = (t - 0.46) / 0.24;
          return {
            x: lerp(offPos[handlerIdx].x, offPos[shooterIdx].x, pt),
            y: lerp(offPos[handlerIdx].y, offPos[shooterIdx].y, pt),
            scale: 1 + Math.sin(pt * Math.PI) * 0.24,
            trail: [offPos[handlerIdx], offPos[shooterIdx]],
          };
        }
        const shotStartT = handlerIdx !== shooterIdx ? 0.7 : 0.46;
        const st = clamp01((t - shotStartT) / (1 - shotStartT));
        if (v.made === false && st > 0.72) {
          const rt = (st - 0.72) / 0.28;
          const b = makeMissedRimBounce(hoopX, hoopY, offPos[shooterIdx], fx, rt);
          return { x: b.x, y: b.y, scale: 1 + Math.sin(rt * Math.PI) * 0.25 };
        }
        return {
          x: lerp(offPos[shooterIdx].x, hoopX, st),
          y: lerp(offPos[shooterIdx].y, hoopY, st),
          scale: 1 + Math.sin(st * Math.PI) * 0.45,
          trail: [offPos[shooterIdx], { x: hoopX, y: hoopY }],
        };
      },
    };
  }

  // 2. TIRO DA 3 PUNTI (Drive & Kick / Floppy Screen / Extra Pass Swing)
  if (v.actionType === 'three_shot') {
    const offStart = baseOff.map((p) => ({ ...p }));
    const isFloppy = variant === 1;
    const isExtraPass = variant === 2;
    const relayIdx = [0, 1, 2, 3, 4].find((i) => i !== shooterIdx && i !== passerIdx) ?? 0;

    if (isFloppy) {
      // Il tiratore parte dal pitturato / blocco basso ed esce sul perimetro verso shotSpot
      offStart[shooterIdx] = { x: fx(86), y: shotSpot.y < 50 ? 60 : 40 };
    }

    const screenPt: Vec2 = {
      x: lerp(offStart[shooterIdx].x, shotSpot.x, 0.55),
      y: lerp(offStart[shooterIdx].y, shotSpot.y, 0.55),
    };

    const passerMid: Vec2 =
      variant === 0
        ? { x: fx(81), y: shotSpot.y < 50 ? 54 : 46 } // Drive & Kick dentro l'area
        : offStart[passerIdx];

    const shooterMid: Vec2 = {
      x: lerp(offStart[shooterIdx].x, shotSpot.x, 0.65),
      y: lerp(offStart[shooterIdx].y, shotSpot.y, 0.65),
    };

    const floppyScreenerIdx =
      [0, 1, 2, 3, 4].find((i) => i !== shooterIdx && i !== passerIdx) ?? 4;

    const { mid: offMid, end: offEnd } = animateTeammates(
      offStart,
      {
        [passerIdx]: passerMid,
        [shooterIdx]: shooterMid,
        ...(isFloppy ? { [floppyScreenerIdx]: screenPt } : {}),
      },
      {
        [passerIdx]:
          variant === 0 ? { x: fx(83), y: shotSpot.y < 50 ? 56 : 44 } : passerMid,
        [shooterIdx]: shotSpot,
      }
    );

    const defStart = buildDefenseForScheme(offStart, defScheme, fx, hoopX, hoopY, passerIdx, 0);
    const defMid = buildDefenseForScheme(offMid, defScheme, fx, hoopX, hoopY, passerIdx, 0.6);
    const defEnd = buildDefenseForScheme(offEnd, defScheme, fx, hoopX, hoopY, shooterIdx, 1);

    return {
      offStart,
      offMid,
      offEnd,
      defStart,
      defMid,
      defEnd,
      screenMarker: isFloppy ? { x: screenPt.x, y: screenPt.y, active: true } : undefined,
      rimFlash: v.made ? 'made' : 'miss',
      ballAt: (t, offPos) => {
        if (isExtraPass && t < 0.25) {
          const pt = clamp01(t / 0.25);
          return {
            x: lerp(offPos[passerIdx].x, offPos[relayIdx].x, pt),
            y: lerp(offPos[passerIdx].y, offPos[relayIdx].y, pt),
            scale: 1,
            trail: [offPos[passerIdx], offPos[relayIdx]],
          };
        }
        const passStartT = isExtraPass ? 0.25 : variant === 0 ? 0.22 : 0.12;
        const passOrigin = isExtraPass ? offPos[relayIdx] : offPos[passerIdx];
        if (t < passStartT) {
          return { x: offPos[passerIdx].x, y: offPos[passerIdx].y, scale: 1 };
        }
        if (t < 0.48) {
          const pt = clamp01((t - passStartT) / (0.48 - passStartT));
          return {
            x: lerp(passOrigin.x, offPos[shooterIdx].x, pt),
            y: lerp(passOrigin.y, offPos[shooterIdx].y, pt),
            scale: 1 + Math.sin(pt * Math.PI) * 0.18,
            trail: [passOrigin, offPos[shooterIdx]],
          };
        }
        if (t < 0.82) {
          const st = (t - 0.48) / 0.34;
          return {
            x: lerp(offPos[shooterIdx].x, hoopX, st),
            y: lerp(offPos[shooterIdx].y, hoopY, st),
            scale: 1 + Math.sin(st * Math.PI) * 0.78,
            trail: [offPos[shooterIdx], { x: hoopX, y: hoopY }],
          };
        }
        const rt = (t - 0.82) / 0.18;
        if (v.made) {
          return { x: hoopX, y: hoopY, scale: 1 - rt * 0.2 };
        }
        const b = makeMissedRimBounce(hoopX, hoopY, offPos[shooterIdx], fx, rt);
        return { x: b.x, y: b.y, scale: 1 + Math.sin(rt * Math.PI) * 0.28 };
      },
    };
  }

  // 3. PALLA RUBATA O CONTROPIEDE (Transizione a 3 corsie)
  if (v.actionType === 'steal' || v.actionType === 'fastbreak') {
    const wingA = shooterIdx === 0 ? 1 : 0;
    const wingB = [0, 1, 2, 3, 4].find((i) => i !== shooterIdx && i !== wingA) ?? 2;
    const trailerA = [0, 1, 2, 3, 4].find((i) => i !== shooterIdx && i !== wingA && i !== wingB) ?? 3;
    const trailerB = [0, 1, 2, 3, 4].find(
      (i) => i !== shooterIdx && i !== wingA && i !== wingB && i !== trailerA
    ) ?? 4;

    const offStart: Vec2[] = [];
    offStart[shooterIdx] = { x: fx(26), y: fy(46) };
    offStart[wingA] = { x: fx(24), y: fy(18) };
    offStart[wingB] = { x: fx(24), y: fy(80) };
    offStart[trailerA] = { x: fx(15), y: fy(54) };
    offStart[trailerB] = { x: fx(13), y: fy(38) };

    const offMid: Vec2[] = [];
    offMid[shooterIdx] = { x: lerp(fx(60), shotSpot.x, 0.45), y: lerp(fy(46), shotSpot.y, 0.5) };
    offMid[wingA] = { x: fx(68), y: fy(15) };
    offMid[wingB] = { x: fx(68), y: fy(84) };
    offMid[trailerA] = { x: fx(52), y: 50 };
    offMid[trailerB] = { x: fx(44), y: fy(42) };

    const offEnd: Vec2[] = [];
    offEnd[shooterIdx] = shotSpot;
    offEnd[wingA] = { x: fx(88), y: fy(13) };
    offEnd[wingB] = { x: fx(88), y: fy(87) };
    offEnd[trailerA] = { x: fx(74), y: 50 };
    offEnd[trailerB] = { x: fx(78), y: fy(38) };

    const defStart: Vec2[] = [
      { x: fx(32), y: fy(48) },
      { x: fx(30), y: fy(25) },
      { x: fx(31), y: fy(74) },
      { x: fx(20), y: fy(56) },
      { x: fx(18), y: fy(40) },
    ];
    const defMid = buildDefenseForScheme(offMid, 'Uomo', fx, hoopX, hoopY, shooterIdx, 0.7);
    const defEnd = buildDefenseForScheme(offEnd, 'Uomo', fx, hoopX, hoopY, shooterIdx, 1);

    return {
      offStart,
      offMid,
      offEnd,
      defStart,
      defMid,
      defEnd,
      rimFlash: v.actionType === 'fastbreak' ? (v.made ? 'made' : 'miss') : null,
      ballAt: (t, offPos) => {
        if (v.actionType === 'steal') {
          return { x: offPos[shooterIdx].x, y: offPos[shooterIdx].y, scale: 1 };
        }
        if (v.passerId && t > 0.38 && t < 0.62) {
          const pt = (t - 0.38) / 0.24;
          return {
            x: lerp(offPos[passerIdx].x, offPos[shooterIdx].x, pt),
            y: lerp(offPos[passerIdx].y, offPos[shooterIdx].y, pt),
            scale: 1 + Math.sin(pt * Math.PI) * 0.2,
            trail: [offPos[passerIdx], offPos[shooterIdx]],
          };
        }
        if (t < 0.72) {
          const bounce = Math.abs(Math.sin(t * 22)) * 0.14;
          const carrier = v.passerId && t <= 0.38 ? offPos[passerIdx] : offPos[shooterIdx];
          return { x: carrier.x, y: carrier.y, scale: 1 + bounce };
        }
        const st = (t - 0.72) / 0.28;
        if (v.made === false && st > 0.7) {
          const rt = (st - 0.7) / 0.3;
          const b = makeMissedRimBounce(hoopX, hoopY, offPos[shooterIdx], fx, rt);
          return { x: b.x, y: b.y, scale: 1 };
        }
        return {
          x: lerp(offPos[shooterIdx].x, hoopX, st),
          y: lerp(offPos[shooterIdx].y, hoopY, st),
          scale: 1 + Math.sin(st * Math.PI) * 0.35,
          trail: [offPos[shooterIdx], { x: hoopX, y: hoopY }],
        };
      },
    };
  }

  // 4. PENETRAZIONE / BACKDOOR / POST UP / MIDRANGE (2PT)
  if (v.actionType === 'drive' || v.actionType === 'post_up' || v.actionType === 'two_shot') {
    const isPost = v.actionType === 'post_up';
    const hasPasser = Boolean(v.passerId && passerIdx !== shooterIdx);
    const offStart = baseOff.map((p) => ({ ...p }));

    if (v.actionType === 'drive' && variant === 1) {
      // Taglio backdoor dal lato debole verso la zona di tiro
      offStart[shooterIdx] = { x: fx(74), y: shotSpot.y < 50 ? 15 : 85 };
    }

    const actorMid: Vec2 = isPost
      ? { x: lerp(offStart[shooterIdx].x, shotSpot.x, 0.7), y: lerp(offStart[shooterIdx].y, shotSpot.y, 0.7) }
      : {
          x: lerp(offStart[shooterIdx].x, shotSpot.x, 0.6),
          y: lerp(offStart[shooterIdx].y, shotSpot.y, 0.6),
        };

    const { mid: offMid, end: offEnd } = animateTeammates(
      offStart,
      { [shooterIdx]: actorMid },
      { [shooterIdx]: shotSpot }
    );

    const defStart = buildDefenseForScheme(offStart, defScheme, fx, hoopX, hoopY, hasPasser ? passerIdx : shooterIdx, 0);
    const defMid = buildDefenseForScheme(offMid, defScheme, fx, hoopX, hoopY, shooterIdx, 0.6);
    const defEnd = buildDefenseForScheme(offEnd, defScheme, fx, hoopX, hoopY, shooterIdx, 1);

    return {
      offStart,
      offMid,
      offEnd,
      defStart,
      defMid,
      defEnd,
      rimFlash: v.made ? 'made' : 'miss',
      ballAt: (t, offPos) => {
        if (hasPasser && t < 0.36) {
          const pt = clamp01(t / 0.36);
          return {
            x: lerp(offPos[passerIdx].x, offPos[shooterIdx].x, pt),
            y: lerp(offPos[passerIdx].y, offPos[shooterIdx].y, pt),
            scale: 1 + Math.sin(pt * Math.PI) * 0.16,
            trail: [offPos[passerIdx], offPos[shooterIdx]],
          };
        }
        if (t < 0.7) {
          const bounce = !isPost ? Math.abs(Math.sin(t * 18)) * 0.12 : 0;
          return { x: offPos[shooterIdx].x, y: offPos[shooterIdx].y, scale: 1 + bounce };
        }
        const st = (t - 0.7) / 0.3;
        if (v.blocked && st > 0.45) {
          const bt = (st - 0.45) / 0.55;
          return {
            x: lerp(shotSpot.x, fx(76), bt),
            y: lerp(shotSpot.y, shotSpot.y < 50 ? 28 : 72, bt),
            scale: 1,
          };
        }
        if (v.made === false && st > 0.72) {
          const rt = (st - 0.72) / 0.28;
          const b = makeMissedRimBounce(hoopX, hoopY, offPos[shooterIdx], fx, rt);
          return { x: b.x, y: b.y, scale: 1 };
        }
        return {
          x: lerp(offPos[shooterIdx].x, hoopX, st),
          y: lerp(offPos[shooterIdx].y, hoopY, st),
          scale: 1 + Math.sin(st * Math.PI) * 0.45,
          trail: [offPos[shooterIdx], { x: hoopX, y: hoopY }],
        };
      },
    };
  }

  // 5. TIRI LIBERI
  if (v.actionType === 'freethrow') {
    const ftLineX = fx(79.3);
    const others = [0, 1, 2, 3, 4].filter((i) => i !== shooterIdx);
    const offStart: Vec2[] = [];
    offStart[shooterIdx] = { x: ftLineX, y: 50 };
    offStart[others[0]] = { x: fx(62), y: 36 };
    offStart[others[1]] = { x: fx(62), y: 64 };
    offStart[others[2]] = { x: fx(85), y: 34 };
    offStart[others[3]] = { x: fx(85), y: 66 };

    const defStart: Vec2[] = [
      { x: fx(89), y: 34 },
      { x: fx(89), y: 66 },
      { x: fx(81), y: 34 },
      { x: fx(81), y: 66 },
      { x: fx(60), y: 50 },
    ];
    return {
      offStart,
      offMid: offStart,
      offEnd: offStart,
      defStart,
      defMid: defStart,
      defEnd: defStart,
      rimFlash: v.made ? 'made' : 'miss',
      ballAt: (t) => {
        if (t < 0.3) return { x: ftLineX, y: 50, scale: 1 };
        const st = clamp01((t - 0.3) / 0.5);
        return {
          x: lerp(ftLineX, hoopX, st),
          y: 50,
          scale: 1 + Math.sin(st * Math.PI) * 0.5,
        };
      },
    };
  }

  // Default / Timeout / Pass / Turnover
  const defStart = buildDefenseForScheme(baseOff, defScheme, fx, hoopX, hoopY, 0, 0);
  return {
    offStart: baseOff,
    offMid: baseOff,
    offEnd: baseOff,
    defStart,
    defMid: defStart,
    defEnd: defStart,
    ballAt: () => ({ x: v.ballX, y: v.ballY, scale: 1 }),
  };
}

export interface HomeCourtBranding {
  teamId?: string;
  shortName?: string;
  arenaName?: string;
  secondaryColor?: string;
}

interface WoodPalette {
  c0: string;
  c1: string;
  c2: string;
  arcTint: string;
  seamColor: string;
}

const WOOD_PALETTES: WoodPalette[] = [
  // 0: Acero Chiaro Olimpico
  {
    c0: '#cfa36e',
    c1: '#e2bc8b',
    c2: '#c3945d',
    arcTint: 'rgba(120, 68, 22, 0.08)',
    seamColor: 'rgba(55, 28, 8, 0.10)',
  },
  // 1: Rovere Caldo Classico
  {
    c0: '#be8148',
    c1: '#d49a5e',
    c2: '#b57840',
    arcTint: 'rgba(255, 244, 214, 0.06)',
    seamColor: 'rgba(45, 21, 5, 0.12)',
  },
  // 2: Noce Scuro Arena Europea
  {
    c0: '#845737',
    c1: '#9c6a45',
    c2: '#764c2f',
    arcTint: 'rgba(255, 236, 199, 0.07)',
    seamColor: 'rgba(24, 10, 3, 0.16)',
  },
  // 3: Betulla Ambrata
  {
    c0: '#c78e44',
    c1: '#dda75c',
    c2: '#b97f37',
    arcTint: 'rgba(72, 34, 8, 0.08)',
    seamColor: 'rgba(50, 24, 6, 0.11)',
  },
];

function hashClubSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function drawCenterCourtCrest(
  ctx: CanvasRenderingContext2D,
  midX: number,
  midY: number,
  radius: number,
  primaryColor: string,
  secondaryColor: string,
  shortName: string,
  isParquet: boolean
): void {
  ctx.save();
  ctx.globalAlpha = isParquet ? 0.86 : 0.48;

  // Outer dual-tone ring
  ctx.beginPath();
  ctx.arc(midX, midY, radius, 0, Math.PI * 2);
  ctx.fillStyle = primaryColor;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = secondaryColor;
  ctx.stroke();

  // Inner heraldic shield
  const sw = radius * 1.12;
  const sh = radius * 1.28;
  const sx = midX - sw / 2;
  const sy = midY - sh / 2;

  ctx.beginPath();
  ctx.moveTo(midX, sy);
  ctx.lineTo(sx + sw, sy + sh * 0.18);
  ctx.lineTo(sx + sw * 0.92, sy + sh * 0.68);
  ctx.quadraticCurveTo(midX, sy + sh * 1.04, midX, sy + sh);
  ctx.quadraticCurveTo(midX, sy + sh * 1.04, sx + sw * 0.08, sy + sh * 0.68);
  ctx.lineTo(sx, sy + sh * 0.18);
  ctx.closePath();

  const shieldGrad = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
  shieldGrad.addColorStop(0, primaryColor);
  shieldGrad.addColorStop(1, '#090f1d');
  ctx.fillStyle = shieldGrad;
  ctx.fill();

  // Diagonal secondary sash clipped inside shield
  ctx.save();
  ctx.clip();
  ctx.fillStyle = secondaryColor;
  ctx.globalAlpha = isParquet ? 0.36 : 0.22;
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy + sh * 0.72);
  ctx.lineTo(sx + sw + 4, sy + sh * 0.18);
  ctx.lineTo(sx + sw + 4, sy + sh * 0.42);
  ctx.lineTo(sx - 4, sy + sh * 0.96);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke();

  // Club shortName monogram at center court
  const label = (shortName || 'CLUB').slice(0, 4).toUpperCase();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(10, Math.round(radius * 0.48))}px "Barlow Condensed", "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 4;
  ctx.fillText(label, midX, midY + 1);

  ctx.restore();
}

export function drawFibaCourtFloor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pad: number,
  theme: 'parquet' | 'tactical',
  homeColor = '#ea580c',
  awayColor = '#38bdf8',
  homeBranding?: HomeCourtBranding
): { leftHoopX: number; rightHoopX: number; midY: number } {
  const cw = w - pad * 2;
  const ch = h - pad * 2;
  const midX = pad + cw / 2;
  const midY = pad + ch / 2;
  const homeSecondary = homeBranding?.secondaryColor ?? '#fbbf24';
  const clubSeed = hashClubSeed(
    homeBranding?.teamId ?? homeBranding?.shortName ?? homeColor
  );
  const wood = WOOD_PALETTES[clubSeed % WOOD_PALETTES.length];

  // Arena Apron Backdrop (tinted with home club primary border)
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalAlpha = theme === 'parquet' ? 0.52 : 0.28;
  ctx.fillStyle = homeColor;
  ctx.fillRect(0, 0, w, pad);
  ctx.fillRect(0, pad + ch, w, pad);
  ctx.fillRect(0, pad, pad, ch);
  ctx.fillStyle = theme === 'parquet' ? homeSecondary : awayColor;
  ctx.globalAlpha = theme === 'parquet' ? 0.38 : 0.28;
  ctx.fillRect(pad + cw, pad, pad, ch);
  ctx.restore();

  if (theme === 'parquet') {
    const floorGrad = ctx.createLinearGradient(pad, pad, pad + cw, pad + ch);
    floorGrad.addColorStop(0, wood.c0);
    floorGrad.addColorStop(0.5, wood.c1);
    floorGrad.addColorStop(1, wood.c2);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(pad, pad, cw, ch);

    // Alternating hardwood planks & staggered vertical joints
    const plankH = 10;
    let rowIdx = 0;
    for (let y = pad; y < pad + ch; y += plankH) {
      const stripH = Math.min(plankH, pad + ch - y);
      ctx.fillStyle =
        rowIdx % 3 === 0
          ? 'rgba(255, 243, 224, 0.05)'
          : rowIdx % 3 === 1
          ? 'rgba(67, 30, 8, 0.05)'
          : 'transparent';
      if (ctx.fillStyle !== 'transparent') {
        ctx.fillRect(pad, y, cw, stripH);
      }
      ctx.strokeStyle = wood.seamColor;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(pad + cw, y);
      ctx.stroke();

      const offset = ((rowIdx * 53 + (clubSeed % 37)) % 90) + 22;
      for (let x = pad + offset; x < pad + cw - 12; x += 95) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + stripH);
        ctx.stroke();
      }
      rowIdx++;
    }

    // Two-tone staining inside 3PT arcs for extra arena character (exact FIBA 6.75m scaled to court axes)
    const pxPerMeterXPreview = cw / 28;
    const pxPerMeterYPreview = ch / 15;
    const leftHoopPreview = pad + 1.575 * pxPerMeterXPreview;
    const rightHoopPreview = pad + cw - 1.575 * pxPerMeterXPreview;
    const arcRxPreview = 6.75 * pxPerMeterXPreview;
    const arcRyPreview = 6.75 * pxPerMeterYPreview;
    const cornerDyPreview = 6.6 * pxPerMeterYPreview;
    const stainAngle = Math.asin(6.6 / 6.75);
    const stainDx = arcRxPreview * Math.cos(stainAngle);
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, cw, ch);
    ctx.clip();
    ctx.fillStyle = wood.arcTint;
    ctx.beginPath();
    ctx.moveTo(pad, midY - cornerDyPreview);
    ctx.lineTo(leftHoopPreview + stainDx, midY - cornerDyPreview);
    ctx.ellipse(leftHoopPreview, midY, arcRxPreview, arcRyPreview, 0, -stainAngle, stainAngle, false);
    ctx.lineTo(pad, midY + cornerDyPreview);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pad + cw, midY + cornerDyPreview);
    ctx.lineTo(rightHoopPreview - stainDx, midY + cornerDyPreview);
    ctx.ellipse(
      rightHoopPreview,
      midY,
      arcRxPreview,
      arcRyPreview,
      0,
      Math.PI - stainAngle,
      Math.PI + stainAngle,
      false
    );
    ctx.lineTo(pad + cw, midY - cornerDyPreview);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Overhead Arena Spotlight Sheen
    const spot = ctx.createRadialGradient(midX, midY, ch * 0.05, midX, midY, cw * 0.58);
    spot.addColorStop(0, 'rgba(255, 251, 235, 0.17)');
    spot.addColorStop(0.6, 'rgba(255, 255, 255, 0.03)');
    spot.addColorStop(1, 'rgba(2, 6, 23, 0.24)');
    ctx.fillStyle = spot;
    ctx.fillRect(pad, pad, cw, ch);
  } else {
    const tacGrad = ctx.createLinearGradient(pad, pad, pad, pad + ch);
    tacGrad.addColorStop(0, '#0b1324');
    tacGrad.addColorStop(1, '#070c18');
    ctx.fillStyle = tacGrad;
    ctx.fillRect(pad, pad, cw, ch);

    // Tactical subtle grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
    ctx.lineWidth = 0.8;
    for (let x = pad + 24; x < pad + cw; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x, pad + ch);
      ctx.stroke();
    }
    for (let y = pad + 24; y < pad + ch; y += 24) {
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(pad + cw, y);
      ctx.stroke();
    }
  }

  const lineColor = theme === 'parquet' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(226, 232, 240, 0.78)';

  // Painted Keys (Home club primary & secondary border on parquet)
  const keyW = cw * (5.8 / 28);
  const keyH = ch * (4.9 / 15);
  const keyY = midY - keyH / 2;

  ctx.save();
  if (theme === 'parquet') {
    ctx.fillStyle = homeColor;
    ctx.globalAlpha = 0.56;
    ctx.fillRect(pad, keyY, keyW, keyH);
    ctx.fillRect(pad + cw - keyW, keyY, keyW, keyH);
    ctx.strokeStyle = homeSecondary;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(pad + 1.5, keyY + 1.5, keyW - 3, keyH - 3);
    ctx.strokeRect(pad + cw - keyW + 1.5, keyY + 1.5, keyW - 3, keyH - 3);
  } else {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.11)';
    ctx.fillRect(pad, keyY, keyW, keyH);
    ctx.fillRect(pad + cw - keyW, keyY, keyW, keyH);
  }
  ctx.restore();

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1.9;
  ctx.strokeRect(pad, pad, cw, ch);

  // Half-court line (drawn BEFORE center crest so the club logo sits cleanly at center court!)
  ctx.beginPath();
  ctx.moveTo(midX, pad);
  ctx.lineTo(midX, pad + ch);
  ctx.stroke();

  // Center-Court Club Crest / Logo Medallion + Apron Arena Name
  drawCenterCourtCrest(
    ctx,
    midX,
    midY,
    ch * 0.135,
    homeColor,
    homeSecondary,
    homeBranding?.shortName ?? '',
    theme === 'parquet'
  );

  if (homeBranding?.arenaName) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.font = '800 8.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(homeBranding.arenaName.toUpperCase(), midX, pad / 2);
    ctx.restore();
  }

  // Key borders & Free-throw circles (exact FIBA 1.80m radius — solid outer + dashed inner)
  const pxPerMeterX = cw / 28;
  const pxPerMeterY = ch / 15;
  const ftRx = 1.8 * pxPerMeterX;
  const ftRy = 1.8 * pxPerMeterY;

  ctx.strokeRect(pad, keyY, keyW, keyH);
  ctx.strokeRect(pad + cw - keyW, keyY, keyW, keyH);

  ctx.beginPath();
  ctx.ellipse(pad + keyW, midY, ftRx, ftRy, 0, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(pad + cw - keyW, midY, ftRx, ftRy, 0, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.ellipse(pad + keyW, midY, ftRx, ftRy, 0, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(pad + cw - keyW, midY, ftRx, ftRy, 0, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.restore();

  const leftHoopX = pad + 1.575 * pxPerMeterX;
  const rightHoopX = pad + cw - 1.575 * pxPerMeterX;

  // Restricted No-Charge Semicircles (1.25m FIBA)
  const raRx = 1.25 * pxPerMeterX;
  const raRy = 1.25 * pxPerMeterY;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(leftHoopX, midY, raRx, raRy, 0, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(rightHoopX, midY, raRx, raRy, 0, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  // 3-Point Arcs (exact FIBA 6.75m arc + 6.60m corner straight lines, clean 0.725m gap from FT circle)
  ctx.lineWidth = 1.9;
  const threeRx = 6.75 * pxPerMeterX;
  const threeRy = 6.75 * pxPerMeterY;
  const threeDy = 6.6 * pxPerMeterY;
  const cornerYTop = midY - threeDy;
  const cornerYBot = midY + threeDy;
  const threeAngle = Math.asin(6.6 / 6.75);
  const threeDx = threeRx * Math.cos(threeAngle);

  ctx.beginPath();
  ctx.moveTo(pad, cornerYTop);
  ctx.lineTo(leftHoopX + threeDx, cornerYTop);
  ctx.ellipse(leftHoopX, midY, threeRx, threeRy, 0, -threeAngle, threeAngle, false);
  ctx.lineTo(pad, cornerYBot);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(pad + cw, cornerYBot);
  ctx.lineTo(rightHoopX - threeDx, cornerYBot);
  ctx.ellipse(
    rightHoopX,
    midY,
    threeRx,
    threeRy,
    0,
    Math.PI - threeAngle,
    Math.PI + threeAngle,
    false
  );
  ctx.lineTo(pad + cw, cornerYTop);
  ctx.stroke();

  // Backboards
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pad + cw * 0.042, midY - 14);
  ctx.lineTo(pad + cw * 0.042, midY + 14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pad + cw * 0.958, midY - 14);
  ctx.lineTo(pad + cw * 0.958, midY + 14);
  ctx.stroke();

  // Rims & subtle net rings
  for (const hx of [leftHoopX, rightHoopX]) {
    ctx.beginPath();
    ctx.arc(hx, midY, 4.2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(hx, midY, 5.6, 0, Math.PI * 2);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  return { leftHoopX, rightHoopX, midY };
}
