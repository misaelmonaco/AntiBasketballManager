import { CareerSave, MatchState } from '../../types';
import { applyFriendlyResultToCareer } from '../careerEvents';
import { completeEuroMatch, completeNationalCupMatch } from './cupMatchCompletion';
import { completePlayoffMatch } from './playoffMatchCompletion';
import { completeRegularMatch } from './regularMatchCompletion';
import { CompletedMatch } from './userMatchEffects';

function completeFriendlyMatch(career: CareerSave, match: MatchState): CompletedMatch {
  const { friendlies, teams, newsItem } = applyFriendlyResultToCareer(career, match.gameId, match);
  const { home, away } = match;
  return {
    career: {
      ...career,
      friendlies,
      teams,
      news: [newsItem, ...career.news].slice(0, 40),
    },
    activeTab: 'calendar',
    toast: `Amichevole conclusa: ${home.name} ${home.score} - ${away.score} ${away.name}`,
  };
}

/** Applica alla carriera una partita live finita, secondo la competizione. */
export function completeUserMatch(career: CareerSave, match: MatchState): CompletedMatch {
  if (match.isFriendly) return completeFriendlyMatch(career, match);
  if (match.nationalCupId && match.nationalCupMatchId) {
    return completeNationalCupMatch(career, match, match.nationalCupId, match.nationalCupMatchId);
  }
  if (match.euroCupId && match.euroMatchId && career.euroLeagues) {
    return completeEuroMatch(
      career,
      match,
      career.euroLeagues,
      match.euroCupId,
      match.euroMatchId
    );
  }
  return match.isPlayoff
    ? completePlayoffMatch(career, match)
    : completeRegularMatch(career, match);
}
