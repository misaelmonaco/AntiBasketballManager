import { getRoundDate } from '../../engine/calendarUtils';
import { GameSummaryBox, Team } from '../../types';
import { McpCommandResult, McpContext, readLimit } from './mcpContext';

interface GameRef {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
}

interface DatedGame extends GameRef {
  round: number;
  date?: string;
  played: boolean;
  homeScore?: number;
  awayScore?: number;
}

const isUserGame = (g: GameRef, userTeam: Team) =>
  g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id;

function describeOpponent({ career, userTeam }: McpContext, g: GameRef) {
  const isHome = g.homeTeamId === userTeam.id;
  const opponentId = isHome ? g.awayTeamId : g.homeTeamId;
  const opponent = career.teams.find((t) => t.id === opponentId);
  return {
    isHome,
    opponentId,
    opponentName: opponent?.name ?? opponentId,
    opponentShortName: opponent?.shortName ?? opponentId,
  };
}

function describeGame(ctx: McpContext, g: DatedGame, competition: string) {
  return {
    id: g.id,
    competition,
    round: g.round,
    date: g.date ?? getRoundDate(ctx.career.seasonYear, g.round),
    ...describeOpponent(ctx, g),
    played: g.played,
    score: g.played ? `${g.homeScore ?? 0}-${g.awayScore ?? 0}` : null,
  };
}

function getUserLeagueGames({ career, userTeam, leagueId }: McpContext) {
  return career.schedule.filter(
    (g) => (g.leagueId ?? 'ITA_LBA') === leagueId && isUserGame(g, userTeam)
  );
}

function getUpcomingLeagueGames(ctx: McpContext, limit: number) {
  return getUserLeagueGames(ctx)
    .filter((g) => !g.played && g.round >= ctx.career.currentRound)
    .sort((a, b) => a.round - b.round)
    .slice(0, limit)
    .map((g) => describeGame(ctx, g, ctx.leagueId));
}

/** Partite di coppa da giocare: prima il girone, poi le serie a eliminazione. */
function getUpcomingEuroGames(ctx: McpContext, limit: number) {
  const { career, userTeam } = ctx;
  const cup = userTeam.euroCup;
  const comp = cup && career.euroLeagues?.[cup];
  if (!cup || !comp) return [];

  const groupGames = (comp.matches ?? [])
    .filter((m) => !m.played && isUserGame(m, userTeam))
    .map((m) => describeGame(ctx, m, cup));
  const knockoutGames = (comp.knockout ?? [])
    .filter((ko) => !ko.winnerId && isUserGame(ko, userTeam))
    .map((ko) => {
      const isHome = ko.homeTeamId === userTeam.id;
      return {
        id: ko.id,
        competition: `${cup} (${ko.stage})`,
        label: ko.label,
        date: ko.date ?? null,
        isHome,
        opponentId: isHome ? ko.awayTeamId : ko.homeTeamId,
        opponentName: isHome ? ko.awayTeamName : ko.homeTeamName,
        seriesScore: `${ko.homeWins}-${ko.awayWins} (BO${ko.bestOf})`,
      };
    });
  return [...groupGames, ...knockoutGames].slice(0, limit);
}

function getUpcomingFriendlies(ctx: McpContext) {
  return (ctx.career.friendlies ?? [])
    .filter((f) => !f.played)
    .map((f) => {
      const { isHome, opponentId, opponentName } = describeOpponent(ctx, f);
      return { id: f.id, date: f.date, isHome, opponentId, opponentName };
    });
}

function getActivePlayoffSeries({ career, userTeam }: McpContext) {
  const nameOf = (id: string) => career.teams.find((t) => t.id === id)?.name ?? id;
  return [...career.playoffs, ...(career.lbaPlayout ? [career.lbaPlayout] : [])]
    .filter(
      (s) => !s.winnerId && (s.higherSeedId === userTeam.id || s.lowerSeedId === userTeam.id)
    )
    .map((s) => ({
      id: s.id,
      stage: s.stage,
      bestOf: s.bestOf,
      higherSeedName: nameOf(s.higherSeedId),
      lowerSeedName: nameOf(s.lowerSeedId),
      seriesScore: `${s.higherSeedWins}-${s.lowerSeedWins}`,
    }));
}

/** Ultime partite giocate in campionato, coppa e amichevole, dalla più recente. */
function getRecentResults(ctx: McpContext, limit: number) {
  const { career, userTeam, leagueId } = ctx;
  const cup = userTeam.euroCup;
  const hasBoxScore = (g: { summary?: GameSummaryBox }) => Boolean(g.summary?.homePlayers?.length);

  const leagueGames = getUserLeagueGames(ctx)
    .filter((g) => g.played)
    .map((g) => ({ ...describeGame(ctx, g, leagueId), hasBoxScore: hasBoxScore(g) }));
  const euroGames = ((cup && career.euroLeagues?.[cup]?.matches) || [])
    .filter((m) => m.played && isUserGame(m, userTeam))
    .map((m) => ({ ...describeGame(ctx, m, cup!), hasBoxScore: hasBoxScore(m) }));
  const friendlies = (career.friendlies ?? [])
    .filter((f) => f.played)
    .map((f) => ({
      id: f.id,
      competition: 'FRIENDLY',
      round: null,
      date: f.date,
      ...describeOpponent(ctx, f),
      played: true,
      score: `${f.homeScore ?? 0}-${f.awayScore ?? 0}`,
      hasBoxScore: hasBoxScore(f),
    }));

  return [...leagueGames, ...euroGames, ...friendlies]
    .sort((a, b) => b.date.localeCompare(a.date) || (b.round ?? 0) - (a.round ?? 0))
    .slice(0, limit);
}

/** Calendario del club: prossimi impegni e ultimi risultati. */
export function getSchedule(ctx: McpContext): McpCommandResult {
  const { career, args } = ctx;
  const upcomingLimit = readLimit(args.upcomingLimit, 10, 25);
  const recentLimit = readLimit(args.recentLimit, 8, 20);
  return {
    ok: true,
    data: {
      currentDate: career.currentDate ?? null,
      phase: career.phase,
      currentRound: career.currentRound,
      upcomingLeagueGames: getUpcomingLeagueGames(ctx, upcomingLimit),
      upcomingEuroGames: getUpcomingEuroGames(ctx, upcomingLimit),
      upcomingFriendlies: getUpcomingFriendlies(ctx),
      activePlayoffSeries: getActivePlayoffSeries(ctx),
      recentResults: getRecentResults(ctx, recentLimit),
    },
  };
}
