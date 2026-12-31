import {
  CoachBranchId,
  CoachSkillNodeDef,
  CoachTitle,
  ManagerProfile,
} from '../types';

export const MAX_COACH_LEVEL = 500;

/**
 * Curva XP polinomiale morbida da Livello 1 a 500:
 * XP(L -> L+1) = round(100 + 18 * (L - 1)^1.35)
 */
export function getXpForNextLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_COACH_LEVEL, Math.floor(level)));
  if (clamped >= MAX_COACH_LEVEL) return 0;
  return Math.round(100 + 18 * Math.pow(clamped - 1, 1.35));
}

export function getCoachTitle(level: number): CoachTitle {
  if (level >= 350) return 'Leggenda';
  if (level >= 200) return 'Icona';
  if (level >= 90) return 'Maestro';
  if (level >= 35) return 'Esperto';
  if (level >= 10) return 'Emergente';
  return 'Esordiente';
}

export const COACH_XP_SOURCES = {
  regularWin: 35,
  awayWinBonus: 10,
  playoffWin: 55,
  coppaItaliaWin: 45,
  coppaItaliaTrophy: 350,
  leagueTrophy: 600,
  boardObjectiveMet: 250,
  youthDebut: 60,
  youthGrowthBreakout: 80,
  marketCapitalGain: 75,
  trainingProgramCompleted: 20,
} as const;

export const COACH_BRANCH_META: Record<
  CoachBranchId,
  { label: string; subtitle: string; accentClass: string }
> = {
  allenamento: {
    label: 'Allenamento e Sviluppo',
    subtitle: 'Slot individuali, drill tecnici/atletici e longevità veterani',
    accentClass: 'text-emerald-400',
  },
  affari: {
    label: 'Affari e Finanza',
    subtitle: 'Sconti ingaggi/buyout, plusvalenze, prestiti e sponsor',
    accentClass: 'text-amber-400',
  },
  tattica: {
    label: 'Tattica e Spogliatoio',
    subtitle: 'Resa degli schemi, chimica, recupero e strutture',
    accentClass: 'text-sky-400',
  },
};

export const COACH_SKILL_TREE_NODES: CoachSkillNodeDef[] = [
  // ================= RAMO A: ALLENAMENTO E SVILUPPO (9 nodi) =================
  {
    id: 'tr_extra_slot',
    branch: 'allenamento',
    tier: 1,
    name: 'Sessioni Extra',
    description: 'Aumenta gli slot di allenamento individuale simultanei.',
    minCoachLevel: 1,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 2,
    valuesPerRank: [1, 2],
    impactFormula: '+rank slot allenamento individuale',
    unit: 'slot',
  },
  {
    id: 'tr_drill_eff',
    branch: 'allenamento',
    tier: 1,
    name: 'Metodologia Drill',
    description: 'Potenzia l’efficacia dei programmi di allenamento individuali.',
    minCoachLevel: 1,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [6, 12, 18, 24, 30],
    impactFormula: '+6% * rank efficacia drill',
    unit: '%',
  },
  {
    id: 'tr_youth_eye',
    branch: 'allenamento',
    tier: 1,
    name: 'Occhio sul Vivaio',
    description: 'Accelera la crescita naturale dei giocatori in squadra U19.',
    minCoachLevel: 5,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 3,
    valuesPerRank: [8, 16, 24],
    impactFormula: '+8% * rank crescita naturale U19',
    unit: '%',
  },
  {
    id: 'tr_skill_mastery',
    branch: 'allenamento',
    tier: 2,
    name: "Fondamentali d'Élite",
    description: 'Incrementa la crescita di tiro, passaggi e ball handling.',
    minCoachLevel: 15,
    prerequisites: ['tr_drill_eff'],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [5, 10, 15, 20, 25],
    impactFormula: '+5% * rank crescita attributi tecnici',
    unit: '%',
  },
  {
    id: 'tr_phys_conditioning',
    branch: 'allenamento',
    tier: 2,
    name: 'Preparazione Atletica',
    description: 'Incrementa la crescita di atletismo, stamina e difesa.',
    minCoachLevel: 15,
    prerequisites: ['tr_extra_slot'],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [5, 10, 15, 20, 25],
    impactFormula: '+5% * rank crescita attributi fisici/difensivi',
    unit: '%',
  },
  {
    id: 'tr_role_adapt',
    branch: 'allenamento',
    tier: 2,
    name: 'Versatilità Tattica',
    description: 'Riduce i tempi necessari per apprendere un nuovo ruolo secondario.',
    minCoachLevel: 25,
    prerequisites: ['tr_drill_eff'],
    costPerRank: 2,
    maxRank: 3,
    valuesPerRank: [15, 30, 45],
    impactFormula: '-15% * rank durata cambio ruolo',
    unit: '%',
  },
  {
    id: 'tr_vet_longevity',
    branch: 'allenamento',
    tier: 3,
    name: 'Elisir Veterani',
    description: 'Rallenta il declino fisico e tecnico dei giocatori over-30.',
    minCoachLevel: 45,
    prerequisites: ['tr_phys_conditioning'],
    costPerRank: 2,
    maxRank: 4,
    valuesPerRank: [15, 30, 45, 60],
    impactFormula: '-15% * rank declino over-30',
    unit: '%',
  },
  {
    id: 'tr_breakout_talent',
    branch: 'allenamento',
    tier: 3,
    name: 'Fabbrica di Talenti',
    description: 'Aumenta il potenziale massimo raggiungibile dai giovani U21.',
    minCoachLevel: 55,
    prerequisites: ['tr_skill_mastery', 'tr_youth_eye'],
    costPerRank: 2,
    maxRank: 3,
    valuesPerRank: [1, 2, 3],
    impactFormula: '+rank potenziale effettivo U21',
    unit: 'pts',
  },
  {
    id: 'tr_capstone_academy',
    branch: 'allenamento',
    tier: 3,
    isCapstone: true,
    name: "Accademia d'Eccellenza",
    description: 'Capstone: +1 slot individuale extra e +15% efficacia globale training.',
    minCoachLevel: 90,
    prerequisites: ['tr_vet_longevity', 'tr_breakout_talent'],
    costPerRank: 3,
    maxRank: 1,
    valuesPerRank: [15],
    impactFormula: '+1 slot e +15% efficacia allenamenti',
    unit: '%',
  },

  // ================= RAMO B: AFFARI E FINANZA (9 nodi) =================
  {
    id: 'biz_salary_neg',
    branch: 'affari',
    tier: 1,
    name: 'Taglio Ingaggi',
    description: 'Riduce le richieste salariali in sede di firma o rinnovo.',
    minCoachLevel: 1,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [3, 6, 9, 12, 15],
    impactFormula: '-3% * rank richiesta salariale',
    unit: '%',
  },
  {
    id: 'biz_buyout_sav',
    branch: 'affari',
    tier: 1,
    name: 'Clausole Intelligenti',
    description: 'Riduce il costo dei buyout pagati per prelevare giocatori da altri club.',
    minCoachLevel: 1,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [4, 8, 12, 16, 20],
    impactFormula: '-4% * rank costo buyout',
    unit: '%',
  },
  {
    id: 'biz_sponsor_rel',
    branch: 'affari',
    tier: 1,
    name: 'Relazioni Commerciali',
    description: 'Aumenta gli introiti da sponsorizzazioni e botteghino casalingo.',
    minCoachLevel: 5,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 3,
    valuesPerRank: [5, 10, 15],
    impactFormula: '+5% * rank ricavi sponsor e matchday',
    unit: '%',
  },
  {
    id: 'biz_fa_persuasion',
    branch: 'affari',
    tier: 2,
    name: 'Potere di Persuasione',
    description: 'Aumenta la disponibilità degli svincolati ad accettare ruoli e offerte.',
    minCoachLevel: 15,
    prerequisites: ['biz_salary_neg'],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [6, 12, 18, 24, 30],
    impactFormula: '+6% * rank persuasione free agent',
    unit: '%',
  },
  {
    id: 'biz_loan_master',
    branch: 'affari',
    tier: 2,
    name: 'Maestro dei Prestiti',
    description: 'Migliora l’accettazione delle richieste di prestito in entrata.',
    minCoachLevel: 15,
    prerequisites: ['biz_buyout_sav'],
    costPerRank: 1,
    maxRank: 4,
    valuesPerRank: [8, 16, 24, 32],
    impactFormula: '+8% * rank accettazione prestiti',
    unit: '%',
  },
  {
    id: 'biz_sell_high',
    branch: 'affari',
    tier: 2,
    name: "Plusvalenze d'Oro",
    description: 'Aumenta gli incassi sulle cessioni e la tolleranza ai rilanci buyout.',
    minCoachLevel: 25,
    prerequisites: ['biz_buyout_sav'],
    costPerRank: 2,
    maxRank: 4,
    valuesPerRank: [6, 12, 18, 24],
    impactFormula: '+6% * rank incasso cessioni',
    unit: '%',
  },
  {
    id: 'biz_agent_network',
    branch: 'affari',
    tier: 3,
    name: 'Rete Procuratori',
    description: 'Velocizza le operazioni di scouting su giocatori e campionati.',
    minCoachLevel: 45,
    prerequisites: ['biz_fa_persuasion'],
    costPerRank: 2,
    maxRank: 3,
    valuesPerRank: [15, 30, 45],
    impactFormula: '-15% * rank giorni di scouting',
    unit: '%',
  },
  {
    id: 'biz_cap_architect',
    branch: 'affari',
    tier: 3,
    name: 'Architetto del Cap',
    description: 'Genera un margine extra sul budget operativo di inizio stagione.',
    minCoachLevel: 55,
    prerequisites: ['biz_sell_high', 'biz_sponsor_rel'],
    costPerRank: 2,
    maxRank: 3,
    valuesPerRank: [4, 8, 12],
    impactFormula: '+4% * rank budget stagionale',
    unit: '%',
  },
  {
    id: 'biz_capstone_mogul',
    branch: 'affari',
    tier: 3,
    isCapstone: true,
    name: 'Direttore Generale Totale',
    description: 'Capstone: ulteriore -10% su ingaggi/buyout e +10% su cessioni e sponsor.',
    minCoachLevel: 90,
    prerequisites: ['biz_agent_network', 'biz_cap_architect'],
    costPerRank: 3,
    maxRank: 1,
    valuesPerRank: [10],
    impactFormula: '-10% costi mercato e +10% ricavi',
    unit: '%',
  },

  // ================= RAMO C: TATTICA E GESTIONE SPOGLIATOIO (9 nodi) =================
  {
    id: 'tac_playbook_fast',
    branch: 'tattica',
    tier: 1,
    name: 'Lavagna Veloce',
    description: 'Aumenta la resa al tiro degli schemi disegnati nella tua Lavagna Tattica.',
    minCoachLevel: 1,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [10, 20, 30, 40, 50],
    impactFormula: '+10% * rank resa degli schemi personali',
    unit: '%',
  },
  {
    id: 'tac_locker_harmony',
    branch: 'tattica',
    tier: 1,
    name: 'Armonia di Gruppo',
    description: 'Stabilizza l’intesa di squadra riducendo i cali di chimica.',
    minCoachLevel: 1,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [4, 8, 12, 16, 20],
    impactFormula: '+4% * rank stabilità chimica',
    unit: '%',
  },
  {
    id: 'tac_recovery',
    branch: 'tattica',
    tier: 1,
    name: 'Recupero Mirato',
    description: 'Migliora il recupero settimanale della condizione fisica del roster.',
    minCoachLevel: 5,
    prerequisites: [],
    costPerRank: 1,
    maxRank: 4,
    valuesPerRank: [4, 8, 12, 16],
    impactFormula: '+4% * rank recupero condizione',
    unit: '%',
  },
  {
    id: 'tac_morale_shield',
    branch: 'tattica',
    tier: 2,
    name: 'Scudo Psicologico',
    description: 'Attenua la perdita di morale dei giocatori dopo le sconfitte.',
    minCoachLevel: 15,
    prerequisites: ['tac_locker_harmony'],
    costPerRank: 1,
    maxRank: 5,
    valuesPerRank: [12, 24, 36, 48, 60],
    impactFormula: '-12% * rank perdita morale',
    unit: '%',
  },
  {
    id: 'tac_timeout_ace',
    branch: 'tattica',
    tier: 2,
    name: 'Timeout Chirurgici',
    description: 'Aumenta la precisione al tiro nel primo attacco dopo un tuo timeout.',
    minCoachLevel: 15,
    prerequisites: ['tac_playbook_fast'],
    costPerRank: 1,
    maxRank: 4,
    valuesPerRank: [2, 4, 6, 8],
    impactFormula: '+2% * rank al tiro dopo il timeout',
    unit: '%',
  },
  {
    id: 'tac_facilities_speed',
    branch: 'tattica',
    tier: 2,
    name: 'Cantieri Rapidi',
    description: 'Riduce costi e tempi di potenziamento di palazzetto e strutture.',
    minCoachLevel: 25,
    prerequisites: ['tac_recovery'],
    costPerRank: 2,
    maxRank: 3,
    valuesPerRank: [10, 20, 30],
    impactFormula: '-10% * rank costo/tempi strutture',
    unit: '%',
  },
  {
    id: 'tac_youth_pipeline',
    branch: 'tattica',
    tier: 3,
    name: "Vivaio d'Élite",
    description: 'Migliora il livello tecnico iniziale dei nuovi giovani aggregati ogni anno.',
    minCoachLevel: 45,
    prerequisites: ['tac_facilities_speed'],
    costPerRank: 2,
    maxRank: 3,
    valuesPerRank: [1, 2, 3],
    impactFormula: '+rank OVR base nuovi giovani',
    unit: 'pts',
  },
  {
    id: 'tac_clutch_mentality',
    branch: 'tattica',
    tier: 3,
    name: 'Mentalità Vincente',
    description: 'Aumenta la precisione al tiro negli ultimi 3 minuti; ai Playoff un quarto del bonus vale per tutta la gara.',
    minCoachLevel: 55,
    prerequisites: ['tac_timeout_ace', 'tac_morale_shield'],
    costPerRank: 2,
    maxRank: 3,
    valuesPerRank: [1, 2, 3],
    impactFormula: '+1% * rank al tiro nei finali',
    unit: '%',
  },
  {
    id: 'tac_capstone_dynasty',
    branch: 'tattica',
    tier: 3,
    isCapstone: true,
    name: 'Architetto della Dinastia',
    description: 'Capstone: chimica minima +8, -1 settimana su infortuni lievi, +10% resa tattica.',
    minCoachLevel: 90,
    prerequisites: ['tac_youth_pipeline', 'tac_clutch_mentality'],
    costPerRank: 3,
    maxRank: 1,
    valuesPerRank: [10],
    impactFormula: '+8 chimica minima e +10% resa tattica',
    unit: '%',
  },
];

export interface CoachTreeBonuses {
  extraTrainingSlots: number;
  drillEffectivenessPct: number;
  youthGrowthPct: number;
  roleLearnDiscountPct: number;
  veteranDeclineReductionPct: number;
  youthPotentialBonus: number;
  salaryDiscountPct: number;
  buyoutDiscountPct: number;
  sponsorRevenueBonusPct: number;
  faPersuasionPct: number;
  loanAcceptanceBonusPct: number;
  sellPriceBonusPct: number;
  scoutingDaysReductionPct: number;
  seasonBudgetBonusPct: number;
  tacticsLearnBonusPct: number;
  chemistryStabilityPct: number;
  conditionRecoveryBonusPct: number;
  moraleLossReductionPct: number;
  timeoutExecutionBonusPct: number;
  facilityDiscountPct: number;
  youthIntakeOvrBonus: number;
  clutchBonusPct: number;
}

export function getNodeValue(nodeId: string, unlockedNodes?: Record<string, number>): number {
  const rank = unlockedNodes?.[nodeId] ?? 0;
  if (rank <= 0) return 0;
  const def = COACH_SKILL_TREE_NODES.find((n) => n.id === nodeId);
  if (!def) return 0;
  return def.valuesPerRank[Math.min(rank, def.maxRank) - 1] ?? 0;
}

/**
 * Calcola tutti i bonus effettivi con Hard Cap anti-power-creep.
 */
export function computeCoachTreeBonuses(profile?: ManagerProfile): CoachTreeBonuses {
  const nodes = profile?.unlockedNodes ?? {};
  const hasAcademyCap = (nodes.tr_capstone_academy ?? 0) > 0;
  const hasMogulCap = (nodes.biz_capstone_mogul ?? 0) > 0;
  const hasDynastyCap = (nodes.tac_capstone_dynasty ?? 0) > 0;

  return {
    extraTrainingSlots: Math.min(
      3,
      getNodeValue('tr_extra_slot', nodes) + (hasAcademyCap ? 1 : 0)
    ),
    drillEffectivenessPct: Math.min(
      45,
      getNodeValue('tr_drill_eff', nodes) + (hasAcademyCap ? 15 : 0)
    ),
    youthGrowthPct: Math.min(35, getNodeValue('tr_youth_eye', nodes)),
    roleLearnDiscountPct: Math.min(45, getNodeValue('tr_role_adapt', nodes)),
    veteranDeclineReductionPct: Math.min(60, getNodeValue('tr_vet_longevity', nodes)),
    youthPotentialBonus: Math.min(3, getNodeValue('tr_breakout_talent', nodes)),
    salaryDiscountPct: Math.min(
      22,
      getNodeValue('biz_salary_neg', nodes) + (hasMogulCap ? 10 : 0)
    ),
    buyoutDiscountPct: Math.min(
      25,
      getNodeValue('biz_buyout_sav', nodes) + (hasMogulCap ? 10 : 0)
    ),
    sponsorRevenueBonusPct: Math.min(
      25,
      getNodeValue('biz_sponsor_rel', nodes) + (hasMogulCap ? 10 : 0)
    ),
    faPersuasionPct: Math.min(30, getNodeValue('biz_fa_persuasion', nodes)),
    loanAcceptanceBonusPct: Math.min(32, getNodeValue('biz_loan_master', nodes)),
    sellPriceBonusPct: Math.min(
      30,
      getNodeValue('biz_sell_high', nodes) + (hasMogulCap ? 10 : 0)
    ),
    scoutingDaysReductionPct: Math.min(45, getNodeValue('biz_agent_network', nodes)),
    seasonBudgetBonusPct: Math.min(12, getNodeValue('biz_cap_architect', nodes)),
    tacticsLearnBonusPct: Math.min(
      55,
      getNodeValue('tac_playbook_fast', nodes) + (hasDynastyCap ? 10 : 0)
    ),
    chemistryStabilityPct: Math.min(28, getNodeValue('tac_locker_harmony', nodes)),
    conditionRecoveryBonusPct: Math.min(16, getNodeValue('tac_recovery', nodes)),
    moraleLossReductionPct: Math.min(60, getNodeValue('tac_morale_shield', nodes)),
    timeoutExecutionBonusPct: Math.min(8, getNodeValue('tac_timeout_ace', nodes)),
    facilityDiscountPct: Math.min(30, getNodeValue('tac_facilities_speed', nodes)),
    youthIntakeOvrBonus: Math.min(3, getNodeValue('tac_youth_pipeline', nodes)),
    clutchBonusPct: Math.min(3, getNodeValue('tac_clutch_mentality', nodes)),
  };
}

export function canUnlockSkillNode(
  profile: ManagerProfile,
  nodeId: string
): { ok: boolean; reason?: string } {
  const def = COACH_SKILL_TREE_NODES.find((n) => n.id === nodeId);
  if (!def) return { ok: false, reason: 'Nodo non trovato.' };

  const level = profile.level ?? 1;
  const available = profile.treePointsAvailable ?? 0;
  const unlocked = profile.unlockedNodes ?? {};
  const currentRank = unlocked[nodeId] ?? 0;

  if (currentRank >= def.maxRank) {
    return { ok: false, reason: 'Nodo già al livello massimo.' };
  }
  if (level < def.minCoachLevel) {
    return { ok: false, reason: `Richiede Livello Allenatore ${def.minCoachLevel}.` };
  }
  if (available < def.costPerRank) {
    return { ok: false, reason: `Servono ${def.costPerRank} punti abilità.` };
  }
  for (const preId of def.prerequisites) {
    if ((unlocked[preId] ?? 0) <= 0) {
      const preName = COACH_SKILL_TREE_NODES.find((n) => n.id === preId)?.name ?? preId;
      return { ok: false, reason: `Sblocca prima "${preName}".` };
    }
  }
  return { ok: true };
}

export function unlockSkillNode(
  profile: ManagerProfile,
  nodeId: string
): { ok: boolean; profile: ManagerProfile; message: string } {
  const check = canUnlockSkillNode(profile, nodeId);
  if (!check.ok) {
    return { ok: false, profile, message: check.reason ?? 'Impossibile sbloccare il nodo.' };
  }
  const def = COACH_SKILL_TREE_NODES.find((n) => n.id === nodeId)!;
  const unlocked = { ...(profile.unlockedNodes ?? {}) };
  const nextRank = (unlocked[nodeId] ?? 0) + 1;
  unlocked[nodeId] = nextRank;

  return {
    ok: true,
    profile: {
      ...profile,
      treePointsAvailable: (profile.treePointsAvailable ?? 0) - def.costPerRank,
      treePointsSpent: (profile.treePointsSpent ?? 0) + def.costPerRank,
      unlockedNodes: unlocked,
    },
    message: `${def.name} potenziato al grado ${nextRank}/${def.maxRank}.`,
  };
}

export function getRespecCost(profile: ManagerProfile, isOffseason: boolean): number {
  const spent = profile.treePointsSpent ?? 0;
  if (spent === 0) return 0;
  if (isOffseason) return 0;
  return Math.max(25_000, spent * 8_000);
}

export function respecSkillTree(params: {
  profile: ManagerProfile;
  seasonYear: number;
  clubBudget: number;
  isOffseason: boolean;
}): { ok: boolean; profile: ManagerProfile; cost: number; message: string } {
  const { profile, seasonYear, clubBudget, isOffseason } = params;
  const spent = profile.treePointsSpent ?? 0;
  if (spent <= 0) {
    return { ok: false, profile, cost: 0, message: 'Nessun punto speso da azzerare.' };
  }
  if (profile.lastRespecSeasonYear === seasonYear) {
    return {
      ok: false,
      profile,
      cost: 0,
      message: 'Respec già utilizzato in questa stagione.',
    };
  }
  const cost = getRespecCost(profile, isOffseason);
  if (clubBudget < cost) {
    return {
      ok: false,
      profile,
      cost,
      message: `Budget insufficiente per il Respec (€${cost.toLocaleString('it-IT')}).`,
    };
  }

  return {
    ok: true,
    cost,
    profile: {
      ...profile,
      treePointsAvailable: (profile.treePointsAvailable ?? 0) + spent,
      treePointsSpent: 0,
      unlockedNodes: {},
      lastRespecSeasonYear: seasonYear,
    },
    message:
      cost === 0
        ? `Respec gratuito in Offseason completato (${spent} punti restituiti).`
        : `Respec completato (€${cost.toLocaleString('it-IT')}): ${spent} punti restituiti.`,
  };
}
