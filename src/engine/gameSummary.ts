import {
  CompactPlayerBoxScore,
  CompactScoringPlay,
  GameSummaryBox,
  MatchState,
  PlayerBoxScore,
} from '../types';

export function toCompactBoxScore(p: PlayerBoxScore): CompactPlayerBoxScore {
  return {
    playerId: p.playerId,
    name: p.name,
    position: p.position,
    isStarter: p.isStarter,
    minutes: Math.round(p.secondsPlayed / 60),
    points: p.points,
    rebounds: p.rebounds,
    assists: p.assists,
    steals: p.steals,
    blocks: p.blocks,
    turnovers: p.turnovers,
    fouls: p.fouls,
    fgm: p.fgm,
    fga: p.fga,
    tpm: p.tpm,
    tpa: p.tpa,
    ftm: p.ftm,
    fta: p.fta,
    pir: p.pir,
  };
}

export function buildGameSummaryBox(res: MatchState): GameSummaryBox {
  const homeTop = [...res.home.players].sort((a, b) => b.points - a.points)[0];
  const awayTop = [...res.away.players].sort((a, b) => b.points - a.points)[0];
  const scoringPlays: CompactScoringPlay[] = res.playByPlay
    .filter((ev) => ev.pointsScored !== undefined && ev.scorerName)
    .map((ev) => ({
      q: ev.quarter,
      clock: ev.clockRemaining,
      side: ev.teamId === res.home.teamId ? ('home' as const) : ('away' as const),
      pts: ev.pointsScored!,
      scorer: ev.scorerName!,
      hs: ev.homeScore,
      as: ev.awayScore,
    }));
  return {
    homeTopScorer: { name: homeTop?.name ?? '-', points: homeTop?.points ?? 0 },
    awayTopScorer: { name: awayTop?.name ?? '-', points: awayTop?.points ?? 0 },
    homeQuarterScores: [...res.home.quarterScores],
    awayQuarterScores: [...res.away.quarterScores],
    homePlayers: res.home.players.map(toCompactBoxScore),
    awayPlayers: res.away.players.map(toCompactBoxScore),
    scoringPlays,
    shotLog: res.shotLog ? [...res.shotLog] : [],
  };
}
