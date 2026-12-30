import {
  ClubFacilities,
  FacilityUpgradeKey,
  LeagueId,
  StandingRow,
  Team,
  TicketPricingStrategy,
} from '../types';
import { clamp } from '../utils/math';

export interface FacilityDefinition {
  key: FacilityUpgradeKey;
  title: string;
  shortTitle: string;
  categoryLabel: string;
  description: string;
  baseCostLba: number;
  levelBenefits: [string, string, string, string, string];
}

export const FACILITY_DEFINITIONS: FacilityDefinition[] = [
  {
    key: 'arenaLevel',
    title: 'Palazzetto dello Sport',
    shortTitle: 'Palazzetto',
    categoryLabel: 'Capienza & Fattore Campo',
    description:
      'Ampliamento anelli, acustica, maxischermo LED e parterre a bordocampo. Espande i posti disponibili (+12% per livello) e amplifica la pressione sugli avversari.',
    baseCostLba: 180_000,
    levelBenefits: [
      'Impianto comunale base • Fattore campo standard',
      '+12% posti • Acustica migliorata (+0.2% tiro in casa)',
      '+25% posti • Tribuna parterre e LED ring (+0.4% tiro in casa)',
      '+40% posti • Arena moderna da playoff (+0.65% tiro in casa)',
      '+57% posti • Tempio del basket europeo (+0.9% tiro in casa)',
    ],
  },
  {
    key: 'trainingLevel',
    title: 'Centro di Allenamento & Campi Parquet',
    shortTitle: 'Campo Allenamento',
    categoryLabel: 'Crescita Tecnica & Tattica',
    description:
      'Doppio campo in parquet omologato, shooting machine automatiche, sala pesi e sala analisi video. Accelera i progressi settimanali e i programmi individuali.',
    baseCostLba: 150_000,
    levelBenefits: [
      'Palestra singola condivisa • Sviluppo standard',
      '+9% velocità crescita attributi e programmi individuali',
      '+18% crescita tecnica • Shooting lab dedicato',
      '+27% crescita tecnica • Performance center completo',
      '+36% crescita tecnica • Cittadella sportiva d’élite',
    ],
  },
  {
    key: 'medicalLevel',
    title: 'Centro Medico & Crioterapia',
    shortTitle: 'Centro Medico',
    categoryLabel: 'Prevenzione & Recupero Stamina',
    description:
      'Vasche crioterapiche, fisioterapia avanzata e monitoraggio biometrico dei carichi. Taglia gli infortuni muscolari e rigenera la condizione tra le gare.',
    baseCostLba: 145_000,
    levelBenefits: [
      'Infermeria base • Recupero atletico standard',
      '-9% rischio infortuni • +1.5% recupero condizione settimanale',
      '-18% rischio infortuni • +3% recupero condizione settimanale',
      '-27% rischio infortuni • +4.5% recupero condizione settimanale',
      '-36% rischio infortuni • +6% recupero condizione settimanale',
    ],
  },
  {
    key: 'youthLevel',
    title: 'Accademia & Foresteria Giovanile U19',
    shortTitle: 'Settore Giovanile',
    categoryLabel: 'Vivaio Formazione Italiana',
    description:
      'Foresteria per talenti fuori sede, reclutamento nazionale e staff dedicato Under 19. Alza il valore e il potenziale dei giovani promossi in prima squadra.',
    baseCostLba: 135_000,
    levelBenefits: [
      'Vivaio locale base • Prospetti regionali',
      '+2 OVR medio nuovi prospetti U19 e maggior appeal giovani',
      '+4 OVR medio prospetti U19 • Foresteria club attiva',
      '+6 OVR medio prospetti U19 • Reclutamento nazionale ITA',
      '+8 OVR medio prospetti U19 • Fabbrica di talenti da Serie A',
    ],
  },
  {
    key: 'hospitalityLevel',
    title: 'Area Hospitality VIP, Lounge & Store',
    shortTitle: 'Hospitality & Store',
    categoryLabel: 'Ricavi Commerciali Matchday',
    description:
      'Skybox aziendali, lounge sponsor, ristorazione interna e megastore ufficiale. Moltiplica la spesa media di ogni spettatore presente al palazzetto.',
    baseCostLba: 130_000,
    levelBenefits: [
      'Chiosco base • Ricavi extra minimi per spettatore',
      '+35% ricavi store & food per spettatore ad ogni gara in casa',
      '+75% ricavi extra • Corner merchandising ufficiale',
      '+120% ricavi extra • Skybox VIP e Club Lounge attiva',
      '+170% ricavi extra • Esperienza arena commerciale top',
    ],
  },
];

export const PRICING_STRATEGIES: {
  id: TicketPricingStrategy;
  label: string;
  shortDesc: string;
  occupancyDelta: number;
  ticketYieldMult: number;
  hospitalityMult: number;
}[] = [
  {
    id: 'popolare',
    label: 'Curva Piena & Popolare',
    shortDesc: '+11% affluenza e tifo caldissimo, -8% resa media tagliando.',
    occupancyDelta: 0.11,
    ticketYieldMult: 0.92,
    hospitalityMult: 0.96,
  },
  {
    id: 'equilibrata',
    label: 'Listino Equilibrato',
    shortDesc: 'Bilanciamento ottimale tra riempimento spalti e incasso.',
    occupancyDelta: 0,
    ticketYieldMult: 1.0,
    hospitalityMult: 1.0,
  },
  {
    id: 'famiglie',
    label: 'Promo Famiglie & Scuole',
    shortDesc: '+8% affluenza e +18% vendite Store/Food, -5% resa tagliando.',
    occupancyDelta: 0.08,
    ticketYieldMult: 0.95,
    hospitalityMult: 1.18,
  },
  {
    id: 'premium',
    label: 'Top Match & VIP Lounge',
    shortDesc: '+15% resa biglietti e +28% Skybox VIP, -10% affluenza.',
    occupancyDelta: -0.1,
    ticketYieldMult: 1.15,
    hospitalityMult: 1.28,
  },
];

export function getTicketPriceBoundsForLeague(leagueId?: LeagueId): {
  reference: number;
  min: number;
  max: number;
} {
  switch (leagueId ?? 'ITA_LBA') {
    case 'ITA_LBA':
      return { reference: 24, min: 10, max: 58 };
    case 'GRE_GBL':
      return { reference: 22, min: 8, max: 55 };
    case 'FRA_LNB':
      return { reference: 24, min: 10, max: 58 };
    case 'TUR_BSL':
      return { reference: 23, min: 8, max: 58 };
    case 'ESP_ACB':
      return { reference: 26, min: 10, max: 64 };
    case 'ADR_ABA':
    case 'ISR_WL':
      return { reference: 16, min: 7, max: 45 };
    case 'GER_BBL':
      return { reference: 23, min: 9, max: 56 };
    case 'EUR_REST':
      return { reference: 26, min: 10, max: 65 };
    case 'ITA_A2':
    case 'FRA_PROB':
    case 'ESP_FEB1':
      return { reference: 15, min: 7, max: 36 };
    case 'GRE_A2':
    case 'TUR_TBL':
    case 'GER_PROA':
      return { reference: 13, min: 6, max: 32 };
    case 'ITA_B':
    case 'ITA_B2':
      return { reference: 11, min: 5, max: 26 };
    case 'ITA_B2_A':
    case 'ITA_B2_B':
    case 'ITA_B2_C':
    case 'ITA_B2_D':
    case 'ITA_B2_E':
    case 'ITA_B2_F':
      return { reference: 8, min: 4, max: 20 };
  }
}

/** Adegua il prezzo del biglietto quando un club cambia categoria, mantenendo la politica scelta. */
export function rescaleTicketPriceForLeague(
  ticketPrice: number,
  fromLeagueId: LeagueId | undefined,
  toLeagueId: LeagueId | undefined
): number {
  const from = getTicketPriceBoundsForLeague(fromLeagueId);
  const to = getTicketPriceBoundsForLeague(toLeagueId);
  if (from.reference === to.reference) return ticketPrice;
  return clamp(
    Math.round((ticketPrice * to.reference) / from.reference),
    to.min,
    to.max
  );
}

export function getLeagueCostMultiplier(leagueId?: LeagueId): number {
  switch (leagueId ?? 'ITA_LBA') {
    case 'ITA_LBA':
      return 1.0;
    case 'GRE_GBL':
      return 0.95;
    case 'FRA_LNB':
      return 1.05;
    case 'TUR_BSL':
      return 1.05;
    case 'ESP_ACB':
      return 1.15;
    case 'ADR_ABA':
    case 'ISR_WL':
      return 0.9;
    case 'GER_BBL':
      return 1.0;
    case 'EUR_REST':
      return 1.1;
    case 'ITA_A2':
    case 'FRA_PROB':
    case 'ESP_FEB1':
      return 0.45;
    case 'GRE_A2':
    case 'TUR_TBL':
    case 'GER_PROA':
      return 0.35;
    case 'ITA_B':
    case 'ITA_B2':
      return 0.24;
    case 'ITA_B2_A':
    case 'ITA_B2_B':
    case 'ITA_B2_C':
    case 'ITA_B2_D':
    case 'ITA_B2_E':
    case 'ITA_B2_F':
      return 0.14;
  }
}

/**
 * Calcola la cassa liquida iniziale (fondi trasferimenti & strutture) in base a budget ingaggi, prestigio e coppe.
 */
export function computeInitialClubCash(
  budget: number,
  prestige = 65,
  euroCup?: 'EL' | 'EC'
): number {
  const pct =
    euroCup === 'EL'
      ? 0.3
      : euroCup === 'EC'
      ? 0.26
      : prestige >= 78
      ? 0.25
      : 0.22;
  return Math.max(50_000, Math.round((budget * pct) / 5000) * 5000);
}

/**
 * Restituisce la cassa liquida del club (retrocompatibile se `team.cash` non è presente in salvataggi legacy).
 */
export function getTeamCash(team: Pick<Team, 'cash' | 'budget' | 'prestige' | 'euroCup'>): number {
  if (typeof team.cash === 'number' && Number.isFinite(team.cash)) {
    return Math.max(0, Math.round(team.cash));
  }
  return computeInitialClubCash(team.budget, team.prestige, team.euroCup);
}

/**
 * Addebita una spesa una tantum (buyout, bonus alla firma, strutture) prioritariamente dalla Cassa Liquida;
 * se la cassa non basta, attinge l'eventuale residuo dal budget ingaggi libero.
 */
export function applyCashExpense(
  team: Pick<Team, 'cash' | 'budget' | 'prestige' | 'euroCup'>,
  amount: number
): { cash: number; budget: number } {
  const cleanAmount = Math.max(0, Math.round(amount));
  const curCash = getTeamCash(team);
  if (curCash >= cleanAmount) {
    return { cash: curCash - cleanAmount, budget: team.budget };
  }
  const remainder = cleanAmount - curCash;
  return {
    cash: 0,
    budget: Math.max(200_000, team.budget - remainder),
  };
}

export function normalizeClubFacilities(
  facilities?: Partial<ClubFacilities>,
  leagueId?: LeagueId,
  _prestige = 65
): Required<
  Pick<
    ClubFacilities,
    | 'arenaLevel'
    | 'trainingLevel'
    | 'youthLevel'
    | 'medicalLevel'
    | 'hospitalityLevel'
    | 'ticketPrice'
    | 'pricingStrategy'
    | 'matchdayRevenueEarned'
    | 'hospitalityRevenueEarned'
  >
> &
  Pick<ClubFacilities, 'sponsorName' | 'sponsorAnnualBonus'> {
  const bounds = getTicketPriceBoundsForLeague(leagueId);

  return {
    arenaLevel: clamp(facilities?.arenaLevel ?? 1, 1, 5),
    trainingLevel: clamp(facilities?.trainingLevel ?? 1, 1, 5),
    youthLevel: clamp(facilities?.youthLevel ?? 1, 1, 5),
    medicalLevel: clamp(facilities?.medicalLevel ?? 1, 1, 5),
    hospitalityLevel: clamp(facilities?.hospitalityLevel ?? 1, 1, 5),
    ticketPrice: clamp(
      facilities?.ticketPrice ?? bounds.reference,
      bounds.min,
      bounds.max
    ),
    pricingStrategy: facilities?.pricingStrategy ?? 'equilibrata',
    matchdayRevenueEarned: facilities?.matchdayRevenueEarned ?? 0,
    hospitalityRevenueEarned: facilities?.hospitalityRevenueEarned ?? 0,
    sponsorName: facilities?.sponsorName,
    sponsorAnnualBonus: facilities?.sponsorAnnualBonus,
  };
}

export function getFacilityUpgradeCost(
  key: FacilityUpgradeKey,
  currentLevel: number,
  leagueId?: LeagueId
): number {
  const def =
    FACILITY_DEFINITIONS.find((d) => d.key === key) ?? FACILITY_DEFINITIONS[0];
  const mult = getLeagueCostMultiplier(leagueId);
  const raw = def.baseCostLba * currentLevel * mult;
  const step = raw < 40_000 ? 1_000 : 5_000;
  return Math.max(5_000, Math.round(raw / step) * step);
}

/** Posti tipici e costo per nuovo posto nelle categorie italiane. */
function getArenaStandard(
  leagueId?: LeagueId
): { seats: number; costPerSeat: number } | undefined {
  const id = leagueId ?? 'ITA_LBA';
  if (id === 'ITA_LBA') return { seats: 4600, costPerSeat: 300 };
  if (id === 'ITA_A2') return { seats: 3250, costPerSeat: 150 };
  if (id === 'ITA_B' || id === 'ITA_B2') return { seats: 1900, costPerSeat: 80 };
  if (id.startsWith('ITA_B2_')) return { seats: 1250, costPerSeat: 60 };
  return undefined;
}

export interface ArenaExpansionOffer {
  currentCapacity: number;
  newCapacity: number;
  cost: number;
}

/**
 * Ampliamento straordinario per i club con un palazzetto sotto lo standard della categoria,
 * tipicamente dopo una promozione. I livelli già acquistati restano validi.
 */
export function getArenaExpansionOffer(
  team: Pick<Team, 'arenaCapacity' | 'leagueId' | 'facilities'>,
  discountPct = 0
): ArenaExpansionOffer | undefined {
  const standard = getArenaStandard(team.leagueId);
  if (!standard) return undefined;
  const level = clamp(team.facilities?.arenaLevel ?? 1, 1, 5);
  const newCapacity = Math.round((standard.seats * Math.pow(1.12, level - 1)) / 50) * 50;
  const addedSeats = newCapacity - team.arenaCapacity;
  if (addedSeats < 100) return undefined;
  const cost =
    Math.round((addedSeats * standard.costPerSeat * (1 - discountPct / 100)) / 1000) * 1000;
  return { currentCapacity: team.arenaCapacity, newCapacity, cost };
}

export function getTrainingFacilityMultiplier(team: Team): number {
  const lvl = team.facilities?.trainingLevel ?? 1;
  return 1 + (clamp(lvl, 1, 5) - 1) * 0.09; // 1.00 .. 1.36
}

export function getMedicalFacilityModifiers(team: Team): {
  injuryRiskMultiplier: number;
  weeklyConditionBonus: number;
} {
  const lvl = clamp(team.facilities?.medicalLevel ?? 1, 1, 5);
  return {
    injuryRiskMultiplier: 1 - (lvl - 1) * 0.09, // 1.00 .. 0.64
    weeklyConditionBonus: Math.round((lvl - 1) * 1.5), // 0 .. +6
  };
}

export function getYouthFacilityBonusOvr(team: Team): number {
  const lvl = clamp(team.facilities?.youthLevel ?? 1, 1, 5);
  return (lvl - 1) * 2; // 0 .. +8
}

export interface ArenaMatchdayEconomics {
  ticketPrice: number;
  referencePrice: number;
  pricingStrategy: TicketPricingStrategy;
  occupancyRate: number; // 0.25 .. 0.99
  expectedAttendance: number;
  gateRevenuePerGame: number;
  hospitalityPerSpectator: number;
  hospitalityRevenuePerGame: number;
  maintenanceCostPerGame: number;
  netMatchdayRevenuePerGame: number;
  atmosphereLabel: string;
  fanSentimentLabel: string;
  /** Bonus diretto al tiro della squadra di casa in matchSimulator (0.006 .. 0.027) */
  homeCourtShotBonus: number;
}

export function computeArenaMatchdayEconomics(params: {
  team: Team;
  standings?: StandingRow[];
  overrideTicketPrice?: number;
  overrideStrategy?: TicketPricingStrategy;
}): ArenaMatchdayEconomics {
  const { team, standings, overrideTicketPrice, overrideStrategy } = params;
  const leagueId = team.leagueId ?? 'ITA_LBA';
  const fac = normalizeClubFacilities(team.facilities, leagueId, team.prestige);
  const bounds = getTicketPriceBoundsForLeague(leagueId);

  const ticketPrice = clamp(
    overrideTicketPrice ?? fac.ticketPrice,
    bounds.min,
    bounds.max
  );
  const pricingStrategy = overrideStrategy ?? fac.pricingStrategy;
  const stratMeta =
    PRICING_STRATEGIES.find((s) => s.id === pricingStrategy) ??
    PRICING_STRATEGIES[1];

  // Posizione in classifica e striscia risultati
  let rankBonus = 0;
  let streakBonus = 0;
  if (standings && standings.length > 1) {
    const idx = standings.findIndex((s) => s.teamId === team.id);
    if (idx >= 0) {
      const rankRatio = 1 - idx / Math.max(1, standings.length - 1); // 1.0 primo .. 0.0 ultimo
      rankBonus = (rankRatio - 0.5) * 0.16; // -8% .. +8%
      const streak = standings[idx].streak ?? 0;
      streakBonus = clamp(streak * 0.022, -0.08, 0.09);
    }
  }

  // Elasticità domanda rispetto al prezzo di riferimento della categoria
  const priceRatio = ticketPrice / Math.max(1, bounds.reference);
  const priceDeltaOccupancy =
    priceRatio <= 1
      ? (1 - priceRatio) * 0.38 // sconto spinge forte il riempimento
      : -(priceRatio - 1) * 0.46; // rincaro eccessivo penalizza gli spalti

  const baseOccupancy = 0.56 + (team.prestige - 50) * 0.0055;
  const arenaComfortBonus = (fac.arenaLevel - 1) * 0.022;

  const occupancyRate = clamp(
    baseOccupancy +
      rankBonus +
      streakBonus +
      priceDeltaOccupancy +
      arenaComfortBonus +
      stratMeta.occupancyDelta,
    0.26,
    0.98
  );

  const expectedAttendance = Math.round(team.arenaCapacity * occupancyRate);
  const effectiveTicketYield = ticketPrice * stratMeta.ticketYieldMult;
  const gateRevenuePerGame = Math.round(
    expectedAttendance * effectiveTicketYield
  );

  const baseHospPerHead =
    leagueId === 'ITA_LBA'
      ? 3.2
      : leagueId === 'ITA_A2'
      ? 2.0
      : leagueId === 'ITA_B' || leagueId === 'ITA_B2'
      ? 1.3
      : 0.9;
  const hospLevelMult = [1.0, 1.35, 1.75, 2.2, 2.7][fac.hospitalityLevel - 1] ?? 1.0;
  const hospitalityPerSpectator = Number(
    (baseHospPerHead * hospLevelMult * stratMeta.hospitalityMult).toFixed(2)
  );
  const hospitalityRevenuePerGame = Math.round(
    expectedAttendance * hospitalityPerSpectator
  );

  // Costi operativi partita (steward, energia impianti, manutenzione)
  const totalLevels =
    fac.arenaLevel +
    fac.trainingLevel +
    fac.medicalLevel +
    fac.youthLevel +
    fac.hospitalityLevel;
  const maintenanceBase =
    (leagueId === 'ITA_LBA' ? 4_200 : leagueId === 'ITA_A2' ? 1_900 : 850) +
    (totalLevels - 5) * (leagueId === 'ITA_LBA' ? 650 : 260);
  const maintenanceCostPerGame = Math.round(maintenanceBase);

  const netMatchdayRevenuePerGame = Math.max(
    0,
    gateRevenuePerGame + hospitalityRevenuePerGame - maintenanceCostPerGame
  );

  const atmosphereLabel =
    occupancyRate >= 0.9
      ? 'Bolgia Sold-Out'
      : occupancyRate >= 0.76
      ? 'Palazzetto Caldissimo'
      : occupancyRate >= 0.58
      ? 'Buona Cornice di Pubblico'
      : 'Spalti Freddi / Semivuoti';

  const fanSentimentLabel =
    priceRatio <= 0.85 || pricingStrategy === 'popolare'
      ? 'Entusiasta (Prezzi Popolari)'
      : priceRatio <= 1.12
      ? 'Soddisfatta (Prezzo Equo)'
      : priceRatio <= 1.35
      ? 'Critica per i Rincari'
      : 'Scontenta (Prezzi Eccessivi)';

  const homeCourtShotBonus = Number(
    clamp(
      0.008 +
        (occupancyRate - 0.5) * 0.022 +
        (fac.arenaLevel - 1) * 0.0022,
      0.006,
      0.027
    ).toFixed(4)
  );

  return {
    ticketPrice,
    referencePrice: bounds.reference,
    pricingStrategy,
    occupancyRate,
    expectedAttendance,
    gateRevenuePerGame,
    hospitalityPerSpectator,
    hospitalityRevenuePerGame,
    maintenanceCostPerGame,
    netMatchdayRevenuePerGame,
    atmosphereLabel,
    fanSentimentLabel,
    homeCourtShotBonus,
  };
}

/** Quota dell'utile netto di una gara casalinga che entra davvero in Cassa. */
const HOME_GAME_CASH_SHARE = 0.45;

export function getHomeGameCashCredit(
  econ: Pick<ArenaMatchdayEconomics, 'netMatchdayRevenuePerGame'>
): number {
  return Math.round(econ.netMatchdayRevenuePerGame * HOME_GAME_CASH_SHARE);
}
