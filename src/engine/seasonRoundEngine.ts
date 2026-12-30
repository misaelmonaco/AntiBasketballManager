import { ABA_LEAGUE_ID } from '../data/abaLeague';
import { getSerieB2ConferenceForLeague } from '../data/teams';
import {
  TransferOffer,
  LeagueId,
  MatchState,
  NewsItem,
  PlayoffSeries,
  ScheduledGame,
  StandingRow,
  Team,
} from '../types';
import { ABA_TOTAL_ROUNDS, createAbaSecondStage } from './abaLeagueFormat';
import { buildGameSummaryBox } from './gameSummary';
import { stripMatchDetails } from './saveCompaction';
import { simulateFullMatch } from './matchSimulator';
import {
  applyMatchStatsToTeams,
  computeLeagueStandings,
  createLbaPlayoutSeries,
  createPlayoffQuarterfinals,
  createSerieB2ConferencePlayoffs,
  mergeConferenceStandings,
} from './seasonEngine';
import { getLeaguePlayoffFormat, resolveSeriesWinner } from './playoffFormats';

/**
 * Passaggi di giornata condivisi fra partita live (`liveMatchSlice`) e avanzamento
 * calendario (`calendarAdvanceSlice`): devono dare lo stesso risultato in entrambi i percorsi.
 */

/** Classifica valida per il tabellone playoff: in Serie B2 unisce i due gironi della Conference. */
export function computePostseasonStandings(
  teams: Team[],
  schedule: ScheduledGame[],
  leagueId: LeagueId
): StandingRow[] {
  const conference = getSerieB2ConferenceForLeague(leagueId);
  if (!conference) return computeLeagueStandings(teams, schedule, leagueId);
  return mergeConferenceStandings(
    computeLeagueStandings(teams, schedule, conference.divisions[0]),
    computeLeagueStandings(teams, schedule, conference.divisions[1])
  );
}

/**
 * Partite di campionato da disputare insieme alla giornata `round` dell'utente. I campionati
 * con più giornate del suo recuperano in proporzione, così finiscono tutti insieme.
 */
export function getGamesDueForRound(
  schedule: ScheduledGame[],
  round: number,
  userTotalRounds: number
): ScheduledGame[] {
  // La seconda fase della ABA entra in calendario solo a gironi finiti
  const totalByLeague = new Map<string, number>([[ABA_LEAGUE_ID, ABA_TOTAL_ROUNDS]]);
  for (const g of schedule) {
    const lid = g.leagueId ?? 'ITA_LBA';
    totalByLeague.set(lid, Math.max(totalByLeague.get(lid) ?? 0, g.round));
  }
  return schedule.filter((g) => {
    if (g.played) return false;
    const total = totalByLeague.get(g.leagueId ?? 'ITA_LBA')!;
    const due =
      total > userTotalRounds ? Math.ceil((round * total) / userTotalRounds) : round;
    return g.round <= due;
  });
}

/** A gironi ABA conclusi aggiunge al calendario Top 8 e Play-Out. */
export function openAbaSecondStage(
  teams: Team[],
  schedule: ScheduledGame[],
  round: number
): { schedule: ScheduledGame[]; news: NewsItem[] } {
  const games = createAbaSecondStage(
    computeLeagueStandings(teams, schedule, ABA_LEAGUE_ID),
    schedule
  );
  if (!games) return { schedule, news: [] };
  return {
    schedule: [...schedule, ...games],
    news: [
      {
        id: `news_aba_stage2_${Date.now()}`,
        round,
        category: 'Lega',
        title: 'ABA League: al via Top 8 e Play-Out',
        body: 'Le prime 4 di ogni girone si giocano la Top 8, le altre 12 il Play-Out. I punti dei gironi restano validi.',
      },
    ],
  };
}

/** `detailLeagueId`: solo per quel campionato si conservano cronaca e mappa tiri. */
export function markGamePlayed(
  game: ScheduledGame,
  result: MatchState,
  detailLeagueId?: string
): ScheduledGame {
  const summary = buildGameSummaryBox(result);
  const keepDetails =
    !detailLeagueId || (game.leagueId ?? 'ITA_LBA') === detailLeagueId;
  return {
    ...game,
    played: true,
    homeScore: result.home.score,
    awayScore: result.away.score,
    summary: keepDetails ? summary : stripMatchDetails(summary),
  };
}

/** Aggiunge una gara a una serie playoff/playout e ne determina l'eventuale vincitrice. */
export function appendGameToSeries(
  series: PlayoffSeries,
  result: MatchState,
  gameId: string,
  date: string | undefined
): PlayoffSeries {
  const winnerTeamId =
    result.home.score > result.away.score ? result.home.teamId : result.away.teamId;
  const higherSeedWins = series.higherSeedWins + (winnerTeamId === series.higherSeedId ? 1 : 0);
  const lowerSeedWins = series.lowerSeedWins + (winnerTeamId === series.lowerSeedId ? 1 : 0);
  const updated: PlayoffSeries = {
    ...series,
    higherSeedWins,
    lowerSeedWins,
    games: [
      ...series.games,
      {
        id: gameId,
        date,
        homeTeamId: result.home.teamId,
        awayTeamId: result.away.teamId,
        homeScore: result.home.score,
        awayScore: result.away.score,
        summary: buildGameSummaryBox(result),
      },
    ],
  };
  return { ...updated, winnerId: resolveSeriesWinner(updated) };
}

function regularSeasonEndBody(leagueId: LeagueId, winnerName: string | undefined): string {
  if (leagueId === 'ITA_A2') {
    return `Conclusa la Regular Season: ${
      winnerName ?? 'la 1ª classificata'
    } è promossa direttamente in Serie A LBA! I posti dal 2° al 9° si sfidano ai Playoff per la seconda promozione. Le ultime 2 retrocedono in Serie B.`;
  }
  const format = getLeaguePlayoffFormat(leagueId);
  if (format) return format.newsBody;
  if (leagueId === 'ITA_LBA') {
    return 'Conclusa la Regular Season: le prime 8 si sfidano ai Playoff (al meglio delle 5 gare). La 16ª retrocede in A2; 14ª vs 15ª al Playout salvezza!';
  }
  return "Conclusa la Regular Season: le prime 8 squadre si sfidano ai Playoff per la promozione in Serie A2. L'ultima classificata retrocede in Serie B2.";
}

/** Chiude la regular season: completa il girone gemello di Serie B2 e crea i tabelloni. */
export function closeRegularSeason(params: {
  teams: Team[];
  schedule: ScheduledGame[];
  leagueId: LeagueId;
  nextRound: number;
}): {
  teams: Team[];
  schedule: ScheduledGame[];
  playoffs: PlayoffSeries[];
  lbaPlayout: PlayoffSeries | undefined;
  news: NewsItem;
} {
  const { leagueId, nextRound } = params;
  let { teams, schedule } = params;
  const newsBase = {
    id: `news_po_start_${Date.now()}`,
    round: nextRound,
    category: 'Lega' as const,
  };

  const conference = getSerieB2ConferenceForLeague(leagueId);
  if (!conference) {
    const standings = computeLeagueStandings(teams, schedule, leagueId);
    return {
      teams,
      schedule,
      playoffs: createPlayoffQuarterfinals(standings, leagueId),
      lbaPlayout: leagueId === 'ITA_LBA' ? createLbaPlayoutSeries(standings) : undefined,
      news: {
        ...newsBase,
        title: getLeaguePlayoffFormat(leagueId)?.newsTitle ?? 'Iniziano i Playoff!',
        body: regularSeasonEndBody(leagueId, standings[0]?.teamName),
      },
    };
  }

  const teamMap = new Map(teams.map((t) => [t.id, t]));
  schedule = schedule.map((g) => {
    if (g.played || (g.leagueId ?? 'ITA_LBA') !== conference.partnerLeagueId) return g;
    const result = simulateFullMatch(
      g.id,
      g.round,
      teamMap.get(g.homeTeamId)!,
      teamMap.get(g.awayTeamId)!,
      false
    );
    teams = applyMatchStatsToTeams(teams, result);
    return markGamePlayed(g, result);
  });

  return {
    teams,
    schedule,
    playoffs: createSerieB2ConferencePlayoffs(
      computeLeagueStandings(teams, schedule, conference.divisions[0]),
      computeLeagueStandings(teams, schedule, conference.divisions[1])
    ),
    lbaPlayout: undefined,
    news: {
      ...newsBase,
      title: `Al via i Playoff ${conference.label}!`,
      body: 'Conclusa la Regular Season di Serie B2: le prime 8 di ciascun girone si incrociano negli Ottavi al meglio delle 3 gare (1-1-1). Le 3 vincenti di Conference salgono in Serie B Nazionale; le 3 finaliste perdenti si giocano la 4ª promozione!',
    },
  };
}

export function createIncomingOfferNews(
  offer: TransferOffer,
  nextRound: number
): NewsItem {
  const isLoan = offer.offerType === 'loan';
  return {
    id: `news_offer_${Date.now()}`,
    round: nextRound,
    category: 'Mercato',
    title: `${isLoan ? 'Richiesta di Prestito' : 'Offerta di Buyout'} per ${offer.playerName}`,
    body: isLoan
      ? `${offer.fromTeamName} chiede ${offer.playerName} in prestito (copertura ingaggio ${
          offer.loanSalarySharePct ?? 75
        }%). Controlla il Mercato.`
      : `${offer.fromTeamName} offre €${offer.buyoutAmount.toLocaleString(
          'it-IT'
        )} per attivare la clausola di ${offer.playerName}. Controlla il Mercato.`,
  };
}
