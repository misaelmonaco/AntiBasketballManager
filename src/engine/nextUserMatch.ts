import { getLeagueConfig } from '../data/teams';
import { CareerSave, Team } from '../types';
import {
  daysBetween,
  formatItalianDate,
  getNextWeekendDate,
  getRoundDate,
} from './calendarUtils';
import { getNextUserEuroMatch } from './competitionsEngine';
import { getNextUserNationalCupMatch } from './nationalCupEngine';
import { getNextPlayoffGameTeams, getSeriesGameLabel } from './seasonEngine';

export interface NextUserMatch {
  kind: 'league' | 'playoffs' | 'nationalCup' | 'euro';
  /** Competizione e turno, senza data */
  label: string;
  date: string;
  /** 0 = si gioca oggi */
  days: number;
  /** `null` se la squadra riposa o non ha partite */
  opponent: Team | null;
  isHome: boolean;
}

/** Data di oggi nella carriera: i vecchi salvataggi la ricavano dalla giornata. */
export function getCareerDate(career: CareerSave): string {
  return career.currentDate ?? getLeagueRoundDate(career);
}

function getLeagueRoundDate(career: CareerSave): string {
  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const { totalRounds } = getLeagueConfig(userTeam?.leagueId ?? 'ITA_LBA');
  return getRoundDate(career.seasonYear, career.currentRound, totalRounds);
}

/** "Gio 5 Nov": la stagione è già indicata altrove. */
export function formatShortDate(isoDate: string): string {
  return formatItalianDate(isoDate).split(' ').slice(0, 3).join(' ');
}

/**
 * Prossima partita dell'utente, nello stesso ordine in cui viene giocata (`prepareUserMatch`):
 * coppa nazionale o europea se cade prima, altrimenti campionato o playoff.
 */
export function getNextUserMatch(career: CareerSave): NextUserMatch | null {
  if (career.phase !== 'regular' && career.phase !== 'playoffs') return null;
  const userId = career.userTeamId;
  const today = getCareerDate(career);
  const build = (
    kind: NextUserMatch['kind'],
    label: string,
    date: string,
    game: { homeTeamId: string; awayTeamId: string } | undefined
  ): NextUserMatch => {
    const isHome = game?.homeTeamId === userId;
    const opponentId = isHome ? game?.awayTeamId : game?.homeTeamId;
    return {
      kind,
      label,
      date,
      days: Math.max(0, daysBetween(today, date)),
      opponent: career.teams.find((t) => t.id === opponentId) ?? null,
      isHome,
    };
  };

  const cup = getNextUserNationalCupMatch(career);
  const euro = getNextUserEuroMatch(career);
  if (cup && (!euro || (cup.match.date ?? '') <= (euro.match.date ?? ''))) {
    const label = `${cup.cupName} • ${cup.match.stage}`;
    return build('nationalCup', label, cup.match.date ?? today, cup.match);
  }
  if (euro) {
    const group = euro.match.group ? ` • Gir. ${euro.match.group}` : '';
    const label = `${euro.compName}${group} • Giornata ${euro.match.round}`;
    return build('euro', label, euro.match.date ?? today, euro.match);
  }

  const roundDate = getLeagueRoundDate(career);
  const date = today > roundDate ? getNextWeekendDate(today) : roundDate;
  const plays = (id: string, other: string) => id === userId || other === userId;
  if (career.phase === 'regular') {
    const game = career.schedule.find(
      (g) =>
        g.round === career.currentRound && !g.played && plays(g.homeTeamId, g.awayTeamId)
    );
    const rest = game || career.observerMode ? '' : ' • Turno di riposo';
    return build('league', `Giornata ${career.currentRound}${rest}`, date, game);
  }
  const allSeries = career.lbaPlayout
    ? [...career.playoffs, career.lbaPlayout]
    : career.playoffs;
  const series = allSeries.find((s) => !s.winnerId && plays(s.higherSeedId, s.lowerSeedId));
  return series
    ? build('playoffs', getSeriesGameLabel(series), date, getNextPlayoffGameTeams(series))
    : build('playoffs', 'Playoff', date, undefined);
}
