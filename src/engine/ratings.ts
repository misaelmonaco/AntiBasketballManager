import { ABA_LEAGUE_ID, ABA_NATIONALITIES, getAbaClubCountry } from '../data/abaLeague';
import type {
  LbaRosterFormat,
  LeagueId,
  Nationality,
  Player,
  PlayerAttributes,
  PlayerBoxScore,
  Position,
} from '../types';

export function calculateOverall(attr: PlayerAttributes, pos: Position): number {
  const offenseBase =
    attr.twoPoint * 0.16 +
    attr.threePoint * 0.16 +
    attr.freeThrow * 0.08 +
    attr.finishing * 0.16;

  const playmaking = attr.passing * 0.5 + attr.ballHandling * 0.5;
  const defense =
    attr.perimeterDef * 0.32 +
    attr.postDef * 0.28 +
    attr.steals * 0.2 +
    attr.blocks * 0.2;
  const physical =
    attr.athleticism * 0.35 +
    attr.rebounding * 0.3 +
    attr.stamina * 0.2 +
    attr.basketballIQ * 0.15;

  let score = 0;
  switch (pos) {
    case 'PG':
      score =
        attr.threePoint * 0.15 +
        attr.twoPoint * 0.12 +
        attr.finishing * 0.1 +
        attr.freeThrow * 0.07 +
        playmaking * 0.28 +
        attr.perimeterDef * 0.1 +
        attr.steals * 0.05 +
        attr.basketballIQ * 0.07 +
        attr.stamina * 0.03 +
        attr.athleticism * 0.03;
      break;
    case 'SG':
      score =
        attr.threePoint * 0.24 +
        attr.twoPoint * 0.18 +
        attr.finishing * 0.15 +
        attr.freeThrow * 0.07 +
        playmaking * 0.12 +
        attr.perimeterDef * 0.12 +
        attr.athleticism * 0.07 +
        attr.basketballIQ * 0.05;
      break;
    case 'SF':
      score =
        offenseBase * 0.65 +
        defense * 0.24 +
        physical * 0.22 +
        playmaking * 0.1 +
        attr.rebounding * 0.08;
      break;
    case 'PF':
      score =
        attr.twoPoint * 0.16 +
        attr.finishing * 0.18 +
        attr.threePoint * 0.1 +
        attr.postDef * 0.16 +
        attr.rebounding * 0.18 +
        attr.blocks * 0.08 +
        attr.athleticism * 0.08 +
        attr.basketballIQ * 0.06;
      break;
    case 'C':
      score =
        attr.finishing * 0.22 +
        attr.twoPoint * 0.14 +
        attr.postDef * 0.2 +
        attr.rebounding * 0.22 +
        attr.blocks * 0.12 +
        attr.athleticism * 0.05 +
        attr.basketballIQ * 0.05;
      break;
  }

  return Math.max(30, Math.min(99, Math.round(score)));
}

const ATTRIBUTE_KEYS: (keyof PlayerAttributes)[] = [
  'threePoint',
  'twoPoint',
  'freeThrow',
  'passing',
  'ballHandling',
  'finishing',
  'perimeterDef',
  'postDef',
  'blocks',
  'steals',
  'athleticism',
  'rebounding',
  'stamina',
  'basketballIQ',
];

function clampSkill(val: number): number {
  return Math.max(30, Math.min(99, Math.round(val)));
}

/**
 * Adatta proporzionalmente tutti gli attributi di un giocatore per raggiungere
 * esattamente l'overall target desiderato (mantenendo il profilo tecnico relativo).
 */
export function adaptAttributesToOverall(
  attr: PlayerAttributes,
  pos: Position,
  targetOvr: number
): PlayerAttributes {
  const target = clampSkill(targetOvr);

  const shiftAttrs = (delta: number): PlayerAttributes => {
    const next = { ...attr };
    for (const k of ATTRIBUTE_KEYS) {
      next[k] = clampSkill(attr[k] + delta);
    }
    return next;
  };

  let lo = -70;
  let hi = 70;
  let best = shiftAttrs(0);
  let bestDiff = Math.abs(calculateOverall(best, pos) - target);

  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const candidate = shiftAttrs(mid);
    const ovr = calculateOverall(candidate, pos);
    const diff = Math.abs(ovr - target);
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
    if (ovr === target) {
      return candidate;
    }
    if (ovr < target) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  // Rifinitura fine +/-1 su singoli attributi se l'arrotondamento lascia uno scarto di 1 punto
  let current = { ...best };
  for (let pass = 0; pass < 3; pass++) {
    const curOvr = calculateOverall(current, pos);
    if (curOvr === target) break;
    const step = curOvr < target ? 1 : -1;
    for (const k of ATTRIBUTE_KEYS) {
      if ((step > 0 && current[k] < 99) || (step < 0 && current[k] > 30)) {
        current[k] = clampSkill(current[k] + step);
        if (calculateOverall(current, pos) === target) {
          return current;
        }
      }
    }
  }

  return current;
}

const NATURALIZED_NATIONALITIES: Record<string, Nationality> = {
  'shane larkin': 'TUR',
  'scottie wilbekin': 'TUR',
  'tarik biberovic': 'TUR',
  'kenan sipahi': 'TUR',
  'adem bona': 'TUR',
  'thomas walkup': 'GRE',
  'tyler dorsey': 'GRE',
  'naz mitrou-long': 'GRE',
  'lorenzo brown': 'ESP',
  'nikola mirotic': 'ESP',
  'serge ibaka': 'ESP',
  'usman garuba': 'ESP',
  'darius thompson': 'ITA',
  'awudu abass': 'ITA',
  'niccolò mannion': 'ITA',
  'niccolo mannion': 'ITA',
  'paul biligha': 'ITA',
  'terry tarpey': 'FRA',
  'terry tarpey iii': 'FRA',
  'sylvain francisco': 'FRA',
  'joel embiid': 'FRA',
};

export function getNaturalizedNationalityForPlayer(
  firstName: string,
  lastName: string,
  existing?: Nationality
): Nationality | undefined {
  if (existing) return existing;
  const key = `${firstName.trim().toLowerCase()} ${lastName.trim().toLowerCase()}`;
  return NATURALIZED_NATIONALITIES[key];
}

/** Paese dei giocatori locali; nella ABA, che unisce più paesi, dipende dal club. */
export function getLocalNationalityCodeForLeague(
  leagueId?: LeagueId,
  teamId?: string
): Nationality {
  switch (leagueId) {
    case ABA_LEAGUE_ID:
      return getAbaClubCountry(teamId);
    case 'GRE_GBL':
    case 'GRE_A2':
      return 'GRE';
    case 'FRA_LNB':
    case 'FRA_PROB':
      return 'FRA';
    case 'TUR_BSL':
    case 'TUR_TBL':
      return 'TUR';
    case 'ESP_ACB':
    case 'ESP_FEB1':
      return 'ESP';
    case 'GER_BBL':
    case 'GER_PROA':
      return 'GER';
    case 'ISR_WL':
      return 'ISR';
    default:
      return 'ITA';
  }
}

const EUROPEAN_AND_COTONOU_NATIONALITIES = new Set<Nationality>([
  // Europa (FIBA Europe / UE)
  'ITA',
  'GRE',
  'ESP',
  'FRA',
  'SRB',
  'TUR',
  'GER',
  'LTU',
  'SLO',
  'CRO',
  'LAT',
  'MNE',
  'BIH',
  'BUL',
  'CYP',
  'MKD',
  'POL',
  'CZE',
  'FIN',
  'BEL',
  'NED',
  'GBR',
  'GEO',
  'ISR',
  'EST',
  'HUN',
  'ROU',
  'SWE',
  'DEN',
  'UKR',
  'IRL',
  'ISL',
  'SVK',
  'AUT',
  'NOR',
  'ARM',
  'AZE',
  'SUI',
  'POR',
  'BLR',
  'RUS',
  // Paesi Cotonou / ACP (esenti da quota extracomunitari in Spagna ACB/FEB1)
  'SEN',
  'NGA',
  'ANG',
  'CMR',
  'CIV',
  'SSD',
  'DOM',
  'BAH',
  'BAR',
  'BRB',
  'CGO',
  'COD',
  'CPV',
  'CUB',
  'GAB',
  'GHA',
  'GUI',
  'HAI',
  'JAM',
  'MAD',
  'MLI',
  'RSA',
  'TOG',
  'BEN',
  'CAF',
  'GAM',
  'GRN',
  'LCA',
]);

export function isPlayerLocalForLeague(
  player: Pick<
    Player,
    'nationality' | 'naturalizedNationality' | 'isItalianFormation' | 'formationCountry'
  >,
  leagueId?: LeagueId
): boolean {
  if (leagueId === ABA_LEAGUE_ID) {
    return [
      player.nationality,
      player.naturalizedNationality,
      player.isItalianFormation ? player.formationCountry : undefined,
    ].some((n) => n !== undefined && ABA_NATIONALITIES.has(n));
  }
  const localNat = getLocalNationalityCodeForLeague(leagueId);
  if (player.nationality === localNat || player.naturalizedNationality === localNat) {
    return true;
  }
  return player.isItalianFormation && (player.formationCountry ?? 'ITA') === localNat;
}

/**
 * Restituisce true se il giocatore occupa uno slot nella quota stranieri/extracomunitari
 * del campionato indicato. In Spagna (ESP_ACB) contano solo gli extracomunitari (extra Europa/Cotonou).
 */
export function isPlayerForeignForLeague(
  player: Pick<
    Player,
    'nationality' | 'naturalizedNationality' | 'isItalianFormation' | 'formationCountry'
  >,
  leagueId?: LeagueId
): boolean {
  if (leagueId === 'ESP_ACB' || leagueId === 'ESP_FEB1') {
    if (isPlayerLocalForLeague(player, leagueId)) return false;
    if (EUROPEAN_AND_COTONOU_NATIONALITIES.has(player.nationality)) return false;
    if (
      player.naturalizedNationality &&
      EUROPEAN_AND_COTONOU_NATIONALITIES.has(player.naturalizedNationality)
    ) {
      return false;
    }
    return true;
  }
  return !isPlayerLocalForLeague(player, leagueId);
}

/** Sigla da mostrare per i locali: il paese, o ABA per la lega che ne unisce otto. */
export function getLocalCodeLabelForLeague(leagueId?: LeagueId): string {
  return leagueId === ABA_LEAGUE_ID ? 'ABA' : getLocalNationalityCodeForLeague(leagueId);
}

export function getLocalFilterLabelForLeague(leagueId?: LeagueId): string {
  const localNat = getLocalCodeLabelForLeague(leagueId);
  return localNat === 'ITA'
    ? 'Solo Formazione ITA'
    : `Solo Formazione Locale (${localNat})`;
}

export function getForeignLimitForLeague(
  leagueId?: LeagueId,
  lbaFormat: LbaRosterFormat = '6+6'
): {
  maxForeign: number;
  minIta: number;
  minActive: number;
  maxActive: number;
  ruleLabel: string;
} {
  if (leagueId === 'EUR_REST') {
    return {
      maxForeign: 12,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: "Regola Club Europei (Resto d'Europa — rosa libera)",
    };
  }
  if (leagueId === ABA_LEAGUE_ID) {
    return {
      maxForeign: 12,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola ABA League (7-12 a referto, rosa libera)',
    };
  }
  if (leagueId === 'GRE_GBL') {
    return {
      maxForeign: 6,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola GBL Grecia (max 6 stranieri a referto)',
    };
  }
  if (leagueId === 'GRE_A2') {
    return {
      maxForeign: 2,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola Elite League A2 Grecia (max 2 stranieri a referto)',
    };
  }
  if (leagueId === 'FRA_LNB') {
    return {
      maxForeign: 6,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola LNB Francia (max 6 stranieri a referto)',
    };
  }
  if (leagueId === 'FRA_PROB') {
    return {
      maxForeign: 4,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola Pro B Francia (max 4 stranieri a referto)',
    };
  }
  if (leagueId === 'TUR_BSL') {
    return {
      maxForeign: 5,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola BSL Turchia (max 5 stranieri a referto)',
    };
  }
  if (leagueId === 'TUR_TBL') {
    return {
      maxForeign: 4,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola TBL Turchia (max 4 stranieri a referto)',
    };
  }
  if (leagueId === 'ESP_ACB' || leagueId === 'ESP_FEB1') {
    return {
      maxForeign: 2,
      minIta: 4,
      minActive: 7,
      maxActive: 12,
      ruleLabel:
        leagueId === 'ESP_ACB'
          ? 'Regola Liga Endesa ACB (min 4 formati, max 2 extracomunitari)'
          : 'Regola Primera FEB Spagna (min 4 formati, max 2 extracomunitari)',
    };
  }
  if (leagueId === 'GER_PROA' || leagueId === 'ISR_WL') {
    return {
      maxForeign: 6,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: `Regola ${
        leagueId === 'ISR_WL' ? 'Winner League Israele' : 'ProA Germania'
      } (max 6 stranieri a referto)`,
    };
  }
  if (leagueId === 'GER_BBL') {
    return {
      maxForeign: 6,
      minIta: 0,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola easyCredit BBL Germania (max 6 stranieri a referto)',
    };
  }
  if (leagueId === 'ITA_A2') {
    return {
      maxForeign: 2,
      minIta: 5,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola Serie A2 (7-12 a referto, max 2 stranieri)',
    };
  }
  if (leagueId === 'ITA_B' || leagueId === 'ITA_B2') {
    return {
      maxForeign: 1,
      minIta: 6,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola Serie B Nazionale (7-12 a referto, max 1 straniero)',
    };
  }
  if (
    leagueId === 'ITA_B2_A' ||
    leagueId === 'ITA_B2_B' ||
    leagueId === 'ITA_B2_C' ||
    leagueId === 'ITA_B2_D' ||
    leagueId === 'ITA_B2_E' ||
    leagueId === 'ITA_B2_F'
  ) {
    return {
      maxForeign: 0,
      minIta: 7,
      minActive: 7,
      maxActive: 12,
      ruleLabel: 'Regola Serie B2 (7-12 a referto, solo formazione ITA — 0 stranieri)',
    };
  }
  if (lbaFormat === '5+5') {
    return {
      maxForeign: 5,
      minIta: 5,
      minActive: 10,
      maxActive: 10,
      ruleLabel: 'Regola LBA 5+5',
    };
  }
  return {
    maxForeign: 6,
    minIta: 6,
    minActive: 10,
    maxActive: 12,
    ruleLabel: 'Regola LBA 6+6',
  };
}

export interface RosterValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  injuryExemption: boolean;
  activeCount: number;
  startersCount: number;
  benchCount: number;
  itaCount: number;
  foreignCount: number;
  minIta: number;
  maxForeign: number;
  ruleLabel: string;
}

export function validateRoster6Plus6(
  roster: Player[],
  leagueId?: LeagueId,
  lbaFormat: LbaRosterFormat = '6+6'
): RosterValidationResult {
  const { maxForeign, minIta, minActive, maxActive, ruleLabel } = getForeignLimitForLeague(
    leagueId,
    lbaFormat
  );
  const starters = roster.filter((p) => p.rosterSlot === 'starter');
  const bench = roster.filter((p) => p.rosterSlot === 'bench');
  const active = [...starters, ...bench];

  const itaCount = active.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;
  const foreignCount = active.filter((p) => isPlayerForeignForLeague(p, leagueId)).length;

  const healthyInClub = roster.filter((p) => p.injuryWeeks === 0);
  const healthyItaInClub = healthyInClub.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;
  const injuredItaInClub = roster.filter(
    (p) => isPlayerLocalForLeague(p, leagueId) && p.injuryWeeks > 0
  ).length;
  const healthyItaActive = active.filter(
    (p) => isPlayerLocalForLeague(p, leagueId) && p.injuryWeeks === 0
  ).length;

  const injuryExemption = healthyItaInClub < minIta && injuredItaInClub > 0;
  // Gli stranieri oltre il limite non possono coprire il posto di un locale infortunato
  const healthyForeignInClub = healthyInClub.filter((p) =>
    isPlayerForeignForLeague(p, leagueId)
  ).length;
  const eligibleInClub =
    healthyInClub.length - Math.max(0, healthyForeignInClub - maxForeign);
  const minRequiredActive =
    leagueId === 'ITA_LBA' || !leagueId
      ? Math.min(maxActive, Math.max(injuryExemption ? 0 : minActive, eligibleInClub))
      : Math.min(minActive, eligibleInClub);

  const errors: string[] = [];
  const warnings: string[] = [];

  if (starters.length !== 5) {
    errors.push(`Servono esattamente 5 titolari in quintetto (attuali: ${starters.length}).`);
  }

  const injuredStarters = starters.filter((p) => p.injuryWeeks > 0);
  if (injuredStarters.length > 0) {
    errors.push(
      `Titolare infortunato in quintetto (${injuredStarters
        .map((p) => p.lastName)
        .join(', ')}): spostalo in panchina o fuori referto.`
    );
  }

  if (foreignCount > maxForeign) {
    errors.push(
      leagueId === 'ESP_ACB'
        ? `${ruleLabel} violata: massimo ${maxForeign} extracomunitari a referto (attuali: ${foreignCount}).`
        : maxForeign === 0
        ? `${ruleLabel} violata: non sono ammessi giocatori stranieri a referto (attuali: ${foreignCount}).`
        : `${ruleLabel} violata: massimo ${maxForeign} ${
            maxForeign === 1 ? 'giocatore straniero' : 'giocatori stranieri'
          } a referto (attuali: ${foreignCount}).`
    );
  }

  if (injuryExemption) {
    // Deroga infortuni: il club ha meno locali sani del minimo richiesto
    if (healthyItaActive < healthyItaInClub) {
      errors.push(
        `Con infortuni ai giocatori locali devi convocare tutti i ${healthyItaInClub} disponibili (attuali: ${healthyItaActive}).`
      );
    }
    if (active.length < minRequiredActive || active.length > maxActive) {
      errors.push(
        `A referto devono esserci tra ${minRequiredActive} e ${maxActive} giocatori (attuali: ${active.length}).`
      );
    }
    const injuredForeignBench = bench.filter(
      (p) => isPlayerForeignForLeague(p, leagueId) && p.injuryWeeks > 0
    );
    if (injuredForeignBench.length > 0) {
      errors.push(
        `${injuredForeignBench.map((p) => p.lastName).join(', ')} è infortunato e non può andare a referto.`
      );
    }
    warnings.push(
      `Deroga Infortuni attiva (${ruleLabel}): ${healthyItaInClub}/${minIta} locali sani (${injuredItaInClub} infortunato/i). Puoi comunque giocare o convocare un giovane U19.`
    );
  } else {
    if (active.length < minRequiredActive || active.length > maxActive) {
      errors.push(
        `A referto devono esserci ${
          minRequiredActive === maxActive ? `${maxActive}` : `${minRequiredActive}-${maxActive}`
        } giocatori (attuali: ${active.length}).`
      );
    }
    const effectiveMinIta =
      leagueId === 'ITA_A2' ||
      leagueId === 'ITA_B' ||
      leagueId === 'ITA_B2' ||
      leagueId?.startsWith('ITA_B2_')
        ? Math.max(0, active.length - maxForeign)
        : minIta;
    if (itaCount < effectiveMinIta) {
      errors.push(
        leagueId === 'ESP_ACB'
          ? `${ruleLabel} violata: servono almeno ${effectiveMinIta} giocatori formati (cupos) a referto (attuali: ${itaCount}).`
          : `${ruleLabel} violata: servono almeno ${effectiveMinIta} giocatori di formazione italiana a referto (attuali: ${itaCount}).`
      );
    }
    const injuredBench = bench.filter((p) => p.injuryWeeks > 0);
    if (injuredBench.length > 0) {
      errors.push(
        `${injuredBench.map((p) => p.lastName).join(', ')} è infortunato e non può andare a referto.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    injuryExemption,
    activeCount: active.length,
    startersCount: starters.length,
    benchCount: bench.length,
    itaCount,
    foreignCount,
    minIta,
    maxForeign,
    ruleLabel,
  };
}

export function calculateWageBill(roster: Player[]): number {
  return roster.reduce((sum, p) => sum + p.salary, 0);
}

/** Stima i minuti coperti in ogni ruolo: i titolari nel loro slot, la panchina divisa tra primo e secondo ruolo. */
export function estimatePositionMinutes(
  starterSlots: { pos: Position; player: Pick<Player, 'targetMinutes'> | null }[],
  bench: Pick<Player, 'targetMinutes' | 'primaryPosition' | 'secondaryPosition'>[]
): Record<Position, number> {
  const minutes: Record<Position, number> = { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 };
  for (const { pos, player } of starterSlots) minutes[pos] += player?.targetMinutes ?? 0;
  for (const p of bench) {
    const total = p.targetMinutes ?? 0;
    const secondary = p.secondaryPosition ? Math.round(total * 0.25) : 0;
    minutes[p.primaryPosition] += total - secondary;
    if (p.secondaryPosition) minutes[p.secondaryPosition] += secondary;
  }
  return minutes;
}

/** Contratto che finisce a giugno: i prestiti sono esclusi perché il giocatore rientra al suo club. */
export function isContractExpiring(
  player: Pick<Player, 'contractYears' | 'loanedFromTeamId'>
): boolean {
  return !player.loanedFromTeamId && player.contractYears <= 1;
}

export function calculateBuyout(player: Player): number {
  // Buonuscita pari al 45% del valore residuo del contratto
  return Math.round(player.salary * player.contractYears * 0.45);
}

export function calculatePIR(box: Pick<
  PlayerBoxScore,
  'points' | 'rebounds' | 'assists' | 'steals' | 'blocks' | 'fga' | 'fgm' | 'fta' | 'ftm' | 'turnovers' | 'fouls'
>): number {
  const positives = box.points + box.rebounds + box.assists + box.steals + box.blocks;
  const negatives =
    (box.fga - box.fgm) + (box.fta - box.ftm) + box.turnovers + Math.floor(box.fouls * 0.5);
  return positives - negatives;
}

export function formatEuro(amount: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatClock(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function autoBalanceRotationMinutes(roster: Player[]): Player[] {
  const starters = roster.filter((p) => p.rosterSlot === 'starter');
  const bench = roster
    .filter((p) => p.rosterSlot === 'bench')
    .sort((a, b) => (a.benchOrder ?? 99) - (b.benchOrder ?? 99) || b.overall - a.overall);
  const active = [...starters, ...bench];

  if (active.length === 0) {
    return roster.map((p) => ({ ...p, targetMinutes: 0 }));
  }

  const lockedActive = active.filter((p) => p.rotationLocked);
  const unlockedActive = active.filter((p) => !p.rotationLocked);

  const minutesMap = new Map<string, number>();
  let lockedSum = 0;
  for (const p of lockedActive) {
    const kept = Math.max(0, Math.min(40, Math.round(p.targetMinutes ?? 0)));
    minutesMap.set(p.id, kept);
    lockedSum += kept;
  }

  const benchOrderMap = new Map<string, number>();
  bench.forEach((p, idx) => benchOrderMap.set(p.id, idx));

  const targetPool = Math.max(0, 200 - lockedSum);

  if (unlockedActive.length > 0) {
    const weights = new Map<string, number>();
    let totalWeight = 0;
    for (const p of unlockedActive) {
      const isStarter = p.rosterSlot === 'starter';
      const orderIdx = benchOrderMap.get(p.id) ?? 0;
      const base = isStarter ? 28 : Math.max(3, 14 - orderIdx * 1.8);
      const ovrFactor = 0.75 + Math.max(0, p.overall - 55) * 0.012;
      const condFactor = 0.8 + (p.condition / 100) * 0.25;
      const w = Math.max(1, base * ovrFactor * condFactor);
      weights.set(p.id, w);
      totalWeight += w;
    }

    let sum = 0;
    for (const p of unlockedActive) {
      const raw =
        totalWeight > 0
          ? Math.round(((weights.get(p.id) ?? 1) / totalWeight) * targetPool)
          : 0;
      const clamped = Math.max(0, Math.min(40, raw));
      minutesMap.set(p.id, clamped);
      sum += clamped;
    }

    // Aggiusta il resto per arrivare esattamente al monte minuti residuo
    const orderedForAdjust = [...unlockedActive].sort(
      (a, b) => (weights.get(b.id) ?? 0) - (weights.get(a.id) ?? 0)
    );
    let guard = 0;
    while (sum !== targetPool && guard < 300) {
      guard += 1;
      let changed = false;
      for (const p of orderedForAdjust) {
        if (sum === targetPool) break;
        const cur = minutesMap.get(p.id) ?? 0;
        if (sum < targetPool && cur < 40) {
          minutesMap.set(p.id, cur + 1);
          sum += 1;
          changed = true;
        } else if (sum > targetPool && cur > 0) {
          minutesMap.set(p.id, cur - 1);
          sum -= 1;
          changed = true;
        }
      }
      if (!changed) break;
    }
  }

  return roster.map((p) => {
    if (p.rosterSlot === 'reserve') {
      return { ...p, targetMinutes: 0 };
    }
    return {
      ...p,
      targetMinutes: minutesMap.get(p.id) ?? 0,
      benchOrder: p.rosterSlot === 'bench' ? benchOrderMap.get(p.id) ?? 0 : undefined,
    };
  });
}

const ROTATION_POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const POSITION_INDEX: Record<Position, number> = {
  PG: 0,
  SG: 1,
  SF: 2,
  PF: 3,
  C: 4,
};

/**
 * Restituisce i ruoli compatibili per un giocatore:
 * ruolo primario, eventuale ruolo secondario, e i ruoli immediatamente adiacenti (distanza <= 1).
 * Impedisce ad esempio che un Playmaker (PG) finisca a giocare da Ala Grande (PF) o Centro (C).
 */
export function getEligiblePositionsForPlayer(
  player: Pick<Player, 'primaryPosition' | 'secondaryPosition'>
): Position[] {
  const pIdx = POSITION_INDEX[player.primaryPosition];
  return ROTATION_POSITIONS.filter(
    (pos) =>
      pos === player.primaryPosition ||
      pos === player.secondaryPosition ||
      Math.abs(POSITION_INDEX[pos] - pIdx) <= 1
  );
}

export function isPlayerEligibleForSlot(
  player: Pick<Player, 'primaryPosition' | 'secondaryPosition'>,
  slot: Position
): boolean {
  if (player.primaryPosition === slot || player.secondaryPosition === slot) {
    return true;
  }
  return Math.abs(POSITION_INDEX[player.primaryPosition] - POSITION_INDEX[slot]) <= 1;
}

function getSlotFitScore(
  player: Pick<Player, 'primaryPosition' | 'secondaryPosition' | 'overall'>,
  slot: Position
): number {
  if (player.primaryPosition === slot) return player.overall + 16;
  if (player.secondaryPosition === slot) return player.overall + 9;
  const dist = Math.abs(POSITION_INDEX[player.primaryPosition] - POSITION_INDEX[slot]);
  if (dist === 1) return player.overall + 2;
  return player.overall - 40 - dist * 15;
}

/**
 * Seleziona il miglior quintetto base posizionale (PG, SG, SF, PF, C) da una rosa attiva,
 * massimizzando Overall + aderenza al ruolo ed evitando assegnazioni fuori ruolo.
 */
export function selectOptimalStartingLineup(activePool: Player[]): Map<string, Position> {
  if (activePool.length <= 5) {
    const fallback = new Map<string, Position>();
    const used = new Set<Position>();
    for (const p of activePool) {
      const bestPos =
        ROTATION_POSITIONS.filter((pos) => !used.has(pos)).sort(
          (a, b) => getSlotFitScore(p, b) - getSlotFitScore(p, a)
        )[0] ?? 'PG';
      used.add(bestPos);
      fallback.set(p.id, bestPos);
    }
    return fallback;
  }

  // Per ogni slot considera i migliori 6 candidati per punteggio ruolo+OVR
  const candidatesBySlot: Player[][] = ROTATION_POSITIONS.map((slot) =>
    [...activePool]
      .sort((a, b) => getSlotFitScore(b, slot) - getSlotFitScore(a, slot))
      .slice(0, 6)
  );

  let bestScore = -Infinity;
  let bestAssignment: [string, Position][] = [];
  const usedIds = new Set<string>();
  const current: [string, Position][] = [];

  const dfs = (slotIdx: number, accScore: number) => {
    if (slotIdx === 5) {
      if (accScore > bestScore) {
        bestScore = accScore;
        bestAssignment = [...current];
      }
      return;
    }
    const slot = ROTATION_POSITIONS[slotIdx];
    const list = candidatesBySlot[slotIdx];
    for (const p of list) {
      if (usedIds.has(p.id)) continue;
      usedIds.add(p.id);
      current.push([p.id, slot]);
      dfs(slotIdx + 1, accScore + getSlotFitScore(p, slot));
      current.pop();
      usedIds.delete(p.id);
    }
  };

  dfs(0, 0);
  return new Map(bestAssignment);
}

export function autoFixRosterLineup(
  roster: Player[],
  leagueId?: LeagueId,
  lbaFormat: LbaRosterFormat = '6+6'
): Player[] {
  const { minIta, maxForeign, maxActive } = getForeignLimitForLeague(leagueId, lbaFormat);
  const healthy = roster.filter((p) => p.injuryWeeks === 0);
  const injured = roster.filter((p) => p.injuryWeeks > 0);
  const sorted = [...healthy].sort((a, b) => b.overall - a.overall);
  const itaHealthy = sorted.filter((p) => isPlayerLocalForLeague(p, leagueId));

  const selectedIds = new Set<string>();
  const activeList: Player[] = [];

  for (const p of itaHealthy.slice(0, Math.min(minIta, maxActive))) {
    activeList.push(p);
    selectedIds.add(p.id);
  }
  let currentForeign = 0;
  for (const p of sorted) {
    if (activeList.length >= maxActive) break;
    if (selectedIds.has(p.id)) continue;
    if (isPlayerForeignForLeague(p, leagueId)) {
      if (currentForeign >= maxForeign) continue;
      currentForeign += 1;
    }
    activeList.push(p);
    selectedIds.add(p.id);
  }

  const starterSlotMap = selectOptimalStartingLineup(activeList);
  const benchIds = new Set(
    activeList.filter((p) => !starterSlotMap.has(p.id)).map((p) => p.id)
  );
  const assignedIds = new Set<string>();

  const mapped = [...healthy, ...injured].map((p) => {
    if (assignedIds.has(p.id)) {
      return {
        ...p,
        rosterSlot: 'reserve' as const,
        starterSlot: undefined,
      };
    }
    const sSlot = starterSlotMap.get(p.id);
    if (sSlot) {
      assignedIds.add(p.id);
      return {
        ...p,
        rosterSlot: 'starter' as const,
        starterSlot: sSlot,
      };
    }
    const isBench = benchIds.has(p.id);
    if (isBench) assignedIds.add(p.id);
    return {
      ...p,
      rosterSlot: isBench ? ('bench' as const) : ('reserve' as const),
      starterSlot: undefined,
    };
  });

  return normalizeTeamRotationSlots(mapped);
}

/**
 * Riempie automaticamente eventuali buchi in quintetto e panchina fino a maxActive
 * rispettando i giocatori bloccati (`rotationLocked`) e i limiti regolamentari,
 * quindi bilancia i minuti residui fino a 200.
 */
export function autoFillAndBalanceUserRotation(
  roster: Player[],
  leagueId?: LeagueId,
  lbaFormat: LbaRosterFormat = '6+6'
): Player[] {
  const { minIta, maxForeign, maxActive } = getForeignLimitForLeague(leagueId, lbaFormat);

  // 1. Mantieni i giocatori bloccati esattamente nello slot attuale
  const lockedActive = roster.filter(
    (p) => p.rotationLocked && p.rosterSlot !== 'reserve'
  );
  const lockedIds = new Set(lockedActive.map((p) => p.id));

  // Slot del quintetto già occupati da starter bloccati
  const occupiedStarterSlots = new Set<Position>();
  const lockedStarters: { player: Player; slot: Position }[] = [];
  for (const p of lockedActive) {
    if (p.rosterSlot === 'starter') {
      const slot = p.starterSlot ?? p.primaryPosition;
      if (!occupiedStarterSlots.has(slot)) {
        occupiedStarterSlots.add(slot);
        lockedStarters.push({ player: p, slot });
      }
    }
  }

  // 2. Costruisci il pool attivo fino a maxActive (partendo dai bloccati)
  const activeList: Player[] = [...lockedActive];
  const activeIds = new Set<string>(lockedIds);
  let foreignCount = lockedActive.filter((p) => isPlayerForeignForLeague(p, leagueId)).length;
  let itaCount = lockedActive.filter((p) => isPlayerLocalForLeague(p, leagueId)).length;

  // Candidati sani non bloccati: prima chi è già convocato (starter/bench), poi le riserve
  const unlockedHealthy = roster
    .filter((p) => !lockedIds.has(p.id) && p.injuryWeeks === 0)
    .sort((a, b) => {
      const aActiveRank = a.rosterSlot !== 'reserve' ? 1 : 0;
      const bActiveRank = b.rosterSlot !== 'reserve' ? 1 : 0;
      return bActiveRank - aActiveRank || b.overall - a.overall;
    });

  // Se mancano ancora giocatori di formazione locale per minIta, priorità a loro
  const missingIta = Math.max(0, minIta - itaCount);
  if (missingIta > 0) {
    const localPool = unlockedHealthy.filter((p) => isPlayerLocalForLeague(p, leagueId));
    for (const p of localPool) {
      if (activeList.length >= maxActive || itaCount >= minIta) break;
      if (activeIds.has(p.id)) continue;
      activeList.push(p);
      activeIds.add(p.id);
      itaCount += 1;
    }
  }

  for (const p of unlockedHealthy) {
    if (activeList.length >= maxActive) break;
    if (activeIds.has(p.id)) continue;
    const isForeign = isPlayerForeignForLeague(p, leagueId);
    const isLocal = isPlayerLocalForLeague(p, leagueId);
    if (isForeign && foreignCount >= maxForeign) continue;
    if (isForeign) foreignCount += 1;
    if (isLocal) itaCount += 1;
    activeList.push(p);
    activeIds.add(p.id);
  }

  // 3. Assegna gli slot mancanti del quintetto scegliendo il miglior fit tra gli attivi non bloccati
  const unlockedActive = activeList.filter((p) => !lockedIds.has(p.id));
  const assignedStarterMap = new Map<string, Position>();
  for (const { player, slot } of lockedStarters) {
    assignedStarterMap.set(player.id, slot);
  }

  // Prima conserva eventuali starter non bloccati se il loro slot è ancora libero e sono sani
  const remainingSlots = ROTATION_POSITIONS.filter((pos) => !occupiedStarterSlots.has(pos));
  const usedUnlockedStarterIds = new Set<string>();
  for (const pos of [...remainingSlots]) {
    const existing = unlockedActive.find(
      (p) =>
        p.rosterSlot === 'starter' &&
        (p.starterSlot ?? p.primaryPosition) === pos &&
        !usedUnlockedStarterIds.has(p.id)
    );
    if (existing) {
      assignedStarterMap.set(existing.id, pos);
      usedUnlockedStarterIds.add(existing.id);
      occupiedStarterSlots.add(pos);
    }
  }

  // Riempi eventuali slot vuoti rimasti con i migliori candidati non bloccati
  const stillMissingSlots = ROTATION_POSITIONS.filter((pos) => !occupiedStarterSlots.has(pos));
  for (const pos of stillMissingSlots) {
    const candidates = unlockedActive
      .filter((p) => !usedUnlockedStarterIds.has(p.id))
      .sort((a, b) => getSlotFitScore(b, pos) - getSlotFitScore(a, pos));
    if (candidates[0]) {
      assignedStarterMap.set(candidates[0].id, pos);
      usedUnlockedStarterIds.add(candidates[0].id);
      occupiedStarterSlots.add(pos);
    }
  }

  // 4. Ricostruisci roster mantenendo inalterati i bloccati
  const updated = roster.map((p) => {
    if (p.rotationLocked) return p;
    if (!activeIds.has(p.id)) {
      return {
        ...p,
        rosterSlot: 'reserve' as const,
        starterSlot: undefined,
        benchOrder: undefined,
        targetMinutes: 0,
      };
    }
    const starterSlot = assignedStarterMap.get(p.id);
    if (starterSlot) {
      return {
        ...p,
        rosterSlot: 'starter' as const,
        starterSlot,
        benchOrder: undefined,
      };
    }
    return {
      ...p,
      rosterSlot: 'bench' as const,
      starterSlot: undefined,
    };
  });

  return autoBalanceRotationMinutes(normalizeTeamRotationSlots(updated));
}

/**
 * Adatta automaticamente le rotazioni quando uno o più giocatori risultano infortunati:
 * sposta gli infortunati in tribuna (0 minuti), promuove i migliori sostituti sani
 * rispettando i limiti ITA/STR della lega e ribilancia i 200 minuti.
 */
export function autoAdjustRotationsForInjuries(
  roster: Player[],
  leagueId?: LeagueId,
  lbaFormat: LbaRosterFormat = '6+6'
): { roster: Player[]; changed: boolean; replacedNames: string[] } {
  const injuredActive = roster.filter(
    (p) => p.injuryWeeks > 0 && (p.rosterSlot !== 'reserve' || (p.targetMinutes ?? 0) > 0)
  );
  const healthyStarters = roster.filter(
    (p) => p.rosterSlot === 'starter' && p.injuryWeeks === 0
  );

  if (injuredActive.length === 0 && healthyStarters.length >= 5) {
    return { roster, changed: false, replacedNames: [] };
  }

  const replacedNames = injuredActive.map((p) => `${p.firstName[0]}. ${p.lastName}`);
  const { minIta, maxForeign, maxActive } = getForeignLimitForLeague(leagueId, lbaFormat);

  // 1. Sposta tutti gli infortunati in reserve con 0 minuti
  let nextRoster = roster.map((p) =>
    p.injuryWeeks > 0
      ? { ...p, rosterSlot: 'reserve' as const, targetMinutes: 0, benchOrder: undefined }
      : p
  );

  // 2. Se mancano titolari sani (< 5), promuovi dalla panchina (o dalle riserve sane conformi)
  const injuredStarterPositions = injuredActive
    .filter((p) => p.rosterSlot === 'starter')
    .map((p) => p.primaryPosition);

  let currentStarters = nextRoster.filter((p) => p.rosterSlot === 'starter' && p.injuryWeeks === 0);
  while (currentStarters.length < 5) {
    const neededPos = injuredStarterPositions.shift();
    const benchCandidates = nextRoster
      .filter((p) => p.rosterSlot === 'bench' && p.injuryWeeks === 0)
      .sort((a, b) => {
        const aMatch = neededPos && a.primaryPosition === neededPos ? 1 : 0;
        const bMatch = neededPos && b.primaryPosition === neededPos ? 1 : 0;
        if (bMatch !== aMatch) return bMatch - aMatch;
        return b.overall - a.overall;
      });

    const activeNow = nextRoster.filter((p) => p.rosterSlot !== 'reserve');
    const activeForeignNow = activeNow.filter(
      (p) => isPlayerForeignForLeague(p, leagueId)
    ).length;
    const activeItaNow = activeNow.filter((p) =>
      isPlayerLocalForLeague(p, leagueId)
    ).length;
    const reserveCandidates = nextRoster
      .filter(
        (p) =>
          p.rosterSlot === 'reserve' &&
          p.injuryWeeks === 0 &&
          (!isPlayerForeignForLeague(p, leagueId) || activeForeignNow < maxForeign)
      )
      .sort((a, b) => {
        const aLoc = isPlayerLocalForLeague(a, leagueId);
        const bLoc = isPlayerLocalForLeague(b, leagueId);
        if (activeItaNow < minIta && aLoc !== bLoc) {
          return aLoc ? -1 : 1;
        }
        return b.overall - a.overall;
      });

    const chosen = benchCandidates[0] ?? reserveCandidates[0];
    if (!chosen) break;
    nextRoster = nextRoster.map((p) =>
      p.id === chosen.id ? { ...p, rosterSlot: 'starter' as const, benchOrder: undefined } : p
    );
    currentStarters = nextRoster.filter((p) => p.rosterSlot === 'starter' && p.injuryWeeks === 0);
  }

  // 3. Riempi eventuali posti vuoti in panchina (fino a maxActive attivi) rispettando il limite ITA/STR
  let activePlayers = nextRoster.filter((p) => p.rosterSlot !== 'reserve');
  if (activePlayers.length < maxActive) {
    let foreignCount = activePlayers.filter(
      (x) => isPlayerForeignForLeague(x, leagueId)
    ).length;
    let itaCount = activePlayers.filter((x) =>
      isPlayerLocalForLeague(x, leagueId)
    ).length;
    const reserveHealthy = nextRoster
      .filter((p) => p.rosterSlot === 'reserve' && p.injuryWeeks === 0)
      .sort((a, b) => {
        const aLoc = isPlayerLocalForLeague(a, leagueId);
        const bLoc = isPlayerLocalForLeague(b, leagueId);
        if (itaCount < minIta && aLoc !== bLoc) {
          return aLoc ? -1 : 1;
        }
        return b.overall - a.overall;
      });
    for (const candidate of reserveHealthy) {
      if (activePlayers.length >= maxActive) break;
      const candLoc = isPlayerLocalForLeague(candidate, leagueId);
      const candForeign = isPlayerForeignForLeague(candidate, leagueId);
      if (
        candForeign &&
        (foreignCount >= maxForeign || (itaCount < minIta && maxActive - activePlayers.length <= minIta - itaCount))
      ) {
        continue;
      }
      nextRoster = nextRoster.map((p) =>
        p.id === candidate.id ? { ...p, rosterSlot: 'bench' as const } : p
      );
      if (candLoc) itaCount += 1;
      if (candForeign) foreignCount += 1;
      activePlayers = nextRoster.filter((p) => p.rosterSlot !== 'reserve');
    }
  } else if (activePlayers.length > maxActive) {
    let toRemove = activePlayers.length - maxActive;
    let excessForeign = Math.max(
      0,
      activePlayers.filter((x) => isPlayerForeignForLeague(x, leagueId)).length -
        maxForeign
    );
    const demoteOrder = nextRoster
      .filter((p) => p.rosterSlot === 'bench')
      .sort((a, b) => {
        const aFor = isPlayerForeignForLeague(a, leagueId);
        const bFor = isPlayerForeignForLeague(b, leagueId);
        if (excessForeign > 0 && aFor !== bFor) {
          return aFor ? -1 : 1;
        }
        return a.overall - b.overall;
      });
    const demoteIds = new Set<string>();
    for (const cand of demoteOrder) {
      if (toRemove <= 0) break;
      demoteIds.add(cand.id);
      toRemove -= 1;
      if (isPlayerForeignForLeague(cand, leagueId) && excessForeign > 0) excessForeign -= 1;
    }
    nextRoster = nextRoster.map((p) =>
      demoteIds.has(p.id)
        ? { ...p, rosterSlot: 'reserve' as const, targetMinutes: 0, benchOrder: undefined }
        : p
    );
  }

  // 4. Normalizza slot e ribilancia i 200 minuti tra i giocatori sani attivi
  const balanced = normalizeTeamRotationSlots(autoBalanceRotationMinutes(nextRoster));
  return { roster: balanced, changed: true, replacedNames };
}

export function normalizeTeamRotationSlots(roster: Player[]): Player[] {
  const starters = roster.filter((p) => p.rosterSlot === 'starter');
  const starterSlotById = new Map<string, Position>();
  const usedPos = new Set<Position>();

  for (const p of starters) {
    if (p.starterSlot && !usedPos.has(p.starterSlot) && isPlayerEligibleForSlot(p, p.starterSlot)) {
      usedPos.add(p.starterSlot);
      starterSlotById.set(p.id, p.starterSlot);
    }
  }
  for (const p of starters) {
    if (starterSlotById.has(p.id)) continue;
    if (!usedPos.has(p.primaryPosition)) {
      usedPos.add(p.primaryPosition);
      starterSlotById.set(p.id, p.primaryPosition);
    }
  }
  for (const p of starters) {
    if (starterSlotById.has(p.id)) continue;
    if (p.secondaryPosition && !usedPos.has(p.secondaryPosition)) {
      usedPos.add(p.secondaryPosition);
      starterSlotById.set(p.id, p.secondaryPosition);
    }
  }
  for (const p of starters) {
    if (starterSlotById.has(p.id)) continue;
    const freePos = ROTATION_POSITIONS.filter((pos) => !usedPos.has(pos)).sort(
      (a, b) => getSlotFitScore(p, b) - getSlotFitScore(p, a)
    )[0];
    if (freePos) {
      usedPos.add(freePos);
      starterSlotById.set(p.id, freePos);
    }
  }

  const benchSorted = roster
    .filter((p) => p.rosterSlot === 'bench')
    .sort((a, b) => (a.benchOrder ?? 99) - (b.benchOrder ?? 99) || b.overall - a.overall);
  const benchOrderById = new Map(benchSorted.map((p, i) => [p.id, i]));

  return roster.map((p) => {
    if (p.rosterSlot === 'starter') {
      return {
        ...p,
        starterSlot: starterSlotById.get(p.id),
        benchOrder: undefined,
      };
    }
    if (p.rosterSlot === 'bench') {
      return {
        ...p,
        starterSlot: undefined,
        benchOrder: benchOrderById.get(p.id) ?? 0,
      };
    }
    return {
      ...p,
      starterSlot: undefined,
      benchOrder: undefined,
    };
  });
}
