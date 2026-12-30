import { isSerieB2League } from '../data/teams';
import {
  LeagueId,
  LineupStintStat,
  MatchState,
  NewsItem,
  PlayoffSeries,
  ScheduledGame,
  StandingRow,
  Team,
} from '../types';
import { orderAbaStandings } from './abaLeagueFormat';
import {
  advancePlayIn,
  createOpeningRound,
  getLeaguePlayoffFormat,
  isHigherSeedHome,
  isTwoLegged,
} from './playoffFormats';

/** Classifica del girone o campionato indicato, a partire da tutte le squadre e partite. */
export function computeLeagueStandings(
  teams: Team[],
  schedule: ScheduledGame[],
  leagueId: LeagueId
): StandingRow[] {
  return computeStandings(
    teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === leagueId),
    schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueId)
  );
}

export function computeStandings(teams: Team[], schedule: ScheduledGame[]): StandingRow[] {
  const map = new Map<string, StandingRow>();
  for (const t of teams) {
    map.set(t.id, {
      teamId: t.id,
      teamName: t.name,
      shortName: t.shortName,
      primaryColor: t.primaryColor,
      played: 0,
      wins: 0,
      losses: 0,
      leaguePoints: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      streak: 0,
    });
  }

  const playedGames = schedule
    .filter((g) => g.played && g.homeScore !== undefined && g.awayScore !== undefined)
    .sort((a, b) => a.round - b.round);

  for (const g of playedGames) {
    const home = map.get(g.homeTeamId);
    const away = map.get(g.awayTeamId);
    if (!home || !away) continue;

    const hs = g.homeScore!;
    const as = g.awayScore!;

    home.played += 1;
    away.played += 1;
    home.pointsFor += hs;
    home.pointsAgainst += as;
    away.pointsFor += as;
    away.pointsAgainst += hs;

    if (hs > as) {
      home.wins += 1;
      home.leaguePoints += 2;
      home.streak = home.streak > 0 ? home.streak + 1 : 1;

      away.losses += 1;
      away.streak = away.streak < 0 ? away.streak - 1 : -1;
    } else {
      away.wins += 1;
      away.leaguePoints += 2;
      away.streak = away.streak > 0 ? away.streak + 1 : 1;

      home.losses += 1;
      home.streak = home.streak < 0 ? home.streak - 1 : -1;
    }
  }

  const rows = Array.from(map.values()).sort((a, b) => {
    if (b.leaguePoints !== a.leaguePoints) return b.leaguePoints - a.leaguePoints;
    const diffA = a.pointsFor - a.pointsAgainst;
    const diffB = b.pointsFor - b.pointsAgainst;
    if (diffB !== diffA) return diffB - diffA;
    return b.pointsFor - a.pointsFor;
  });
  return orderAbaStandings(rows, schedule);
}

function mergeTeamLineupStats(
  existing: LineupStintStat[] | undefined,
  matchLineups: Record<string, LineupStintStat> | undefined
): LineupStintStat[] | undefined {
  if (!matchLineups || Object.keys(matchLineups).length === 0) return existing;
  const map = new Map<string, LineupStintStat>();
  for (const item of existing ?? []) {
    map.set(item.lineupKey, { ...item });
  }
  for (const st of Object.values(matchLineups)) {
    const prev = map.get(st.lineupKey);
    if (!prev) {
      map.set(st.lineupKey, { ...st });
    } else {
      map.set(st.lineupKey, {
        ...prev,
        secondsPlayed: prev.secondsPlayed + st.secondsPlayed,
        possessions: prev.possessions + st.possessions,
        pointsFor: prev.pointsFor + st.pointsFor,
        pointsAgainst: prev.pointsAgainst + st.pointsAgainst,
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.secondsPlayed - a.secondsPlayed)
    .slice(0, 25);
}

export function applyMatchStatsToTeams(teams: Team[], match: MatchState): Team[] {
  const boxMap = new Map<string, MatchState['home']['players'][number]>();
  for (const p of match.home.players) boxMap.set(p.playerId, p);
  for (const p of match.away.players) boxMap.set(p.playerId, p);

  const shotsByPlayer = new Map<string, NonNullable<MatchState['shotLog']>>();
  for (const sh of match.shotLog ?? []) {
    const arr = shotsByPlayer.get(sh.playerId) ?? [];
    arr.push(sh);
    shotsByPlayer.set(sh.playerId, arr);
  }

  return teams.map((team) => {
    if (team.id !== match.home.teamId && team.id !== match.away.teamId) {
      return team;
    }
    const isHome = team.id === match.home.teamId;
    const matchLineups = isHome ? match.home.lineupStats : match.away.lineupStats;
    const teamScore = isHome ? match.home.score : match.away.score;
    const oppScore = isHome ? match.away.score : match.home.score;
    const opponentShort = isHome ? match.away.shortName : match.home.shortName;
    const won = teamScore > oppScore;

    return {
      ...team,
      lineupStats: mergeTeamLineupStats(team.lineupStats, matchLineups),
      roster: team.roster.map((player) => {
        const box = boxMap.get(player.id);
        if (!box || box.secondsPlayed === 0) {
          // Recupero condizione per chi ha riposato
          return {
            ...player,
            condition: Math.min(100, player.condition + 4),
          };
        }
        const s = player.seasonStats;
        const mins = Math.round(box.secondsPlayed / 60);
        const oreb = box.oreb ?? 0;
        const dreb = box.dreb ?? Math.max(0, box.rebounds - oreb);
        const logEntry = {
          gameId: match.gameId,
          round: match.round,
          opponentShort,
          isHome,
          teamScore,
          oppScore,
          won,
          starter: box.isStarter,
          minutes: mins,
          points: box.points,
          rebounds: box.rebounds,
          oreb,
          dreb,
          assists: box.assists,
          steals: box.steals,
          blocks: box.blocks,
          turnovers: box.turnovers,
          fgm: box.fgm,
          fga: box.fga,
          tpm: box.tpm,
          tpa: box.tpa,
          ftm: box.ftm,
          fta: box.fta,
          pir: box.pir,
        };

        const newShots = (shotsByPlayer.get(player.id) ?? []).map((sh) => ({
          hx: sh.hx,
          hy: sh.hy,
          made: sh.made,
          pts: sh.pts,
        }));
        const mergedShotChart = [...(s.shotChart ?? []), ...newShots].slice(-220);

        return {
          ...player,
          condition: Math.max(76, Math.min(100, Math.round(box.stamina + 18))),
          seasonStats: {
            gamesPlayed: s.gamesPlayed + 1,
            gamesStarted: (s.gamesStarted ?? 0) + (box.isStarter ? 1 : 0),
            minutes: s.minutes + mins,
            points: s.points + box.points,
            rebounds: s.rebounds + box.rebounds,
            oreb: (s.oreb ?? 0) + oreb,
            dreb: (s.dreb ?? 0) + dreb,
            assists: s.assists + box.assists,
            steals: s.steals + box.steals,
            blocks: s.blocks + box.blocks,
            turnovers: s.turnovers + box.turnovers,
            fgm: s.fgm + box.fgm,
            fga: s.fga + box.fga,
            tpm: s.tpm + box.tpm,
            tpa: s.tpa + box.tpa,
            ftm: s.ftm + box.ftm,
            fta: s.fta + box.fta,
            pir: s.pir + box.pir,
            shotChart: mergedShotChart,
          },
          gameLog: [logEntry, ...(player.gameLog ?? [])].slice(0, 60),
        };
      }),
    };
  });
}

export function mergeConferenceStandings(
  div1Standings: StandingRow[],
  div2Standings: StandingRow[]
): StandingRow[] {
  return [...div1Standings, ...div2Standings].sort((a, b) => {
    const winPctA = a.wins / Math.max(1, a.played);
    const winPctB = b.wins / Math.max(1, b.played);
    if (Math.abs(winPctB - winPctA) > 1e-9) return winPctB - winPctA;
    const diffA = a.pointsFor - a.pointsAgainst;
    const diffB = b.pointsFor - b.pointsAgainst;
    if (diffB !== diffA) return diffB - diffA;
    return b.pointsFor - a.pointsFor;
  });
}

/**
 * Crea gli Ottavi di finale incrociati (16 squadre, formato Bo3 1-1-1) per una
 * Conference di Serie B Interregionale (A×B, C×D oppure E×F).
 */
export function createSerieB2ConferencePlayoffs(
  div1Standings: StandingRow[],
  div2Standings: StandingRow[]
): PlayoffSeries[] {
  const top1 = div1Standings.slice(0, 8);
  const top2 = div2Standings.slice(0, 8);
  if (top1.length < 8 || top2.length < 8) return [];

  const pairs: Array<[StandingRow, StandingRow]> = [
    [top1[0], top2[7]], // 1A vs 8B
    [top2[3], top1[4]], // 4B vs 5A
    [top2[1], top1[6]], // 2B vs 7A
    [top1[2], top2[5]], // 3A vs 6B
    [top2[0], top1[7]], // 1B vs 8A
    [top1[3], top2[4]], // 4A vs 5B
    [top1[1], top2[6]], // 2A vs 7B
    [top2[2], top1[5]], // 3B vs 6A
  ];

  return pairs.map(([hi, lo], idx) => ({
    id: `po_of_${idx + 1}`,
    stage: 'Ottavi',
    bestOf: 3,
    higherSeedId: hi.teamId,
    lowerSeedId: lo.teamId,
    higherSeedWins: 0,
    lowerSeedWins: 0,
    games: [],
  }));
}

export function createPlayoffQuarterfinals(
  standings: StandingRow[],
  leagueId?: LeagueId
): PlayoffSeries[] {
  if (isSerieB2League(leagueId)) return [];
  const format = getLeaguePlayoffFormat(leagueId);
  if (leagueId && format) return createOpeningRound(leagueId, format, standings);
  // In Serie A2 la 1ª sale direttamente in LBA e i playoff coinvolgono i posti 2–9.
  const startIdx = leagueId === 'ITA_A2' ? 1 : 0;
  const top8 = standings.slice(startIdx, startIdx + 8);
  if (top8.length < 8) return [];
  const pairs: [number, number][] = [
    [0, 7], // 1 vs 8 (oppure 2 vs 9 in A2)
    [3, 4], // 4 vs 5 (oppure 5 vs 6 in A2)
    [1, 6], // 2 vs 7 (oppure 3 vs 8 in A2)
    [2, 5], // 3 vs 6 (oppure 4 vs 7 in A2)
  ];

  return pairs.map(([hi, lo], idx) => ({
    id: `po_qf_${idx + 1}`,
    stage: 'Quarti',
    bestOf: 5,
    higherSeedId: top8[hi].teamId,
    lowerSeedId: top8[lo].teamId,
    higherSeedWins: 0,
    lowerSeedWins: 0,
    games: [],
  }));
}

export function createLbaPlayoutSeries(
  standings: StandingRow[]
): PlayoffSeries | undefined {
  if (standings.length < 4) return undefined;
  // Terzultima (14ª, idx n-3) vs Penultima (15ª, idx n-2)
  const higher = standings[standings.length - 3];
  const lower = standings[standings.length - 2];
  return {
    id: 'po_playout_lba',
    stage: 'Playout',
    bestOf: 3,
    higherSeedId: higher.teamId,
    lowerSeedId: lower.teamId,
    higherSeedWins: 0,
    lowerSeedWins: 0,
    games: [],
  };
}

/** Etichetta della prossima gara di una serie: «Playoff Quarti • Gara 2», «Play-In». */
export function getSeriesGameLabel(series: PlayoffSeries): string {
  const stage = series.stage === 'Play-In' ? series.stage : `Playoff ${series.stage}`;
  if (series.bestOf === 1) return stage;
  if (isTwoLegged(series)) return `${stage} • ${series.games.length === 0 ? 'Andata' : 'Ritorno'}`;
  return `${stage} • Gara ${series.games.length + 1}`;
}

export function getNextPlayoffGameTeams(series: PlayoffSeries): {
  homeTeamId: string;
  awayTeamId: string;
} {
  const higherIsHome = isHigherSeedHome(series, series.games.length);
  return {
    homeTeamId: higherIsHome ? series.higherSeedId : series.lowerSeedId,
    awayTeamId: higherIsHome ? series.lowerSeedId : series.higherSeedId,
  };
}

export function checkAndAdvancePlayoffs(
  playoffs: PlayoffSeries[],
  standings: StandingRow[]
): { playoffs: PlayoffSeries[]; championTeamId?: string } {
  const rankMap = new Map<string, number>();
  standings.forEach((row, idx) => rankMap.set(row.teamId, idx));

  const ofs = playoffs.filter((s) => s.stage === 'Ottavi');
  const qfs = playoffs.filter((s) => s.stage === 'Quarti');
  const sfs = playoffs.filter((s) => s.stage === 'Semifinali');
  const finals = playoffs.filter((s) => s.stage === 'Finale');

  if (finals.length > 0 && finals[0].winnerId) {
    return { playoffs, championTeamId: finals[0].winnerId };
  }
  const playIn = advancePlayIn(playoffs, standings);
  if (playIn) return { playoffs: playIn };
  const formatLeagueId = qfs[0]?.formatLeagueId;
  const format = getLeaguePlayoffFormat(formatLeagueId);
  const formatFields = formatLeagueId ? { formatLeagueId } : {};

  const pickSeedOrder = (a: string, b: string) => {
    const higher = (rankMap.get(a) ?? 99) < (rankMap.get(b) ?? 99) ? a : b;
    const lower = higher === a ? b : a;
    return { higher, lower };
  };

  if (sfs.length === 2 && sfs.every((s) => s.winnerId) && finals.length === 0) {
    const { higher, lower } = pickSeedOrder(sfs[0].winnerId!, sfs[1].winnerId!);
    const bestOf = format?.bestOf.Finale ?? sfs[0].bestOf;
    return {
      playoffs: [
        ...playoffs,
        {
          id: 'po_fin_1',
          stage: 'Finale',
          bestOf,
          higherSeedId: higher,
          lowerSeedId: lower,
          higherSeedWins: 0,
          lowerSeedWins: 0,
          games: [],
          ...formatFields,
        },
      ],
    };
  }

  if (qfs.length === 4 && qfs.every((s) => s.winnerId) && sfs.length === 0) {
    const bestOf = format?.bestOf.Semifinali ?? qfs[0].bestOf;
    const makeSf = (id: string, a: string, b: string): PlayoffSeries => {
      const { higher, lower } = pickSeedOrder(a, b);
      return {
        id,
        stage: 'Semifinali',
        bestOf,
        higherSeedId: higher,
        lowerSeedId: lower,
        higherSeedWins: 0,
        lowerSeedWins: 0,
        games: [],
        ...formatFields,
      };
    };

    return {
      playoffs: [
        ...playoffs,
        makeSf('po_sf_1', qfs[0].winnerId!, qfs[1].winnerId!),
        makeSf('po_sf_2', qfs[2].winnerId!, qfs[3].winnerId!),
      ],
    };
  }

  if (ofs.length === 8 && ofs.every((s) => s.winnerId) && qfs.length === 0) {
    const bestOf = ofs[0].bestOf;
    const makeQf = (id: string, a: string, b: string): PlayoffSeries => {
      const { higher, lower } = pickSeedOrder(a, b);
      return {
        id,
        stage: 'Quarti',
        bestOf,
        higherSeedId: higher,
        lowerSeedId: lower,
        higherSeedWins: 0,
        lowerSeedWins: 0,
        games: [],
      };
    };

    return {
      playoffs: [
        ...playoffs,
        makeQf('po_qf_1', ofs[0].winnerId!, ofs[1].winnerId!),
        makeQf('po_qf_2', ofs[2].winnerId!, ofs[3].winnerId!),
        makeQf('po_qf_3', ofs[4].winnerId!, ofs[5].winnerId!),
        makeQf('po_qf_4', ofs[6].winnerId!, ofs[7].winnerId!),
      ],
    };
  }

  return { playoffs };
}

export function generateRoundNews(
  round: number,
  teams: Team[],
  gamesInRound: ScheduledGame[]
): NewsItem[] {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const items: NewsItem[] = [];

  // Trova la partita con lo scarto più ampio o punteggio più alto
  let bestGame: ScheduledGame | null = null;
  let maxTotal = 0;
  for (const g of gamesInRound) {
    if (g.homeScore !== undefined && g.awayScore !== undefined) {
      const tot = g.homeScore + g.awayScore;
      if (tot > maxTotal) {
        maxTotal = tot;
        bestGame = g;
      }
    }
  }

  if (bestGame) {
    const h = teamMap.get(bestGame.homeTeamId);
    const a = teamMap.get(bestGame.awayTeamId);
    if (h && a) {
      items.push({
        id: `news_r${round}_${Date.now()}`,
        round,
        category: 'Risultati',
        title: `Spettacolo alla ${round}ª giornata: ${h.shortName} vs ${a.shortName}`,
        body: `Partita ad alto punteggio tra ${h.name} (${bestGame.homeScore}) e ${a.name} (${bestGame.awayScore})${
          bestGame.summary
            ? `. Top scorer: ${bestGame.summary.homeTopScorer.name} (${bestGame.summary.homeTopScorer.points} pt) e ${bestGame.summary.awayTopScorer.name} (${bestGame.summary.awayTopScorer.points} pt).`
            : '.'
        }`,
      });
    }
  }

  return items;
}
