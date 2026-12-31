import { Nationality, PlayerAttributes, PlayerPersonality } from '../types';
import {
  AttributeCondition,
  EMPTY_PLAYER_FILTERS,
  FilterAttribute,
  getSeasonAverage,
  getVisibleAttribute,
  getVisiblePotential,
  IndexedPlayer,
  PlayerFilterContext,
  PlayerFilters,
  PlayerSortKey,
  ValueRange,
} from './playerFilters';
import { PlayerTraitId } from './scoutingEngine';

export const FILTER_ATTRIBUTE_LABELS: Record<FilterAttribute, string> = {
  threePoint: 'Tiro da 3',
  twoPoint: 'Tiro da 2',
  freeThrow: 'Tiri liberi',
  finishing: 'Finalizzazione',
  passing: 'Passaggi',
  ballHandling: 'Palleggio',
  playmaking: 'Regia (media)',
  perimeterDef: 'Difesa perimetrale',
  postDef: 'Difesa interna',
  defense: 'Difesa (media)',
  blocks: 'Stoppate',
  steals: 'Palle rubate',
  rebounding: 'Rimbalzi',
  athleticism: 'Atletismo',
  stamina: 'Resistenza',
  basketballIQ: 'QI cestistico',
} satisfies Record<keyof PlayerAttributes | 'defense' | 'playmaking', string>;

export const TRAIT_LABELS: Record<PlayerTraitId, string> = {
  shooter_3pt: 'Cecchino da 3',
  playmaker: 'Regista',
  slasher: 'Penetratore',
  lockdown: 'Difensore sulla palla',
  rim_protector: 'Protettore del ferro',
  rebounder: 'Rimbalzista',
  athlete: 'Atleta esplosivo',
  motor: 'Motore infinito',
};

export const PERSONALITIES: PlayerPersonality[] = [
  'Leader',
  'Professionista',
  'Uomo spogliatoio',
  'Fedele alla maglia',
  'Giovane ambizioso',
  'Egocentrico',
  'Mercenario',
];

export interface ActiveFilter {
  id: string;
  label: string;
  /** Modifica che toglie solo questo filtro */
  clear: Partial<PlayerFilters>;
}

const thousands = (value: number) =>
  `${(value / 1000).toLocaleString('it-IT', { maximumFractionDigits: 1 })}k €`;

function describeRange(
  label: string,
  min: number | null,
  max: number | null,
  format: (value: number) => string = String
): string {
  if (min !== null && max !== null) return `${label} ${format(min)}–${format(max)}`;
  return min !== null ? `${label} da ${format(min)}` : `${label} fino a ${format(max ?? 0)}`;
}

/** Filtri impostati, uno per etichetta. */
export function describeActiveFilters(
  f: PlayerFilters,
  labels: { local: string; country: (code: Nationality) => string }
): ActiveFilter[] {
  const out: ActiveFilter[] = [];
  const add = (id: string, label: string, keys: (keyof PlayerFilters)[]) =>
    out.push({
      id,
      label,
      clear: Object.fromEntries(keys.map((key) => [key, EMPTY_PLAYER_FILTERS[key]])),
    });
  const range = (
    label: string,
    minKey: 'minAge' | 'minHeight' | 'minOverall' | 'minSalary',
    maxKey: 'maxAge' | 'maxHeight' | 'maxOverall' | 'maxSalary',
    format?: (value: number) => string
  ) => {
    if (f[minKey] !== null || f[maxKey] !== null) {
      add(minKey, describeRange(label, f[minKey], f[maxKey], format), [minKey, maxKey]);
    }
  };

  if (f.query.trim()) add('query', `"${f.query.trim()}"`, ['query']);
  if (f.positions.length > 0) {
    add('positions', `${f.positions.join(', ')}${f.includeSecondary ? '' : ' (solo primo ruolo)'}`, [
      'positions',
      'includeSecondary',
    ]);
  }
  if (f.origin !== 'ALL') add('origin', f.origin === 'LOCAL' ? labels.local : 'Solo stranieri', ['origin']);
  if (f.nationality !== 'ALL') add('nationality', labels.country(f.nationality), ['nationality']);
  range('Età', 'minAge', 'maxAge');
  range('Altezza', 'minHeight', 'maxHeight', (v) => `${v} cm`);
  range('OVR', 'minOverall', 'maxOverall');
  if (f.minPotential !== null) add('minPotential', `Potenziale da ${f.minPotential}`, ['minPotential']);
  if (f.minGrowth !== null) add('minGrowth', `Crescita da +${f.minGrowth}`, ['minGrowth']);
  f.attributes.forEach((condition, index) =>
    out.push({
      id: `attribute_${condition.attribute}`,
      label: `${FILTER_ATTRIBUTE_LABELS[condition.attribute]} da ${condition.min}`,
      clear: { attributes: f.attributes.filter((_, i) => i !== index) },
    })
  );
  if (f.trait !== 'ALL') add('trait', TRAIT_LABELS[f.trait], ['trait']);
  if (f.personality !== 'ALL') add('personality', f.personality, ['personality']);
  range('Ingaggio', 'minSalary', 'maxSalary', thousands);
  if (f.maxBuyout !== null) add('maxBuyout', `Clausola fino a ${thousands(f.maxBuyout)}`, ['maxBuyout']);
  if (f.contract !== 'ALL') {
    const contractLabels = {
      EXPIRING: 'In scadenza o svincolato',
      MULTI: 'Contratto pluriennale',
      LOAN: 'In prestito',
    };
    add('contract', contractLabels[f.contract], ['contract']);
  }
  if (f.minGames !== null) add('minGames', `Almeno ${f.minGames} partite`, ['minGames']);
  if (f.minPoints !== null) add('minPoints', `Almeno ${f.minPoints} punti`, ['minPoints']);
  if (f.minRebounds !== null) add('minRebounds', `Almeno ${f.minRebounds} rimbalzi`, ['minRebounds']);
  if (f.minAssists !== null) add('minAssists', `Almeno ${f.minAssists} assist`, ['minAssists']);
  if (f.minPir !== null) add('minPir', `Valutazione da ${f.minPir}`, ['minPir']);
  if (f.onlyHealthy) add('onlyHealthy', 'Solo sani', ['onlyHealthy']);
  if (f.scouting !== 'ALL') {
    add('scouting', f.scouting === 'KNOWN' ? 'Già osservati' : 'Da osservare', ['scouting']);
  }
  if (f.onlyShortlist) add('onlyShortlist', 'In lista', ['onlyShortlist']);
  return out;
}

export interface SearchPreset {
  id: string;
  label: string;
  hint: string;
  filters: Partial<PlayerFilters>;
  sortKey: PlayerSortKey;
}

/** Ricerche pronte, tarate sul livello medio del campionato dell'utente. */
export function getSearchPresets(leagueOverall: number, averageSalary: number): SearchPreset[] {
  const attributes = (...list: [FilterAttribute, number][]): AttributeCondition[] =>
    list.map(([attribute, bonus]) => ({ attribute, min: Math.min(90, leagueOverall + bonus) }));
  const cheapSalary = Math.max(1000, Math.round((averageSalary * 0.6) / 500) * 500);
  return [
    {
      id: 'talents',
      label: 'Giovani talenti',
      hint: 'Fino a 22 anni con almeno 8 punti di crescita',
      filters: { maxAge: 22, minGrowth: 8 },
      sortKey: 'potential',
    },
    {
      id: 'starters',
      label: 'Pronti subito',
      hint: 'Sani e sopra il livello medio del tuo campionato',
      filters: { minOverall: leagueOverall + 3, onlyHealthy: true },
      sortKey: 'overall',
    },
    {
      id: 'shooters',
      label: 'Tiratori',
      hint: 'Tiro da 3 sopra la media del tuo campionato',
      filters: { attributes: attributes(['threePoint', 5]) },
      sortKey: 'threePoint',
    },
    {
      id: 'playmakers',
      label: 'Registi',
      hint: 'Play e guardie con regia sopra la media',
      filters: { positions: ['PG', 'SG'], attributes: attributes(['playmaking', 5]) },
      sortKey: 'overall',
    },
    {
      id: 'defenders',
      label: 'Difensori',
      hint: 'Difesa perimetrale o interna sopra la media',
      filters: { attributes: attributes(['defense', 4]) },
      sortKey: 'defense',
    },
    {
      id: 'bigs',
      label: 'Lunghi a rimbalzo',
      hint: 'Ali grandi e centri da 203 cm forti a rimbalzo',
      filters: { positions: ['PF', 'C'], minHeight: 203, attributes: attributes(['rebounding', 5]) },
      sortKey: 'rebounding',
    },
    {
      id: 'cheap',
      label: 'Buoni e poco costosi',
      hint: 'Livello del tuo campionato a un ingaggio ben sotto la media della tua rosa',
      filters: { minOverall: leagueOverall - 1, maxSalary: cheapSalary },
      sortKey: 'overall',
    },
  ];
}

/** Intervallo di stipendio stimato, con i decimali quando la cifra è bassa. */
export function formatSalaryEstimate({ min, max }: ValueRange): string {
  if (min >= 1_000_000) {
    const millions = (value: number) => (value / 1_000_000).toFixed(1).replace('.', ',');
    return `${millions(min)}-${millions(max)} mln €`;
  }
  const text = (value: number) =>
    (value / 1000).toLocaleString('it-IT', { maximumFractionDigits: value < 15000 ? 1 : 0 });
  return `${text(min)}-${text(max)}k €`;
}

const formatRange = ({ min, max }: ValueRange) => (min === max ? String(min) : `${min}-${max}`);

/** Valori richiesti dai filtri (o dall'ordinamento) che la tabella non mostra già in colonna. */
export function getFilterHighlights(
  item: IndexedPlayer,
  f: PlayerFilters,
  sortKey: PlayerSortKey,
  ctx: PlayerFilterContext,
  columns: readonly (FilterAttribute | 'potential')[]
): string[] {
  const { player } = item;
  const out: string[] = [];
  const average = (stat: Parameters<typeof getSeasonAverage>[1], label: string) =>
    out.push(`${getSeasonAverage(player, stat).toFixed(1).replace('.', ',')} ${label}`);

  if (
    !columns.includes('potential') &&
    (f.minPotential !== null || f.minGrowth !== null || sortKey === 'potential')
  ) {
    out.push(`Potenziale ${formatRange(getVisiblePotential(item, ctx))}`);
  }
  for (const { attribute } of f.attributes) {
    if (columns.includes(attribute)) continue;
    out.push(`${FILTER_ATTRIBUTE_LABELS[attribute]} ${formatRange(getVisibleAttribute(item, attribute, ctx))}`);
  }
  if (f.minHeight !== null || f.maxHeight !== null || sortKey === 'height') out.push(`${player.heightCm} cm`);
  if (f.minPoints !== null || sortKey === 'points') average('points', 'punti');
  if (f.minRebounds !== null || sortKey === 'reboundsPerGame') average('rebounds', 'rimbalzi');
  if (f.minAssists !== null || sortKey === 'assists') average('assists', 'assist');
  if (f.minPir !== null || sortKey === 'pir') average('pir', 'valutazione');
  return out;
}
