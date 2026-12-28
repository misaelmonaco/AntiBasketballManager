import { getLeagueConfig } from '../data/teams';
import {
  CoachCareerStint,
  CoachCareerStintOutcome,
  CoachCompRecord,
  CoachMatchCompetition,
  EuroCompetitionState,
  EuropeanCupId,
  LeagueId,
  ManagerProfile,
  NationalCupId,
  NationalCupState,
  PlayoffSeries,
  ScheduledGame,
  Team,
} from '../types';

export function formatSeasonLabel(seasonYear: number): string {
  return `${seasonYear}/${String(seasonYear + 1).slice(-2)}`;
}

export function createCoachStint(params: {
  team: Team;
  seasonYear: number;
  wins?: number;
  losses?: number;
  regularRecord?: CoachCompRecord;
  playoffRecord?: CoachCompRecord;
  nationalCupRecord?: CoachCompRecord;
  euroCupRecord?: CoachCompRecord;
  euroCupName?: string;
  outcome?: CoachCareerStintOutcome;
}): CoachCareerStint {
  const {
    team,
    seasonYear,
    wins = 0,
    losses = 0,
    regularRecord,
    playoffRecord,
    nationalCupRecord,
    euroCupRecord,
    euroCupName,
    outcome = 'in_corso',
  } = params;
  const leagueId = team.leagueId ?? 'ITA_LBA';
  const leagueName = getLeagueConfig(leagueId).name;
  const resolvedEuroName =
    euroCupName ??
    (team.euroCup === 'EL'
      ? 'EuroLega'
      : team.euroCup === 'EC'
      ? 'EuroCup'
      : undefined);

  return {
    id: `stint_${team.id}_${seasonYear}_${Date.now().toString(36)}`,
    teamId: team.id,
    teamName: team.name,
    teamShort: team.shortName,
    primaryColor: team.primaryColor,
    leagueId,
    leagueName,
    seasonLabel: formatSeasonLabel(seasonYear),
    seasonYear,
    wins,
    losses,
    ...(regularRecord ? { regularRecord } : {}),
    ...(playoffRecord ? { playoffRecord } : {}),
    ...(nationalCupRecord ? { nationalCupRecord } : {}),
    ...(euroCupRecord ? { euroCupRecord } : {}),
    ...(resolvedEuroName ? { euroCupName: resolvedEuroName } : {}),
    trophies: [],
    outcome,
  };
}

function addCompResult(
  prev: CoachCompRecord | undefined,
  won: boolean
): CoachCompRecord {
  const base = prev ?? { wins: 0, losses: 0 };
  return {
    wins: base.wins + (won ? 1 : 0),
    losses: base.losses + (won ? 0 : 1),
  };
}

export function recordMatchResultInCoachHistory(
  profile: ManagerProfile | undefined,
  team: Team | undefined,
  seasonYear: number,
  won: boolean,
  competition: CoachMatchCompetition = 'regular',
  euroCupName?: string
): ManagerProfile | undefined {
  if (!profile || !team) return profile;
  const history = [...(profile.careerHistory ?? [])];

  let idx = -1;
  for (let i = history.length - 1; i >= 0; i--) {
    const s = history[i];
    if (s.teamId === team.id && s.seasonYear === seasonYear && s.outcome === 'in_corso') {
      idx = i;
      break;
    }
  }

  if (idx === -1) {
    const initialComp: CoachCompRecord = {
      wins: won ? 1 : 0,
      losses: won ? 0 : 1,
    };
    const newStint = createCoachStint({
      team,
      seasonYear,
      wins: initialComp.wins,
      losses: initialComp.losses,
      regularRecord: competition === 'regular' ? initialComp : undefined,
      playoffRecord: competition === 'playoff' ? initialComp : undefined,
      nationalCupRecord: competition === 'national_cup' ? initialComp : undefined,
      euroCupRecord: competition === 'euro_cup' ? initialComp : undefined,
      euroCupName: competition === 'euro_cup' ? euroCupName : undefined,
    });
    return {
      ...profile,
      careerHistory: [...history, newStint],
    };
  }

  const target = history[idx];
  const nextEuroName =
    competition === 'euro_cup'
      ? euroCupName ?? target.euroCupName
      : target.euroCupName;

  history[idx] = {
    ...target,
    wins: target.wins + (won ? 1 : 0),
    losses: target.losses + (won ? 0 : 1),
    regularRecord:
      competition === 'regular'
        ? addCompResult(target.regularRecord, won)
        : target.regularRecord,
    playoffRecord:
      competition === 'playoff'
        ? addCompResult(target.playoffRecord, won)
        : target.playoffRecord,
    nationalCupRecord:
      competition === 'national_cup'
        ? addCompResult(target.nationalCupRecord, won)
        : target.nationalCupRecord,
    euroCupRecord:
      competition === 'euro_cup'
        ? addCompResult(target.euroCupRecord, won)
        : target.euroCupRecord,
    ...(nextEuroName ? { euroCupName: nextEuroName } : {}),
  };

  return {
    ...profile,
    careerHistory: history,
  };
}

export function computeSeasonCoachRecordsFromSave(params: {
  teamId: string;
  schedule: ScheduledGame[];
  playoffs?: PlayoffSeries[];
  lbaPlayout?: PlayoffSeries;
  nationalCups?: Partial<Record<NationalCupId, NationalCupState>>;
  euroLeagues?: Record<EuropeanCupId, EuroCompetitionState>;
}): {
  regularRecord: CoachCompRecord;
  playoffRecord: CoachCompRecord;
  nationalCupRecord: CoachCompRecord;
  euroCupRecord: CoachCompRecord;
  euroCupName?: string;
  totalWins: number;
  totalLosses: number;
} {
  const {
    teamId,
    schedule,
    playoffs = [],
    lbaPlayout,
    nationalCups,
    euroLeagues,
  } = params;

  const regularRecord: CoachCompRecord = { wins: 0, losses: 0 };
  for (const g of schedule) {
    if (!g.played || g.homeScore === undefined || g.awayScore === undefined) continue;
    if (g.homeTeamId !== teamId && g.awayTeamId !== teamId) continue;
    const won =
      g.homeTeamId === teamId ? g.homeScore > g.awayScore : g.awayScore > g.homeScore;
    if (won) regularRecord.wins += 1;
    else regularRecord.losses += 1;
  }

  const playoffRecord: CoachCompRecord = { wins: 0, losses: 0 };
  const allSeries = [...playoffs, ...(lbaPlayout ? [lbaPlayout] : [])];
  for (const s of allSeries) {
    for (const g of s.games ?? []) {
      if (g.homeTeamId !== teamId && g.awayTeamId !== teamId) continue;
      const won =
        g.homeTeamId === teamId ? g.homeScore > g.awayScore : g.awayScore > g.homeScore;
      if (won) playoffRecord.wins += 1;
      else playoffRecord.losses += 1;
    }
  }

  const nationalCupRecord: CoachCompRecord = { wins: 0, losses: 0 };
  if (nationalCups) {
    for (const cup of Object.values(nationalCups)) {
      if (!cup) continue;
      for (const m of cup.matches ?? []) {
        if (!m.played || m.homeScore === undefined || m.awayScore === undefined) continue;
        if (m.homeTeamId !== teamId && m.awayTeamId !== teamId) continue;
        const won =
          m.homeTeamId === teamId
            ? m.homeScore > m.awayScore
            : m.awayScore > m.homeScore;
        if (won) nationalCupRecord.wins += 1;
        else nationalCupRecord.losses += 1;
      }
    }
  }

  const euroCupRecord: CoachCompRecord = { wins: 0, losses: 0 };
  let euroCupName: string | undefined;
  if (euroLeagues) {
    for (const compId of ['EL', 'EC'] as const) {
      const comp = euroLeagues[compId];
      if (!comp) continue;
      const compLabel = compId === 'EL' ? 'EuroLega' : 'EuroCup';
      const participates = comp.standings.some((r) => r.teamId === teamId);
      if (participates && !euroCupName) {
        euroCupName = compLabel;
      }
      for (const m of comp.matches ?? []) {
        if (!m.played || m.homeScore === undefined || m.awayScore === undefined) continue;
        if (m.homeTeamId !== teamId && m.awayTeamId !== teamId) continue;
        euroCupName = compLabel;
        const won =
          m.homeTeamId === teamId
            ? m.homeScore > m.awayScore
            : m.awayScore > m.homeScore;
        if (won) euroCupRecord.wins += 1;
        else euroCupRecord.losses += 1;
      }
      for (const ko of comp.knockout ?? []) {
        if (ko.homeTeamId === teamId) {
          euroCupName = compLabel;
          euroCupRecord.wins += ko.homeWins;
          euroCupRecord.losses += ko.awayWins;
        } else if (ko.awayTeamId === teamId) {
          euroCupName = compLabel;
          euroCupRecord.wins += ko.awayWins;
          euroCupRecord.losses += ko.homeWins;
        }
      }
    }
  }

  const totalWins =
    regularRecord.wins +
    playoffRecord.wins +
    nationalCupRecord.wins +
    euroCupRecord.wins;
  const totalLosses =
    regularRecord.losses +
    playoffRecord.losses +
    nationalCupRecord.losses +
    euroCupRecord.losses;

  return {
    regularRecord,
    playoffRecord,
    nationalCupRecord,
    euroCupRecord,
    euroCupName,
    totalWins,
    totalLosses,
  };
}

export function finalizeSeasonInCoachHistory(params: {
  profile: ManagerProfile | undefined;
  team: Team | undefined;
  nextTeamLeagueId: LeagueId;
  finishedSeasonYear: number;
  nextSeasonYear: number;
  finalRank?: number;
  trophies: string[];
  promoted: boolean;
  relegated: boolean;
}): ManagerProfile | undefined {
  const {
    profile,
    team,
    nextTeamLeagueId,
    finishedSeasonYear,
    nextSeasonYear,
    finalRank,
    trophies,
    promoted,
    relegated,
  } = params;
  if (!profile || !team) return profile;

  const history = [...(profile.careerHistory ?? [])];
  const outcome: CoachCareerStintOutcome = promoted
    ? 'promosso'
    : relegated
    ? 'retrocesso'
    : 'confermato';

  let idx = -1;
  for (let i = history.length - 1; i >= 0; i--) {
    const s = history[i];
    if (s.teamId === team.id && s.seasonYear === finishedSeasonYear && s.outcome === 'in_corso') {
      idx = i;
      break;
    }
  }

  if (idx !== -1) {
    const existing = history[idx];
    history[idx] = {
      ...existing,
      finalRank: finalRank && finalRank > 0 ? finalRank : existing.finalRank,
      trophies: Array.from(new Set([...existing.trophies, ...trophies])),
      outcome,
    };
  } else {
    const closedStint: CoachCareerStint = {
      ...createCoachStint({
        team,
        seasonYear: finishedSeasonYear,
        outcome,
      }),
      finalRank: finalRank && finalRank > 0 ? finalRank : undefined,
      trophies,
    };
    history.push(closedStint);
  }

  const nextStint = createCoachStint({
    team: { ...team, leagueId: nextTeamLeagueId },
    seasonYear: nextSeasonYear,
  });

  return {
    ...profile,
    careerHistory: [...history, nextStint],
  };
}

export function closeCurrentStintOnResign(params: {
  profile: ManagerProfile | undefined;
  oldTeam?: Team;
  seasonYear: number;
}): ManagerProfile | undefined {
  const { profile, oldTeam, seasonYear } = params;
  if (!profile || !oldTeam) return profile;
  const history = [...(profile.careerHistory ?? [])];

  let idx = -1;
  for (let i = history.length - 1; i >= 0; i--) {
    const s = history[i];
    if (s.teamId === oldTeam.id && s.outcome === 'in_corso') {
      idx = i;
      break;
    }
  }
  if (idx !== -1) {
    history[idx] = {
      ...history[idx],
      outcome: 'dimissioni',
    };
  } else {
    history.push(
      createCoachStint({
        team: oldTeam,
        seasonYear,
        outcome: 'dimissioni',
      })
    );
  }

  return {
    ...profile,
    careerHistory: history,
  };
}

export function closeStintOnClubChange(params: {
  profile: ManagerProfile | undefined;
  oldTeam?: Team;
  newTeam: Team;
  seasonYear: number;
  outcome: 'esonerato' | 'cambio_club' | 'dimissioni';
}): ManagerProfile | undefined {
  const { profile, oldTeam, newTeam, seasonYear, outcome } = params;
  if (!profile) return profile;
  const history = [...(profile.careerHistory ?? [])];

  if (oldTeam) {
    let idx = -1;
    for (let i = history.length - 1; i >= 0; i--) {
      const s = history[i];
      if (s.teamId === oldTeam.id && s.outcome === 'in_corso') {
        idx = i;
        break;
      }
    }
    if (idx !== -1) {
      history[idx] = {
        ...history[idx],
        outcome,
      };
    } else {
      history.push(
        createCoachStint({
          team: oldTeam,
          seasonYear,
          outcome,
        })
      );
    }
  }

  history.push(
    createCoachStint({
      team: newTeam,
      seasonYear,
      outcome: 'in_corso',
    })
  );

  return {
    ...profile,
    careerHistory: history,
  };
}
