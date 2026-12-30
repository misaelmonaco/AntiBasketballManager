import { getLeagueConfig, SERIE_B2_LEAGUE_IDS } from '../data/teams';
import {
  CareerSave,
  CoppaItaliaState,
  CupMatch,
  FastSimMatchSummary,
  InboxMessage,
  LeagueId,
  MatchState,
  NationalCupId,
  NationalCupState,
  NewsItem,
  ScheduledGame,
  Team,
} from '../types';
import {
  addDays,
  formatItalianDate,
  getNationalCupWeekDates,
  getRoundDate,
  snapToSunday,
} from './calendarUtils';
import { simulateFullMatch } from './matchSimulator';
import { applyMatchStatsToTeams, computeLeagueStandings, computeStandings } from './seasonEngine';
import { buildGameSummaryBox } from './gameSummary';

export interface NationalCupDefinition {
  id: NationalCupId;
  name: string;
  shortName: string;
  country: string;
  leagueIds: LeagueId[];
  prizeCash: number;
}

export const NATIONAL_CUPS_CATALOG: NationalCupDefinition[] = [
  {
    id: 'ITA_LBA_CUP',
    name: 'Coppa Italia LBA',
    shortName: 'Coppa LBA',
    country: 'ITA',
    leagueIds: ['ITA_LBA'],
    prizeCash: 250_000,
  },
  {
    id: 'ITA_A2_CUP',
    name: 'Coppa Italia LNP Serie A2',
    shortName: 'Coppa A2',
    country: 'ITA',
    leagueIds: ['ITA_A2'],
    prizeCash: 90_000,
  },
  {
    id: 'ITA_B_CUP',
    name: 'Coppa Italia LNP Serie B',
    shortName: 'Coppa B',
    country: 'ITA',
    leagueIds: ['ITA_B', 'ITA_B2'],
    prizeCash: 45_000,
  },
  {
    id: 'ITA_B_INT_CUP',
    name: 'Coppa Italia Serie B2',
    shortName: 'Coppa B2',
    country: 'ITA',
    leagueIds: [...SERIE_B2_LEAGUE_IDS],
    prizeCash: 20_000,
  },
  {
    id: 'GRE_GBL_CUP',
    name: 'Greek Basketball Cup',
    shortName: 'GRE Cup',
    country: 'GRE',
    leagueIds: ['GRE_GBL'],
    prizeCash: 200_000,
  },
  {
    id: 'GRE_A2_CUP',
    name: 'Greek Elite League Cup',
    shortName: 'GRE2 Cup',
    country: 'GRE',
    leagueIds: ['GRE_A2'],
    prizeCash: 60_000,
  },
  {
    id: 'FRA_LNB_CUP',
    name: 'Leaders Cup LNB',
    shortName: 'LNB Cup',
    country: 'FRA',
    leagueIds: ['FRA_LNB'],
    prizeCash: 220_000,
  },
  {
    id: 'FRA_PROB_CUP',
    name: 'Leaders Cup Pro B',
    shortName: 'ProB Cup',
    country: 'FRA',
    leagueIds: ['FRA_PROB'],
    prizeCash: 75_000,
  },
  {
    id: 'TUR_BSL_CUP',
    name: 'Türkiye Kupası (BSL)',
    shortName: 'TR Cup',
    country: 'TUR',
    leagueIds: ['TUR_BSL'],
    prizeCash: 240_000,
  },
  {
    id: 'TUR_TBL_CUP',
    name: 'Federasyon Kupası (TBL)',
    shortName: 'TBL Cup',
    country: 'TUR',
    leagueIds: ['TUR_TBL'],
    prizeCash: 65_000,
  },
  {
    id: 'ESP_ACB_CUP',
    name: 'Copa del Rey (ACB)',
    shortName: 'Copa ACB',
    country: 'ESP',
    leagueIds: ['ESP_ACB'],
    prizeCash: 260_000,
  },
  {
    id: 'ESP_FEB1_CUP',
    name: 'Copa España (Primera FEB)',
    shortName: 'Copa FEB',
    country: 'ESP',
    leagueIds: ['ESP_FEB1'],
    prizeCash: 80_000,
  },
  {
    id: 'GER_BBL_CUP',
    name: 'BBL Pokal',
    shortName: 'BBL Pokal',
    country: 'GER',
    leagueIds: ['GER_BBL'],
    prizeCash: 200_000,
  },
  {
    id: 'ISR_WL_CUP',
    name: 'Coppa di Stato (Israele)',
    shortName: 'ISR Cup',
    country: 'ISR',
    leagueIds: ['ISR_WL'],
    prizeCash: 150_000,
  },
];

export function getNationalCupIdForLeague(
  leagueId?: LeagueId
): NationalCupId | undefined {
  if (!leagueId) return undefined;
  return NATIONAL_CUPS_CATALOG.find((c) => c.leagueIds.includes(leagueId))?.id;
}

export function getNationalCupDefinition(
  cupId: NationalCupId
): NationalCupDefinition {
  return (
    NATIONAL_CUPS_CATALOG.find((c) => c.id === cupId) ?? NATIONAL_CUPS_CATALOG[0]
  );
}

export function getNationalCupPrizeCash(cupId: NationalCupId): number {
  return getNationalCupDefinition(cupId).prizeCash;
}

export function createInitialNationalCups(
  seasonYear: number
): Record<NationalCupId, NationalCupState> {
  const result = {} as Record<NationalCupId, NationalCupState>;
  for (const def of NATIONAL_CUPS_CATALOG) {
    const cfg = getLeagueConfig(def.leagueIds[0]);
    const week = getNationalCupWeekDates(seasonYear, cfg.totalRounds);
    result[def.id] = {
      id: def.id,
      name: def.name,
      shortName: def.shortName,
      country: def.country,
      leagueIds: [...def.leagueIds],
      halfwayRound: week.halfwayRound,
      seasonYear,
      quarterfinalsDate: week.quarterfinalsDate,
      semifinalsDate: week.semifinalsDate,
      finalDate: week.finalDate,
      started: false,
      finished: false,
      matches: [],
    };
  }
  return result;
}

export function syncLegacyCoppaItalia(
  nationalCups?: Partial<Record<NationalCupId, NationalCupState>>,
  seasonYear = 2026
): CoppaItaliaState {
  const lba = nationalCups?.ITA_LBA_CUP;
  if (!lba) {
    return {
      seasonYear,
      started: false,
      finished: false,
      matches: [],
    };
  }
  return {
    seasonYear: lba.seasonYear,
    started: lba.started,
    finished: lba.finished,
    matches: lba.matches,
    winnerId: lba.winnerId,
    winnerName: lba.winnerName,
  };
}

function makeQuarterfinalMatch(
  cupId: NationalCupId,
  idx: number,
  home: { teamId: string; teamName: string; shortName: string },
  away: { teamId: string; teamName: string; shortName: string },
  date: string
): CupMatch {
  return {
    id: `ncup_${cupId}_qf_${idx + 1}`,
    stage: 'Quarti',
    date,
    homeTeamId: home.teamId,
    homeTeamName: home.teamName,
    homeShort: home.shortName,
    awayTeamId: away.teamId,
    awayTeamName: away.teamName,
    awayShort: away.shortName,
    played: false,
  };
}

export function advanceCupBracketStages(
  cup: NationalCupState,
  teamMap: Map<string, Team>
): NationalCupState {
  if (!cup.started || cup.finished) return cup;

  let matches = [...cup.matches];
  const qfs = matches.filter((m) => m.stage === 'Quarti');
  const sfs = matches.filter((m) => m.stage === 'Semifinali');
  const fins = matches.filter((m) => m.stage === 'Finale');

  const getTeamInfo = (id: string) => {
    const t = teamMap.get(id);
    return {
      id,
      name: t?.name ?? 'Club',
      short: t?.shortName ?? 'CLB',
    };
  };

  if (qfs.length === 4 && qfs.every((m) => m.played && m.winnerId) && sfs.length === 0) {
    const pairs: [CupMatch, CupMatch][] = [
      [qfs[0], qfs[1]],
      [qfs[2], qfs[3]],
    ];
    const sfDate =
      cup.semifinalsDate ??
      (qfs[0].date ? addDays(qfs[0].date, 2) : undefined);
    const createdSfs: CupMatch[] = pairs.map(([m1, m2], idx) => {
      const t1 = getTeamInfo(m1.winnerId!);
      const t2 = getTeamInfo(m2.winnerId!);
      return {
        id: `ncup_${cup.id}_sf_${idx + 1}`,
        stage: 'Semifinali',
        date: sfDate,
        homeTeamId: t1.id,
        homeTeamName: t1.name,
        homeShort: t1.short,
        awayTeamId: t2.id,
        awayTeamName: t2.name,
        awayShort: t2.short,
        played: false,
      };
    });
    matches = [...matches, ...createdSfs];
  }

  const nextSfs = matches.filter((m) => m.stage === 'Semifinali');
  if (
    nextSfs.length === 2 &&
    nextSfs.every((m) => m.played && m.winnerId) &&
    fins.length === 0
  ) {
    const t1 = getTeamInfo(nextSfs[0].winnerId!);
    const t2 = getTeamInfo(nextSfs[1].winnerId!);
    const finDate =
      cup.finalDate ??
      (nextSfs[0].date ? addDays(nextSfs[0].date, 3) : undefined);
    matches = [
      ...matches,
      {
        id: `ncup_${cup.id}_final`,
        stage: 'Finale',
        date: finDate,
        homeTeamId: t1.id,
        homeTeamName: t1.name,
        homeShort: t1.short,
        awayTeamId: t2.id,
        awayTeamName: t2.name,
        awayShort: t2.short,
        played: false,
      },
    ];
  }

  const finalMatch = matches.find((m) => m.stage === 'Finale');
  if (finalMatch?.played && finalMatch.winnerId) {
    const winner = getTeamInfo(finalMatch.winnerId);
    return {
      ...cup,
      matches,
      finished: true,
      winnerId: winner.id,
      winnerName: winner.name,
    };
  }

  return {
    ...cup,
    matches,
  };
}

/**
 * Inizializza la Final Eight delle Coppe Nazionali i cui campionati hanno appena concluso
 * il girone d'andata (`round === halfwayRound`).
 * - Martedì: Quarti di Finale
 * - Giovedì: Semifinali
 * - Domenica: Finale
 */
export function initializeNationalCupsIfReady(params: {
  nationalCups?: Partial<Record<NationalCupId, NationalCupState>>;
  teams: Team[];
  schedule: ScheduledGame[];
  currentDate: string;
  seasonYear: number;
  userTeamId?: string;
  observerMode?: boolean;
}): {
  nationalCups: Record<NationalCupId, NationalCupState>;
  news: NewsItem[];
  messages: InboxMessage[];
} {
  const base = {
    ...createInitialNationalCups(params.seasonYear),
    ...(params.nationalCups ?? {}),
  } as Record<NationalCupId, NationalCupState>;

  const userTeam = params.userTeamId
    ? params.teams.find((t) => t.id === params.userTeamId)
    : undefined;
  const userCupId = getNationalCupIdForLeague(userTeam?.leagueId);

  const news: NewsItem[] = [];
  const messages: InboxMessage[] = [];
  const nextCups = { ...base };

  for (const def of NATIONAL_CUPS_CATALOG) {
    const cup = base[def.id];
    if (!cup || cup.started || cup.finished) continue;

    // Tutte le partite del girone d'andata nelle leghe della coppa devono essere concluse
    const legGames = params.schedule.filter(
      (g) =>
        cup.leagueIds.includes(g.leagueId ?? 'ITA_LBA') &&
        g.round === cup.halfwayRound
    );
    if (legGames.length === 0 || !legGames.every((g) => g.played)) continue;

    const leagueCfg = getLeagueConfig(cup.leagueIds[0]);
    const canonicalWeek = getNationalCupWeekDates(
      params.seasonYear,
      leagueCfg.totalRounds
    );
    const anchorSunday =
      params.currentDate > canonicalWeek.quarterfinalsDate
        ? snapToSunday(params.currentDate)
        : canonicalWeek.halfwaySunday;
    const qfDate = addDays(anchorSunday, 2); // Martedì
    const sfDate = addDays(anchorSunday, 4); // Giovedì
    const finDate = addDays(anchorSunday, 7); // Domenica

    let qfMatches: CupMatch[] = [];

    if (def.id === 'ITA_B_INT_CUP' && cup.leagueIds.length === 6) {
      const rankRow = (a: { wins: number; played: number; pointsFor: number; pointsAgainst: number }, b: { wins: number; played: number; pointsFor: number; pointsAgainst: number }) => {
        const pctA = a.wins / Math.max(1, a.played);
        const pctB = b.wins / Math.max(1, b.played);
        if (Math.abs(pctB - pctA) > 1e-9) return pctB - pctA;
        const diffA = a.pointsFor - a.pointsAgainst;
        const diffB = b.pointsFor - b.pointsAgainst;
        if (diffB !== diffA) return diffB - diffA;
        return b.pointsFor - a.pointsFor;
      };
      const firsts = [];
      const seconds = [];
      for (const lid of cup.leagueIds) {
        const st = computeStandings(
          params.teams.filter((t) => t.leagueId === lid),
          params.schedule.filter((g) => g.leagueId === lid)
        );
        if (st[0]) firsts.push(st[0]);
        if (st[1]) seconds.push(st[1]);
      }
      if (firsts.length < 6 || seconds.length < 2) continue;
      const top8 = [
        ...firsts,
        ...[...seconds].sort(rankRow).slice(0, 2),
      ].sort(rankRow);
      const pairs: [number, number][] = [
        [0, 7],
        [3, 4],
        [1, 6],
        [2, 5],
      ];
      qfMatches = pairs.map(([hi, lo], idx) =>
        makeQuarterfinalMatch(def.id, idx, top8[hi], top8[lo], qfDate)
      );
    } else if (def.id === 'ITA_B_CUP' && cup.leagueIds.length === 2) {
      const [lidA, lidB] = cup.leagueIds;
      const stA = computeStandings(
        params.teams.filter((t) => t.leagueId === lidA),
        params.schedule.filter((g) => g.leagueId === lidA)
      ).slice(0, 4);
      const stB = computeStandings(
        params.teams.filter((t) => t.leagueId === lidB),
        params.schedule.filter((g) => g.leagueId === lidB)
      ).slice(0, 4);
      if (stA.length < 4 || stB.length < 4) continue;

      const pairs = [
        [stA[0], stB[3]],
        [stB[1], stA[2]],
        [stB[0], stA[3]],
        [stA[1], stB[2]],
      ];
      qfMatches = pairs.map(([home, away], idx) =>
        makeQuarterfinalMatch(def.id, idx, home, away, qfDate)
      );
    } else {
      const lid = cup.leagueIds[0];
      const top8 = computeLeagueStandings(params.teams, params.schedule, lid).slice(0, 8);
      if (top8.length < 8) continue;

      const pairs: [number, number][] = [
        [0, 7],
        [3, 4],
        [1, 6],
        [2, 5],
      ];
      qfMatches = pairs.map(([hi, lo], idx) =>
        makeQuarterfinalMatch(def.id, idx, top8[hi], top8[lo], qfDate)
      );
    }

    nextCups[def.id] = {
      ...cup,
      started: true,
      finished: false,
      quarterfinalsDate: qfDate,
      semifinalsDate: sfDate,
      finalDate: finDate,
      matches: qfMatches,
    };

    const userQualified =
      !params.observerMode &&
      Boolean(params.userTeamId) &&
      qfMatches.some(
        (m) =>
          m.homeTeamId === params.userTeamId || m.awayTeamId === params.userTeamId
      );

    if (def.id === userCupId || def.id === 'ITA_LBA_CUP') {
      const qualNote =
        def.id === 'ITA_B_CUP'
          ? 'le prime 4 di Girone A e Girone B'
          : 'le prime 8 in classifica';
      news.push({
        id: `news_cup_open_${def.id}_${params.seasonYear}`,
        round: cup.halfwayRound,
        category: 'Lega',
        title: `Final Eight ${cup.name}: al via i Quarti (${formatItalianDate(qfDate)})!`,
        body: `Al termine del girone d'andata si qualificano ${qualNote}. Campionati fermi per la settimana di Coppa: Quarti martedì ${formatItalianDate(qfDate)}, Semifinali giovedì ${formatItalianDate(sfDate)}, Finale domenica ${formatItalianDate(finDate)}.`,
      });
    }

    if (def.id === userCupId && !params.observerMode && params.userTeamId) {
      const userQf = qfMatches.find(
        (m) =>
          m.homeTeamId === params.userTeamId || m.awayTeamId === params.userTeamId
      );
      if (userQf) {
        const oppName =
          userQf.homeTeamId === params.userTeamId
            ? userQf.awayTeamName
            : userQf.homeTeamName;
        messages.push({
          id: `msg_cup_qual_${def.id}_${params.seasonYear}`,
          category: 'dirigenza',
          senderName: 'Segreteria Lega',
          senderRole: cup.name,
          subject: `Qualificati alla Final Eight di ${cup.name}!`,
          body: `Grazie al piazzamento di metà stagione ti sei qualificato alla Final Eight! Il Quarto di Finale in gara secca contro ${oppName} si gioca martedì ${formatItalianDate(qfDate)} con le stesse regole di referto del campionato.`,
          date: params.currentDate,
          round: cup.halfwayRound,
          read: false,
          urgent: true,
          actionTab: 'calendar',
          actionLabel: 'Calendario & Coppa',
        });
      } else if (userQualified === false) {
        messages.push({
          id: `msg_cup_miss_${def.id}_${params.seasonYear}`,
          category: 'dirigenza',
          senderName: 'Segreteria Lega',
          senderRole: cup.name,
          subject: `Pausa Final Eight ${cup.name}`,
          body: `Questa settimana il campionato si ferma per la disputa della Final Eight di ${cup.name} (${formatItalianDate(qfDate)} – ${formatItalianDate(finDate)}). Sfrutta la sosta per allenamento e recupero.`,
          date: params.currentDate,
          round: cup.halfwayRound,
          read: false,
          actionTab: 'calendar',
          actionLabel: 'Vedi Calendario',
        });
      }
    }
  }

  return { nationalCups: nextCups, news, messages };
}

/**
 * Simula tutte le partite di Coppa Nazionale previste entro `currentDate`
 * mantenendo il normale roster domestico del campionato (regole referto invariate).
 */
export function simulateNationalCupMatchesForDate(params: {
  nationalCups: Partial<Record<NationalCupId, NationalCupState>>;
  teams: Team[];
  currentDate: string;
  userTeamId?: string;
  observerMode?: boolean;
  skipMatchId?: string;
}): {
  nationalCups: Record<NationalCupId, NationalCupState>;
  teams: Team[];
  news: NewsItem[];
  userCupMatch?: FastSimMatchSummary;
  userCupMatchStates: MatchState[];
  userWonMatch: boolean;
  userWonTrophy: boolean;
  userPlayedCupName?: string;
} {
  let updatedTeams = [...params.teams];
  let teamMap = new Map(updatedTeams.map((t) => [t.id, t]));
  const nextCups = { ...(params.nationalCups ?? {}) } as Record<
    NationalCupId,
    NationalCupState
  >;
  const news: NewsItem[] = [];
  const userCupMatchStates: MatchState[] = [];
  let userCupMatch: FastSimMatchSummary | undefined;
  let userWonMatch = false;
  let userWonTrophy = false;
  let userPlayedCupName: string | undefined;

  const userTeam = params.userTeamId ? teamMap.get(params.userTeamId) : undefined;
  const userCupId = getNationalCupIdForLeague(userTeam?.leagueId);

  for (const def of NATIONAL_CUPS_CATALOG) {
    let cup = nextCups[def.id];
    if (!cup || !cup.started || cup.finished) continue;

    let guard = 0;
    while (!cup.finished && guard < 3) {
      guard += 1;
      const due = cup.matches.filter(
        (m) =>
          !m.played &&
          m.id !== params.skipMatchId &&
          Boolean(m.date) &&
          m.date! <= params.currentDate
      );
      if (due.length === 0) break;

      const playedById = new Map<string, CupMatch>();
      for (const m of due) {
        const ht = teamMap.get(m.homeTeamId);
        const at = teamMap.get(m.awayTeamId);
        if (!ht || !at) continue;
        const sim = simulateFullMatch(m.id, cup.halfwayRound, ht, at, false);
        updatedTeams = applyMatchStatsToTeams(updatedTeams, sim);
        teamMap = new Map(updatedTeams.map((t) => [t.id, t]));

        const homeWon = sim.home.score >= sim.away.score;
        const summary = buildGameSummaryBox(sim);
        const winnerId = homeWon ? m.homeTeamId : m.awayTeamId;
        playedById.set(m.id, {
          ...m,
          played: true,
          homeScore: sim.home.score,
          awayScore: sim.away.score,
          winnerId,
          summary,
        });

        if (
          !params.observerMode &&
          params.userTeamId &&
          (m.homeTeamId === params.userTeamId || m.awayTeamId === params.userTeamId)
        ) {
          const userIsHome = m.homeTeamId === params.userTeamId;
          const userWon = userIsHome
            ? sim.home.score > sim.away.score
            : sim.away.score > sim.home.score;
          if (userWon) userWonMatch = true;
          userPlayedCupName = cup.name;
          userCupMatchStates.push(sim);
          userCupMatch = {
            date: m.date ?? params.currentDate,
            roundLabel: `${cup.shortName} • ${m.stage}`,
            homeName: ht.shortName,
            awayName: at.shortName,
            homeScore: sim.home.score,
            awayScore: sim.away.score,
            userWon,
            userIsHome,
          };
          if (m.stage === 'Finale' && userWon) {
            userWonTrophy = true;
          }
        }
      }

      cup = {
        ...cup,
        matches: cup.matches.map((m) => playedById.get(m.id) ?? m),
      };
      cup = advanceCupBracketStages(cup, teamMap);
    }

    if (cup.finished && !nextCups[def.id]?.finished) {
      const fin = cup.matches.find((m) => m.stage === 'Finale');
      if (def.id === userCupId || def.id === 'ITA_LBA_CUP') {
        const loserName =
          fin && cup.winnerId
            ? cup.winnerId === fin.homeTeamId
              ? fin.awayTeamName
              : fin.homeTeamName
            : 'la finalista';
        news.push({
          id: `news_cup_win_${def.id}_${cup.seasonYear}_${Date.now()}`,
          round: cup.halfwayRound,
          category: 'Lega',
          title: `${cup.name}: trionfa ${cup.winnerName}!`,
          body: `${cup.winnerName} alza la ${cup.name} battendo in finale ${loserName}${
            fin ? ` (${fin.homeScore}-${fin.awayScore})` : ''
          }.`,
        });
      }
    }

    nextCups[def.id] = cup;
  }

  return {
    nationalCups: nextCups,
    teams: updatedTeams,
    news,
    userCupMatch,
    userCupMatchStates,
    userWonMatch,
    userWonTrophy,
    userPlayedCupName,
  };
}

/**
 * Restituisce la prossima gara di Coppa Nazionale della squadra utente
 * se cade cronologicamente prima (o nello stesso giorno) della prossima giornata di campionato.
 */
export function getNextUserNationalCupMatch(career: CareerSave): {
  cupId: NationalCupId;
  cupName: string;
  cupShortName: string;
  match: CupMatch;
} | null {
  if (career.observerMode || !career.userTeamId || !career.nationalCups) {
    return null;
  }
  if (career.phase !== 'regular' && career.phase !== 'playoffs') return null;

  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const totalRounds = getLeagueConfig(userTeam?.leagueId ?? 'ITA_LBA').totalRounds;
  const nextLeagueDate = getRoundDate(
    career.seasonYear,
    career.currentRound,
    totalRounds
  );

  let best: {
    cupId: NationalCupId;
    cupName: string;
    cupShortName: string;
    match: CupMatch;
  } | null = null;

  for (const cup of Object.values(career.nationalCups)) {
    if (!cup || !cup.started || cup.finished) continue;
    const pending = cup.matches
      .filter(
        (m) =>
          !m.played &&
          Boolean(m.date) &&
          (m.homeTeamId === career.userTeamId || m.awayTeamId === career.userTeamId)
      )
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))[0];
    if (!pending || !pending.date) continue;
    if (pending.date <= nextLeagueDate) {
      if (!best || pending.date < (best.match.date ?? '')) {
        best = {
          cupId: cup.id,
          cupName: cup.name,
          cupShortName: cup.shortName,
          match: pending,
        };
      }
    }
  }

  return best;
}

/**
 * Registra il risultato della partita di Coppa Nazionale giocata LIVE dall'utente,
 * avanza il tabellone (Quarti -> Semifinali -> Finale) e simula le altre gare previste entro quella data.
 */
export function commitUserNationalCupMatchResult(params: {
  nationalCups: Partial<Record<NationalCupId, NationalCupState>>;
  teams: Team[];
  cupId: NationalCupId;
  matchId: string;
  liveMatch: MatchState;
  userTeamId: string;
  seasonYear: number;
}): {
  nationalCups: Record<NationalCupId, NationalCupState>;
  teams: Team[];
  news: NewsItem[];
  matchDate?: string;
  userWon: boolean;
  wonTrophy: boolean;
  cupName: string;
} {
  const baseCups = {
    ...createInitialNationalCups(params.seasonYear),
    ...(params.nationalCups ?? {}),
  } as Record<NationalCupId, NationalCupState>;
  const cup = baseCups[params.cupId];
  const targetMatch = cup?.matches.find((m) => m.id === params.matchId);
  if (!cup || !targetMatch) {
    return {
      nationalCups: baseCups,
      teams: params.teams,
      news: [],
      userWon: false,
      wonTrophy: false,
      cupName: 'Coppa Nazionale',
    };
  }

  const homeScore = params.liveMatch.home.score;
  const awayScore = params.liveMatch.away.score;
  const homeWon = homeScore >= awayScore;
  const winnerId = homeWon ? targetMatch.homeTeamId : targetMatch.awayTeamId;
  const userWon = winnerId === params.userTeamId;
  const wonTrophy = targetMatch.stage === 'Finale' && userWon;
  const summary = buildGameSummaryBox(params.liveMatch);

  let updatedTeams = applyMatchStatsToTeams(params.teams, params.liveMatch);
  let teamMap = new Map(updatedTeams.map((t) => [t.id, t]));

  const updatedCupRaw: NationalCupState = {
    ...cup,
    matches: cup.matches.map((m) =>
      m.id === params.matchId
        ? {
            ...m,
            played: true,
            homeScore,
            awayScore,
            winnerId,
            summary,
          }
        : m
    ),
  };
  const updatedCup = advanceCupBracketStages(updatedCupRaw, teamMap);
  const nextCupsBase = {
    ...baseCups,
    [params.cupId]: updatedCup,
  };

  const news: NewsItem[] = [
    {
      id: `news_cup_live_${params.matchId}_${Date.now()}`,
      round: cup.halfwayRound,
      category: 'Lega',
      title: `${cup.shortName} (${targetMatch.stage}): ${params.liveMatch.home.shortName} ${homeScore}-${awayScore} ${params.liveMatch.away.shortName}`,
      body: `${params.liveMatch.home.name} vs ${params.liveMatch.away.name} termina ${homeScore}-${awayScore}.${
        wonTrophy
          ? ` ${updatedCup.winnerName} conquista la ${cup.name}!`
          : userWon
          ? ` Qualificazione al turno successivo di ${cup.name}!`
          : ''
      }`,
    },
  ];

  if (targetMatch.date) {
    const simOthers = simulateNationalCupMatchesForDate({
      nationalCups: nextCupsBase,
      teams: updatedTeams,
      currentDate: targetMatch.date,
      userTeamId: params.userTeamId,
      observerMode: false,
      skipMatchId: params.matchId,
    });
    return {
      nationalCups: simOthers.nationalCups,
      teams: simOthers.teams,
      news: [...news, ...simOthers.news],
      matchDate: targetMatch.date,
      userWon,
      wonTrophy,
      cupName: cup.name,
    };
  }

  return {
    nationalCups: nextCupsBase,
    teams: updatedTeams,
    news,
    matchDate: targetMatch.date,
    userWon,
    wonTrophy,
    cupName: cup.name,
  };
}

/**
 * Garantisce che tutte le Coppe Nazionali (incluse quelle di campionati più lunghi)
 * siano completate prima del passaggio di stagione e archiviazione albo d'oro.
 */
export function finalizeUnfinishedNationalCups(params: {
  nationalCups?: Partial<Record<NationalCupId, NationalCupState>>;
  teams: Team[];
  schedule: ScheduledGame[];
  seasonYear: number;
}): {
  nationalCups: Record<NationalCupId, NationalCupState>;
  teams: Team[];
} {
  const initRes = initializeNationalCupsIfReady({
    nationalCups: params.nationalCups,
    teams: params.teams,
    schedule: params.schedule,
    currentDate: `${params.seasonYear + 1}-06-25`,
    seasonYear: params.seasonYear,
    observerMode: true,
  });

  const simRes = simulateNationalCupMatchesForDate({
    nationalCups: initRes.nationalCups,
    teams: params.teams,
    currentDate: `${params.seasonYear + 1}-06-30`,
    observerMode: true,
  });

  return {
    nationalCups: simRes.nationalCups,
    teams: simRes.teams,
  };
}
