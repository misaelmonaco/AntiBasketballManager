import {
  LeagueId,
  Player,
  Team,
  YouthLeagueMatchResult,
  YouthLeagueStandingRow,
  YouthLeagueState,
} from '../types';
import { daysBetween } from './calendarUtils';
import { clamp } from '../utils/math';

const YOUTH_LEAGUE_TEAMS_MAX = 16;
const YOUTH_LEAGUE_ROUNDS = 18;

function getYouthTeamStrength(team: Team): number {
  const youth = team.youthRoster ?? [];
  const topYouth = [...youth].sort((a, b) => b.overall - a.overall).slice(0, 6);
  const avgOvr =
    topYouth.length > 0
      ? topYouth.reduce((sum, p) => sum + p.overall, 0) / topYouth.length
      : 50;
  const youthFacility = team.facilities?.youthLevel ?? 1;
  return avgOvr + (youthFacility - 1) * 1.4;
}

function addStatsForYouthRoster(
  youthRoster: Player[],
  teamPoints: number,
  won: boolean
): { updated: Player[]; mvpName: string; mvpPir: number } {
  if (youthRoster.length === 0) {
    return { updated: youthRoster, mvpName: '-', mvpPir: 0 };
  }

  const ordered = [...youthRoster].sort((a, b) => b.overall - a.overall);
  const coreCount = Math.min(8, ordered.length);
  const coreIds = new Set(ordered.slice(0, coreCount).map((p) => p.id));
  const totalWeight = ordered
    .slice(0, coreCount)
    .reduce((sum, p) => sum + Math.max(10, p.overall - 36), 0);

  let remainingPts = teamPoints;
  let mvpName = '-';
  let mvpPir = -99;

  const updated = youthRoster.map((p) => {
    if (!coreIds.has(p.id)) return p;
    const isLast = ordered[coreCount - 1]?.id === p.id;
    const share = (Math.max(10, p.overall - 36) / Math.max(1, totalWeight)) * teamPoints;
    const jitter = 0.8 + Math.random() * 0.4;
    const pts = isLast
      ? Math.max(0, remainingPts)
      : Math.max(0, Math.min(remainingPts, Math.round(share * jitter)));
    remainingPts = Math.max(0, remainingPts - pts);

    const rebBias = p.primaryPosition === 'C' || p.primaryPosition === 'PF' ? 1.5 : 0.75;
    const astBias = p.primaryPosition === 'PG' || p.primaryPosition === 'SG' ? 1.45 : 0.65;
    const reb = Math.max(
      0,
      Math.round((p.attributes.rebounding / 18) * rebBias * (0.7 + Math.random() * 0.6))
    );
    const ast = Math.max(
      0,
      Math.round((p.attributes.passing / 20) * astBias * (0.65 + Math.random() * 0.65))
    );
    const stl = Math.random() < p.attributes.steals / 95 ? (Math.random() < 0.3 ? 2 : 1) : 0;
    const blk =
      p.primaryPosition === 'C' || p.primaryPosition === 'PF'
        ? Math.random() < p.attributes.blocks / 85
          ? 1
          : 0
        : 0;
    const missedShots = Math.max(1, Math.round((pts * 0.42 + 2) * (0.7 + Math.random() * 0.5)));
    const turnovers = Math.random() < 0.55 ? 1 : Math.random() < 0.2 ? 2 : 0;
    const pir = pts + reb + ast + stl + blk - missedShots - turnovers + (won ? 1 : 0);

    if (pir > mvpPir) {
      mvpPir = pir;
      mvpName = `${p.firstName[0]}. ${p.lastName}`;
    }

    const prev = p.youthStats ?? {
      gamesPlayed: 0,
      points: 0,
      rebounds: 0,
      assists: 0,
      steals: 0,
      blocks: 0,
      pir: 0,
    };

    const moraleBoost = pir >= 18 ? (Math.random() < 0.5 ? 2 : 1) : 0;

    return {
      ...p,
      morale: clamp(p.morale + moraleBoost, 15, 99),
      youthStats: {
        gamesPlayed: prev.gamesPlayed + 1,
        points: prev.points + pts,
        rebounds: prev.rebounds + reb,
        assists: prev.assists + ast,
        steals: prev.steals + stl,
        blocks: prev.blocks + blk,
        pir: prev.pir + pir,
      },
    };
  });

  return { updated, mvpName, mvpPir: Math.max(0, mvpPir) };
}

/**
 * Inizializza il campionato giovanile NextGen Cup U19 includendo il club utente
 * e fino a 15 società della stessa piramide/lega con vivaio attivo.
 */
export function initYouthLeague(
  teams: Team[],
  userLeagueId: LeagueId,
  seasonYear: number,
  userTeamId?: string
): YouthLeagueState {
  const withYouth = teams.filter((t) => (t.youthRoster?.length ?? 0) > 0 || t.id === userTeamId);
  const candidates = withYouth.length > 0 ? withYouth : teams;

  const prioritized = [...candidates].sort((a, b) => {
    const aUser = a.id === userTeamId ? 2 : 0;
    const bUser = b.id === userTeamId ? 2 : 0;
    if (bUser !== aUser) return bUser - aUser;
    const aSame = (a.leagueId ?? 'ITA_LBA') === userLeagueId ? 1 : 0;
    const bSame = (b.leagueId ?? 'ITA_LBA') === userLeagueId ? 1 : 0;
    if (bSame !== aSame) return bSame - aSame;
    return (b.facilities?.youthLevel ?? 1) - (a.facilities?.youthLevel ?? 1) || b.prestige - a.prestige;
  });

  const selected = prioritized.slice(0, YOUTH_LEAGUE_TEAMS_MAX);
  const evenCount = selected.length % 2 === 0 ? selected.length : Math.max(2, selected.length - 1);
  const standings: YouthLeagueStandingRow[] = selected.slice(0, evenCount).map((t) => ({
    teamId: t.id,
    teamName: t.name,
    shortName: t.shortName,
    leagueId: (t.leagueId ?? 'ITA_LBA') as LeagueId,
    played: 0,
    wins: 0,
    losses: 0,
    pointsFor: 0,
    pointsAgainst: 0,
  }));

  return {
    seasonYear,
    leagueName: 'NextGen Cup U19',
    roundsPlayed: 0,
    totalRounds: YOUTH_LEAGUE_ROUNDS,
    standings,
    recentMatches: [],
  };
}

/**
 * Simula una giornata settimanale della NextGen Cup U19 aggiornando classifica,
 * tabellini sintetici e statistiche stagionali reali dei prospetti in `youthRoster`.
 */
export function simulateYouthLeagueRound(params: {
  youthLeague: YouthLeagueState | undefined;
  teams: Team[];
  userTeamId: string;
  userLeagueId: LeagueId;
  seasonYear: number;
  currentDate: string;
}): { youthLeague: YouthLeagueState; teams: Team[] } {
  const league =
    params.youthLeague ??
    initYouthLeague(params.teams, params.userLeagueId, params.seasonYear, params.userTeamId);

  if (league.roundsPlayed >= league.totalRounds || league.standings.length < 2) {
    return { youthLeague: league, teams: params.teams };
  }
  if (
    league.lastSimulatedDate &&
    daysBetween(league.lastSimulatedDate, params.currentDate) < 7
  ) {
    return { youthLeague: league, teams: params.teams };
  }

  const nextRound = league.roundsPlayed + 1;
  const teamMap = new Map(params.teams.map((t) => [t.id, t]));
  const rowMap = new Map(league.standings.map((r) => [r.teamId, { ...r }]));

  // Pairing circolare semplice deterministico per giornata
  const ids = league.standings.map((r) => r.teamId);
  const rotated = [...ids];
  const shift = (nextRound - 1) % Math.max(1, rotated.length - 1);
  if (rotated.length > 2 && shift > 0) {
    const fixed = rotated[0];
    const tail = rotated.slice(1);
    const turned = [...tail.slice(shift), ...tail.slice(0, shift)];
    rotated.splice(0, rotated.length, fixed, ...turned);
  }

  const newMatches: YouthLeagueMatchResult[] = [];
  const updatedTeamsMap = new Map<string, Team>();

  for (let i = 0; i < Math.floor(rotated.length / 2); i++) {
    const aId = rotated[i];
    const bId = rotated[rotated.length - 1 - i];
    const flip = (nextRound + i) % 2 === 1;
    const homeId = flip ? bId : aId;
    const awayId = flip ? aId : bId;

    const homeTeam = teamMap.get(homeId);
    const awayTeam = teamMap.get(awayId);
    if (!homeTeam || !awayTeam) continue;

    const homeStr = getYouthTeamStrength(homeTeam) + 2.2;
    const awayStr = getYouthTeamStrength(awayTeam);
    const diff = clamp((homeStr - awayStr) * 0.9, -14, 14);
    const basePace = 71 + Math.random() * 10;
    let homeScore = Math.round(clamp(basePace + diff * 0.5 + (Math.random() - 0.5) * 14, 58, 94));
    let awayScore = Math.round(clamp(basePace - diff * 0.5 + (Math.random() - 0.5) * 14, 56, 92));
    if (homeScore === awayScore) homeScore += 2;

    const homeWon = homeScore > awayScore;
    const homeRow = rowMap.get(homeId)!;
    const awayRow = rowMap.get(awayId)!;
    homeRow.played += 1;
    awayRow.played += 1;
    homeRow.pointsFor += homeScore;
    homeRow.pointsAgainst += awayScore;
    awayRow.pointsFor += awayScore;
    awayRow.pointsAgainst += homeScore;
    if (homeWon) {
      homeRow.wins += 1;
      awayRow.losses += 1;
    } else {
      awayRow.wins += 1;
      homeRow.losses += 1;
    }

    const homeRes = addStatsForYouthRoster(homeTeam.youthRoster ?? [], homeScore, homeWon);
    const awayRes = addStatsForYouthRoster(awayTeam.youthRoster ?? [], awayScore, !homeWon);
    updatedTeamsMap.set(homeId, { ...homeTeam, youthRoster: homeRes.updated });
    updatedTeamsMap.set(awayId, { ...awayTeam, youthRoster: awayRes.updated });

    const winnerMvp =
      homeWon
        ? { mvpName: homeRes.mvpName, mvpPir: homeRes.mvpPir }
        : { mvpName: awayRes.mvpName, mvpPir: awayRes.mvpPir };

    newMatches.push({
      id: `u19_r${nextRound}_${homeId}_${awayId}`,
      round: nextRound,
      date: params.currentDate,
      homeTeamId: homeId,
      homeShort: homeTeam.shortName,
      awayTeamId: awayId,
      awayShort: awayTeam.shortName,
      homeScore,
      awayScore,
      mvpName: winnerMvp.mvpName,
      mvpPir: winnerMvp.mvpPir,
    });
  }

  const nextStandings = [...rowMap.values()].sort(
    (a, b) =>
      b.wins - a.wins ||
      a.losses - b.losses ||
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst)
  );

  // Tieni in cima i match del club utente e quelli più recenti
  const orderedNewMatches = [...newMatches].sort((a, b) => {
    const aUser = a.homeTeamId === params.userTeamId || a.awayTeamId === params.userTeamId ? 1 : 0;
    const bUser = b.homeTeamId === params.userTeamId || b.awayTeamId === params.userTeamId ? 1 : 0;
    return bUser - aUser;
  });

  return {
    youthLeague: {
      ...league,
      roundsPlayed: nextRound,
      lastSimulatedDate: params.currentDate,
      standings: nextStandings,
      recentMatches: [...orderedNewMatches, ...league.recentMatches].slice(0, 16),
    },
    teams: params.teams.map((t) => updatedTeamsMap.get(t.id) ?? t),
  };
}

/**
 * Azzera le statistiche accumulate nella NextGen Cup U19 al cambio di stagione.
 */
export function resetYouthStatsForNewSeason(teams: Team[]): Team[] {
  return teams.map((t) => {
    if (!t.youthRoster || t.youthRoster.length === 0) return t;
    return {
      ...t,
      youthRoster: t.youthRoster.map((p) => ({
        ...p,
        youthStats: undefined,
      })),
    };
  });
}
