import { getRoundDate } from '../../engine/calendarUtils';
import {
  CareerSave,
  CompactPlayerBoxScore,
  GameSummaryBox,
  MatchState,
  MatchTeamState,
} from '../../types';

interface BoxScoreGameMeta {
  gameId: string;
  competition: string;
  round: number | null;
  date: string | null;
  homeTeamId: string;
  homeTeamName: string;
  homeShortName: string;
  homeScore: number;
  awayTeamId: string;
  awayTeamName: string;
  awayShortName: string;
  awayScore: number;
  summary?: GameSummaryBox;
}

function formatCompactBoxRow(p: CompactPlayerBoxScore) {
  return {
    playerId: p.playerId,
    name: p.name,
    position: p.position,
    isStarter: p.isStarter,
    min: p.minutes,
    pts: p.points,
    reb: p.rebounds,
    ast: p.assists,
    stl: p.steals,
    blk: p.blocks,
    tov: p.turnovers,
    pf: p.fouls,
    fg: `${p.fgm}/${p.fga}`,
    tp: `${p.tpm}/${p.tpa}`,
    ft: `${p.ftm}/${p.fta}`,
    pir: p.pir,
  };
}

function sortAndFormatBoxPlayers(players?: CompactPlayerBoxScore[]) {
  if (!players || players.length === 0) return [];
  return [...players]
    .sort((a, b) => b.points - a.points || b.pir - a.pir)
    .map(formatCompactBoxRow);
}

export function formatBoxScoreFromSummary(
  meta: BoxScoreGameMeta,
  includeScoringPlays: boolean
) {
  const s = meta.summary;
  const hasPlayers = Boolean(s?.homePlayers?.length || s?.awayPlayers?.length);
  return {
    gameId: meta.gameId,
    isLive: false,
    competition: meta.competition,
    round: meta.round,
    date: meta.date,
    boxScoreAvailable: hasPlayers,
    ...(!hasPlayers
      ? {
          note: 'Tabellino dettagliato per giocatore non disponibile per questa gara; disponibili solo punteggio finale e marcatori principali.',
        }
      : {}),
    homeTeam: {
      id: meta.homeTeamId,
      name: meta.homeTeamName,
      shortName: meta.homeShortName,
      score: meta.homeScore,
    },
    awayTeam: {
      id: meta.awayTeamId,
      name: meta.awayTeamName,
      shortName: meta.awayShortName,
      score: meta.awayScore,
    },
    quarterScores: {
      home: s?.homeQuarterScores ?? [],
      away: s?.awayQuarterScores ?? [],
    },
    topScorers: s
      ? {
          home: s.homeTopScorer,
          away: s.awayTopScorer,
        }
      : null,
    homePlayers: sortAndFormatBoxPlayers(s?.homePlayers),
    awayPlayers: sortAndFormatBoxPlayers(s?.awayPlayers),
    ...(includeScoringPlays && s?.scoringPlays
      ? { scoringPlays: s.scoringPlays.slice(0, 40) }
      : {}),
  };
}

export function formatBoxScoreFromLiveMatch(
  match: MatchState,
  includeScoringPlays: boolean
) {
  const mapSide = (side: MatchTeamState) =>
    [...side.players]
      .sort((a, b) => b.points - a.points || b.pir - a.pir)
      .map((p) => ({
        playerId: p.playerId,
        name: p.name,
        position: p.position,
        isStarter: p.isStarter,
        onCourt: p.onCourt,
        stamina: Math.round(p.stamina),
        fouledOut: p.fouledOut,
        min: Number((p.secondsPlayed / 60).toFixed(1)),
        pts: p.points,
        reb: p.rebounds,
        ast: p.assists,
        stl: p.steals,
        blk: p.blocks,
        tov: p.turnovers,
        pf: p.fouls,
        fg: `${p.fgm}/${p.fga}`,
        tp: `${p.tpm}/${p.tpa}`,
        ft: `${p.ftm}/${p.fta}`,
        pir: p.pir,
      }));

  const pickTop = (side: MatchTeamState) => {
    const top = [...side.players].sort((a, b) => b.points - a.points)[0];
    return top ? { name: top.name, points: top.points } : { name: '-', points: 0 };
  };

  return {
    gameId: match.gameId,
    isLive: true,
    finished: match.finished,
    quarter: match.quarter,
    clockRemaining: match.clockRemaining,
    competition: match.isFriendly
      ? 'FRIENDLY'
      : match.euroCupId
        ? match.euroCupId
        : match.nationalCupId
          ? match.nationalCupId
          : match.isPlayoff
            ? 'PLAYOFFS'
            : 'LEAGUE',
    round: match.round,
    date: match.euroMatchDate ?? match.nationalCupMatchDate ?? null,
    boxScoreAvailable: true,
    homeTeam: {
      id: match.home.teamId,
      name: match.home.name,
      shortName: match.home.shortName,
      score: match.home.score,
    },
    awayTeam: {
      id: match.away.teamId,
      name: match.away.name,
      shortName: match.away.shortName,
      score: match.away.score,
    },
    quarterScores: {
      home: match.home.quarterScores,
      away: match.away.quarterScores,
    },
    topScorers: {
      home: pickTop(match.home),
      away: pickTop(match.away),
    },
    homePlayers: mapSide(match.home),
    awayPlayers: mapSide(match.away),
    ...(includeScoringPlays
      ? {
          scoringPlays: match.playByPlay
            .filter((e) => e.pointsScored !== undefined)
            .slice(0, 40)
            .map((e) => ({
              q: e.quarter,
              clock: e.clockRemaining,
              pts: e.pointsScored!,
              scorer: e.scorerName ?? '',
              score: `${e.homeScore}-${e.awayScore}`,
            })),
        }
      : {}),
  };
}

export function collectAllGameRecords(career: CareerSave) {
  const teamMap = new Map(career.teams.map((t) => [t.id, t]));
  const nameOf = (id: string) => teamMap.get(id)?.name ?? id;
  const shortOf = (id: string) => teamMap.get(id)?.shortName ?? id;

  type GameRecordEntry = BoxScoreGameMeta & { played: boolean };
  const entries: GameRecordEntry[] = [];

  for (const g of career.schedule) {
    entries.push({
      gameId: g.id,
      competition: g.leagueId ?? 'ITA_LBA',
      round: g.round,
      date: getRoundDate(career.seasonYear, g.round),
      homeTeamId: g.homeTeamId,
      homeTeamName: nameOf(g.homeTeamId),
      homeShortName: shortOf(g.homeTeamId),
      homeScore: g.homeScore ?? 0,
      awayTeamId: g.awayTeamId,
      awayTeamName: nameOf(g.awayTeamId),
      awayShortName: shortOf(g.awayTeamId),
      awayScore: g.awayScore ?? 0,
      summary: g.summary,
      played: g.played,
    });
  }

  for (const compId of ['EL', 'EC'] as const) {
    const comp = career.euroLeagues?.[compId];
    if (!comp) continue;
    for (const m of comp.matches ?? []) {
      entries.push({
        gameId: m.id,
        competition: compId,
        round: m.round,
        date: m.date ?? getRoundDate(career.seasonYear, m.round),
        homeTeamId: m.homeTeamId,
        homeTeamName: m.homeTeamName || nameOf(m.homeTeamId),
        homeShortName: m.homeShort || shortOf(m.homeTeamId),
        homeScore: m.homeScore ?? 0,
        awayTeamId: m.awayTeamId,
        awayTeamName: m.awayTeamName || nameOf(m.awayTeamId),
        awayShortName: m.awayShort || shortOf(m.awayTeamId),
        awayScore: m.awayScore ?? 0,
        summary: m.summary,
        played: m.played,
      });
    }
    for (const ko of comp.knockout ?? []) {
      const scoreParts = (ko.lastScore ?? '').split('-').map((n) => Number(n.trim()));
      const hs = Number.isFinite(scoreParts[0]) ? scoreParts[0] : 0;
      const as = Number.isFinite(scoreParts[1]) ? scoreParts[1] : 0;
      entries.push({
        gameId: ko.id,
        competition: `${compId} (${ko.stage})`,
        round: null,
        date: ko.date ?? null,
        homeTeamId: ko.homeTeamId,
        homeTeamName: ko.homeTeamName || nameOf(ko.homeTeamId),
        homeShortName: ko.homeShort || shortOf(ko.homeTeamId),
        homeScore: hs,
        awayTeamId: ko.awayTeamId,
        awayTeamName: ko.awayTeamName || nameOf(ko.awayTeamId),
        awayShortName: ko.awayShort || shortOf(ko.awayTeamId),
        awayScore: as,
        summary: ko.summary,
        played: Boolean(ko.winnerId || ko.summary),
      });
    }
  }

  const playoffSeries = [
    ...career.playoffs,
    ...(career.lbaPlayout ? [career.lbaPlayout] : []),
  ];
  for (const series of playoffSeries) {
    series.games.forEach((pg, idx) => {
      entries.push({
        gameId: pg.id ?? `${series.id}_g${idx + 1}`,
        competition: `PLAYOFFS (${series.stage})`,
        round: idx + 1,
        date: pg.date ?? null,
        homeTeamId: pg.homeTeamId,
        homeTeamName: nameOf(pg.homeTeamId),
        homeShortName: shortOf(pg.homeTeamId),
        homeScore: pg.homeScore,
        awayTeamId: pg.awayTeamId,
        awayTeamName: nameOf(pg.awayTeamId),
        awayShortName: shortOf(pg.awayTeamId),
        awayScore: pg.awayScore,
        summary: pg.summary,
        played: true,
      });
    });
  }

  for (const f of career.friendlies ?? []) {
    entries.push({
      gameId: f.id,
      competition: 'FRIENDLY',
      round: null,
      date: f.date,
      homeTeamId: f.homeTeamId,
      homeTeamName: nameOf(f.homeTeamId),
      homeShortName: shortOf(f.homeTeamId),
      homeScore: f.homeScore ?? 0,
      awayTeamId: f.awayTeamId,
      awayTeamName: nameOf(f.awayTeamId),
      awayShortName: shortOf(f.awayTeamId),
      awayScore: f.awayScore ?? 0,
      summary: f.summary,
      played: f.played,
    });
  }

  return entries;
}
