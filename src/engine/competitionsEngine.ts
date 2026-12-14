import { getLeagueConfig } from '../data/teams';
import {
  CareerSave,
  CoppaItaliaState,
  CupMatch,
  EuroCompetitionState,
  EuroKnockoutMatch,
  EuroMatch,
  EuropeanCupId,
  EuroStandingRow,
  GameSummaryBox,
  MatchState,
  NewsItem,
  ScheduledGame,
  Team,
} from '../types';
import { getEuroMatchDate, getEuroPostseasonDate, getRoundDate } from './calendarUtils';
import { simulateFullMatch } from './matchSimulator';
import { autoBalanceRotationMinutes, autoFixRosterLineup } from './ratings';
import { applyMatchStatsToTeams, computeStandings } from './seasonEngine';
import { buildGameSummaryBox } from '../store/storeHelpers';

export function getUserLeagueTotalRounds(teams: Team[], userTeamId: string): number {
  const userTeam = teams.find((t) => t.id === userTeamId);
  return getLeagueConfig(userTeam?.leagueId ?? 'ITA_LBA').totalRounds;
}

function teamAvgOverall(team: Team): number {
  if (!team.roster.length) return 75;
  const top10 = [...team.roster].sort((a, b) => b.overall - a.overall).slice(0, 10);
  return Math.round(top10.reduce((s, p) => s + p.overall, 0) / top10.length);
}

function getCountryCodeForTeam(team: Team): string {
  const lid = team.leagueId ?? 'ITA_LBA';
  if (lid.startsWith('ITA_')) return 'ITA';
  if (lid.startsWith('ESP_')) return 'ESP';
  if (lid.startsWith('TUR_')) return 'TUR';
  if (lid.startsWith('FRA_')) return 'FRA';
  if (lid.startsWith('GRE_')) return 'GRE';
  if (lid.startsWith('GER_')) return 'GER';
  if (team.id.includes('crvena') || team.id.includes('partizan')) return 'SRB';
  if (team.id.includes('zalgiris') || team.id.includes('lietkabelis') || team.id.includes('neptunas') || team.id.includes('siauliai')) return 'LTU';
  if (team.id.includes('maccabi') || team.id.includes('hapoel')) return 'ISR';
  if (team.id.includes('dubai')) return 'UAE';
  if (team.id.includes('buducnost')) return 'MNE';
  if (team.id.includes('cedevita')) return 'SLO';
  if (team.id.includes('cluj')) return 'ROU';
  if (team.id.includes('slask')) return 'POL';
  if (team.id.includes('london')) return 'GBR';
  if (team.id.includes('bosna')) return 'BIH';
  if (team.id.includes('riga')) return 'LAT';
  if (team.id.includes('balkan')) return 'BUL';
  return 'EUR';
}

function buildRoundRobinSchedule(
  teams: Team[],
  compId: EuropeanCupId,
  seasonYear: number,
  prefix: string,
  group?: 'A' | 'B' | 'C' | 'D'
): EuroMatch[] {
  const n = teams.length;
  if (n < 2) return [];
  const ids = teams.map((t) => t.id);
  const map = new Map(teams.map((t) => [t.id, t]));
  const working = [...ids];
  if (working.length % 2 === 1) working.push('BYE');
  const total = working.length;
  const half = total / 2;
  const singleLegRounds = total - 1;
  const matches: EuroMatch[] = [];

  for (let r = 0; r < singleLegRounds; r++) {
    for (let i = 0; i < half; i++) {
      const t1 = working[i];
      const t2 = working[total - 1 - i];
      if (t1 === 'BYE' || t2 === 'BYE') continue;
      const flip = (r + i) % 2 === 1;
      const home = map.get(flip ? t2 : t1)!;
      const away = map.get(flip ? t1 : t2)!;
      const r1 = r + 1;
      const r2 = r + 1 + singleLegRounds;
      matches.push({
        id: `${prefix}_r${r1}_${i + 1}`,
        round: r1,
        date: getEuroMatchDate(seasonYear, compId, r1, i, group),
        group,
        homeTeamId: home.id,
        homeTeamName: home.name,
        homeShort: home.shortName,
        awayTeamId: away.id,
        awayTeamName: away.name,
        awayShort: away.shortName,
        played: false,
      });
      matches.push({
        id: `${prefix}_r${r2}_${i + 1}`,
        round: r2,
        date: getEuroMatchDate(seasonYear, compId, r2, i, group),
        group,
        homeTeamId: away.id,
        homeTeamName: away.name,
        homeShort: away.shortName,
        awayTeamId: home.id,
        awayTeamName: home.name,
        awayShort: home.shortName,
        played: false,
      });
    }
    const last = working.pop()!;
    working.splice(1, 0, last);
  }

  return matches.sort((a, b) => a.round - b.round || (a.date ?? '').localeCompare(b.date ?? ''));
}

function createInitialStandingRow(team: Team): EuroStandingRow {
  return {
    teamId: team.id,
    teamName: team.name,
    shortName: team.shortName,
    country: getCountryCodeForTeam(team),
    isItalian: (team.leagueId ?? 'ITA_LBA').startsWith('ITA_'),
    played: 0,
    wins: 0,
    losses: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    rating: teamAvgOverall(team),
  };
}

function sortEuroStandings(rows: EuroStandingRow[]): EuroStandingRow[] {
  return [...rows].sort(
    (a, b) =>
      b.wins - a.wins ||
      (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst) ||
      b.pointsFor - a.pointsFor ||
      b.rating - a.rating
  );
}

/**
 * Prepara il roster europeo senza vincoli di nazionali/formati/stranieri:
 * i club possono schierare liberamente i migliori 12 giocatori sani indipendentemente dalla nazionalità.
 */
export function buildUnrestrictedEuroTeam(team: Team): Team {
  const euroRoster = autoBalanceRotationMinutes(
    autoFixRosterLineup(team.roster, 'EUR_REST', '6+6')
  );
  return {
    ...team,
    roster: euroRoster,
  };
}

/**
 * Simula una partita europea usando lo stesso motore completo `simulateFullMatch` dei campionati,
 * applicando il regolamento europeo senza limiti su nazionali/formati/stranieri.
 */
function simEuroFullGame(
  gameId: string,
  round: number,
  homeTeam: Team | undefined,
  awayTeam: Team | undefined,
  isPlayoff = false
): {
  homeScore: number;
  awayScore: number;
  homeWon: boolean;
  summary?: GameSummaryBox;
  matchState?: MatchState;
} {
  if (homeTeam && awayTeam && homeTeam.roster.length >= 5 && awayTeam.roster.length >= 5) {
    const euroHome = buildUnrestrictedEuroTeam(homeTeam);
    const euroAway = buildUnrestrictedEuroTeam(awayTeam);
    const state = simulateFullMatch(gameId, round, euroHome, euroAway, isPlayoff);
    return {
      homeScore: state.home.score,
      awayScore: state.away.score,
      homeWon: state.home.score >= state.away.score,
      summary: buildGameSummaryBox(state),
      matchState: state,
    };
  }
  const rH = homeTeam ? teamAvgOverall(homeTeam) : 76;
  const rA = awayTeam ? teamAvgOverall(awayTeam) : 76;
  const prob = Math.max(0.18, Math.min(0.82, 0.5 + (rH + 2.5 - rA) * 0.03));
  const homeWon = Math.random() < prob;
  const base = 76 + Math.floor(Math.random() * 15);
  const margin = 2 + Math.floor(Math.random() * 13);
  return {
    homeScore: homeWon ? base + Math.ceil(margin / 2) : base - Math.floor(margin / 2),
    awayScore: homeWon ? base - Math.floor(margin / 2) : base + Math.ceil(margin / 2),
    homeWon,
  };
}

/**
 * Calcola il vero MVP della competizione europea dai tabellini reali delle partite giocate.
 */
function pickEuroMvpFromSummaries(
  comp: EuroCompetitionState,
  championTeamId: string | undefined,
  teamMap: Map<string, Team>
): { mvpName?: string; mvpPlayerId?: string; mvpStats?: string } {
  const topIds = new Set<string>(comp.standings.slice(0, 6).map((r) => r.teamId));
  if (championTeamId) topIds.add(championTeamId);

  const acc = new Map<
    string,
    { id: string; name: string; teamShort: string; teamId: string; gp: number; pir: number; pts: number }
  >();

  const collectFromSummary = (
    summary: GameSummaryBox | undefined,
    homeId: string,
    homeShort: string,
    awayId: string,
    awayShort: string
  ) => {
    if (!summary) return;
    if (topIds.has(homeId)) {
      for (const p of summary.homePlayers ?? []) {
        if (p.minutes <= 0) continue;
        const prev = acc.get(p.playerId);
        if (prev) {
          prev.gp += 1;
          prev.pir += p.pir;
          prev.pts += p.points;
        } else {
          acc.set(p.playerId, {
            id: p.playerId,
            name: p.name,
            teamShort: homeShort,
            teamId: homeId,
            gp: 1,
            pir: p.pir,
            pts: p.points,
          });
        }
      }
    }
    if (topIds.has(awayId)) {
      for (const p of summary.awayPlayers ?? []) {
        if (p.minutes <= 0) continue;
        const prev = acc.get(p.playerId);
        if (prev) {
          prev.gp += 1;
          prev.pir += p.pir;
          prev.pts += p.points;
        } else {
          acc.set(p.playerId, {
            id: p.playerId,
            name: p.name,
            teamShort: awayShort,
            teamId: awayId,
            gp: 1,
            pir: p.pir,
            pts: p.points,
          });
        }
      }
    }
  };

  for (const m of comp.matches ?? []) {
    if (m.played) collectFromSummary(m.summary, m.homeTeamId, m.homeShort, m.awayTeamId, m.awayShort);
  }
  for (const k of comp.knockout ?? []) {
    if (k.winnerId) collectFromSummary(k.summary, k.homeTeamId, k.homeShort, k.awayTeamId, k.awayShort);
  }

  const minGames = Math.max(1, Math.floor((comp.roundsPlayed || 1) * 0.35));
  const pool = [...acc.values()].filter((x) => x.gp >= minGames);
  const candidates = pool.length > 0 ? pool : [...acc.values()];

  candidates.sort((a, b) => {
    const scoreA = a.pir / Math.max(1, a.gp) + (a.teamId === championTeamId ? 2.2 : 0);
    const scoreB = b.pir / Math.max(1, b.gp) + (b.teamId === championTeamId ? 2.2 : 0);
    return scoreB - scoreA;
  });

  const best = candidates[0];
  if (best) {
    const pirAvg = best.pir / Math.max(1, best.gp);
    const ppg = best.pts / Math.max(1, best.gp);
    return {
      mvpName: `${best.name} (${best.teamShort})`,
      mvpPlayerId: best.id,
      mvpStats: `${pirAvg.toFixed(1)} PIR • ${ppg.toFixed(1)} PPG`,
    };
  }

  // Fallback se nessun tabellino presente
  const champTeam = championTeamId ? teamMap.get(championTeamId) : undefined;
  const star = champTeam
    ? [...champTeam.roster].sort((a, b) => b.overall - a.overall)[0]
    : undefined;
  if (!star || !champTeam) return {};
  return {
    mvpName: `${star.firstName[0]}. ${star.lastName} (${champTeam.shortName})`,
    mvpPlayerId: star.id,
  };
}

function simKnockoutSeries(
  series: EuroKnockoutMatch,
  teamMap: Map<string, Team>,
  date?: string
): { series: EuroKnockoutMatch; matchStates: MatchState[] } {
  if (series.winnerId) return { series, matchStates: [] };
  const needed = Math.ceil(series.bestOf / 2);
  let homeWins = series.homeWins;
  let awayWins = series.awayWins;
  let lastScore = series.lastScore;
  let lastSummary: GameSummaryBox | undefined = series.summary;
  const matchStates: MatchState[] = [];
  const hTeam = teamMap.get(series.homeTeamId);
  const aTeam = teamMap.get(series.awayTeamId);

  while (homeWins < needed && awayWins < needed) {
    const gameIndex = homeWins + awayWins;
    const higherAtHome =
      series.bestOf === 1
        ? true
        : series.bestOf === 3
        ? gameIndex !== 1
        : gameIndex === 0 || gameIndex === 1 || gameIndex === 4;
    const gameId = `${series.id}_g${gameIndex + 1}`;
    const res = higherAtHome
      ? simEuroFullGame(gameId, 40 + gameIndex, hTeam, aTeam, true)
      : simEuroFullGame(gameId, 40 + gameIndex, aTeam, hTeam, true);
    if (res.matchState) matchStates.push(res.matchState);
    const homeTeamWonGame = higherAtHome ? res.homeWon : !res.homeWon;
    if (homeTeamWonGame) {
      homeWins += 1;
    } else {
      awayWins += 1;
    }
    lastScore = higherAtHome
      ? `${res.homeScore}-${res.awayScore}`
      : `${res.awayScore}-${res.homeScore}`;
    lastSummary = res.summary;
  }

  const winnerIsHome = homeWins >= needed;
  return {
    series: {
      ...series,
      date: date ?? series.date,
      homeWins,
      awayWins,
      lastScore,
      summary: lastSummary,
      winnerId: winnerIsHome ? series.homeTeamId : series.awayTeamId,
      winnerName: winnerIsHome ? series.homeTeamName : series.awayTeamName,
    },
    matchStates,
  };
}

function makeKoMatch(
  id: string,
  stage: EuroKnockoutMatch['stage'],
  label: string,
  bestOf: 1 | 3 | 5,
  home: EuroStandingRow,
  away: EuroStandingRow,
  date?: string
): EuroKnockoutMatch {
  return {
    id,
    stage,
    label,
    date,
    bestOf,
    homeTeamId: home.teamId,
    homeTeamName: home.teamName,
    homeShort: home.shortName,
    awayTeamId: away.teamId,
    awayTeamName: away.teamName,
    awayShort: away.shortName,
    homeWins: 0,
    awayWins: 0,
  };
}

export function createInitialEuroCompetitions(
  teams: Team[],
  seasonYear = 2026
): Record<EuropeanCupId, EuroCompetitionState> {
  const elTagged = teams.filter((t) => t.euroCup === 'EL');
  const elTeams =
    elTagged.length >= 20
      ? elTagged.slice(0, 20)
      : [
          ...elTagged,
          ...[...teams]
            .filter((t) => t.euroCup !== 'EC' && !elTagged.some((e) => e.id === t.id))
            .sort((a, b) => b.prestige - a.prestige)
            .slice(0, Math.max(0, 20 - elTagged.length)),
        ];
  const elIds = new Set(elTeams.map((t) => t.id));

  const ecTagged = teams.filter((t) => t.euroCup === 'EC' && !elIds.has(t.id));
  const ecTeams =
    ecTagged.length >= 32
      ? ecTagged.slice(0, 32)
      : [
          ...ecTagged,
          ...[...teams]
            .filter((t) => !elIds.has(t.id) && !ecTagged.some((e) => e.id === t.id))
            .sort((a, b) => b.prestige - a.prestige)
            .slice(0, Math.max(0, 32 - ecTagged.length)),
        ];

  // Snake-draft dei 4 gironi EuroCup da 8 squadre (32 totali) per bilanciare il livello
  const ecSorted = [...ecTeams].sort((a, b) => b.prestige - a.prestige);
  const groupA: Team[] = [];
  const groupB: Team[] = [];
  const groupC: Team[] = [];
  const groupD: Team[] = [];
  const groups = [groupA, groupB, groupC, groupD];
  ecSorted.forEach((team, idx) => {
    const band = Math.floor(idx / 4);
    const pos = idx % 4;
    const gIdx = band % 2 === 0 ? pos : 3 - pos;
    groups[gIdx].push(team);
  });

  const elMatches = buildRoundRobinSchedule(elTeams, 'EL', seasonYear, 'el');
  const ecMatchesA = buildRoundRobinSchedule(groupA, 'EC', seasonYear, 'ec_a', 'A');
  const ecMatchesB = buildRoundRobinSchedule(groupB, 'EC', seasonYear, 'ec_b', 'B');
  const ecMatchesC = buildRoundRobinSchedule(groupC, 'EC', seasonYear, 'ec_c', 'C');
  const ecMatchesD = buildRoundRobinSchedule(groupD, 'EC', seasonYear, 'ec_d', 'D');

  return {
    EL: {
      id: 'EL',
      name: 'EuroLega',
      roundsPlayed: 0,
      totalRounds: elTeams.length >= 2 ? (elTeams.length - 1) * 2 : 0,
      phase: 'regular',
      standings: sortEuroStandings(elTeams.map(createInitialStandingRow)),
      matches: elMatches,
      knockout: [],
    },
    EC: {
      id: 'EC',
      name: 'EuroCup',
      roundsPlayed: 0,
      totalRounds: groupA.length >= 2 ? (groupA.length - 1) * 2 : 0,
      phase: 'regular',
      standings: sortEuroStandings(ecTeams.map(createInitialStandingRow)),
      groupAIds: groupA.map((t) => t.id),
      groupBIds: groupB.map((t) => t.id),
      groupCIds: groupC.map((t) => t.id),
      groupDIds: groupD.map((t) => t.id),
      matches: [...ecMatchesA, ...ecMatchesB, ...ecMatchesC, ...ecMatchesD].sort(
        (a, b) => a.round - b.round || (a.date ?? '').localeCompare(b.date ?? '')
      ),
      knockout: [],
    },
  };
}

function applyEuroMatchEffectsToTeams(
  teams: Team[],
  matchStates: MatchState[]
): Team[] {
  if (matchStates.length === 0) return teams;
  let updated = teams;
  const eurRestIds = new Set(
    teams.filter((t) => t.leagueId === 'EUR_REST').map((t) => t.id)
  );
  const fatigueByPlayer = new Map<string, number>();

  for (const ms of matchStates) {
    // Le squadre Resto d'Europa non hanno un campionato nazionale: accumulano qui le statistiche stagionali
    if (eurRestIds.has(ms.home.teamId) || eurRestIds.has(ms.away.teamId)) {
      const onlyRestTeams = updated.map((t) => {
        if (!eurRestIds.has(t.id)) return t;
        return t;
      });
      const statsApplied = applyMatchStatsToTeams(onlyRestTeams, ms);
      updated = updated.map((t, idx) =>
        eurRestIds.has(t.id) ? statsApplied[idx] : t
      );
    }

    // Leggera fatica infrasettimanale per i giocatori impiegati >= 15 minuti
    for (const box of [...ms.home.players, ...ms.away.players]) {
      const mins = box.secondsPlayed / 60;
      if (mins >= 15) {
        fatigueByPlayer.set(
          box.playerId,
          (fatigueByPlayer.get(box.playerId) ?? 0) + (mins >= 28 ? 4 : 2)
        );
      }
    }
  }

  if (fatigueByPlayer.size === 0) return updated;
  return updated.map((t) => {
    const hasFatigued = t.roster.some((p) => fatigueByPlayer.has(p.id));
    if (!hasFatigued) return t;
    return {
      ...t,
      roster: t.roster.map((p) => {
        const drop = fatigueByPlayer.get(p.id);
        if (!drop) return p;
        return { ...p, condition: Math.max(55, p.condition - drop) };
      }),
    };
  });
}

function resolveEuroLeaguePostseasonStep(
  comp: EuroCompetitionState,
  teamMap: Map<string, Team>,
  seasonYear: number
): { comp: EuroCompetitionState; matchStates: MatchState[]; news?: NewsItem } {
  if (comp.phase === 'finished') return { comp, matchStates: [] };
  const st = sortEuroStandings(comp.standings);
  if (st.length < 10) return { comp: { ...comp, phase: 'finished' }, matchStates: [] };
  const byId = new Map(st.map((r) => [r.teamId, r]));
  const ko = [...(comp.knockout ?? [])];

  // 1. Play-In (7 vs 8, 9 vs 10 -> perdente 7-8 vs vincente 9-10)
  if (!ko.some((m) => m.id === 'el_pi_1')) {
    const piDate = getEuroPostseasonDate(seasonYear, 'EL', 0);
    const r1 = simKnockoutSeries(
      makeKoMatch('el_pi_1', 'Play-In', 'Play-In 7ª vs 8ª', 1, st[6], st[7], piDate),
      teamMap,
      piDate
    );
    const r2 = simKnockoutSeries(
      makeKoMatch('el_pi_2', 'Play-In', 'Play-In 9ª vs 10ª', 1, st[8], st[9], piDate),
      teamMap,
      piDate
    );
    const pi1LoserId =
      r1.series.winnerId === r1.series.homeTeamId ? r1.series.awayTeamId : r1.series.homeTeamId;
    const r3 = simKnockoutSeries(
      makeKoMatch(
        'el_pi_3',
        'Play-In',
        'Play-In Finale #8 Seed',
        1,
        byId.get(pi1LoserId)!,
        byId.get(r2.series.winnerId!)!,
        piDate
      ),
      teamMap,
      piDate
    );
    return {
      comp: {
        ...comp,
        phase: 'playin',
        knockout: [...ko, r1.series, r2.series, r3.series],
      },
      matchStates: [...r1.matchStates, ...r2.matchStates, ...r3.matchStates],
    };
  }

  // 2. Quarti di Finale (Bo5)
  if (!ko.some((m) => m.id === 'el_qf_1')) {
    const qfDate = getEuroPostseasonDate(seasonYear, 'EL', 1);
    const seed7 = byId.get(ko.find((m) => m.id === 'el_pi_1')!.winnerId!) ?? st[6];
    const seed8 = byId.get(ko.find((m) => m.id === 'el_pi_3')!.winnerId!) ?? st[7];
    const resList = [
      simKnockoutSeries(makeKoMatch('el_qf_1', 'Quarti', 'Quarto 1 (1ª vs 8ª)', 5, st[0], seed8, qfDate), teamMap, qfDate),
      simKnockoutSeries(makeKoMatch('el_qf_2', 'Quarti', 'Quarto 2 (4ª vs 5ª)', 5, st[3], st[4], qfDate), teamMap, qfDate),
      simKnockoutSeries(makeKoMatch('el_qf_3', 'Quarti', 'Quarto 3 (2ª vs 7ª)', 5, st[1], seed7, qfDate), teamMap, qfDate),
      simKnockoutSeries(makeKoMatch('el_qf_4', 'Quarti', 'Quarto 4 (3ª vs 6ª)', 5, st[2], st[5], qfDate), teamMap, qfDate),
    ];
    return {
      comp: {
        ...comp,
        phase: 'playoffs',
        knockout: [...ko, ...resList.map((r) => r.series)],
      },
      matchStates: resList.flatMap((r) => r.matchStates),
    };
  }

  // 3. Final Four (Semifinali + Finale)
  if (!ko.some((m) => m.id === 'el_final')) {
    const f4Date = getEuroPostseasonDate(seasonYear, 'EL', 2);
    const q1w = byId.get(ko.find((m) => m.id === 'el_qf_1')!.winnerId!)!;
    const q2w = byId.get(ko.find((m) => m.id === 'el_qf_2')!.winnerId!)!;
    const q3w = byId.get(ko.find((m) => m.id === 'el_qf_3')!.winnerId!)!;
    const q4w = byId.get(ko.find((m) => m.id === 'el_qf_4')!.winnerId!)!;
    const sf1 = simKnockoutSeries(
      makeKoMatch('el_sf_1', 'Semifinali', 'Final Four — Semifinale 1', 1, q1w, q2w, f4Date),
      teamMap,
      f4Date
    );
    const sf2 = simKnockoutSeries(
      makeKoMatch('el_sf_2', 'Semifinali', 'Final Four — Semifinale 2', 1, q3w, q4w, f4Date),
      teamMap,
      f4Date
    );
    const fin = simKnockoutSeries(
      makeKoMatch(
        'el_final',
        'Finale',
        'Final Four — Finale EuroLega',
        1,
        byId.get(sf1.series.winnerId!)!,
        byId.get(sf2.series.winnerId!)!,
        f4Date
      ),
      teamMap,
      f4Date
    );
    const runnerId =
      fin.series.winnerId === fin.series.homeTeamId
        ? fin.series.awayTeamId
        : fin.series.homeTeamId;
    const finishedComp: EuroCompetitionState = {
      ...comp,
      phase: 'finished',
      knockout: [...ko, sf1.series, sf2.series, fin.series],
      championTeamId: fin.series.winnerId,
      championName: fin.series.winnerName,
      runnerUpName: byId.get(runnerId)?.teamName,
    };
    const mvp = pickEuroMvpFromSummaries(finishedComp, fin.series.winnerId, teamMap);
    return {
      comp: { ...finishedComp, ...mvp },
      matchStates: [...sf1.matchStates, ...sf2.matchStates, ...fin.matchStates],
      news: {
        id: `news_el_champ_${seasonYear}_${Date.now()}`,
        round: 30,
        category: 'Lega',
        title: `EuroLega: ${fin.series.winnerName} è Campione d'Europa!`,
        body: `${fin.series.winnerName} batte ${byId.get(runnerId)?.teamName ?? 'la finalista'} (${fin.series.lastScore ?? ''}) nella Finale di Final Four.${mvp.mvpName ? ` MVP: ${mvp.mvpName} (${mvp.mvpStats ?? ''}).` : ''}`,
      },
    };
  }

  return { comp: { ...comp, phase: 'finished' }, matchStates: [] };
}

function resolveEuroCupPostseasonStep(
  comp: EuroCompetitionState,
  teamMap: Map<string, Team>,
  seasonYear: number
): { comp: EuroCompetitionState; matchStates: MatchState[]; news?: NewsItem } {
  if (comp.phase === 'finished') return { comp, matchStates: [] };
  const st = sortEuroStandings(comp.standings);
  const groupASet = new Set(comp.groupAIds ?? []);
  const groupBSet = new Set(comp.groupBIds ?? []);
  const groupCSet = new Set(comp.groupCIds ?? []);
  const groupDSet = new Set(comp.groupDIds ?? []);
  const stA = sortEuroStandings(st.filter((r) => groupASet.has(r.teamId)));
  const stB = sortEuroStandings(st.filter((r) => groupBSet.has(r.teamId)));
  const stC = sortEuroStandings(st.filter((r) => groupCSet.has(r.teamId)));
  const stD = sortEuroStandings(st.filter((r) => groupDSet.has(r.teamId)));
  if (stA.length < 4 || stB.length < 4 || stC.length < 4 || stD.length < 4) {
    return { comp: { ...comp, phase: 'finished' }, matchStates: [] };
  }

  const byId = new Map(st.map((r) => [r.teamId, r]));
  const ko = [...(comp.knockout ?? [])];

  // 1. Ottavi di Finale (16 squadre: Top 4 di ciascuno dei 4 gironi)
  if (!ko.some((m) => m.id === 'ec_r16_1')) {
    const d = getEuroPostseasonDate(seasonYear, 'EC', 0);
    const resList = [
      simKnockoutSeries(makeKoMatch('ec_r16_1', 'Ottavi', 'Ottavo 1 (1ªA vs 4ªB)', 1, stA[0], stB[3], d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_r16_2', 'Ottavi', 'Ottavo 2 (2ªC vs 3ªD)', 1, stC[1], stD[2], d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_r16_3', 'Ottavi', 'Ottavo 3 (1ªB vs 4ªA)', 1, stB[0], stA[3], d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_r16_4', 'Ottavi', 'Ottavo 4 (2ªD vs 3ªC)', 1, stD[1], stC[2], d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_r16_5', 'Ottavi', 'Ottavo 5 (1ªC vs 4ªD)', 1, stC[0], stD[3], d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_r16_6', 'Ottavi', 'Ottavo 6 (2ªA vs 3ªB)', 1, stA[1], stB[2], d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_r16_7', 'Ottavi', 'Ottavo 7 (1ªD vs 4ªC)', 1, stD[0], stC[3], d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_r16_8', 'Ottavi', 'Ottavo 8 (2ªB vs 3ªA)', 1, stB[1], stA[2], d), teamMap, d),
    ];
    return {
      comp: {
        ...comp,
        phase: 'playoffs',
        knockout: [...ko, ...resList.map((r) => r.series)],
      },
      matchStates: resList.flatMap((r) => r.matchStates),
    };
  }

  // 2. Quarti di Finale (8 vincenti degli Ottavi)
  if (!ko.some((m) => m.id === 'ec_qf_1')) {
    const d = getEuroPostseasonDate(seasonYear, 'EC', 1);
    const w = (id: string) => byId.get(ko.find((m) => m.id === id)!.winnerId!)!;
    const resList = [
      simKnockoutSeries(makeKoMatch('ec_qf_1', 'Quarti', 'Quarto 1', 1, w('ec_r16_1'), w('ec_r16_2'), d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_qf_2', 'Quarti', 'Quarto 2', 1, w('ec_r16_3'), w('ec_r16_4'), d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_qf_3', 'Quarti', 'Quarto 3', 1, w('ec_r16_5'), w('ec_r16_6'), d), teamMap, d),
      simKnockoutSeries(makeKoMatch('ec_qf_4', 'Quarti', 'Quarto 4', 1, w('ec_r16_7'), w('ec_r16_8'), d), teamMap, d),
    ];
    return {
      comp: {
        ...comp,
        phase: 'playoffs',
        knockout: [...ko, ...resList.map((r) => r.series)],
      },
      matchStates: resList.flatMap((r) => r.matchStates),
    };
  }

  // 3. Semifinali (Bo3)
  if (!ko.some((m) => m.id === 'ec_sf_1')) {
    const d = getEuroPostseasonDate(seasonYear, 'EC', 2);
    const q1w = byId.get(ko.find((m) => m.id === 'ec_qf_1')!.winnerId!)!;
    const q2w = byId.get(ko.find((m) => m.id === 'ec_qf_2')!.winnerId!)!;
    const q3w = byId.get(ko.find((m) => m.id === 'ec_qf_3')!.winnerId!)!;
    const q4w = byId.get(ko.find((m) => m.id === 'ec_qf_4')!.winnerId!)!;
    const sf1 = simKnockoutSeries(
      makeKoMatch('ec_sf_1', 'Semifinali', 'Semifinale 1 (Bo3)', 3, q1w, q2w, d),
      teamMap,
      d
    );
    const sf2 = simKnockoutSeries(
      makeKoMatch('ec_sf_2', 'Semifinali', 'Semifinale 2 (Bo3)', 3, q3w, q4w, d),
      teamMap,
      d
    );
    return {
      comp: {
        ...comp,
        phase: 'playoffs',
        knockout: [...ko, sf1.series, sf2.series],
      },
      matchStates: [...sf1.matchStates, ...sf2.matchStates],
    };
  }

  // 4. Finale (Bo3)
  if (!ko.some((m) => m.id === 'ec_final')) {
    const d = getEuroPostseasonDate(seasonYear, 'EC', 3);
    const sf1w = byId.get(ko.find((m) => m.id === 'ec_sf_1')!.winnerId!)!;
    const sf2w = byId.get(ko.find((m) => m.id === 'ec_sf_2')!.winnerId!)!;
    const fin = simKnockoutSeries(
      makeKoMatch('ec_final', 'Finale', 'Finale EuroCup (Bo3)', 3, sf1w, sf2w, d),
      teamMap,
      d
    );
    const runnerId =
      fin.series.winnerId === fin.series.homeTeamId
        ? fin.series.awayTeamId
        : fin.series.homeTeamId;
    const finishedComp: EuroCompetitionState = {
      ...comp,
      phase: 'finished',
      knockout: [...ko, fin.series],
      championTeamId: fin.series.winnerId,
      championName: fin.series.winnerName,
      runnerUpName: byId.get(runnerId)?.teamName,
    };
    const mvp = pickEuroMvpFromSummaries(finishedComp, fin.series.winnerId, teamMap);
    return {
      comp: { ...finishedComp, ...mvp },
      matchStates: fin.matchStates,
      news: {
        id: `news_ec_champ_${seasonYear}_${Date.now()}`,
        round: 26,
        category: 'Lega',
        title: `EuroCup: trionfa ${fin.series.winnerName} e vola in EuroLega!`,
        body: `${fin.series.winnerName} vince la Finale EuroCup (${fin.series.homeWins}-${fin.series.awayWins}) contro ${byId.get(runnerId)?.teamName ?? 'la finalista'} conquistando il pass per la prossima EuroLega.${mvp.mvpName ? ` MVP: ${mvp.mvpName}.` : ''}`,
      },
    };
  }

  return { comp: { ...comp, phase: 'finished' }, matchStates: [] };
}

function advanceCompMatchesUpToDate(
  comp: EuroCompetitionState,
  teamMap: Map<string, Team>,
  targetDate: string
): { comp: EuroCompetitionState; matchStates: MatchState[]; playedCount: number } {
  if (!comp.matches || comp.matches.length === 0) {
    return { comp, matchStates: [], playedCount: 0 };
  }
  const hasDue = comp.matches.some((m) => !m.played && Boolean(m.date) && m.date! <= targetDate);
  if (!hasDue) return { comp, matchStates: [], playedCount: 0 };

  const standingMap = new Map(comp.standings.map((r) => [r.teamId, { ...r }]));
  const matchStates: MatchState[] = [];
  let playedCount = 0;

  const updatedMatches = comp.matches.map((m) => {
    if (m.played || !m.date || m.date > targetDate) return m;
    const h = teamMap.get(m.homeTeamId);
    const a = teamMap.get(m.awayTeamId);
    const res = simEuroFullGame(m.id, m.round, h, a, false);
    if (res.matchState) matchStates.push(res.matchState);
    playedCount += 1;

    const hRow = standingMap.get(m.homeTeamId);
    const aRow = standingMap.get(m.awayTeamId);
    if (hRow) {
      hRow.played += 1;
      hRow.wins += res.homeWon ? 1 : 0;
      hRow.losses += res.homeWon ? 0 : 1;
      hRow.pointsFor += res.homeScore;
      hRow.pointsAgainst += res.awayScore;
    }
    if (aRow) {
      aRow.played += 1;
      aRow.wins += res.homeWon ? 0 : 1;
      aRow.losses += res.homeWon ? 1 : 0;
      aRow.pointsFor += res.awayScore;
      aRow.pointsAgainst += res.homeScore;
    }

    return {
      ...m,
      played: true,
      homeScore: res.homeScore,
      awayScore: res.awayScore,
      winnerId: res.homeWon ? m.homeTeamId : m.awayTeamId,
      summary: res.summary,
    };
  });

  // Calcola l'ultima giornata completamente completata
  let completedRounds = comp.roundsPlayed;
  for (let r = completedRounds + 1; r <= comp.totalRounds; r++) {
    const rGames = updatedMatches.filter((m) => m.round === r);
    if (rGames.length > 0 && rGames.every((m) => m.played)) {
      completedRounds = r;
    } else {
      break;
    }
  }

  return {
    comp: {
      ...comp,
      roundsPlayed: completedRounds,
      matches: updatedMatches,
      standings: sortEuroStandings([...standingMap.values()]),
    },
    matchStates,
    playedCount,
  };
}

/**
 * Simula tutte le partite europee (EuroLega & EuroCup) previste nella data infrasettimanale `targetDate`
 * usando il motore completo `simulateFullMatch`, aggiornando classifiche, tabellini e fase finale.
 */
export function simulateEuroMatchesForDate(
  euroLeagues: Record<EuropeanCupId, EuroCompetitionState>,
  teams: Team[],
  targetDate: string,
  seasonYear: number
): {
  euroLeagues: Record<EuropeanCupId, EuroCompetitionState>;
  teams: Team[];
  news: NewsItem[];
  matchesPlayedCount: number;
} {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const base =
    euroLeagues.EL.standings.length === 0 ||
    euroLeagues.EC.standings.length === 0 ||
    !euroLeagues.EL.matches?.[0]?.date
      ? createInitialEuroCompetitions(teams, seasonYear)
      : euroLeagues;

  const allMatchStates: MatchState[] = [];
  const news: NewsItem[] = [];
  let matchesPlayedCount = 0;

  // EuroLega
  let nextEL = base.EL;
  if (nextEL.roundsPlayed < nextEL.totalRounds) {
    const step = advanceCompMatchesUpToDate(nextEL, teamMap, targetDate);
    nextEL = step.comp;
    allMatchStates.push(...step.matchStates);
    matchesPlayedCount += step.playedCount;
  }
  if (nextEL.roundsPlayed >= nextEL.totalRounds && nextEL.phase !== 'finished') {
    const ko = nextEL.knockout ?? [];
    const nextStepIdx = !ko.some((m) => m.id === 'el_pi_1')
      ? 0
      : !ko.some((m) => m.id === 'el_qf_1')
      ? 1
      : 2;
    if (targetDate >= getEuroPostseasonDate(seasonYear, 'EL', nextStepIdx)) {
      const po = resolveEuroLeaguePostseasonStep(nextEL, teamMap, seasonYear);
      nextEL = po.comp;
      allMatchStates.push(...po.matchStates);
      matchesPlayedCount += po.matchStates.length;
      if (po.news) news.push(po.news);
    }
  }

  // EuroCup
  let nextEC = base.EC;
  if (nextEC.roundsPlayed < nextEC.totalRounds) {
    const step = advanceCompMatchesUpToDate(nextEC, teamMap, targetDate);
    nextEC = step.comp;
    allMatchStates.push(...step.matchStates);
    matchesPlayedCount += step.playedCount;
  }
  if (nextEC.roundsPlayed >= nextEC.totalRounds && nextEC.phase !== 'finished') {
    const ko = nextEC.knockout ?? [];
    const nextStepIdx = !ko.some((m) => m.id === 'ec_r16_1')
      ? 0
      : !ko.some((m) => m.id === 'ec_qf_1')
      ? 1
      : !ko.some((m) => m.id === 'ec_sf_1')
      ? 2
      : 3;
    if (targetDate >= getEuroPostseasonDate(seasonYear, 'EC', nextStepIdx)) {
      const po = resolveEuroCupPostseasonStep(nextEC, teamMap, seasonYear);
      nextEC = po.comp;
      allMatchStates.push(...po.matchStates);
      matchesPlayedCount += po.matchStates.length;
      if (po.news) news.push(po.news);
    }
  }

  const nextTeams = applyEuroMatchEffectsToTeams(teams, allMatchStates);
  return {
    euroLeagues: { EL: nextEL, EC: nextEC },
    teams: nextTeams,
    news,
    matchesPlayedCount,
  };
}

/**
 * Individua la prossima partita europea (EuroLega o EuroCup) della squadra utente
 * che cade cronologicamente PRIMA della prossima giornata del campionato nazionale.
 */
export function getNextUserEuroMatch(
  career: CareerSave
): { compId: EuropeanCupId; compName: string; match: EuroMatch } | null {
  if (career.observerMode || !career.userTeamId || !career.euroLeagues) return null;
  if (career.phase !== 'regular' && career.phase !== 'playoffs') return null;

  const totalRounds = getUserLeagueTotalRounds(career.teams, career.userTeamId);
  const nextLeagueDate = getRoundDate(career.seasonYear, career.currentRound, totalRounds);

  let best: { compId: EuropeanCupId; compName: string; match: EuroMatch } | null = null;
  for (const compId of ['EL', 'EC'] as const) {
    const comp = career.euroLeagues[compId];
    if (!comp?.matches) continue;
    const nextMatch = comp.matches
      .filter(
        (m) =>
          !m.played &&
          Boolean(m.date) &&
          (m.homeTeamId === career.userTeamId || m.awayTeamId === career.userTeamId)
      )
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))[0];
    if (!nextMatch || !nextMatch.date) continue;
    if (nextMatch.date < nextLeagueDate) {
      if (!best || nextMatch.date < (best.match.date ?? '')) {
        best = {
          compId,
          compName: compId === 'EL' ? 'EuroLega' : 'BKT EuroCup',
          match: nextMatch,
        };
      }
    }
  }
  return best;
}

/**
 * Registra il risultato di una partita europea giocata LIVE dall'utente,
 * aggiorna classifica e tabellino, e simula le altre gare europee della stessa giornata infrasettimanale.
 */
export function commitUserEuroMatchResult(params: {
  euroLeagues: Record<EuropeanCupId, EuroCompetitionState>;
  teams: Team[];
  compId: EuropeanCupId;
  matchId: string;
  liveMatch: MatchState;
  seasonYear: number;
}): {
  euroLeagues: Record<EuropeanCupId, EuroCompetitionState>;
  teams: Team[];
  news: NewsItem[];
  matchDate?: string;
} {
  const { euroLeagues, teams, compId, matchId, liveMatch, seasonYear } = params;
  const comp = euroLeagues[compId];
  const targetMatch = comp?.matches?.find((m) => m.id === matchId);
  if (!comp || !targetMatch) {
    return { euroLeagues, teams, news: [] };
  }

  const homeScore = liveMatch.home.score;
  const awayScore = liveMatch.away.score;
  const homeWon = homeScore >= awayScore;
  const summary = buildGameSummaryBox(liveMatch);

  const updatedMatches = (comp.matches ?? []).map((m) =>
    m.id === matchId
      ? {
          ...m,
          played: true,
          homeScore,
          awayScore,
          winnerId: homeWon ? m.homeTeamId : m.awayTeamId,
          summary,
        }
      : m
  );

  const standingMap = new Map(comp.standings.map((r) => [r.teamId, { ...r }]));
  const hRow = standingMap.get(targetMatch.homeTeamId);
  const aRow = standingMap.get(targetMatch.awayTeamId);
  if (hRow) {
    hRow.played += 1;
    hRow.wins += homeWon ? 1 : 0;
    hRow.losses += homeWon ? 0 : 1;
    hRow.pointsFor += homeScore;
    hRow.pointsAgainst += awayScore;
  }
  if (aRow) {
    aRow.played += 1;
    aRow.wins += homeWon ? 0 : 1;
    aRow.losses += homeWon ? 1 : 0;
    aRow.pointsFor += awayScore;
    aRow.pointsAgainst += homeScore;
  }

  let completedRounds = comp.roundsPlayed;
  for (let r = completedRounds + 1; r <= comp.totalRounds; r++) {
    const rGames = updatedMatches.filter((m) => m.round === r);
    if (rGames.length > 0 && rGames.every((m) => m.played)) {
      completedRounds = r;
    } else {
      break;
    }
  }

  const nextEuroWithUser: Record<EuropeanCupId, EuroCompetitionState> = {
    ...euroLeagues,
    [compId]: {
      ...comp,
      roundsPlayed: completedRounds,
      matches: updatedMatches,
      standings: sortEuroStandings([...standingMap.values()]),
    },
  };

  let nextTeams = applyEuroMatchEffectsToTeams(teams, [liveMatch]);
  const news: NewsItem[] = [
    {
      id: `news_euro_user_${matchId}_${Date.now()}`,
      round: targetMatch.round,
      category: 'Lega',
      title: `${compId === 'EL' ? 'EuroLega' : 'BKT EuroCup'} G${targetMatch.round}: ${liveMatch.home.shortName} ${homeScore}-${awayScore} ${liveMatch.away.shortName}`,
      body: `${liveMatch.home.name} vs ${liveMatch.away.name} terminata ${homeScore}-${awayScore} nella serata europea.`,
    },
  ];

  // Simula tutte le altre gare europee previste fino alla stessa data infrasettimanale
  if (targetMatch.date) {
    const otherStep = simulateEuroMatchesForDate(
      nextEuroWithUser,
      nextTeams,
      targetMatch.date,
      seasonYear
    );
    return {
      euroLeagues: otherStep.euroLeagues,
      teams: otherStep.teams,
      news: [...otherStep.news, ...news],
      matchDate: targetMatch.date,
    };
  }

  return {
    euroLeagues: nextEuroWithUser,
    teams: nextTeams,
    news,
    matchDate: targetMatch.date,
  };
}

function advanceRegularRoundsForce(
  comp: EuroCompetitionState,
  teamMap: Map<string, Team>,
  roundsToPlay: number
): EuroCompetitionState {
  if (!comp.matches || comp.matches.length === 0) return comp;
  const startRound = comp.roundsPlayed + 1;
  const endRound = Math.min(comp.totalRounds, comp.roundsPlayed + roundsToPlay);
  if (startRound > endRound) return comp;

  const standingMap = new Map(comp.standings.map((r) => [r.teamId, { ...r }]));
  const updatedMatches = comp.matches.map((m) => {
    if (m.played || m.round < startRound || m.round > endRound) return m;
    const h = teamMap.get(m.homeTeamId);
    const a = teamMap.get(m.awayTeamId);
    const res = simEuroFullGame(m.id, m.round, h, a, false);

    const hRow = standingMap.get(m.homeTeamId);
    const aRow = standingMap.get(m.awayTeamId);
    if (hRow) {
      hRow.played += 1;
      hRow.wins += res.homeWon ? 1 : 0;
      hRow.losses += res.homeWon ? 0 : 1;
      hRow.pointsFor += res.homeScore;
      hRow.pointsAgainst += res.awayScore;
    }
    if (aRow) {
      aRow.played += 1;
      aRow.wins += res.homeWon ? 0 : 1;
      aRow.losses += res.homeWon ? 1 : 0;
      aRow.pointsFor += res.awayScore;
      aRow.pointsAgainst += res.homeScore;
    }

    return {
      ...m,
      played: true,
      homeScore: res.homeScore,
      awayScore: res.awayScore,
      winnerId: res.homeWon ? m.homeTeamId : m.awayTeamId,
      summary: res.summary,
    };
  });

  return {
    ...comp,
    roundsPlayed: endRound,
    matches: updatedMatches,
    standings: sortEuroStandings([...standingMap.values()]),
  };
}

export function simulateEuroRound(
  euroLeagues: Record<EuropeanCupId, EuroCompetitionState>,
  teams: Team[],
  seasonYear = 2026
): Record<EuropeanCupId, EuroCompetitionState> {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const base =
    euroLeagues.EL.standings.length === 0 || euroLeagues.EC.standings.length === 0
      ? createInitialEuroCompetitions(teams, seasonYear)
      : euroLeagues;

  let nextEL = base.EL;
  if (nextEL.roundsPlayed < nextEL.totalRounds) {
    const step = nextEL.roundsPlayed < 26 ? 2 : 1;
    nextEL = advanceRegularRoundsForce(nextEL, teamMap, step);
  } else if (nextEL.phase !== 'finished') {
    nextEL = resolveEuroLeaguePostseasonStep(nextEL, teamMap, seasonYear).comp;
  }

  let nextEC = base.EC;
  if (nextEC.roundsPlayed < nextEC.totalRounds) {
    nextEC = advanceRegularRoundsForce(nextEC, teamMap, 1);
  } else if (nextEC.phase !== 'finished') {
    nextEC = resolveEuroCupPostseasonStep(nextEC, teamMap, seasonYear).comp;
  }

  return { EL: nextEL, EC: nextEC };
}

/**
 * Completa eventuali giornate/playoff europei rimasti a fine stagione prima dell'Albo d'Oro.
 */
export function finalizeEuroCompetitionsIfNeeded(
  euroLeagues: Record<EuropeanCupId, EuroCompetitionState> | undefined,
  teams: Team[],
  seasonYear = 2026
): Record<EuropeanCupId, EuroCompetitionState> {
  let state = euroLeagues ?? createInitialEuroCompetitions(teams, seasonYear);
  let guard = 0;
  while (
    (state.EL.phase !== 'finished' || state.EC.phase !== 'finished') &&
    guard < 50
  ) {
    state = simulateEuroRound(state, teams, seasonYear);
    guard += 1;
  }
  return state;
}

export function createInitialCoppaItalia(seasonYear: number): CoppaItaliaState {
  return {
    seasonYear,
    started: false,
    finished: false,
    matches: [],
  };
}

function simSingleCupMatch(
  match: CupMatch,
  teamMap: Map<string, Team>
): CupMatch {
  const h = teamMap.get(match.homeTeamId);
  const a = teamMap.get(match.awayTeamId);
  const res = simEuroFullGame(match.id, 16, h, a, true);

  return {
    ...match,
    played: true,
    homeScore: res.homeScore,
    awayScore: res.awayScore,
    winnerId: res.homeWon ? match.homeTeamId : match.awayTeamId,
  };
}

export function advanceCoppaItaliaIfReady(
  coppaItalia: CoppaItaliaState,
  teams: Team[],
  schedule: ScheduledGame[],
  currentRound: number
): { coppaItalia: CoppaItaliaState; news?: NewsItem } {
  if (coppaItalia.finished || currentRound < 16) {
    return { coppaItalia };
  }

  const lbaTeams = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
  const lbaSchedule = schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
  const standings = computeStandings(lbaTeams, lbaSchedule);
  const top8 = standings.slice(0, 8);
  if (top8.length < 8) return { coppaItalia };

  const teamMap = new Map(lbaTeams.map((t) => [t.id, t]));
  const pairs: [number, number][] = [
    [0, 7],
    [3, 4],
    [1, 6],
    [2, 5],
  ];

  const qfMatches: CupMatch[] = pairs.map(([hi, lo], idx) =>
    simSingleCupMatch(
      {
        id: `ci_qf_${idx + 1}`,
        stage: 'Quarti',
        homeTeamId: top8[hi].teamId,
        homeTeamName: top8[hi].teamName,
        homeShort: top8[hi].shortName,
        awayTeamId: top8[lo].teamId,
        awayTeamName: top8[lo].teamName,
        awayShort: top8[lo].shortName,
        played: false,
      },
      teamMap
    )
  );

  const getWinnerInfo = (id: string) => {
    const t = teamMap.get(id);
    return {
      id,
      name: t?.name ?? 'Club',
      short: t?.shortName ?? 'CLB',
    };
  };

  const sf1A = getWinnerInfo(qfMatches[0].winnerId!);
  const sf1B = getWinnerInfo(qfMatches[1].winnerId!);
  const sf2A = getWinnerInfo(qfMatches[2].winnerId!);
  const sf2B = getWinnerInfo(qfMatches[3].winnerId!);

  const sfMatches: CupMatch[] = [
    simSingleCupMatch(
      {
        id: 'ci_sf_1',
        stage: 'Semifinali',
        homeTeamId: sf1A.id,
        homeTeamName: sf1A.name,
        homeShort: sf1A.short,
        awayTeamId: sf1B.id,
        awayTeamName: sf1B.name,
        awayShort: sf1B.short,
        played: false,
      },
      teamMap
    ),
    simSingleCupMatch(
      {
        id: 'ci_sf_2',
        stage: 'Semifinali',
        homeTeamId: sf2A.id,
        homeTeamName: sf2A.name,
        homeShort: sf2A.short,
        awayTeamId: sf2B.id,
        awayTeamName: sf2B.name,
        awayShort: sf2B.short,
        played: false,
      },
      teamMap
    ),
  ];

  const finA = getWinnerInfo(sfMatches[0].winnerId!);
  const finB = getWinnerInfo(sfMatches[1].winnerId!);

  const finalMatch = simSingleCupMatch(
    {
      id: 'ci_final',
      stage: 'Finale',
      homeTeamId: finA.id,
      homeTeamName: finA.name,
      homeShort: finA.short,
      awayTeamId: finB.id,
      awayTeamName: finB.name,
      awayShort: finB.short,
      played: false,
    },
    teamMap
  );

  const winner = getWinnerInfo(finalMatch.winnerId!);

  return {
    coppaItalia: {
      ...coppaItalia,
      started: true,
      finished: true,
      matches: [...qfMatches, ...sfMatches, finalMatch],
      winnerId: winner.id,
      winnerName: winner.name,
    },
    news: {
      id: `news_coppa_${coppaItalia.seasonYear}_${Date.now()}`,
      round: currentRound,
      category: 'Lega',
      title: `Final Eight Coppa Italia: trionfa ${winner.name}!`,
      body: `${winner.name} conquista la Coppa Italia battendo in finale ${
        winner.id === finA.id ? finB.name : finA.name
      } (${finalMatch.homeScore}-${finalMatch.awayScore}).`,
    },
  };
}
