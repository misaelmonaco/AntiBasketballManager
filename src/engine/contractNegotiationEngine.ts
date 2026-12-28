import { getLeagueConfig } from '../data/teams';
import {
  ContractOptionType,
  ContractRole,
  Player,
  PlayerPersonality,
  PlayerShortTermGoal,
  Team,
} from '../types';

export interface PersonalityMeta {
  label: PlayerPersonality;
  tagline: string;
  salaryMod: number; // es. +0.12 = chiede +12%
  loyaltyDiscount: number; // sconto in caso di rinnovo
  demandsHighRole: boolean;
  maxRounds: number;
  badgeClass: string;
}

export const PERSONALITY_PROFILES: Record<PlayerPersonality, PersonalityMeta> = {
  Leader: {
    label: 'Leader',
    tagline: 'Carismatico, cerca progetti vincenti e responsabilità nei momenti chiave',
    salaryMod: 0.03,
    loyaltyDiscount: 0.04,
    demandsHighRole: true,
    maxRounds: 3,
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  },
  Professionista: {
    label: 'Professionista',
    tagline: 'Affidabile, negozia in modo equo e valuta con pragmatismo ruolo e contratto',
    salaryMod: 0,
    loyaltyDiscount: 0.04,
    demandsHighRole: false,
    maxRounds: 4,
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  },
  Egocentrico: {
    label: 'Egocentrico',
    tagline: 'Vuole essere al centro dell’attacco; poca pazienza se gli offrono la panchina',
    salaryMod: 0.08,
    loyaltyDiscount: 0,
    demandsHighRole: true,
    maxRounds: 2,
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  },
  'Giovane ambizioso': {
    label: 'Giovane ambizioso',
    tagline: 'Affamato di minuti, crescita tecnica e palcoscenici superiori',
    salaryMod: -0.03,
    loyaltyDiscount: 0.02,
    demandsHighRole: false,
    maxRounds: 3,
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
  Mercenario: {
    label: 'Mercenario',
    tagline: 'Mette l’offerta economica e i bonus davanti al blasone del club',
    salaryMod: 0.14,
    loyaltyDiscount: -0.02,
    demandsHighRole: false,
    maxRounds: 3,
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
  },
  'Fedele alla maglia': {
    label: 'Fedele alla maglia',
    tagline: 'Legato all’ambiente e ai tifosi; predilige rinnovi e accordi biennali',
    salaryMod: -0.04,
    loyaltyDiscount: 0.09,
    demandsHighRole: false,
    maxRounds: 4,
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35',
  },
  'Uomo spogliatoio': {
    label: 'Uomo spogliatoio',
    tagline: 'Collante prezioso per la chimica di squadra, accetta ruoli funzionali',
    salaryMod: -0.05,
    loyaltyDiscount: 0.06,
    demandsHighRole: false,
    maxRounds: 4,
    badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/35',
  },
};

export interface ShortTermGoalMeta {
  id: PlayerShortTermGoal;
  label: string;
  description: string;
  preferredYears: 1 | 2 | 3 | null;
}

export const SHORT_TERM_GOALS: Record<PlayerShortTermGoal, ShortTermGoalMeta> = {
  vincere_titolo: {
    id: 'vincere_titolo',
    label: 'Puntare a Titoli & Playoff',
    description: 'Cerca un club competitivo ai vertici della classifica e con ambizioni da trofeo.',
    preferredYears: null,
  },
  salto_categoria: {
    id: 'salto_categoria',
    label: 'Vetrina & Salto di Categoria',
    description: 'Ambisce alla Serie A LBA o alle coppe; nelle serie minori preferisce contratti annuali.',
    preferredYears: 1,
  },
  ruolo_centrale: {
    id: 'ruolo_centrale',
    label: 'Essere Protagonista in Quintetto',
    description: 'Pretende responsabilità offensive e un ruolo da Titolare fisso o Stella.',
    preferredYears: null,
  },
  massimizzare_ingaggio: {
    id: 'massimizzare_ingaggio',
    label: 'Massimizzare il Contratto',
    description: 'Priorità assoluta a stipendio annuo e bonus alla firma, a prescindere dalla classifica.',
    preferredYears: 2,
  },
  minutaggio_crescita: {
    id: 'minutaggio_crescita',
    label: 'Crescere con Minuti Garantiti',
    description: 'Cerca spazio reale sul parquet e uno staff capace di valorizzare i giovani.',
    preferredYears: 2,
  },
  stabilita_familiare: {
    id: 'stabilita_familiare',
    label: 'Stabilità & Progetto Biennale',
    description: 'Desidera continuità contrattuale (2 anni) e serenità ambientale.',
    preferredYears: 2,
  },
};

const ROLE_RANK: Record<ContractRole, number> = {
  'Giocatore di rotazione': 0,
  'Sesto uomo': 1,
  'Titolare fisso': 2,
  'Stella della squadra': 3,
};

export function resolvePlayerShortTermGoal(player: Player): PlayerShortTermGoal {
  if (player.shortTermGoal && SHORT_TERM_GOALS[player.shortTermGoal]) {
    return player.shortTermGoal;
  }
  if (player.personality === 'Mercenario') return 'massimizzare_ingaggio';
  if (player.age <= 22 || player.personality === 'Giovane ambizioso') {
    return 'minutaggio_crescita';
  }
  if (player.personality === 'Egocentrico') return 'ruolo_centrale';
  if (player.age >= 31 || player.personality === 'Fedele alla maglia') {
    return 'stabilita_familiare';
  }
  return player.overall >= 76 ? 'vincere_titolo' : 'salto_categoria';
}

export function computeClubProjectAppeal(params: {
  player: Player;
  team: Team;
  clubRank?: number;
  totalTeams?: number;
  coachReputation?: number;
  coachYouthDev?: number;
  isRenewal?: boolean;
}): { score: number; label: string; summary: string } {
  const {
    player,
    team,
    clubRank = 6,
    totalTeams = 16,
    coachReputation = 60,
    coachYouthDev = 10,
    isRenewal = false,
  } = params;

  const goal = resolvePlayerShortTermGoal(player);
  const leagueCfg = getLeagueConfig(team.leagueId ?? 'ITA_LBA');
  const tierBonus =
    leagueCfg.id === 'ITA_LBA' ? 16 : leagueCfg.id === 'ITA_A2' ? 6 : -4;
  const rankRatio = 1 - (clubRank - 1) / Math.max(1, totalTeams - 1); // 1.0 top .. 0.0 bottom

  let score =
    45 +
    (team.prestige - 65) * 0.85 +
    tierBonus +
    (rankRatio - 0.5) * 18 +
    (coachReputation - 55) * 0.22;

  if (isRenewal && player.morale >= 72) score += 8;
  if (isRenewal && player.morale < 50) score -= 12;

  let summary = `Progetto ${team.shortName} (${leagueCfg.shortName}, Prestigio ${team.prestige})`;

  if (goal === 'vincere_titolo') {
    if (rankRatio >= 0.72 || team.prestige >= 80) {
      score += 12;
      summary = `${team.shortName} è vista come una seria pretendente ai vertici: ideale per chi vuole vincere subito.`;
    } else if (rankRatio < 0.35 && team.prestige < 70) {
      score -= 14;
      summary = `${player.lastName} teme che ${team.shortName} non possa competere per un titolo nel breve periodo.`;
    }
  } else if (goal === 'salto_categoria') {
    if (leagueCfg.id === 'ITA_LBA') {
      score += 14;
      summary = `Giocare in Serie A LBA con ${team.shortName} soddisfa in pieno la sua ambizione di categoria.`;
    } else if (player.overall >= leagueCfg.avgOverall + 6) {
      score -= 12;
      summary = `${player.lastName} punta a una categoria superiore rispetto a ${leagueCfg.shortName}.`;
    }
  } else if (goal === 'minutaggio_crescita') {
    if (coachYouthDev >= 14 || (team.facilities?.youthLevel ?? 1) >= 3) {
      score += 12;
      summary = `Lo staff tecnico è molto apprezzato per la crescita dei giovani talenti.`;
    }
  } else if (goal === 'stabilita_familiare' && isRenewal) {
    score += 10;
    summary = `Restare a ${team.city} garantisce la continuità ambientale che il giocatore cerca.`;
  } else if (goal === 'massimizzare_ingaggio') {
    summary = `Il giocatore valuta soprattutto le cifre economiche più che il blasone del club.`;
  }

  const clamped = Math.max(15, Math.min(98, Math.round(score)));
  const label =
    clamped >= 80
      ? "Progetto d'Élite"
      : clamped >= 64
      ? 'Progetto Convincente'
      : clamped >= 48
      ? 'Progetto Neutro'
      : 'Scettico sul Progetto';

  return { score: clamped, label, summary };
}

export interface DynamicContractEvaluation {
  accepted: boolean;
  status: 'accepted' | 'counter_offer' | 'walkaway';
  message: string;
  minAcceptableSalary: number;
  preferredYears: 1 | 2 | 3;
  minRole: ContractRole;
  patienceRemaining: number;
  projectAppeal: number;
  projectLabel: string;
  projectSummary: string;
  counterOffer?: {
    salary: number;
    years: 1 | 2 | 3;
    role: ContractRole;
    signingBonus: number;
  };
}

export function evaluateDynamicContractProposal(params: {
  player: Player;
  team: Team;
  offeredSalary: number;
  contractYears: 1 | 2 | 3;
  promisedRole: ContractRole;
  signingBonus?: number;
  roundNumber?: number;
  isRenewal?: boolean;
  clubRank?: number;
  totalTeams?: number;
  coachReputation?: number;
  coachYouthDev?: number;
  sixMonthExitClause?: boolean;
  contractOption?: ContractOptionType;
  promotionBonus?: number;
  titleBonus?: number;
  isMidSeasonExtension?: boolean;
}): DynamicContractEvaluation {
  const {
    player,
    team,
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus = 0,
    roundNumber = 1,
    isRenewal = false,
    clubRank,
    totalTeams,
    coachReputation,
    coachYouthDev,
    sixMonthExitClause = false,
    contractOption = 'none',
    promotionBonus = 0,
    titleBonus = 0,
    isMidSeasonExtension = false,
  } = params;

  const pMeta =
    PERSONALITY_PROFILES[player.personality] ?? PERSONALITY_PROFILES.Professionista;
  const goal = resolvePlayerShortTermGoal(player);
  const goalMeta = SHORT_TERM_GOALS[goal];

  const project = computeClubProjectAppeal({
    player,
    team,
    clubRank,
    totalTeams,
    coachReputation,
    coachYouthDev,
    isRenewal,
  });

  // 1. Ruolo minimo preteso in base a OVR rispetto alla rosa, personalità e obiettivo
  const rosterAvgOvr =
    team.roster.length > 0
      ? team.roster.reduce((s, x) => s + x.overall, 0) / team.roster.length
      : 70;
  let minRole: ContractRole = 'Giocatore di rotazione';
  if (player.overall >= Math.max(79, rosterAvgOvr + 5)) {
    minRole =
      goal === 'ruolo_centrale' || pMeta.demandsHighRole
        ? 'Stella della squadra'
        : 'Titolare fisso';
  } else if (
    player.overall >= Math.max(74, rosterAvgOvr + 1) ||
    goal === 'ruolo_centrale' ||
    (pMeta.demandsHighRole && player.overall >= rosterAvgOvr - 1)
  ) {
    minRole = 'Titolare fisso';
  } else if (player.overall >= rosterAvgOvr - 3 || goal === 'minutaggio_crescita') {
    minRole = 'Sesto uomo';
  }

  // 2. Durata preferita
  const preferredYears: 1 | 2 | 3 =
    goalMeta.preferredYears ??
    (player.age >= 30 || isRenewal ? 2 : player.age <= 24 ? 3 : 1);

  // 3. Richiesta salariale dinamica
  let roleSalaryFactor = 1.0;
  if (promisedRole === 'Stella della squadra') roleSalaryFactor = 0.9;
  else if (promisedRole === 'Titolare fisso') roleSalaryFactor = 0.95;
  else if (promisedRole === 'Sesto uomo') roleSalaryFactor = 1.02;
  else roleSalaryFactor = 1.13;

  const projectSalaryMod =
    goal === 'massimizzare_ingaggio'
      ? 0.04
      : -(project.score - 60) * 0.0032; // Progetto élite = fino a -12% sconto; progetto debole = chiede premio!

  const durationMod =
    goal === 'stabilita_familiare'
      ? contractYears === 3
        ? -0.1
        : contractYears === 2
        ? -0.06
        : 0.09
      : goal === 'salto_categoria' && (team.leagueId ?? 'ITA_LBA') !== 'ITA_LBA'
      ? contractYears === 3
        ? sixMonthExitClause
          ? 0.03
          : 0.16
        : contractYears === 2
        ? sixMonthExitClause
          ? 0
          : 0.1
        : -0.03
      : contractYears === 3 && player.age >= 28
      ? -0.06
      : contractYears === 2 && player.age >= 29
      ? -0.04
      : 0;

  const exitClauseMod = sixMonthExitClause
    ? goal === 'salto_categoria'
      ? -0.1
      : -0.06
    : 0;

  const optionMod =
    contractYears >= 2
      ? contractOption === 'player_option'
        ? player.personality === 'Giovane ambizioso' ||
          player.personality === 'Mercenario'
          ? -0.07
          : -0.05
        : contractOption === 'team_option'
        ? 0.04
        : 0
      : 0;

  const loyaltyMod =
    isRenewal && player.morale >= 70
      ? -pMeta.loyaltyDiscount - (isMidSeasonExtension ? 0.02 : 0)
      : 0;

  const baseAnchor = isRenewal ? player.salary * 1.04 : player.salary * 0.96;
  const stepUnit = player.salary < 25000 ? 1000 : 5000;
  const minFloor = player.salary < 25000 ? 2000 : 40000;

  const rawRequired =
    baseAnchor *
    roleSalaryFactor *
    (1 +
      pMeta.salaryMod +
      projectSalaryMod +
      durationMod +
      exitClauseMod +
      optionMod +
      loyaltyMod);

  const minAcceptableSalary = Math.max(
    minFloor,
    Math.round(rawRequired / stepUnit) * stepUnit
  );

  // Bonus alla firma + incentivi promozione/titolo pesano nella valutazione economica del giocatore
  const promoWeight =
    goal === 'salto_categoria' || player.personality === 'Mercenario' ? 0.45 : 0.35;
  const titleWeight =
    goal === 'vincere_titolo' || player.personality === 'Leader' ? 0.45 : 0.32;
  const effectiveOfferValue =
    offeredSalary +
    Math.round(signingBonus * 0.75) +
    Math.round(Math.max(0, promotionBonus) * promoWeight) +
    Math.round(Math.max(0, titleBonus) * titleWeight);

  const roleTooLow = ROLE_RANK[promisedRole] < ROLE_RANK[minRole];
  const offerRatio = effectiveOfferValue / Math.max(1, minAcceptableSalary);

  const maxRounds = pMeta.maxRounds;
  const basePatience = Math.round(((maxRounds - roundNumber + 1) / maxRounds) * 100);

  // Offerta offensiva o esaurimento pazienza
  if (offerRatio < 0.68 || (roundNumber > maxRounds && (roleTooLow || offerRatio < 1))) {
    return {
      accepted: false,
      status: 'walkaway',
      message:
        offerRatio < 0.68
          ? `L'agente di ${player.lastName} interrompe subito i contatti: "Offerta troppo distante dal valore del giocatore (${player.personality})."`
          : `La pazienza dell'agente di ${player.lastName} è esaurita dopo ${roundNumber} rilanci senza intesa. Trattativa sfumata.`,
      minAcceptableSalary,
      preferredYears,
      minRole,
      patienceRemaining: 0,
      projectAppeal: project.score,
      projectLabel: project.label,
      projectSummary: project.summary,
    };
  }

  // Ruolo insufficiente -> controproposta con ruolo adeguato
  if (roleTooLow) {
    const nextPatience = Math.max(15, basePatience - 25);
    const counterSalary = Math.max(offeredSalary, minAcceptableSalary);
    return {
      accepted: false,
      status: roundNumber >= maxRounds ? 'walkaway' : 'counter_offer',
      message:
        roundNumber >= maxRounds
          ? `${player.lastName} rifiuta definitivamente: senza garanzie tecniche da "${minRole}" non firma.`
          : `L'agente di ${player.lastName} frena sul ruolo ("${goalMeta.label}"): "Il ragazzo vuole almeno il ruolo di ${minRole} e €${minAcceptableSalary.toLocaleString('it-IT')}/anno."`,
      minAcceptableSalary,
      preferredYears,
      minRole,
      patienceRemaining: roundNumber >= maxRounds ? 0 : nextPatience,
      projectAppeal: project.score,
      projectLabel: project.label,
      projectSummary: project.summary,
      counterOffer:
        roundNumber >= maxRounds
          ? undefined
          : {
              salary: counterSalary,
              years: preferredYears,
              role: minRole,
              signingBonus: signingBonus > 0 ? signingBonus : 0,
            },
    };
  }

  // Stipendio insufficiente -> controproposta economica
  if (effectiveOfferValue < minAcceptableSalary) {
    const gap = minAcceptableSalary - effectiveOfferValue;
    const suggestedBonus =
      gap <= 25000 && offeredSalary >= minAcceptableSalary * 0.9
        ? Math.ceil(gap / 5000) * 5000
        : signingBonus;
    const nextPatience = Math.max(15, basePatience - 20);
    return {
      accepted: false,
      status: roundNumber >= maxRounds ? 'walkaway' : 'counter_offer',
      message:
        roundNumber >= maxRounds
          ? `L'agente di ${player.lastName} chiude la cartella: "Non scendiamo sotto €${minAcceptableSalary.toLocaleString('it-IT')}."`
          : `L'agente di ${player.lastName} rilancia: "Apprezziamo il ruolo di ${promisedRole}, ma per chiudere chiediamo €${minAcceptableSalary.toLocaleString('it-IT')}/anno (${
              preferredYears === 3 ? 'triennale' : preferredYears === 2 ? 'biennale' : 'annuale'
            })."`,
      minAcceptableSalary,
      preferredYears,
      minRole,
      patienceRemaining: roundNumber >= maxRounds ? 0 : nextPatience,
      projectAppeal: project.score,
      projectLabel: project.label,
      projectSummary: project.summary,
      counterOffer:
        roundNumber >= maxRounds
          ? undefined
          : {
              salary: minAcceptableSalary,
              years: preferredYears,
              role: promisedRole,
              signingBonus: suggestedBonus,
            },
    };
  }

  // Accordo raggiunto!
  return {
    accepted: true,
    status: 'accepted',
    message: `${player.firstName} ${player.lastName} firma con entusiasmo (${promisedRole}, ${
      contractYears === 1 ? '1 anno' : `${contractYears} anni`
    } a €${offeredSalary.toLocaleString('it-IT')}${
      sixMonthExitClause ? ' • clausola uscita 6 mesi' : ''
    }${
      signingBonus > 0 ? ` + bonus firma €${signingBonus.toLocaleString('it-IT')}` : ''
    })!`,
    minAcceptableSalary,
    preferredYears,
    minRole,
    patienceRemaining: basePatience,
    projectAppeal: project.score,
    projectLabel: project.label,
    projectSummary: project.summary,
  };
}
