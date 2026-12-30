import {
  BoardObjective,
  LeagueId,
  ManagerAttributes,
  ManagerAvatarConfig,
  ManagerBackground,
  ManagerPhilosophy,
  ManagerProfile,
  SeasonPhase,
  StandingRow,
  Tactics,
  Team,
} from '../types';
import { getXpForNextLevel, MAX_COACH_LEVEL } from './managerSkillTree';

export interface BackgroundDef {
  id: ManagerBackground;
  title: string;
  subtitle: string;
  description: string;
  reputation: number;
  bonusPoints: number;
}

export const MANAGER_BACKGROUNDS: BackgroundDef[] = [
  {
    id: 'euroleague_star',
    title: 'Ex Stella Eurolega / Nazionale',
    subtitle: 'Reputazione Alta (82) • Pool Base 60 pt',
    description:
      'Rispetto immediato da parte di veterani e stelle del roster, minor rischio di ammutinamenti nello spogliatoio.',
    reputation: 82,
    bonusPoints: 0,
  },
  {
    id: 'serie_a_pro',
    title: 'Ex Giocatore Serie A / Leghe Minori',
    subtitle: 'Reputazione Media (58) • +6 pt Attributi',
    description:
      'Buon equilibrio tra credibilità in spogliatoio e conoscenze tattiche maturate sul parquet.',
    reputation: 58,
    bonusPoints: 6,
  },
  {
    id: 'youth_grinder',
    title: 'Allenatore "Gavetta" (Settore Giovanile)',
    subtitle: 'Reputazione Bassa (35) • +12 pt Attributi',
    description:
      'Nessun passato da pro: le stelle potrebbero metterti alla prova all’inizio, ma hai +12 punti extra sugli attributi tecnici.',
    reputation: 35,
    bonusPoints: 12,
  },
];

export interface PhilosophyDef {
  id: ManagerPhilosophy;
  title: string;
  tagline: string;
  description: string;
  tactics: Tactics;
  weights: Record<keyof ManagerAttributes, number>;
}

export const MANAGER_PHILOSOPHIES: PhilosophyDef[] = [
  {
    id: 'balkan_sergeant',
    title: 'Scuola Balcanica (Il Sergente)',
    tagline: 'Difesa aggressiva, disciplina ferrea, ritmi controllati',
    description:
      'Massima attenzione alla metà campo difensiva, esecuzione rigorosa dei giochi e pressione sulla palla.',
    tactics: { pace: 'Lento', offensiveFocus: 'Gioco interno', defense: 'Pressing' },
    weights: {
      offenseSpacing: 9,
      defenseOrg: 17,
      lockerRoom: 12,
      youthDev: 10,
      liveTactics: 15,
      scoutingMarket: 9,
    },
  },
  {
    id: 'pace_and_space',
    title: 'Pace & Space (Basket Moderno)',
    tagline: 'Ritmo alto, transizione rapida, alto volume da 3 punti',
    description:
      'Spaziature aperte, tiri rapidi nei primi secondi dell’azione e grande libertà per tiratori e guardie.',
    tactics: { pace: 'Run & Gun', offensiveFocus: 'Tiro da 3', defense: 'Uomo' },
    weights: {
      offenseSpacing: 17,
      defenseOrg: 9,
      lockerRoom: 10,
      youthDev: 13,
      liveTactics: 14,
      scoutingMarket: 9,
    },
  },
  {
    id: 'pick_and_roll_master',
    title: 'Maestro del Pick & Roll',
    tagline: 'Gioco ragionato a metà campo sull’asse play-lungo',
    description:
      'Letture offensive pulite, blocchi continui e sfruttamento dei mismatch tra portatore di palla e lunghi.',
    tactics: { pace: 'Bilanciato', offensiveFocus: 'Pick & Roll', defense: 'Uomo' },
    weights: {
      offenseSpacing: 15,
      defenseOrg: 12,
      lockerRoom: 10,
      youthDev: 9,
      liveTactics: 15,
      scoutingMarket: 11,
    },
  },
  {
    id: 'player_motivator',
    title: 'Il Gestore / Motivatore',
    tagline: 'Tattica flessibile, focus su morale, chimica e stelle',
    description:
      'Gestione umana impeccabile dello spogliatoio, valorizzazione dei talenti e grande fiuto sul mercato.',
    tactics: { pace: 'Bilanciato', offensiveFocus: 'Tiro da 3', defense: 'Zona 2-3' },
    weights: {
      offenseSpacing: 10,
      defenseOrg: 10,
      lockerRoom: 17,
      youthDev: 14,
      liveTactics: 10,
      scoutingMarket: 11,
    },
  },
];

export const DEFAULT_AVATAR: ManagerAvatarConfig = {
  skinTone: '#e8be9e',
  hairStyle: 'classic',
  hairColor: '#94a3b8',
  beardStyle: 'none',
  glasses: true,
  outfit: 'suit',
  coachPresetId: 'veteran_maestro',
};

export interface CoachFacePreset {
  id: string;
  label: string;
  subtitle: string;
  imagePath: string;
  thumbPath: string;
  avatar: ManagerAvatarConfig;
}

export const COACH_FACE_PRESETS: CoachFacePreset[] = [
  {
    id: 'veteran_maestro',
    label: 'Il Maestro Esperto',
    subtitle: 'Brizzolato • Occhiali • Completo',
    imagePath: '/images/coaches/coach-1.png',
    thumbPath: '/images/coaches/coach-1-thumb.jpg',
    avatar: {
      skinTone: '#e8be9e',
      hairStyle: 'classic',
      hairColor: '#94a3b8',
      beardStyle: 'none',
      glasses: true,
      outfit: 'suit',
      coachPresetId: 'veteran_maestro',
    },
  },
  {
    id: 'modern_tactician',
    label: 'Il Tattico Moderno',
    subtitle: 'Barba corta • Occhiali • Polo',
    imagePath: '/images/coaches/coach-2.png',
    thumbPath: '/images/coaches/coach-2-thumb.jpg',
    avatar: {
      skinTone: '#f5d0b5',
      hairStyle: 'short',
      hairColor: '#1c1917',
      beardStyle: 'stubble',
      glasses: true,
      outfit: 'polo',
      coachPresetId: 'modern_tactician',
    },
  },
  {
    id: 'balkan_sergeant',
    label: 'Il Sergente',
    subtitle: 'Stempiato • Barba • Tuta',
    imagePath: '/images/coaches/coach-3.png',
    thumbPath: '/images/coaches/coach-3-thumb.jpg',
    avatar: {
      skinTone: '#e8be9e',
      hairStyle: 'receding',
      hairColor: '#78350f',
      beardStyle: 'full',
      glasses: false,
      outfit: 'blazer',
      coachPresetId: 'balkan_sergeant',
    },
  },
  {
    id: 'young_prodigy',
    label: 'Il Giovane Emergente',
    subtitle: 'Capelli mossi • Blazer casual',
    imagePath: '/images/coaches/coach-4.png',
    thumbPath: '/images/coaches/coach-4-thumb.jpg',
    avatar: {
      skinTone: '#f5d0b5',
      hairStyle: 'curly',
      hairColor: '#2c1e16',
      beardStyle: 'stubble',
      glasses: false,
      outfit: 'blazer',
      coachPresetId: 'young_prodigy',
    },
  },
  {
    id: 'iron_leader',
    label: 'Il Carismatico',
    subtitle: 'Calvo • Barba folta • Completo',
    imagePath: '/images/coaches/coach-5.png',
    thumbPath: '/images/coaches/coach-5-thumb.jpg',
    avatar: {
      skinTone: '#d2996c',
      hairStyle: 'bald',
      hairColor: '#1c1917',
      beardStyle: 'full',
      glasses: false,
      outfit: 'suit',
      coachPresetId: 'iron_leader',
    },
  },
  {
    id: 'us_mentor',
    label: 'L’Ex Stella USA',
    subtitle: 'Stile USA • Pizzetto • Giacca',
    imagePath: '/images/coaches/coach-6.png',
    thumbPath: '/images/coaches/coach-6-thumb.jpg',
    avatar: {
      skinTone: '#6e4228',
      hairStyle: 'short',
      hairColor: '#1c1917',
      beardStyle: 'mustache',
      glasses: false,
      outfit: 'polo',
      coachPresetId: 'us_mentor',
    },
  },
];

export function getCoachPreset(presetId?: string): CoachFacePreset {
  return COACH_FACE_PRESETS.find((p) => p.id === presetId) ?? COACH_FACE_PRESETS[0];
}

export function getTotalAttributePool(
  background: ManagerBackground,
  earnedBonusPoints = 0
): number {
  const def = MANAGER_BACKGROUNDS.find((b) => b.id === background);
  return 60 + (def?.bonusPoints ?? 0) + Math.max(0, earnedBonusPoints);
}

/** Sposta un attributo dell'allenatore; lo lascia invariato fuori da 1-20 o senza punti disponibili. */
export function adjustManagerAttribute(
  attributes: ManagerAttributes,
  key: keyof ManagerAttributes,
  delta: number,
  remainingPoints: number
): ManagerAttributes {
  const next = attributes[key] + delta;
  if (next < 1 || next > 20 || (delta > 0 && remainingPoints <= 0)) return attributes;
  return { ...attributes, [key]: next };
}

export function getAutoAllocatedAttributes(
  philosophy: ManagerPhilosophy,
  totalPool: number
): ManagerAttributes {
  const def =
    MANAGER_PHILOSOPHIES.find((p) => p.id === philosophy) ?? MANAGER_PHILOSOPHIES[0];
  const keys = Object.keys(def.weights) as (keyof ManagerAttributes)[];
  const sumWeights = keys.reduce((s, k) => s + def.weights[k], 0);

  const result: ManagerAttributes = {
    offenseSpacing: 10,
    defenseOrg: 10,
    lockerRoom: 10,
    youthDev: 10,
    liveTactics: 10,
    scoutingMarket: 10,
  };

  let currentSum = 0;
  for (const k of keys) {
    const val = Math.max(1, Math.min(20, Math.round((def.weights[k] / sumWeights) * totalPool)));
    result[k] = val;
    currentSum += val;
  }

  const ordered = [...keys].sort((a, b) => def.weights[b] - def.weights[a]);
  let guard = 0;
  while (currentSum !== totalPool && guard < 100) {
    guard += 1;
    for (const k of ordered) {
      if (currentSum === totalPool) break;
      if (currentSum < totalPool && result[k] < 20) {
        result[k] += 1;
        currentSum += 1;
      } else if (currentSum > totalPool && result[k] > 1) {
        result[k] -= 1;
        currentSum -= 1;
      }
    }
  }

  return result;
}

export function getTeamBoardObjective(prestige: number): BoardObjective {
  if (prestige >= 82) return 'Vincere lo Scudetto';
  if (prestige >= 74) return 'Semifinale Playoff';
  if (prestige >= 66) return 'Qualificazione Playoff';
  return 'Salvezza tranquilla';
}

export function createDefaultManagerProfile(managerName: string): ManagerProfile {
  const parts = managerName.trim().split(/\s+/);
  const firstName = parts[0] || 'Coach';
  const lastName = parts.slice(1).join(' ') || 'Rossi';
  return {
    firstName,
    lastName,
    age: 42,
    nationality: 'ITA',
    avatar: { ...DEFAULT_AVATAR },
    background: 'serie_a_pro',
    philosophy: 'pick_and_roll_master',
    reputation: 58,
    attributes: getAutoAllocatedAttributes('pick_and_roll_master', 66),
    allowFiring: true,
    level: 1,
    xp: 0,
    skillPoints: 0,
    earnedSkillPointsTotal: 0,
    treePointsAvailable: 0,
    treePointsSpent: 0,
    unlockedNodes: {},
    careerWins: 0,
    careerLosses: 0,
    trophiesWon: 0,
    personalPlaybook: [],
  };
}

export function awardManagerExperience(params: {
  profile: ManagerProfile;
  xpGain: number;
  wonGame?: boolean;
  lostGame?: boolean;
  wonTrophy?: boolean;
}): { profile: ManagerProfile; pointsEarned: number; levelsGained: number } {
  let currentLevel = Math.max(1, Math.min(MAX_COACH_LEVEL, params.profile.level ?? 1));
  let xpPool = (params.profile.xp ?? 0) + Math.max(0, Math.round(params.xpGain));
  let levelsGained = 0;
  let treePointsGained = params.wonTrophy ? 2 : 0;

  while (currentLevel < MAX_COACH_LEVEL) {
    const needed = getXpForNextLevel(currentLevel);
    if (needed <= 0 || xpPool < needed) break;
    xpPool -= needed;
    currentLevel += 1;
    levelsGained += 1;
    treePointsGained += 1;
    if (currentLevel % 10 === 0) {
      treePointsGained += 1; // Bonus traguardo decennale
    }
  }
  if (currentLevel >= MAX_COACH_LEVEL) {
    xpPool = 0;
  }

  const levelRepBonus = Math.floor(levelsGained / 5) + (levelsGained > 0 && currentLevel % 5 === 0 ? 1 : 0);
  const repDelta =
    (params.wonGame ? 1 : params.lostGame ? -0.5 : 0) +
    (params.wonTrophy ? 5 : 0) +
    levelRepBonus;

  return {
    pointsEarned: levelsGained,
    levelsGained,
    profile: {
      ...params.profile,
      level: currentLevel,
      xp: xpPool,
      skillPoints: (params.profile.skillPoints ?? 0) + levelsGained,
      earnedSkillPointsTotal:
        (params.profile.earnedSkillPointsTotal ?? 0) + levelsGained,
      treePointsAvailable:
        (params.profile.treePointsAvailable ?? 0) + treePointsGained,
      treePointsSpent: params.profile.treePointsSpent ?? 0,
      unlockedNodes: params.profile.unlockedNodes ?? {},
      careerWins: (params.profile.careerWins ?? 0) + (params.wonGame ? 1 : 0),
      careerLosses: (params.profile.careerLosses ?? 0) + (params.lostGame ? 1 : 0),
      trophiesWon: (params.profile.trophiesWon ?? 0) + (params.wonTrophy ? 1 : 0),
      reputation: Math.max(
        10,
        Math.min(100, Math.round((params.profile.reputation ?? 58) + repDelta))
      ),
    },
  };
}

export function getBoardObjectiveTargetRank(objective: BoardObjective): number {
  if (objective === 'Vincere lo Scudetto') return 2;
  if (objective === 'Semifinale Playoff') return 4;
  if (objective === 'Qualificazione Playoff') return 8;
  return 14;
}

export function isBoardObjectiveMet(
  objective: BoardObjective,
  rank: number,
  wonTitle = false
): boolean {
  if (objective === 'Vincere lo Scudetto' && wonTitle) return true;
  if (rank <= 0) return false;
  return rank <= getBoardObjectiveTargetRank(objective);
}

/**
 * Calcola il prestigio massimo dei club accessibili all'allenatore in base a
 * livello, reputazione e trofei vinti.
 */
export function getMaxClubPrestigeForCoach(profile?: ManagerProfile): number {
  const level = Math.max(1, profile?.level ?? 1);
  const reputation = Math.max(10, Math.min(100, profile?.reputation ?? 58));
  const trophies = Math.max(0, profile?.trophiesWon ?? 0);
  const levelBonus = Math.min(26, Math.floor((level - 1) / 6));
  const trophyBonus = Math.min(8, trophies * 2);
  return Math.max(
    48,
    Math.min(100, Math.round(52 + (reputation - 50) * 0.45 + levelBonus + trophyBonus))
  );
}

const EURO_TOP_LEAGUES: LeagueId[] = [
  'ITA_LBA',
  'ESP_ACB',
  'TUR_BSL',
  'FRA_LNB',
  'GRE_GBL',
  'GER_BBL',
  'ADR_ABA',
  'ISR_WL',
];

/**
 * Seleziona offerte di panchina di fine stagione (promozione di categoria in Italia
 * e/o salto cross-lega europeo) coerenti con livello, reputazione e fiducia.
 */
export function selectCrossLeagueJobSuitors(params: {
  teams: Team[];
  userTeamId: string;
  currentLeagueId: LeagueId;
  boardConfidence: number;
  profile?: ManagerProfile;
}): Team[] {
  const { teams, userTeamId, currentLeagueId, boardConfidence, profile } = params;
  const coachLevel = profile?.level ?? 1;
  const minConf = coachLevel >= 25 ? 72 : 78;
  if (boardConfidence < minConf) return [];

  const maxPrestige = getMaxClubPrestigeForCoach(profile);
  const candidates = teams.filter((t) => t.id !== userTeamId);
  const result: Team[] = [];
  const picked = new Set<string>();

  const nextItalianTier: Partial<Record<LeagueId, LeagueId[]>> = {
    ITA_B2_A: ['ITA_B', 'ITA_B2'],
    ITA_B2_B: ['ITA_B', 'ITA_B2'],
    ITA_B2_C: ['ITA_B', 'ITA_B2'],
    ITA_B2_D: ['ITA_B', 'ITA_B2'],
    ITA_B2_E: ['ITA_B', 'ITA_B2'],
    ITA_B2_F: ['ITA_B', 'ITA_B2'],
    ITA_B: ['ITA_A2'],
    ITA_B2: ['ITA_A2'],
    ITA_A2: ['ITA_LBA'],
  };

  const domesticTargets = nextItalianTier[currentLeagueId] ?? [];
  if (domesticTargets.length > 0) {
    const domesticPool = candidates
      .filter(
        (t) =>
          domesticTargets.includes(t.leagueId ?? 'ITA_LBA') &&
          t.prestige <= maxPrestige + 5
      )
      .sort((a, b) => b.prestige - a.prestige);
    const pool =
      domesticPool.length > 0
        ? domesticPool
        : candidates
            .filter((t) => domesticTargets.includes(t.leagueId ?? 'ITA_LBA'))
            .sort((a, b) => a.prestige - b.prestige);
    if (pool.length > 0) {
      const topSlice = pool.slice(0, Math.min(4, pool.length));
      const pick = topSlice[Math.floor(Math.random() * topSlice.length)];
      picked.add(pick.id);
      result.push(pick);
    }
  }

  // Offerte cross-lega europee se il prestigio/livello dell'allenatore lo consente
  if (maxPrestige >= 68 && (boardConfidence >= 80 || coachLevel >= 20)) {
    const euroPool = candidates
      .filter(
        (t) =>
          !picked.has(t.id) &&
          EURO_TOP_LEAGUES.includes(t.leagueId ?? 'ITA_LBA') &&
          (t.leagueId ?? 'ITA_LBA') !== currentLeagueId &&
          t.prestige <= maxPrestige + 3 &&
          t.prestige >= Math.max(58, maxPrestige - 18)
      )
      .sort((a, b) => b.prestige - a.prestige);

    if (euroPool.length > 0) {
      const topSlice = euroPool.slice(0, Math.min(5, euroPool.length));
      const pick = topSlice[Math.floor(Math.random() * topSlice.length)];
      result.push(pick);
    }
  }

  return result;
}

export function updateBoardConfidence(params: {
  currentConfidence: number;
  objective: BoardObjective;
  standings: StandingRow[];
  userTeamId: string;
  userWonLastGame: boolean;
  wageBill: number;
  budget: number;
  allowFiring?: boolean;
}): number {
  const rank = params.standings.findIndex((s) => s.teamId === params.userTeamId) + 1;
  const targetMaxRank = getBoardObjectiveTargetRank(params.objective);

  let delta = params.userWonLastGame ? 2 : -2;
  if (rank > 0) {
    if (rank <= targetMaxRank) delta += 1;
    else if (rank > targetMaxRank + 3) delta -= 2;
  }
  if (params.wageBill > params.budget * 1.05) {
    delta -= 1;
  }

  const floor = params.allowFiring === false ? 35 : 5;
  return Math.max(floor, Math.min(100, Math.round(params.currentConfidence + delta)));
}

export type JobApplicationFitLabel =
  | 'Alta'
  | 'Media'
  | 'Bassa'
  | 'Improbabile'
  | 'Fuori portata'
  | 'In attesa';

export interface CoachJobApplicationEvaluation {
  chancePct: number;
  fitLabel: JobApplicationFitLabel;
  onCooldown: boolean;
  cooldownUntil?: string;
  coachMaxPrestige: number;
  effectiveClubPrestige: number;
  targetObjective: BoardObjective;
  reasons: string[];
}

/**
 * Valuta in modo realistico le probabilità che un club accetti la candidatura
 * dell'allenatore, confrontando reputazione/livello/trofei del coach con
 * prestigio, coppe europee e situazione in classifica del club target.
 */
export function evaluateCoachJobApplication(params: {
  targetTeam: Team;
  profile?: ManagerProfile;
  currentTeam?: Team;
  boardConfidence?: number;
  isUnemployed?: boolean;
  phase: SeasonPhase;
  targetRank: number;
  targetTotalInLeague: number;
  targetGamesPlayed: number;
  currentDate?: string;
  cooldownUntil?: string;
}): CoachJobApplicationEvaluation {
  const {
    targetTeam,
    profile,
    currentTeam,
    boardConfidence,
    isUnemployed = false,
    phase,
    targetRank,
    targetTotalInLeague,
    targetGamesPlayed,
    currentDate,
    cooldownUntil,
  } = params;

  const targetObjective = getTeamBoardObjective(targetTeam.prestige);
  const coachMaxPrestige = getMaxClubPrestigeForCoach(profile);
  const cupBonus = targetTeam.euroCup === 'EL' ? 8 : targetTeam.euroCup === 'EC' ? 4 : 0;
  const effectiveClubPrestige = targetTeam.prestige + cupBonus;
  const prestigeGap = effectiveClubPrestige - coachMaxPrestige;

  if (cooldownUntil && currentDate && currentDate < cooldownUntil) {
    return {
      chancePct: 0,
      fitLabel: 'In attesa',
      onCooldown: true,
      cooldownUntil,
      coachMaxPrestige,
      effectiveClubPrestige,
      targetObjective,
      reasons: [
        `La dirigenza ha già respinto una tua candidatura recente: potrai riprovare dal ${cooldownUntil.split('-').reverse().join('/')}.`,
      ],
    };
  }

  const reasons: string[] = [];

  if (prestigeGap > 14) {
    reasons.push(
      targetTeam.euroCup === 'EL'
        ? 'Club di EuroLega: richiede reputazione e curriculum di alto livello europeo.'
        : 'Il club richiede un allenatore di fascia ed esperienza superiori per questa categoria.'
    );
    reasons.push(
      `Fascia prestigio stimata: tuo livello fino a ~${coachMaxPrestige}, club richiesto ~${effectiveClubPrestige}.`
    );
    return {
      chancePct: 0,
      fitLabel: 'Fuori portata',
      onCooldown: false,
      coachMaxPrestige,
      effectiveClubPrestige,
      targetObjective,
      reasons,
    };
  }

  if (prestigeGap <= -8) {
    reasons.push('Profilo superiore alla categoria: candidatura molto autorevole.');
  } else if (prestigeGap <= 2) {
    reasons.push('Reputazione e livello pienamente in linea con le ambizioni del club.');
  } else {
    reasons.push('Salto di categoria impegnativo rispetto alla tua reputazione attuale.');
  }

  const targetRankGoal = getBoardObjectiveTargetRank(targetObjective);
  let benchBonus = 0;
  if (phase === 'offseason') {
    benchBonus = 12;
    reasons.push('Offseason: la dirigenza sta valutando volentieri nuovi progetti tecnici.');
  } else if (targetGamesPlayed < 4) {
    benchBonus = -6;
    reasons.push('Stagione appena iniziata: il club è cauto nel cambiare subito guida.');
  } else if (targetRank >= targetRankGoal + 4 || targetRank >= targetTotalInLeague - 2) {
    benchBonus = 18;
    reasons.push('Panchina sotto forte pressione: la società è molto aperta a un cambio.');
  } else if (targetRank > targetRankGoal) {
    benchBonus = 6;
    reasons.push('Rendimento sotto gli obiettivi stagionali: possibile apertura della società.');
  } else if (targetRank <= 2) {
    benchBonus = -30;
    reasons.push('Club ai vertici della classifica: panchina molto solida e difficile da liberare.');
  } else {
    benchBonus = -18;
    reasons.push('La squadra è in linea con gli obiettivi societari.');
  }

  let coachStatusBonus = 0;
  if (isUnemployed) {
    coachStatusBonus += 6;
    reasons.push('Coach svincolato: subito disponibile senza vincoli contrattuali.');
  } else if ((boardConfidence ?? 70) >= 82) {
    coachStatusBonus += 6;
    reasons.push('Ottima reputazione stagionale con la tua attuale dirigenza.');
  } else if ((boardConfidence ?? 70) < 45) {
    coachStatusBonus -= 8;
    reasons.push('Momento complicato nel tuo club attuale: frena il tuo appeal sul mercato.');
  }

  if (
    !isUnemployed &&
    currentTeam &&
    (currentTeam.leagueId ?? 'ITA_LBA') === (targetTeam.leagueId ?? 'ITA_LBA') &&
    targetRank > 0 &&
    targetRank <= targetRankGoal
  ) {
    coachStatusBonus -= 5;
    reasons.push('Rivale diretto nella stessa lega con classifica positiva.');
  }

  const raw = Math.round(54 - prestigeGap * 3.8 + benchBonus + coachStatusBonus);
  const chancePct = Math.max(0, Math.min(95, raw));
  const fitLabel: JobApplicationFitLabel =
    chancePct >= 65
      ? 'Alta'
      : chancePct >= 35
      ? 'Media'
      : chancePct >= 10
      ? 'Bassa'
      : 'Improbabile';

  return {
    chancePct,
    fitLabel,
    onCooldown: false,
    coachMaxPrestige,
    effectiveClubPrestige,
    targetObjective,
    reasons,
  };
}
