import { InboxMessage, Player, PlayerAttributes } from '../types';
import { clamp } from '../utils/math';
import { calculateOverall } from './ratings';

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function unitFromSeed(seedKey: string, salt: string): number {
  return (hashStr(`${seedKey}_${salt}`) % 10000) / 10000;
}

/**
 * Genera un valore realistico di Potenziale (1-99) coerente con età e Overall attuale.
 * Se `seedKey` è fornito, il calcolo è deterministico (utile per migrazioni salvataggi).
 */
export function generateInitialPotential(params: {
  age: number;
  overall: number;
  seedKey?: string;
  youthUpsideBonus?: number;
}): number {
  const { age, overall, seedKey, youthUpsideBonus = 0 } = params;
  const r1 = seedKey ? unitFromSeed(seedKey, 'pot_base') : Math.random();
  const r2 = seedKey ? unitFromSeed(seedKey, 'pot_spike') : Math.random();

  let minGap = 0;
  let maxGap = 0;
  if (age <= 18) {
    minGap = 8;
    maxGap = 18;
  } else if (age <= 20) {
    minGap = 6;
    maxGap = 15;
  } else if (age <= 22) {
    minGap = 4;
    maxGap = 11;
  } else if (age <= 24) {
    minGap = 2;
    maxGap = 7;
  } else if (age <= 27) {
    minGap = 0;
    maxGap = 4;
  } else {
    return clamp(overall, 40, 96);
  }

  let gap = Math.round(minGap + r1 * (maxGap - minGap));
  // Raro talento generazionale tra i giovanissimi
  if (age <= 21 && r2 > 0.91) {
    gap += 4;
  }
  gap += Math.max(0, Math.round(youthUpsideBonus));

  const cap = age <= 21 ? 95 : 94;
  return clamp(Math.max(overall, overall + gap), overall, cap);
}

/**
 * Restituisce sempre un potenziale valido anche su giocatori caricati da salvataggi legacy.
 */
export function getEffectivePotential(
  player: Pick<Player, 'id' | 'age' | 'overall' | 'potential'>
): number {
  if (typeof player.potential === 'number' && Number.isFinite(player.potential)) {
    return clamp(Math.max(player.overall, Math.round(player.potential)), 40, 96);
  }
  return generateInitialPotential({
    age: player.age,
    overall: player.overall,
    seedKey: player.id,
  });
}

/**
 * Stima Fog of War del potenziale per giocatori non ancora osservati.
 */
export function getPotentialEstimate(
  player: Pick<Player, 'id' | 'age' | 'overall' | 'potential'>,
  scoutRating: number
): { min: number; max: number } {
  const truePot = getEffectivePotential(player);
  if (player.age >= 29 && truePot <= player.overall) {
    return { min: player.overall, max: player.overall };
  }
  const spread = Math.max(3, Math.round(13 - (scoutRating - 45) * 0.2));
  const h = hashStr(`${player.id}_pot_est`);
  const offset = (h % (spread + 1)) - Math.floor(spread / 2);
  const center = clamp(truePot + Math.round(offset * 0.4), player.overall, 96);
  const half = Math.ceil(spread / 2);
  return {
    min: clamp(center - half, player.overall, 96),
    max: clamp(center + half, Math.max(player.overall, center - half), 96),
  };
}

export type PlayerCareerStage = 'developing' | 'prime' | 'mature' | 'declining';

export function getPlayerCareerStage(
  player: Pick<Player, 'id' | 'age' | 'overall' | 'potential'>
): {
  stage: PlayerCareerStage;
  label: string;
  badgeClass: string;
} {
  const pot = getEffectivePotential(player);
  const gap = pot - player.overall;

  if (player.age >= 33) {
    return {
      stage: 'declining',
      label: 'In Calo',
      badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    };
  }
  if (player.age >= 30) {
    return {
      stage: 'mature',
      label: 'Maturità',
      badgeClass: 'bg-slate-700/60 text-slate-300 border-slate-600/60',
    };
  }
  if (player.age <= 23 || (player.age <= 26 && gap >= 4)) {
    return {
      stage: 'developing',
      label: 'In Sviluppo',
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    };
  }
  return {
    stage: 'prime',
    label: 'Al Picco',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  };
}

const PHYSICAL_DECLINE_ATTRS: (keyof PlayerAttributes)[] = [
  'athleticism',
  'stamina',
  'perimeterDef',
  'finishing',
  'blocks',
  'rebounding',
  'steals',
];

const SKILL_GROWTH_ATTRS: (keyof PlayerAttributes)[] = [
  'twoPoint',
  'threePoint',
  'finishing',
  'passing',
  'ballHandling',
  'perimeterDef',
  'postDef',
  'rebounding',
  'basketballIQ',
  'freeThrow',
  'athleticism',
  'stamina',
];

const PRIME_POLISH_ATTRS: (keyof PlayerAttributes)[] = [
  'basketballIQ',
  'threePoint',
  'freeThrow',
  'passing',
  'twoPoint',
  'perimeterDef',
  'postDef',
];

export interface SeasonDevelopmentContext {
  player: Player;
  trainingLevel?: number; // 1..5
  medicalLevel?: number; // 1..5
  youthLevel?: number; // 1..5
  fitnessRating?: number; // 50..95
  scoutRating?: number; // 50..95
  managerYouthDev?: number; // 1..20
  isUserTeam?: boolean;
  isYouthSquad?: boolean;
  veteranDeclineReductionPct?: number;
  youthPotentialBonus?: number;
  youthGrowthPct?: number;
  rng?: () => number;
}

/**
 * Applica la curva di crescita / declino di fine stagione sugli attributi del giocatore,
 * ricalcola l'Overall e aggiorna Potenziale e `lastOvrDelta`.
 */
export function applySeasonAgeAndDevelopment(ctx: SeasonDevelopmentContext): {
  player: Player;
  ovrDelta: number;
  potDelta: number;
} {
  const {
    player,
    trainingLevel = 2,
    medicalLevel = 2,
    youthLevel = 1,
    fitnessRating = 65,
    scoutRating = 65,
    managerYouthDev = 10,
    isUserTeam = false,
    isYouthSquad = false,
    veteranDeclineReductionPct = 0,
    youthPotentialBonus = 0,
    youthGrowthPct = 0,
    rng = Math.random,
  } = ctx;

  const oldOverall = player.overall;
  const basePotential = getEffectivePotential(player);
  const oldPotential =
    isUserTeam && player.age <= 21 && youthPotentialBonus > 0
      ? Math.min(96, basePotential + youthPotentialBonus)
      : basePotential;
  const gap = Math.max(0, oldPotential - oldOverall);
  const attr: PlayerAttributes = { ...player.attributes };

  const gp = player.seasonStats.gamesPlayed;
  const avgMin = gp > 0 ? player.seasonStats.minutes / gp : 0;
  const avgPir = gp > 0 ? player.seasonStats.pir / gp : 0;

  let nextPotential = oldPotential;

  if (player.age <= 23) {
    // FASCIA 1: SVILUPPO GIOVANI (guidato da Potenziale, minuti, strutture e personalità)
    // Se il ragazzo è nel Vivaio U19, disputa regolarmente il campionato giovanile senza penalità da tribuna
    const minFactor = isYouthSquad
      ? 1.05 + (youthLevel - 1) * 0.08
      : avgMin >= 24
      ? 1.32
      : avgMin >= 15
      ? 1.12
      : avgMin >= 7
      ? 0.85
      : 0.48;
    const facFactor =
      1 +
      (trainingLevel - 1) * 0.08 +
      (isYouthSquad ? (youthLevel - 1) * 0.06 : 0) +
      (scoutRating - 65) * 0.006 +
      (isUserTeam ? (managerYouthDev - 10) * 0.025 + (isYouthSquad ? youthGrowthPct / 100 : 0) : 0);
    const persFactor =
      player.personality === 'Professionista'
        ? 1.18
        : player.personality === 'Giovane ambizioso'
        ? 1.12
        : player.personality === 'Leader'
        ? 1.05
        : player.personality === 'Egocentrico'
        ? 0.9
        : 1.0;

    let targetOvrGain = 0;
    const loanDevBoost = Boolean(player.loanedFromTeamId) && gp >= 12 && avgMin >= 12 ? 1 : 0;
    if (gap > 0) {
      const rawGain =
        (0.45 + gap * 0.2) * minFactor * facFactor * persFactor +
        (rng() * 1.1 - 0.35) +
        loanDevBoost;
      targetOvrGain = clamp(Math.round(rawGain), 0, Math.min(5, gap + loanDevBoost));
    } else if (avgMin >= 20 && avgPir >= 14 && rng() < 0.35) {
      // Raro breakout oltre il potenziale previsto
      targetOvrGain = 1;
      nextPotential = clamp(oldPotential + 1, oldOverall + 1, 96);
    }

    if (targetOvrGain > 0) {
      const totalAttrPoints = targetOvrGain * 11;
      for (let i = 0; i < totalAttrPoints; i++) {
        const key = SKILL_GROWTH_ATTRS[Math.floor(rng() * SKILL_GROWTH_ATTRS.length)];
        attr[key] = clamp(attr[key] + 1, 35, 97);
      }
    }

    // Rischio talento inespresso solo in Prima Squadra se resta fermo in tribuna senza minuti
    if (!isYouthSquad && gap >= 4 && avgMin < 5 && gp < 8) {
      const erosion = player.age >= 21 ? 2 : 1;
      nextPotential = Math.max(oldOverall, oldPotential - erosion);
    }
  } else if (player.age <= 29) {
    // FASCIA 2: CONSOLIDAMENTO / PRIME
    const minFactor = avgMin >= 16 ? 1.1 : avgMin >= 8 ? 0.8 : 0.45;
    const facFactor = 1 + (trainingLevel - 1) * 0.05;
    let targetOvrGain = 0;
    if (gap > 0) {
      targetOvrGain = clamp(
        Math.round((0.25 + gap * 0.2) * minFactor * facFactor + (rng() * 0.8 - 0.3)),
        0,
        Math.min(2, gap)
      );
    } else if (avgPir >= 15 && rng() < 0.25) {
      targetOvrGain = 1;
      nextPotential = clamp(oldPotential + 1, oldOverall + 1, 96);
    }

    if (targetOvrGain > 0) {
      const totalAttrPoints = targetOvrGain * 10;
      for (let i = 0; i < totalAttrPoints; i++) {
        const key = PRIME_POLISH_ATTRS[Math.floor(rng() * PRIME_POLISH_ATTRS.length)];
        attr[key] = clamp(attr[key] + 1, 35, 97);
      }
    }
  } else if (player.age <= 32) {
    // FASCIA 3: MATURITÀ (leggero calo fisico compensato in parte dall'IQ)
    const medMitigation = clamp(
      1 - (medicalLevel - 1) * 0.06 - (fitnessRating - 65) * 0.005,
      0.65,
      1.1
    );
    const physDrop = Math.round((1 + rng() * 1.4) * medMitigation);
    attr.athleticism = clamp(attr.athleticism - physDrop, 35, 97);
    attr.stamina = clamp(attr.stamina - Math.max(0, physDrop - (rng() < 0.4 ? 1 : 0)), 35, 97);
    // Il fisico cala un po' ovunque: circa mezzo punto di Overall a stagione
    const wearDrops = Math.round((2 + (player.age - 30) * 2 + rng() * 4) * medMitigation);
    for (let i = 0; i < wearDrops; i++) {
      const key = PHYSICAL_DECLINE_ATTRS[Math.floor(rng() * PHYSICAL_DECLINE_ATTRS.length)];
      attr[key] = clamp(attr[key] - 1, 32, 97);
    }
    if (rng() < 0.65) {
      attr.basketballIQ = clamp(attr.basketballIQ + 1, 35, 98);
    }
    if (rng() < 0.35) {
      attr.freeThrow = clamp(attr.freeThrow + 1, 35, 98);
    }
  } else {
    // FASCIA 4: DECLINO VETERANI (33+: calano prima fisico e difesa, tiro e IQ tengono)
    const yearsOver32 = player.age - 32; // 1 a 33 anni, 2 a 34, 3 a 35, 4 a 36...
    const medMitigation = clamp(
      1 - (medicalLevel - 1) * 0.065 - (fitnessRating - 65) * 0.006,
      0.66,
      1.12
    );
    const vetTreeFactor =
      isUserTeam && veteranDeclineReductionPct > 0
        ? Math.max(0.4, 1 - veteranDeclineReductionPct / 100)
        : 1;
    const baseDrops = Math.round(
      (11 + yearsOver32 * 6.5 + rng() * 5) * medMitigation * vetTreeFactor
    );

    for (let i = 0; i < baseDrops; i++) {
      // Più peso ad atletismo, stamina e difesa perimetrale
      const roll = rng();
      const key: keyof PlayerAttributes =
        roll < 0.3
          ? 'athleticism'
          : roll < 0.55
          ? 'stamina'
          : PHYSICAL_DECLINE_ATTRS[Math.floor(rng() * PHYSICAL_DECLINE_ATTRS.length)];
      attr[key] = clamp(attr[key] - 1, 32, 97);
    }

    // Dai 36 anni in su può calare di 1 punto anche il palleggio o il tiro dal palleggio
    if (player.age >= 36 && rng() < 0.55) {
      attr.ballHandling = clamp(attr.ballHandling - 1, 35, 97);
      attr.twoPoint = clamp(attr.twoPoint - 1, 35, 97);
    }
  }

  const newOverall = calculateOverall(attr, player.primaryPosition);
  const ovrDelta = newOverall - oldOverall;

  // Il potenziale non scende sotto il nuovo OVR; dai 30+ si allinea all'OVR attuale
  if (player.age >= 29) {
    nextPotential = newOverall;
  } else {
    nextPotential = clamp(Math.max(newOverall, nextPotential), newOverall, 96);
  }
  const potDelta = nextPotential - oldPotential;

  return {
    player: {
      ...player,
      attributes: attr,
      overall: newOverall,
      potential: nextPotential,
      lastOvrDelta: ovrDelta,
    },
    ovrDelta,
    potDelta,
  };
}

/**
 * Crea un messaggio di riepilogo in Posta all'inizio della nuova stagione con i migliori
 * miglioramenti dei giovani e gli eventuali cali anagrafici dei veterani del club utente.
 */
export function buildOffseasonProgressionReportMessage(params: {
  teamName: string;
  seasonYear: number;
  date: string;
  roster: Player[];
}): InboxMessage | null {
  const { teamName, seasonYear, date, roster } = params;
  const risers = roster
    .filter((p) => (p.lastOvrDelta ?? 0) > 0)
    .sort((a, b) => (b.lastOvrDelta ?? 0) - (a.lastOvrDelta ?? 0))
    .slice(0, 5);
  const decliners = roster
    .filter((p) => (p.lastOvrDelta ?? 0) < 0)
    .sort((a, b) => (a.lastOvrDelta ?? 0) - (b.lastOvrDelta ?? 0))
    .slice(0, 5);

  if (risers.length === 0 && decliners.length === 0) return null;

  const lines: string[] = [
    `Report Tecnico di Inizio Stagione ${seasonYear}/${String(seasonYear + 1).slice(-2)} — ${teamName}:`,
  ];

  if (risers.length > 0) {
    lines.push('\nGIOCATORI IN CRESCITA:');
    for (const p of risers) {
      const pot = getEffectivePotential(p);
      lines.push(
        `• ${p.firstName} ${p.lastName} (${p.age} anni, ${p.primaryPosition}): +${p.lastOvrDelta} OVR → ${p.overall} (POT ${pot})`
      );
    }
  }

  if (decliners.length > 0) {
    lines.push('\nCALI ANAGRAFICI / FISICI:');
    for (const p of decliners) {
      lines.push(
        `• ${p.firstName} ${p.lastName} (${p.age} anni, ${p.primaryPosition}): ${p.lastOvrDelta} OVR → ${p.overall}`
      );
    }
  }

  lines.push(
    '\nSuggerimento dello Staff: dai minuti ai giovani con Potenziale alto (o mandali in prestito) e investi nel Centro Medico per rallentare il calo dei veterani.'
  );

  return {
    id: `msg_prog_report_${seasonYear}_${Date.now()}`,
    category: 'staff',
    senderName: 'Staff Tecnico & Preparazione',
    senderRole: 'Report Progressione Rosa',
    subject: `Analisi Crescita & Calo Rosa — Stagione ${seasonYear}/${String(seasonYear + 1).slice(-2)}`,
    body: lines.join('\n'),
    date,
    round: 1,
    read: false,
    urgent: false,
  };
}
