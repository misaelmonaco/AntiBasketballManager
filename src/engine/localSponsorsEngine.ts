import {
  BoardObjective,
  LeagueId,
  LocalSponsorDeal,
  StandingRow,
  Team,
} from '../types';
import { isPlayerLocalForLeague } from './ratings';

export const MAX_LOCAL_SPONSORS = 3;

const OBJECTIVE_LADDER: BoardObjective[] = [
  'Salvezza tranquilla',
  'Qualificazione Playoff',
  'Semifinale Playoff',
  'Vincere lo Scudetto',
];

const LOCAL_BUSINESS_TEMPLATES: {
  key: string;
  prefix: string;
  sector: string;
  tagline: string;
  conditionType: LocalSponsorDeal['conditionType'];
  upfrontWeight: number;
  bonusWeight: number;
}[] = [
  {
    key: 'consorzio_art',
    prefix: 'Consorzio Artigiani',
    sector: 'Manifattura & Imprese Locali',
    tagline: 'Rete di PMI del territorio pronta a sostenere la squadra con liquidità immediata.',
    conditionType: 'fixed_cash',
    upfrontWeight: 1.0,
    bonusWeight: 0,
  },
  {
    key: 'gruppo_edil',
    prefix: 'Gruppo Edile',
    sector: 'Costruzioni & Immobiliare',
    tagline: 'Imprenditore ambizioso: garantisce una base subito e un maxi-premio se centri i Playoff.',
    conditionType: 'playoff_bonus',
    upfrontWeight: 0.65,
    bonusWeight: 0.75,
  },
  {
    key: 'cantina_ter',
    prefix: 'Cantine & Agroalimentare',
    sector: 'Enogastronomia Locale',
    tagline: 'Sponsor storico del territorio: premia l’identità locale e la chimica di spogliatoio.',
    conditionType: 'local_identity',
    upfrontWeight: 0.78,
    bonusWeight: 0.45,
  },
  {
    key: 'tech_energy',
    prefix: 'Energia & Servizi',
    sector: 'Green Tech & Utility',
    tagline: 'Partner commerciale ad alta visibilità sul parquet e nei led a bordocampo.',
    conditionType: 'fixed_cash',
    upfrontWeight: 1.08,
    bonusWeight: 0,
  },
  {
    key: 'auto_motor',
    prefix: 'Concessionaria Motori',
    sector: 'Automotive & Mobilità',
    tagline: 'Co-sponsor da maglia: spinge forte sull’entusiasmo della piazza nei big match.',
    conditionType: 'playoff_bonus',
    upfrontWeight: 0.72,
    bonusWeight: 0.68,
  },
];

function getLeagueBaseLocalSponsorValue(leagueId: LeagueId): number {
  switch (leagueId) {
    case 'ITA_LBA':
    case 'ESP_ACB':
    case 'TUR_BSL':
      return 210_000;
    case 'FRA_LNB':
    case 'GER_BBL':
    case 'GRE_GBL':
    case 'ADR_ABA':
    case 'ISR_WL':
    case 'EUR_REST':
      return 165_000;
    case 'ITA_A2':
    case 'GRE_A2':
    case 'GER_PROA':
      return 95_000;
    case 'ITA_B':
    case 'ITA_B2':
      return 45_000;
    case 'ITA_B2_A':
    case 'ITA_B2_B':
    case 'ITA_B2_C':
    case 'ITA_B2_D':
    case 'ITA_B2_E':
    case 'ITA_B2_F':
    default:
      return 28_000;
  }
}

/**
 * Genera proposte annuali di Imprenditori Locali / Co-Sponsor modulate su
 * categoria, classifica, prestazioni, prestigio e livello Hospitality.
 */
export function generateLocalSponsorOffers(params: {
  team: Team;
  standings: StandingRow[];
  seasonYear: number;
}): LocalSponsorDeal[] {
  const { team, standings, seasonYear } = params;
  const leagueId = team.leagueId ?? 'ITA_LBA';
  const baseVal = getLeagueBaseLocalSponsorValue(leagueId);

  const rowIdx = standings.findIndex((s) => s.teamId === team.id);
  const totalTeams = Math.max(1, standings.length);
  const rank = rowIdx >= 0 ? rowIdx + 1 : Math.ceil(totalTeams / 2);
  const row = rowIdx >= 0 ? standings[rowIdx] : undefined;
  const winPct = row && row.played > 0 ? row.wins / row.played : 0.5;

  // Moltiplicatore prestazioni & classifica (0.75x in crisi .. 1.45x in corsa titolo/promozione)
  const rankFactor = 1 - (rank - 1) / Math.max(1, totalTeams - 1); // 1 top .. 0 bottom
  const perfMult = 0.78 + rankFactor * 0.36 + (winPct - 0.5) * 0.25;
  const hospitalityLvl = team.facilities?.hospitalityLevel ?? 1;
  const hospMult = 1 + (hospitalityLvl - 1) * 0.1;
  const prestigeMult = 0.88 + ((team.prestige ?? 65) - 55) * 0.006;
  const euroMult = team.euroCup === 'EL' ? 1.25 : team.euroCup === 'EC' ? 1.12 : 1;

  const totalMult = Math.max(0.7, Math.min(2.1, perfMult * hospMult * prestigeMult * euroMult));
  const stepUnit = baseVal < 50_000 ? 2_500 : 5_000;
  const roundVal = (n: number) => Math.max(5_000, Math.round(n / stepUnit) * stepUnit);

  const activeIds = new Set((team.localSponsors ?? []).map((s) => s.id));
  const cityLabel = team.city || team.shortName;

  return LOCAL_BUSINESS_TEMPLATES.map((tpl, idx) => {
    const id = `loc_sp_${seasonYear}_${tpl.key}`;
    // Piccola variazione deterministica per club/stagione
    const seedMod = 0.92 + (((team.name.length * 7 + seasonYear + idx * 13) % 17) / 100);
    const rawTotal = baseVal * totalMult * seedMod;
    const upfrontCash = roundVal(rawTotal * tpl.upfrontWeight);
    const objectiveBonus =
      tpl.bonusWeight > 0 ? roundVal(rawTotal * tpl.bonusWeight) : 0;

    const conditionLabel =
      tpl.conditionType === 'fixed_cash'
        ? 'Versamento immediato 100% in Cassa (nessun vincolo)'
        : tpl.conditionType === 'playoff_bonus'
        ? `Bonus fine anno se chiudi in Top 8 / Promozione`
        : `Bonus fine anno con ≥ 6 giocatori locali e chimica ≥ 65`;

    return {
      id,
      name: `${tpl.prefix} ${cityLabel}`,
      sector: tpl.sector,
      tagline: tpl.tagline,
      upfrontCash,
      objectiveBonus,
      conditionType: tpl.conditionType,
      conditionLabel,
    };
  }).filter((d) => !activeIds.has(d.id));
}

/**
 * Premio Promozione & Diritti TV versato in Cassa al salto di categoria.
 */
export function getPromotionTvCashPrize(nextLeagueId: LeagueId): number {
  if (nextLeagueId === 'ITA_LBA') return 450_000;
  if (nextLeagueId === 'ITA_A2') return 180_000;
  if (nextLeagueId === 'ITA_B' || nextLeagueId === 'ITA_B2') return 75_000;
  return 120_000;
}

/**
 * Calcola i premi obiettivo di fine stagione degli imprenditori locali attivi.
 */
export function evaluateLocalSponsorEndOfSeasonBonuses(params: {
  team: Team;
  finalRank: number;
  totalTeams: number;
  isPromoted: boolean;
}): { totalBonus: number; details: string[] } {
  const { team, finalRank, totalTeams, isPromoted } = params;
  const active = team.localSponsors ?? [];
  if (active.length === 0) return { totalBonus: 0, details: [] };

  const lid = team.leagueId ?? 'ITA_LBA';
  const localCount = team.roster.filter((p) => isPlayerLocalForLeague(p, lid)).length;
  const topCutoff = Math.min(8, Math.ceil(totalTeams / 2));

  let totalBonus = 0;
  const details: string[] = [];

  for (const deal of active) {
    if (deal.objectiveBonus <= 0) continue;
    if (deal.conditionType === 'playoff_bonus') {
      if (isPromoted || finalRank <= topCutoff) {
        totalBonus += deal.objectiveBonus;
        details.push(`${deal.name}: +€${deal.objectiveBonus.toLocaleString('it-IT')} (obiettivo Playoff/Promozione centrato)`);
      }
    } else if (deal.conditionType === 'local_identity') {
      if (localCount >= 6 && team.chemistry >= 65) {
        totalBonus += deal.objectiveBonus;
        details.push(`${deal.name}: +€${deal.objectiveBonus.toLocaleString('it-IT')} (identità locale & chimica rispettate)`);
      }
    }
  }

  return { totalBonus, details };
}

export interface BoardBudgetRequestResult {
  approved: boolean;
  tier: 'full' | 'partial' | 'rejected';
  budgetAdded: number;
  cashAdded: number;
  newObjective?: BoardObjective;
  message: string;
}

/**
 * Valuta la richiesta annuale di Extra-Budget alla Proprietà.
 * Con fiducia alta / buona classifica la proprietà può concedere +14% budget
 * in cambio di un obiettivo stagionale più ambizioso.
 */
export function evaluateBoardExtraBudgetRequest(params: {
  team: Team;
  boardConfidence: number;
  currentObjective: BoardObjective;
  rank: number;
  totalTeams: number;
}): BoardBudgetRequestResult {
  const { team, boardConfidence, currentObjective, rank, totalTeams } = params;
  const rankRatio = 1 - (rank - 1) / Math.max(1, totalTeams - 1); // 1 top .. 0 bottom
  const stepUnit = team.budget < 600_000 ? 5_000 : 10_000;
  const roundAmt = (n: number) => Math.max(15_000, Math.round(n / stepUnit) * stepUnit);

  if (boardConfidence < 56 || (boardConfidence < 66 && rankRatio < 0.3)) {
    return {
      approved: false,
      tier: 'rejected',
      budgetAdded: 0,
      cashAdded: 0,
      message: `La proprietà di ${team.shortName} respinge la richiesta: la fiducia (${boardConfidence}/100) e i risultati attuali non giustificano un aumento di capitale. Migliora classifica e rendimento e riprova la prossima stagione.`,
    };
  }

  if (boardConfidence >= 72 || rankRatio >= 0.65) {
    const budgetAdded = roundAmt(team.budget * 0.14);
    const cashAdded = roundAmt(team.budget * 0.05);
    const curIdx = OBJECTIVE_LADDER.indexOf(currentObjective);
    const nextObjective =
      curIdx >= 0 && curIdx < OBJECTIVE_LADDER.length - 1
        ? OBJECTIVE_LADDER[curIdx + 1]
        : undefined;

    return {
      approved: true,
      tier: 'full',
      budgetAdded,
      cashAdded,
      newObjective: nextObjective,
      message: nextObjective
        ? `La proprietà approva l'aumento di capitale! +€${budgetAdded.toLocaleString('it-IT')} sul Budget Ingaggi e +€${cashAdded.toLocaleString('it-IT')} in Cassa. In cambio, il nuovo obiettivo stagionale sale a "${nextObjective}".`
        : `La proprietà approva l'aumento di capitale! +€${budgetAdded.toLocaleString('it-IT')} sul Budget Ingaggi e +€${cashAdded.toLocaleString('it-IT')} in Cassa per puntare al massimo traguardo.`,
    };
  }

  const budgetAdded = roundAmt(team.budget * 0.065);
  const cashAdded = roundAmt(team.budget * 0.025);
  return {
    approved: true,
    tier: 'partial',
    budgetAdded,
    cashAdded,
    message: `La proprietà concede un'integrazione prudenziale: +€${budgetAdded.toLocaleString('it-IT')} sul Budget Ingaggi e +€${cashAdded.toLocaleString('it-IT')} in Cassa, mantenendo invariato l'obiettivo "${currentObjective}".`,
  };
}

export interface MainSponsorOffer {
  name: string;
  bonus: number;
  desc: string;
}

/** Le tre proposte di main sponsor della stagione: se ne firma una sola. */
export function getMainSponsorOffers(team: Pick<Team, 'budget' | 'city'>): MainSponsorOffer[] {
  return [
    {
      name: 'TechArena Energia',
      bonus: Math.round(team.budget * 0.11),
      desc: 'Partner tecnologico',
    },
    {
      name: 'Banco Nazionale Sport',
      bonus: Math.round(team.budget * 0.08),
      desc: 'Istituto bancario',
    },
    {
      name: `Consorzio ${team.city} Imprese`,
      bonus: Math.round(team.budget * 0.065),
      desc: 'Aziende del territorio',
    },
  ];
}
