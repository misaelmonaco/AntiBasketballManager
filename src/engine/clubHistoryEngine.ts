import {
  CareerSave,
  ClubAllTimeLeaderRecord,
  ClubHistoryLog,
  MatchState,
  Player,
  RetiredJersey,
  Team,
} from '../types';
import { getCombinedSeasonStats } from './careerStatsUtils';
import { clamp } from '../utils/math';

export interface LegendCandidate {
  playerId: string;
  playerName: string;
  jerseyNumber: number;
  position: Player['primaryPosition'];
  seasonsWithClub: number;
  totalPoints: number;
  totalGames: number;
  overall: number;
  isRetiredPlayer: boolean;
}

function emptyClubHistory(): ClubHistoryLog {
  return {
    retiredJerseys: [],
    allTimeLeaders: {},
  };
}

function pickHigherLeader(
  prev: ClubAllTimeLeaderRecord | undefined,
  cand: ClubAllTimeLeaderRecord
): ClubAllTimeLeaderRecord {
  if (!prev || cand.value > prev.value) return cand;
  return prev;
}

/**
 * Aggiorna i record di singola partita di `clubHistory` dopo una gara ufficiale o playoff del club.
 */
export function updateClubHistoryAfterMatch(
  team: Team,
  match: MatchState,
  date: string
): Team {
  if (match.isFriendly) return team;
  const userSide =
    match.home.teamId === team.id
      ? match.home
      : match.away.teamId === team.id
        ? match.away
        : null;
  const oppSide =
    match.home.teamId === team.id ? match.away : match.home;
  if (!userSide) return team;

  const history: ClubHistoryLog = {
    ...emptyClubHistory(),
    ...(team.clubHistory ?? {}),
    retiredJerseys: [...(team.clubHistory?.retiredJerseys ?? [])],
    allTimeLeaders: { ...(team.clubHistory?.allTimeLeaders ?? {}) },
  };

  const topScorer = [...userSide.players].sort((a, b) => b.points - a.points)[0];
  if (
    topScorer &&
    topScorer.points > (history.singleGameHighPoints?.points ?? 0)
  ) {
    history.singleGameHighPoints = {
      points: topScorer.points,
      playerName: topScorer.name,
      playerId: topScorer.playerId,
      opponentName: oppSide.name,
      date,
    };
  }

  const margin = userSide.score - oppSide.score;
  if (margin > 0 && margin > (history.biggestWin?.margin ?? 0)) {
    history.biggestWin = {
      margin,
      score: `${userSide.score}-${oppSide.score}`,
      opponentName: oppSide.name,
      date,
    };
  }

  return {
    ...team,
    clubHistory: history,
  };
}

/**
 * Aggiorna record stagionale e classifiche all-time del club al termine di una stagione.
 */
export function updateClubHistoryAtSeasonEnd(
  team: Team,
  wins: number,
  losses: number,
  seasonLabel: string,
  leagueName: string
): Team {
  const history: ClubHistoryLog = {
    ...emptyClubHistory(),
    ...(team.clubHistory ?? {}),
    retiredJerseys: [...(team.clubHistory?.retiredJerseys ?? [])],
    allTimeLeaders: { ...(team.clubHistory?.allTimeLeaders ?? {}) },
  };

  const prevBest = history.bestSeasonRecord;
  const winPct = wins + losses > 0 ? wins / (wins + losses) : 0;
  const prevWinPct =
    prevBest && prevBest.wins + prevBest.losses > 0
      ? prevBest.wins / (prevBest.wins + prevBest.losses)
      : -1;
  if (!prevBest || winPct > prevWinPct || (winPct === prevWinPct && wins > prevBest.wins)) {
    history.bestSeasonRecord = {
      wins,
      losses,
      seasonLabel,
      leagueName,
    };
  }

  const leaders = { ...(history.allTimeLeaders ?? {}) };
  for (const p of team.roster) {
    const combined = getCombinedSeasonStats(p);
    const clubHist = (p.careerHistory ?? []).filter((h) => h.teamName === team.name);
    const histPts = clubHist.reduce((s, h) => s + Math.round(h.ppg * h.gamesPlayed), 0);
    const histReb = clubHist.reduce((s, h) => s + Math.round(h.rpg * h.gamesPlayed), 0);
    const histAst = clubHist.reduce((s, h) => s + Math.round(h.apg * h.gamesPlayed), 0);
    const histGames = clubHist.reduce((s, h) => s + h.gamesPlayed, 0);

    const totalPts = histPts + combined.points;
    const totalGames = histGames + combined.gamesPlayed;
    const totalReb = histReb + combined.rebounds;
    const totalAst = histAst + combined.assists;
    const fullName = `${p.firstName} ${p.lastName}`;

    if (totalPts > 0) {
      leaders.points = pickHigherLeader(leaders.points, {
        playerId: p.id,
        playerName: fullName,
        value: totalPts,
      });
    }
    if (totalGames > 0) {
      leaders.games = pickHigherLeader(leaders.games, {
        playerId: p.id,
        playerName: fullName,
        value: totalGames,
      });
    }
    if (totalReb > 0) {
      leaders.rebounds = pickHigherLeader(leaders.rebounds, {
        playerId: p.id,
        playerName: fullName,
        value: totalReb,
      });
    }
    if (totalAst > 0) {
      leaders.assists = pickHigherLeader(leaders.assists, {
        playerId: p.id,
        playerName: fullName,
        value: totalAst,
      });
    }
  }

  history.allTimeLeaders = leaders;
  return {
    ...team,
    clubHistory: history,
  };
}

/**
 * Restituisce i candidati idonei al ritiro della maglia nel palazzetto del club.
 */
export function getClubLegendCandidates(
  team: Team,
  career: CareerSave
): LegendCandidate[] {
  const retiredIds = new Set((team.clubHistory?.retiredJerseys ?? []).map((r) => r.playerId));
  const retiredNumbers = new Set(
    (team.clubHistory?.retiredJerseys ?? []).map((r) => r.jerseyNumber)
  );
  const candidates: LegendCandidate[] = [];
  const seen = new Set<string>();

  const considerPlayer = (p: Player, isFromOwnRoster: boolean, isRetiredPlayer: boolean) => {
    if (seen.has(p.id) || retiredIds.has(p.id) || retiredNumbers.has(p.jerseyNumber)) return;
    const clubHist = (p.careerHistory ?? []).filter((h) => h.teamName === team.name);
    const combined = getCombinedSeasonStats(p);
    const seasonsInHistory = clubHist.length;
    const currentGames = isFromOwnRoster ? combined.gamesPlayed : 0;
    const currentPoints = isFromOwnRoster ? combined.points : 0;
    const totalGames =
      clubHist.reduce((s, h) => s + h.gamesPlayed, 0) + currentGames;
    const totalPoints =
      clubHist.reduce((s, h) => s + Math.round(h.ppg * h.gamesPlayed), 0) + currentPoints;
    const seasonsWithClub = seasonsInHistory + (isFromOwnRoster ? 1 : 0);

    const eligible =
      seasonsInHistory >= 1 ||
      totalGames >= 10 ||
      (isFromOwnRoster && (p.age >= 28 || p.personality === 'Fedele alla maglia'));
    if (!eligible) return;

    seen.add(p.id);
    candidates.push({
      playerId: p.id,
      playerName: `${p.firstName} ${p.lastName}`,
      jerseyNumber: p.jerseyNumber,
      position: p.primaryPosition,
      seasonsWithClub: Math.max(1, seasonsWithClub),
      totalPoints,
      totalGames,
      overall: p.overall,
      isRetiredPlayer,
    });
  };

  for (const p of team.roster) considerPlayer(p, true, false);
  for (const t of career.teams) {
    if (t.id === team.id) continue;
    for (const p of t.roster) considerPlayer(p, false, false);
  }
  for (const fa of career.freeAgents) considerPlayer(fa, false, true);

  return candidates.sort(
    (a, b) =>
      b.seasonsWithClub - a.seasonsWithClub ||
      b.totalPoints - a.totalPoints ||
      b.overall - a.overall
  );
}

/**
 * Ritira ufficialmente la maglia di una leggenda/bandiera del club,
 * aggiornando prestigio e chimica di spogliatoio.
 */
export function retirePlayerJersey(
  team: Team,
  candidate: LegendCandidate,
  seasonLabel: string,
  honorsNote?: string
): { ok: boolean; team: Team; message: string } {
  const prevHistory = team.clubHistory ?? emptyClubHistory();
  if (prevHistory.retiredJerseys.some((r) => r.playerId === candidate.playerId)) {
    return { ok: false, team, message: `La maglia di ${candidate.playerName} è già ritirata.` };
  }
  if (prevHistory.retiredJerseys.some((r) => r.jerseyNumber === candidate.jerseyNumber)) {
    return {
      ok: false,
      team,
      message: `Il numero #${candidate.jerseyNumber} è già esposto sul soffitto del palazzetto.`,
    };
  }

  const entry: RetiredJersey = {
    jerseyNumber: candidate.jerseyNumber,
    playerId: candidate.playerId,
    playerName: candidate.playerName,
    position: candidate.position,
    retiredSeasonLabel: seasonLabel,
    seasonsWithClub: candidate.seasonsWithClub,
    totalPoints: candidate.totalPoints,
    totalGames: candidate.totalGames,
    honorsNote,
  };

  const nextTeam: Team = {
    ...team,
    prestige: clamp(team.prestige + 1, 1, 99),
    chemistry: clamp(team.chemistry + 3, 15, 100),
    clubHistory: {
      ...prevHistory,
      retiredJerseys: [entry, ...prevHistory.retiredJerseys],
    },
  };

  return {
    ok: true,
    team: nextTeam,
    message: `Maglia #${candidate.jerseyNumber} di ${candidate.playerName} ritirata sul soffitto di ${team.arena} (+1 Prestigio, +3 Chimica)!`,
  };
}
