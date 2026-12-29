import { getLeagueConfig } from '../../data/teams';
import { getRoundDate } from '../../engine/calendarUtils';
import { getNationalCupIdForLeague } from '../../engine/nationalCupEngine';
import {
  CareerSave,
  GameSummaryBox,
  LeagueId,
  PlayoffSeries,
  ScheduledGame,
  Team,
} from '../../types';
import { CalendarGameBadge, MonthScheduledGame } from './MonthlyCalendarPanel';

interface CupGame {
  round: number;
  date: string;
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeScore?: number;
  awayScore?: number;
  summary?: GameSummaryBox;
}

interface PlayoffGame {
  game: PlayoffSeries['games'][number];
  gameNum: number;
  date: string;
}

export interface CalendarGames {
  /** Tutte le partite da mostrare per il campionato scelto. */
  gamesByDate: Map<string, MonthScheduledGame[]>;
  /** La partita dell'utente in ogni giorno. */
  userGameByDate: Map<string, CalendarGameBadge>;
  playoffGamesById: Map<string, PlayoffGame>;
  euroMatchesById: Map<string, CupGame>;
  nationalCupMatchesById: Map<string, CupGame>;
}

/** Raccoglie per data le partite di campionato, playoff e coppe. */
export function collectCalendarGames({
  career,
  teamMap,
  leagueSchedule,
  selectedLeagueId,
  selectedTotalRounds,
  userTotalRounds,
}: {
  career: CareerSave;
  teamMap: Map<string, Team>;
  leagueSchedule: ScheduledGame[];
  selectedLeagueId: LeagueId;
  selectedTotalRounds: number;
  userTotalRounds: number;
}): CalendarGames {
  // Mappa data -> tutte le partite schedulate del campionato selezionato
  const gamesByDate = new Map<string, MonthScheduledGame[]>();
  for (const g of leagueSchedule) {
    const d = getRoundDate(career.seasonYear, g.round, selectedTotalRounds);
    const home = teamMap.get(g.homeTeamId);
    const away = teamMap.get(g.awayTeamId);
    const list = gamesByDate.get(d) ?? [];
    list.push({
      id: g.id,
      date: d,
      round: g.round,
      homeName: home?.name ?? g.homeTeamId,
      awayName: away?.name ?? g.awayTeamId,
      homeShort: home?.shortName ?? 'HOM',
      awayShort: away?.shortName ?? 'AWY',
      isUserGame: g.homeTeamId === career.userTeamId || g.awayTeamId === career.userTeamId,
      played: g.played,
      homeScore: g.homeScore,
      awayScore: g.awayScore,
    });
    gamesByDate.set(d, list);
  }

  // Partite Playoff / Playout con data registrata
  const allPlayoffSeries = [
    ...(career.playoffs ?? []),
    ...(career.lbaPlayout ? [career.lbaPlayout] : []),
  ];
  const playoffGamesById = new Map<string, PlayoffGame>();
  for (const s of allPlayoffSeries) {
    s.games.forEach((g, idx) => {
      if (!g.date) return;
      const gId = g.id ?? `${s.id}_g${idx + 1}`;
      playoffGamesById.set(gId, { game: g, gameNum: idx + 1, date: g.date });
      const home = teamMap.get(g.homeTeamId);
      const away = teamMap.get(g.awayTeamId);
      const belongsToSelectedLeague =
        (home?.leagueId ?? 'ITA_LBA') === selectedLeagueId;
      if (belongsToSelectedLeague) {
        const list = gamesByDate.get(g.date) ?? [];
        list.push({
          id: gId,
          date: g.date,
          round: idx + 1,
          homeName: home?.name ?? g.homeTeamId,
          awayName: away?.name ?? g.awayTeamId,
          homeShort: home?.shortName ?? 'HOM',
          awayShort: away?.shortName ?? 'AWY',
          isUserGame:
            g.homeTeamId === career.userTeamId || g.awayTeamId === career.userTeamId,
          played: true,
          homeScore: g.homeScore,
          awayScore: g.awayScore,
        });
        gamesByDate.set(g.date, list);
      }
    });
  }

  // Mappa data -> partita della nostra squadra in Regular Season
  const userGameByDate = new Map<string, CalendarGameBadge>();
  for (const g of career.schedule) {
    if (g.homeTeamId === career.userTeamId || g.awayTeamId === career.userTeamId) {
      const isHome = g.homeTeamId === career.userTeamId;
      const oppId = isHome ? g.awayTeamId : g.homeTeamId;
      const d = getRoundDate(career.seasonYear, g.round, userTotalRounds);
      userGameByDate.set(d, {
        gameId: g.id,
        round: g.round,
        oppShort: teamMap.get(oppId)?.shortName ?? 'OPP',
        isHome,
        played: g.played,
        score: g.played ? `${g.homeScore}-${g.awayScore}` : undefined,
      });
    }
  }

  // Partite EuroLega & EuroCup infrasettimanali (Martedì/Mercoledì/Giovedì)
  const euroMatchesById = new Map<string, CupGame>();
  for (const compId of ['EL', 'EC'] as const) {
    const comp = career.euroLeagues?.[compId];
    for (const m of comp?.matches ?? []) {
      if (!m.date) continue;
      euroMatchesById.set(m.id, {
        round: m.round,
        date: m.date,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        played: m.played,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        summary: m.summary,
      });
      const home = teamMap.get(m.homeTeamId);
      const away = teamMap.get(m.awayTeamId);
      const involvesSelectedLeague =
        (home?.leagueId ?? 'ITA_LBA') === selectedLeagueId ||
        (away?.leagueId ?? 'ITA_LBA') === selectedLeagueId ||
        selectedLeagueId === 'EUR_REST';
      const isUserEuro =
        m.homeTeamId === career.userTeamId || m.awayTeamId === career.userTeamId;
      if (involvesSelectedLeague || isUserEuro) {
        const list = gamesByDate.get(m.date) ?? [];
        list.push({
          id: m.id,
          date: m.date,
          round: m.round,
          homeName: `[${compId}] ${home?.name ?? m.homeTeamName}`,
          awayName: away?.name ?? m.awayTeamName,
          homeShort: `${compId}:${home?.shortName ?? m.homeShort}`,
          awayShort: away?.shortName ?? m.awayShort,
          isUserGame: isUserEuro,
          played: m.played,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
        });
        gamesByDate.set(m.date, list);
      }
      if (isUserEuro) {
        const isHome = m.homeTeamId === career.userTeamId;
        const oppShort = isHome
          ? away?.shortName ?? m.awayShort
          : home?.shortName ?? m.homeShort;
        userGameByDate.set(m.date, {
          gameId: m.id,
          round: m.round,
          oppShort: `${compId} ${oppShort}`,
          isHome,
          played: m.played,
          score: m.played ? `${m.homeScore}-${m.awayScore}` : undefined,
        });
      }
    }
  }
  // Partite Coppe Nazionali Final Eight (Martedì Quarti / Giovedì Semifinali / Domenica Finale)
  const nationalCupMatchesById = new Map<string, CupGame>();
  const selectedCupId = getNationalCupIdForLeague(selectedLeagueId);
  for (const cup of Object.values(career.nationalCups ?? {})) {
    if (!cup || !cup.started) continue;
    const belongsSelected = cup.id === selectedCupId;
    for (const m of cup.matches) {
      if (!m.date) continue;
      nationalCupMatchesById.set(m.id, {
        round: cup.halfwayRound,
        date: m.date,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        played: m.played,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        summary: m.summary,
      });
      const isUserCup =
        m.homeTeamId === career.userTeamId || m.awayTeamId === career.userTeamId;
      if (belongsSelected || isUserCup) {
        const home = teamMap.get(m.homeTeamId);
        const away = teamMap.get(m.awayTeamId);
        const list = gamesByDate.get(m.date) ?? [];
        list.push({
          id: m.id,
          date: m.date,
          round: cup.halfwayRound,
          homeName: `[${cup.shortName}] ${home?.name ?? m.homeTeamName}`,
          awayName: away?.name ?? m.awayTeamName,
          homeShort: `${cup.shortName}:${home?.shortName ?? m.homeShort}`,
          awayShort: away?.shortName ?? m.awayShort,
          isUserGame: isUserCup,
          played: m.played,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
        });
        gamesByDate.set(m.date, list);
      }
      if (isUserCup) {
        const isHome = m.homeTeamId === career.userTeamId;
        const home = teamMap.get(m.homeTeamId);
        const away = teamMap.get(m.awayTeamId);
        const oppShort = isHome
          ? away?.shortName ?? m.awayShort
          : home?.shortName ?? m.homeShort;
        userGameByDate.set(m.date, {
          gameId: m.id,
          round: cup.halfwayRound,
          oppShort: `${cup.shortName} ${oppShort}`,
          isHome,
          played: m.played,
          score: m.played ? `${m.homeScore}-${m.awayScore}` : undefined,
        });
      }
    }
  }

  for (const [gId, entry] of playoffGamesById.entries()) {
    const g = entry.game;
    if (g.homeTeamId === career.userTeamId || g.awayTeamId === career.userTeamId) {
      const isHome = g.homeTeamId === career.userTeamId;
      const oppId = isHome ? g.awayTeamId : g.homeTeamId;
      userGameByDate.set(entry.date, {
        gameId: gId,
        round: entry.gameNum,
        oppShort: teamMap.get(oppId)?.shortName ?? 'OPP',
        isHome,
        played: true,
        score: `${g.homeScore}-${g.awayScore}`,
      });
    }
  }

  return {
    gamesByDate,
    userGameByDate,
    playoffGamesById,
    euroMatchesById,
    nationalCupMatchesById,
  };
}

/** Partita già giocata di qualsiasi competizione, pronta per il tabellino. */
export function findPlayedGame({
  career,
  teamMap,
  calendar,
  gameId,
}: {
  career: CareerSave;
  teamMap: Map<string, Team>;
  calendar: CalendarGames;
  gameId: string;
}) {
    const selectedGame = career.schedule.find((g) => g.id === gameId);
    const selectedFriendly = (career.friendlies ?? []).find(
      (f) => f.id === gameId
    );
    const selectedPlayoff = calendar.playoffGamesById.get(gameId);
    const selectedEuro = calendar.euroMatchesById.get(gameId);
    const selectedCupMatch = calendar.nationalCupMatchesById.get(gameId);
    const game =
      selectedGame ??
      (selectedEuro
        ? {
            id: gameId,
            round: selectedEuro.round,
            homeTeamId: selectedEuro.homeTeamId,
            awayTeamId: selectedEuro.awayTeamId,
            played: selectedEuro.played,
            homeScore: selectedEuro.homeScore,
            awayScore: selectedEuro.awayScore,
            summary: selectedEuro.summary,
          }
        : undefined) ??
      (selectedCupMatch
        ? {
            id: gameId,
            round: selectedCupMatch.round,
            homeTeamId: selectedCupMatch.homeTeamId,
            awayTeamId: selectedCupMatch.awayTeamId,
            played: selectedCupMatch.played,
            homeScore: selectedCupMatch.homeScore,
            awayScore: selectedCupMatch.awayScore,
            summary: selectedCupMatch.summary,
          }
        : undefined) ??
      (selectedFriendly ? { ...selectedFriendly, round: 0 } : undefined) ??
      (selectedPlayoff
        ? {
            id: gameId,
            round: selectedPlayoff.gameNum,
            homeTeamId: selectedPlayoff.game.homeTeamId,
            awayTeamId: selectedPlayoff.game.awayTeamId,
            played: true,
            homeScore: selectedPlayoff.game.homeScore,
            awayScore: selectedPlayoff.game.awayScore,
            summary: selectedPlayoff.game.summary,
          }
        : undefined);
    if (!game || !game.played) return null;
    const home = teamMap.get(game.homeTeamId);
    const away = teamMap.get(game.awayTeamId);
    if (!home || !away) return null;
    const gameLeagueCfg = getLeagueConfig(
      (selectedGame?.leagueId ?? career.teams.find((t) => t.id === career.userTeamId)?.leagueId ?? 'ITA_LBA')
    );
    const date = selectedEuro
      ? selectedEuro.date
      : selectedCupMatch
      ? selectedCupMatch.date
      : selectedFriendly
      ? selectedFriendly.date
      : selectedPlayoff
      ? selectedPlayoff.date
      : getRoundDate(career.seasonYear, game.round, gameLeagueCfg.totalRounds);
  return { game, date, home, away };
}
