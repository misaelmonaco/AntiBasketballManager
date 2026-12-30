import { LeagueId, PlayoffSeries, StandingRow } from '../types';

/**
 * Leghe con una formula playoff propria. Le altre usano quella comune: prime 8, quarti,
 * semifinali e finale al meglio delle 5 (campo 2-2-1).
 */
interface LeaguePlayoffFormat {
  /** Spareggi a gara secca per gli ultimi due posti ai quarti (7ª–8ª e 9ª–10ª). */
  hasPlayIn: boolean;
  /** Partite per turno: 1 = gara secca, 2 = andata e ritorno a somma punti. */
  bestOf: Record<'Quarti' | 'Semifinali' | 'Finale', number>;
  /** Formula in breve, per il titolo del calendario. */
  summary: string;
  /** Spiegazione sopra il tabellone. */
  description: string;
  /** Notizia di fine stagione regolare. */
  newsTitle: string;
  newsBody: string;
}

const FORMATS: Partial<Record<LeagueId, LeaguePlayoffFormat>> = {
  ADR_ABA: {
    hasPlayIn: true,
    bestOf: { Quarti: 3, Semifinali: 1, Finale: 1 },
    summary: '2 gironi, poi Top 8 e Play-Out, Play-In, quarti e Final Four',
    description:
      'Play-In a gara secca per gli ultimi due posti, quarti al meglio delle 3 gare e Final Four con semifinali e finale in partita unica.',
    newsTitle: 'ABA League: inizia il Play-In!',
    newsBody:
      'Le prime 6 della Top 8 sono ai quarti. La 7ª e l’8ª e le prime due del Play-Out si giocano gli ultimi due posti nel Play-In, poi quarti al meglio delle 3 gare e Final Four.',
  },
  ISR_WL: {
    hasPlayIn: true,
    bestOf: { Quarti: 3, Semifinali: 5, Finale: 5 },
    summary: 'Prime 6 ai quarti, Play-In per le squadre dalla 7ª alla 10ª',
    description:
      'Play-In a gara secca per gli ultimi due posti, quarti al meglio delle 3 gare, semifinali e finale al meglio delle 5 con campo alternato.',
    newsTitle: 'Winner League: inizia il Play-In!',
    newsBody:
      'Le prime 6 sono ai quarti. Le squadre dalla 7ª alla 10ª si giocano gli ultimi due posti nel Play-In, poi quarti al meglio delle 3 gare, semifinali e finale al meglio delle 5.',
  },
  GER_PROA: {
    hasPlayIn: false,
    bestOf: { Quarti: 5, Semifinali: 5, Finale: 2 },
    summary: 'Playoff per le prime 8, finale andata e ritorno',
    description:
      'Quarti e semifinali al meglio delle 5 gare con campo alternato. La finale è andata e ritorno: vince chi segna più punti in totale.',
    newsTitle: 'ProA: iniziano i Playoff!',
    newsBody:
      'Le prime 8 si giocano il titolo: quarti e semifinali al meglio delle 5 gare, poi la finale andata e ritorno a somma punti.',
  },
};

export function getLeaguePlayoffFormat(leagueId?: LeagueId): LeaguePlayoffFormat | undefined {
  return leagueId && FORMATS[leagueId];
}

/** Doppia sfida a somma punti. */
export function isTwoLegged(series: Pick<PlayoffSeries, 'bestOf'>): boolean {
  return series.bestOf === 2;
}

/**
 * Chi gioca in casa la gara `gameIndex` (da 0):
 * - gara secca: la più alta
 * - andata e ritorno: la più alta al ritorno
 * - al meglio delle 3, o formula con campo alternato: la più alta nelle gare dispari
 * - al meglio delle 5 comune: 2-2-1
 */
export function isHigherSeedHome(series: PlayoffSeries, gameIndex: number): boolean {
  if (isTwoLegged(series)) return gameIndex === 1;
  if (series.formatLeagueId || series.bestOf === 3) return gameIndex % 2 === 0;
  return gameIndex < 2 || gameIndex === 4;
}

/** Punti totali delle due squadre nella serie. */
export function getSeriesPoints(series: PlayoffSeries): { higher: number; lower: number } {
  const total = { higher: 0, lower: 0 };
  for (const g of series.games) {
    const higherIsHome = g.homeTeamId === series.higherSeedId;
    total.higher += higherIsHome ? g.homeScore : g.awayScore;
    total.lower += higherIsHome ? g.awayScore : g.homeScore;
  }
  return total;
}

/** Vincitrice della serie, se è già decisa. A somma punti pari passa la più alta. */
export function resolveSeriesWinner(series: PlayoffSeries): string | undefined {
  if (isTwoLegged(series)) {
    if (series.games.length < 2) return undefined;
    const { higher, lower } = getSeriesPoints(series);
    return higher >= lower ? series.higherSeedId : series.lowerSeedId;
  }
  const needed = Math.ceil(series.bestOf / 2);
  if (series.higherSeedWins >= needed) return series.higherSeedId;
  if (series.lowerSeedWins >= needed) return series.lowerSeedId;
  return undefined;
}

function createSeries(
  formatLeagueId: LeagueId,
  id: string,
  stage: PlayoffSeries['stage'],
  bestOf: number,
  higherSeedId: string,
  lowerSeedId: string
): PlayoffSeries {
  return {
    id,
    stage,
    bestOf,
    higherSeedId,
    lowerSeedId,
    higherSeedWins: 0,
    lowerSeedWins: 0,
    games: [],
    formatLeagueId,
  };
}

/** Primo turno della formula: il Play-In se c'è, altrimenti i quarti tra le prime 8. */
export function createOpeningRound(
  leagueId: LeagueId,
  format: LeaguePlayoffFormat,
  standings: StandingRow[]
): PlayoffSeries[] {
  if (standings.length < (format.hasPlayIn ? 10 : 8)) return [];
  const seed = (rank: number) => standings[rank - 1].teamId;
  if (format.hasPlayIn) {
    return [
      createSeries(leagueId, 'po_pi_1', 'Play-In', 1, seed(7), seed(8)),
      createSeries(leagueId, 'po_pi_2', 'Play-In', 1, seed(9), seed(10)),
    ];
  }
  return createQuarterfinals(leagueId, format, standings, seed(7), seed(8));
}

function createQuarterfinals(
  leagueId: LeagueId,
  format: LeaguePlayoffFormat,
  standings: StandingRow[],
  seventh: string,
  eighth: string
): PlayoffSeries[] {
  const seed = (rank: number) => standings[rank - 1].teamId;
  const quarterfinal = (index: number, higher: string, lower: string) =>
    createSeries(leagueId, `po_qf_${index}`, 'Quarti', format.bestOf.Quarti, higher, lower);
  return [
    quarterfinal(1, seed(1), eighth),
    quarterfinal(2, seed(4), seed(5)),
    quarterfinal(3, seed(2), seventh),
    quarterfinal(4, seed(3), seed(6)),
  ];
}

/** Proiezione del tabellone: ai Play-In aggiunge i quarti già definiti dalla classifica. */
export function projectOpeningRound(
  leagueId: LeagueId,
  format: LeaguePlayoffFormat,
  standings: StandingRow[]
): PlayoffSeries[] {
  const opening = createOpeningRound(leagueId, format, standings);
  if (!format.hasPlayIn || opening.length === 0) return opening;
  const known = createQuarterfinals(leagueId, format, standings, '', '');
  return [...opening, known[1], known[3]];
}

/**
 * Dal Play-In ai quarti: chi vince 7ª–8ª è settima, la perdente si gioca l'ultimo posto con chi
 * vince l'altra gara. `undefined` se non c'è un Play-In in corso.
 */
export function advancePlayIn(
  playoffs: PlayoffSeries[],
  standings: StandingRow[]
): PlayoffSeries[] | undefined {
  const find = (id: string) => playoffs.find((s) => s.id === id);
  const first = find('po_pi_1');
  const second = find('po_pi_2');
  const leagueId = first?.formatLeagueId;
  const format = getLeaguePlayoffFormat(leagueId);
  if (!first || !second || !leagueId || !format) return undefined;
  if (playoffs.some((s) => s.stage === 'Quarti')) return undefined;
  if (!first.winnerId || !second.winnerId) return playoffs;

  const decider = find('po_pi_3');
  if (!decider) {
    const loser =
      first.winnerId === first.higherSeedId ? first.lowerSeedId : first.higherSeedId;
    return [
      ...playoffs,
      createSeries(leagueId, 'po_pi_3', 'Play-In', 1, loser, second.winnerId),
    ];
  }
  if (!decider.winnerId) return playoffs;
  return [
    ...playoffs,
    ...createQuarterfinals(leagueId, format, standings, first.winnerId, decider.winnerId),
  ];
}
