export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';

export const ALL_NATIONALITIES = [
  'ITA',
  'USA',
  'GRE',
  'ESP',
  'FRA',
  'SRB',
  'TUR',
  'GER',
  'LTU',
  'ARG',
  'SLO',
  'CRO',
  'LAT',
  'CAN',
  'AUS',
  'BRA',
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
  'SEN',
  'NGA',
  'ANG',
  'CMR',
  'CIV',
  'SSD',
  'DOM',
  'PUR',
  'NZL',
  'ARM',
  'AZE',
  'BAH',
  'BAR',
  'CGO',
  'COD',
  'CPV',
  'CUB',
  'GAB',
  'GHA',
  'GUI',
  'IRI',
  'IRL',
  'ISL',
  'JAM',
  'LBN',
  'MAD',
  'MEX',
  'MLI',
  'NOR',
  'RSA',
  'SVK',
  'TOG',
  'URU',
  'ALG',
  'AUT',
  'BEN',
  'CAF',
  'CHN',
  'COL',
  'EGY',
  'GAM',
  'GRN',
  'JPN',
  'LCA',
  'IRN',
  'BRB',
  'CHI',
  'SUI',
  'MAR',
  'BLR',
  'HAI',
  'POR',
  'ISV',
  'RUS',
  'PAN',
] as const;

export type Nationality = (typeof ALL_NATIONALITIES)[number];

export type MinutePriority = 'Alta' | 'Media' | 'Bassa';

export type RosterSlot = 'starter' | 'bench' | 'reserve';

export type ContractRole =
  | 'Stella della squadra'
  | 'Titolare fisso'
  | 'Sesto uomo'
  | 'Giocatore di rotazione';

export type ContractOptionType = 'none' | 'player_option' | 'team_option';

export interface ContractClausesInput {
  contractOption?: ContractOptionType;
  promotionBonus?: number;
  titleBonus?: number;
}

export interface YouthSeasonStats {
  gamesPlayed: number;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  pir: number;
}

export type PlayerPersonality =
  | 'Leader'
  | 'Professionista'
  | 'Egocentrico'
  | 'Giovane ambizioso'
  | 'Mercenario'
  | 'Fedele alla maglia'
  | 'Uomo spogliatoio';

export type PlayerShortTermGoal =
  | 'vincere_titolo'
  | 'salto_categoria'
  | 'ruolo_centrale'
  | 'massimizzare_ingaggio'
  | 'minutaggio_crescita'
  | 'stabilita_familiare';

export type TrainingFocus =
  | 'Tiro e Spaziature'
  | 'Difesa di Squadra'
  | 'Condizione Fisica'
  | 'Tattica Pre-Partita'
  | 'Scarico / Riposo';

export type TrainingIntensity = 'Leggera' | 'Moderata' | 'Intensa';

export interface TrainingPlan {
  focus: TrainingFocus;
  intensity: TrainingIntensity;
}

export type IndividualTrainingFocus =
  | 'Nessuno'
  | 'Tiro da 3'
  | 'Tiro da 2 & Finalizzazione'
  | 'Difesa & Rimbalzi'
  | 'Palleggio & Passaggio'
  | 'Atletismo & Resistenza'
  | 'Nuovo Ruolo';

export type IndividualTrainingDuration = '1_week' | '2_weeks' | '1_month';

export interface IndividualTrainingProgram {
  focus: Exclude<IndividualTrainingFocus, 'Nessuno'>;
  intensity: TrainingIntensity;
  duration: IndividualTrainingDuration;
  totalDays: number;
  daysCompleted: number;
  startedAt: string;
  targetPosition?: Position;
  accumulatedWork: number;
}

export interface PlayerAttributes {
  // Attacco
  threePoint: number;
  twoPoint: number;
  freeThrow: number;
  passing: number;
  ballHandling: number;
  finishing: number;
  // Difesa
  perimeterDef: number;
  postDef: number;
  blocks: number;
  steals: number;
  // Fisico / Mentale
  athleticism: number;
  rebounding: number;
  stamina: number;
  basketballIQ: number;
}

export interface ShotChartAttempt {
  /** Coordinate X su metà campo offensiva destra (50..100, canestro ~94.4) */
  hx: number;
  /** Coordinate Y (0..100, centro 50) */
  hy: number;
  made: boolean;
  pts: 2 | 3;
}

export interface PlayerSeasonStats {
  gamesPlayed: number;
  gamesStarted: number;
  minutes: number;
  points: number;
  rebounds: number;
  oreb: number;
  dreb: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  pir: number;
  shotChart?: ShotChartAttempt[];
}

export interface PlayerGameLogEntry {
  gameId: string;
  round: number;
  opponentShort: string;
  isHome: boolean;
  teamScore: number;
  oppScore: number;
  won: boolean;
  starter: boolean;
  minutes: number;
  points: number;
  rebounds: number;
  oreb: number;
  dreb: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  pir: number;
}

export interface CareerHistoryEntry {
  seasonLabel: string;
  teamName: string;
  league: string;
  gamesPlayed: number;
  gamesStarted?: number;
  ppg: number;
  rpg: number;
  apg: number;
  pir: number;
  minutes?: number;
  points?: number;
  rebounds?: number;
  oreb?: number;
  dreb?: number;
  assists?: number;
  steals?: number;
  blocks?: number;
  turnovers?: number;
  fgm?: number;
  fga?: number;
  tpm?: number;
  tpa?: number;
  ftm?: number;
  fta?: number;
  pirTotal?: number;
}

export interface PlayerSeasonStint {
  teamId: string;
  teamName: string;
  league: string;
  stats: PlayerSeasonStats;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  jerseyNumber: number;
  age: number;
  birthDate: string;
  heightCm: number;
  weightKg: number;
  nationality: Nationality;
  /** Eventuale seconda nazionalità sportiva/naturalizzazione (es. Larkin USA -> TUR) */
  naturalizedNationality?: Nationality;
  /** True se di formazione locale (Italia se formationCountry è assente o 'ITA') */
  isItalianFormation: boolean;
  /** Paese in cui il giocatore ha maturato la formazione giovanile (default 'ITA' se isItalianFormation) */
  formationCountry?: Nationality;
  primaryPosition: Position;
  secondaryPosition: Position | null;
  /** Stipendio annuo in Euro */
  salary: number;
  /** Durata residua contratto (1, 2 o 3 anni) */
  contractYears: 1 | 2 | 3;
  /** True se il contratto prevede clausola di uscita gratuita dopo 6 mesi */
  sixMonthExitClause?: boolean;
  /** Data ISO di firma del contratto (per verificare la maturazione dei 6 mesi) */
  contractSignedDate?: string;
  /** Condizione fisica 0-100 */
  condition: number;
  /** Morale individuale 1-100 */
  morale: number;
  personality: PlayerPersonality;
  /** Obiettivo di carriera a breve termine */
  shortTermGoal?: PlayerShortTermGoal;
  /** Propensione agli infortuni 1-100 */
  injuryProneness: number;
  /** Ruolo garantito nel contratto */
  promisedRole?: ContractRole;
  /** Eventuale opzione di uscita/estensione sull'ultimo anno contrattuale */
  contractOption?: ContractOptionType;
  /** Bonus promozione in categoria superiore (Euro, una tantum da Cassa) */
  promotionBonus?: number;
  /** Bonus vittoria campionato / titolo (Euro, una tantum da Cassa) */
  titleBonus?: number;
  /** Ultimo anno sportivo in cui il giocatore ha già firmato un'estensione anticipata */
  extendedSeasonYear?: number;
  /** Clausola di buyout per uscita anticipata */
  buyoutClause?: number;
  /** True se il giocatore è stato messo sul mercato (lista trasferimenti) */
  onTransferList?: boolean;
  /** True se il giocatore è stato inserito in Lista Prestiti */
  onLoanList?: boolean;
  /** Focus di allenamento individuale settimanale */
  individualFocus?: IndividualTrainingFocus;
  /** Programma individuale strutturato (durata x intensità o apprendimento ruolo) */
  trainingProgram?: IndividualTrainingProgram | null;
  /** ID club proprietario se il giocatore è in prestito */
  loanedFromTeamId?: string;
  /** Nome club proprietario se il giocatore è in prestito */
  loanedFromTeamName?: string;
  /** Stipendio originale presso il club proprietario (ripristinato al rientro) */
  loanOriginalSalary?: number;
  /** Eventuale prezzo fissato per il diritto di riscatto a titolo definitivo */
  loanBuyoutOption?: number;
  /** True se il giovane in prestito deve rientrare nel settore giovanile U19 a fine stagione */
  loanReturnToYouth?: boolean;
  /** True se slot e minutaggio del giocatore sono bloccati durante il bilanciamento automatico */
  rotationLocked?: boolean;
  /** Settimane di infortunio residue (0 = sano) */
  injuryWeeks: number;
  injuryDescription?: string;
  attributes: PlayerAttributes;
  overall: number;
  /** Potenziale massimo stimato (1-99), sempre >= overall in fase di crescita */
  potential?: number;
  /** Variazione di Overall nell'ultimo passaggio di stagione (es. +3 o -2) */
  lastOvrDelta?: number;
  rosterSlot: RosterSlot;
  /** Posizione specifica assegnata nel quintetto titolare (PG, SG, SF, PF, C) */
  starterSlot?: Position;
  minutePriority: MinutePriority;
  /** Minuti target per partita (0-40, totale squadra = 200) */
  targetMinutes?: number;
  /** Ordine di rotazione in panchina (0 = 6° uomo .. 6 = 12° uomo) */
  benchOrder?: number;
  seasonStats: PlayerSeasonStats;
  /** Spezzoni statistici della stagione corrente con squadre precedenti (dopo trasferimenti/svincoli) */
  seasonStints?: PlayerSeasonStint[];
  /** Ultimo campionato noto (per filtri Free Agent / provenienza) */
  lastLeague?: string;
  gameLog: PlayerGameLogEntry[];
  careerHistory: CareerHistoryEntry[];
  /** Statistiche accumulate nel Campionato / NextGen Cup U19 */
  youthStats?: YouthSeasonStats;
}
