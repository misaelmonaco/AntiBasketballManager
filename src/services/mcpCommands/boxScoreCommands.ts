import { useGameStore } from '../../store/gameStore';
import {
  collectAllGameRecords,
  formatBoxScoreFromLiveMatch,
  formatBoxScoreFromSummary,
} from './boxScores';
import { fail, McpCommandResult, McpContext } from './mcpContext';

/** Tabellino di una partita: senza `gameId` quella in corso o l'ultima giocata. */
export function getMatchBoxscore({ career, userTeam, args }: McpContext): McpCommandResult {
  const gameId = args.gameId ? String(args.gameId).trim() : '';
  const includeScoringPlays = Boolean(args.includeScoringPlays);
  const currentLive = useGameStore.getState().liveMatch;

  if (!gameId) {
    if (currentLive) {
      return {
        ok: true,
        data: formatBoxScoreFromLiveMatch(currentLive, includeScoringPlays),
      };
    }
    const playedUserGames = collectAllGameRecords(career)
      .filter(
        (g) =>
          g.played &&
          (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
      )
      .sort(
        (a, b) =>
          (b.date ?? '').localeCompare(a.date ?? '') ||
          (b.round ?? 0) - (a.round ?? 0)
      );
    const latest = playedUserGames[0];
    if (!latest) {
      return fail('Nessuna partita giocata trovata per il club.');
    }
    return {
      ok: true,
      data: formatBoxScoreFromSummary(latest, includeScoringPlays),
    };
  }

  if (currentLive && currentLive.gameId === gameId) {
    return {
      ok: true,
      data: formatBoxScoreFromLiveMatch(currentLive, includeScoringPlays),
    };
  }

  const matchRecord = collectAllGameRecords(career).find(
    (g) => g.gameId === gameId
  );
  if (!matchRecord) {
    return fail(`Partita ${gameId} non trovata.`);
  }
  if (!matchRecord.played) {
    return fail('La partita non è ancora stata giocata.');
  }
  return {
    ok: true,
    data: formatBoxScoreFromSummary(matchRecord, includeScoringPlays),
  };
}
