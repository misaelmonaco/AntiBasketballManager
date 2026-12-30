import {
  createStaffMember,
  generateStaffMarket,
  generateYouthRoster,
} from '../data/generator';
import { rebuildTransferLog } from './transferLogEngine';
import { getTeamCash, normalizeClubFacilities } from './facilitiesEngine';
import { getLocalNationalityCodeForLeague } from './ratings';
import { generateOpponentCoachForTeam } from './opponentCoachesEngine';
import { generateInitialPotential } from './playerProgressionEngine';
import { A2_REAL_BIRTHDATES_BY_NAME } from '../data/a2RealRosters';
import { GRE_REAL_BIRTHDATES_BY_NAME } from '../data/greRealRosters';
import { FRA_REAL_BIRTHDATES_BY_NAME } from '../data/fraRealRosters';
import { TUR_REAL_BIRTHDATES_BY_NAME } from '../data/turRealRosters';
import { ESP_REAL_BIRTHDATES_BY_NAME } from '../data/espRealRosters';
import { GER_BBL_REAL_BIRTHDATES_BY_NAME } from '../data/gerBblRealRosters';
import { EURO_REST_REAL_BIRTHDATES_BY_NAME } from '../data/euroRestRealRosters';
import { FRA_PROB_REAL_BIRTHDATES_BY_NAME } from '../data/fraProBRealRosters';
import { ESP_FEB1_REAL_BIRTHDATES_BY_NAME } from '../data/espFeb1RealRosters';
import { GRE_A2_REAL_BIRTHDATES_BY_NAME } from '../data/greA2RealRosters';
import { TUR_TBL_REAL_BIRTHDATES_BY_NAME } from '../data/turTblRealRosters';
import { ABA_REAL_BIRTHDATES_BY_NAME } from '../data/abaRealRosters';
import { GER_PROA_REAL_BIRTHDATES_BY_NAME } from '../data/gerProaRealRosters';
import { ISR_WL_REAL_BIRTHDATES_BY_NAME } from '../data/isrRealRosters';
import { LBA_REAL_BIRTHDATES_BY_NAME } from '../data/lbaRealRosters';
import { SERIE_B_REAL_BIRTHDATES_BY_NAME } from '../data/serieBRealRosters';
import { SERIE_B2_REAL_BIRTHDATES_BY_NAME } from '../data/serieB2RealRosters';

const REAL_BIRTHDATES_BY_NAME: Record<string, string> = {
  ...SERIE_B2_REAL_BIRTHDATES_BY_NAME,
  ...SERIE_B_REAL_BIRTHDATES_BY_NAME,
  ...A2_REAL_BIRTHDATES_BY_NAME,
  ...LBA_REAL_BIRTHDATES_BY_NAME,
  ...GRE_REAL_BIRTHDATES_BY_NAME,
  ...FRA_REAL_BIRTHDATES_BY_NAME,
  ...TUR_REAL_BIRTHDATES_BY_NAME,
  ...ESP_REAL_BIRTHDATES_BY_NAME,
  ...GER_BBL_REAL_BIRTHDATES_BY_NAME,
  ...EURO_REST_REAL_BIRTHDATES_BY_NAME,
  ...ABA_REAL_BIRTHDATES_BY_NAME,
  ...ISR_WL_REAL_BIRTHDATES_BY_NAME,
  ...GER_PROA_REAL_BIRTHDATES_BY_NAME,
  ...FRA_PROB_REAL_BIRTHDATES_BY_NAME,
  ...ESP_FEB1_REAL_BIRTHDATES_BY_NAME,
  ...GRE_A2_REAL_BIRTHDATES_BY_NAME,
  ...TUR_TBL_REAL_BIRTHDATES_BY_NAME,
};
import { LEAGUES } from '../data/teams';
import {
  CareerSave,
  CustomPlay,
  OpponentGamePlan,
  OpponentPlayerInstruction,
  OpponentPlayerRule,
  Player,
  PlayoffSeries,
  SeasonAwardRecord,
  SeasonPhase,
  Tactics,
  TacticsPreset,
} from '../types';
import { getLeagueConfig, isSerieB2League, SERIE_B2_LEAGUE_IDS } from '../data/teams';
import type { LeagueId } from '../types';

function normalizeLegacyLeagueId(raw?: string): LeagueId | undefined {
  if (!raw) return undefined;
  if (raw === 'ITA_B_INT') return 'ITA_B2_A';
  return raw as LeagueId;
}
import {
  computeAgeFromBirthDate,
  getNationalCupWeekDates,
  getRoundDate,
  getSeasonAgeReferenceDate,
  shiftDatePastCupWeek,
} from './calendarUtils';
import { createEmptySeasonStats, filterRealCareerHistory } from './careerStatsUtils';
import { createInitialEuroCompetitions } from './competitionsEngine';
import {
  createInitialNationalCups,
  syncLegacyCoppaItalia,
} from './nationalCupEngine';
import { migrateCustomPlay } from './customPlayEngine';
import {
  computeSeasonCoachRecordsFromSave,
  createCoachStint,
} from './coachHistoryEngine';
import { createDefaultManagerProfile, getTeamBoardObjective } from './managerEngine';
import { compactCareerMatchDetails } from './saveCompaction';
import { initYouthLeague } from './youthLeagueEngine';
import {
  autoBalanceRotationMinutes,
  autoFixRosterLineup,
  getNaturalizedNationalityForPlayer,
  isPlayerForeignForLeague,
  normalizeTeamRotationSlots,
} from './ratings';

export const CURRENT_SAVE_VERSION = 4;

function normalizeSeasonPhase(raw: unknown): SeasonPhase {
  if (raw === 'offseason' || raw === 'regular' || raw === 'playoffs' || raw === 'finished') {
    return raw;
  }
  return 'regular';
}

function migrateOpponentGamePlan(raw?: OpponentGamePlan): OpponentGamePlan | undefined {
  if (
    !raw ||
    typeof raw !== 'object' ||
    typeof raw.opponentTeamId !== 'string' ||
    !raw.opponentTeamId.trim()
  ) {
    return undefined;
  }
  const instructions: Record<string, OpponentPlayerInstruction> = {};
  if (raw.playerInstructions && typeof raw.playerInstructions === 'object') {
    for (const [playerId, entry] of Object.entries(raw.playerInstructions)) {
      if (!entry || typeof entry !== 'object') continue;
      const legacyEntry = entry as Partial<OpponentPlayerInstruction> & {
        defensiveRule?: OpponentPlayerRule;
      };
      instructions[playerId] = {
        rule: legacyEntry.rule ?? legacyEntry.defensiveRule ?? 'Standard',
        defenderId:
          typeof entry.defenderId === 'string' && entry.defenderId ? entry.defenderId : undefined,
      };
    }
  }
  return {
    opponentTeamId: raw.opponentTeamId,
    playerInstructions: instructions,
  };
}

function migrateTacticsBase(
  raw?: Partial<Tactics>
): Omit<Tactics, 'presets' | 'opponentGamePlan' | 'delegateToAssistant'> {
  const rawPlays = Array.isArray(raw?.customPlays) ? raw.customPlays : [];
  const customPlays = rawPlays
    .filter((cp): cp is CustomPlay => Boolean(cp && typeof cp === 'object'))
    .map((cp, idx) => migrateCustomPlay(cp, idx, true));

  return {
    pace: raw?.pace ?? 'Bilanciato',
    offensiveFocus: raw?.offensiveFocus ?? 'Pick & Roll',
    defense: raw?.defense ?? 'Uomo',
    offensiveAggression: raw?.offensiveAggression ?? 'Normale',
    reboundPolicy: raw?.reboundPolicy ?? 'Equilibrato',
    pnrCoverage: raw?.pnrCoverage ?? 'Hedge & Recover',
    defensiveIntensity: raw?.defensiveIntensity ?? 'Standard',
    opponentFocus: raw?.opponentFocus ?? 'Equilibrata',
    goToPlayerId: raw?.goToPlayerId ?? null,
    secondaryOptionPlayerId: raw?.secondaryOptionPlayerId ?? null,
    playbook:
      Array.isArray(raw?.playbook) && raw.playbook.length > 0
        ? raw.playbook
        : ['pick_and_roll_centrale', 'horns', 'floppy'],
    customPlays,
  };
}

function migrateTactics(raw?: Partial<Tactics>): Tactics {
  const base = migrateTacticsBase(raw);
  const rawPresets = Array.isArray(raw?.presets) ? raw.presets : [];
  const presets: TacticsPreset[] = rawPresets
    .filter((pr): pr is TacticsPreset => Boolean(pr && typeof pr === 'object'))
    .map((pr, idx) => ({
      id: typeof pr.id === 'string' && pr.id.trim() ? pr.id : `preset_${idx + 1}`,
      name: typeof pr.name === 'string' && pr.name.trim() ? pr.name.trim() : `Preset ${idx + 1}`,
      tactics: migrateTacticsBase(pr.tactics),
    }));

  return {
    ...base,
    opponentGamePlan: migrateOpponentGamePlan(raw?.opponentGamePlan),
    presets,
    delegateToAssistant: raw?.delegateToAssistant ?? false,
  };
}

function migratePlayer(p: Player, idx: number, seasonYear: number): Player {
  const defaultHeight =
    p.primaryPosition === 'C'
      ? 211
      : p.primaryPosition === 'PF'
      ? 205
      : p.primaryPosition === 'SF'
      ? 200
      : p.primaryPosition === 'SG'
      ? 195
      : 188;
  const defaultWeight =
    p.primaryPosition === 'C'
      ? 115
      : p.primaryPosition === 'PF'
      ? 106
      : p.primaryPosition === 'SF'
      ? 98
      : p.primaryPosition === 'SG'
      ? 90
      : 84;

  const knownBirthDate =
    REAL_BIRTHDATES_BY_NAME[`${p.firstName} ${p.lastName}`.trim().toLowerCase()];
  const resolvedBirthDate =
    knownBirthDate ?? p.birthDate ?? `15/05/${seasonYear - p.age}`;
  const resolvedAge =
    knownBirthDate && p.birthDate !== knownBirthDate
      ? (computeAgeFromBirthDate(
          knownBirthDate,
          getSeasonAgeReferenceDate(seasonYear)
        ) ?? p.age)
      : p.age;

  return {
    ...p,
    age: resolvedAge,
    jerseyNumber: p.jerseyNumber ?? ((idx * 7 + 4) % 55),
    birthDate: resolvedBirthDate,
    heightCm: p.heightCm ?? defaultHeight,
    weightKg: p.weightKg ?? defaultWeight,
    secondaryPosition: p.secondaryPosition ?? null,
    morale: p.morale ?? 78,
    personality: p.personality ?? 'Professionista',
    shortTermGoal:
      p.shortTermGoal ??
      (p.personality === 'Mercenario'
        ? 'massimizzare_ingaggio'
        : p.age <= 22 || p.personality === 'Giovane ambizioso'
        ? 'minutaggio_crescita'
        : p.personality === 'Egocentrico'
        ? 'ruolo_centrale'
        : p.age >= 31 || p.personality === 'Fedele alla maglia'
        ? 'stabilita_familiare'
        : (p.overall ?? 70) >= 76
        ? 'vincere_titolo'
        : 'salto_categoria'),
    injuryProneness: p.injuryProneness ?? 35,
    promisedRole:
      p.promisedRole ?? (p.rosterSlot === 'starter' ? 'Titolare fisso' : 'Sesto uomo'),
    buyoutClause: p.buyoutClause ?? Math.round(p.salary * p.contractYears * 0.65),
    attributes: {
      threePoint: p.attributes?.threePoint ?? 65,
      twoPoint: p.attributes?.twoPoint ?? 65,
      freeThrow: p.attributes?.freeThrow ?? 70,
      passing: p.attributes?.passing ?? 62,
      ballHandling: p.attributes?.ballHandling ?? 62,
      finishing: p.attributes?.finishing ?? 65,
      perimeterDef: p.attributes?.perimeterDef ?? 64,
      postDef: p.attributes?.postDef ?? 62,
      blocks: p.attributes?.blocks ?? 55,
      steals: p.attributes?.steals ?? 60,
      athleticism: p.attributes?.athleticism ?? 66,
      rebounding: p.attributes?.rebounding ?? 62,
      stamina: p.attributes?.stamina ?? 72,
      basketballIQ: p.attributes?.basketballIQ ?? 68,
    },
    seasonStats: {
      ...createEmptySeasonStats(),
      ...(p.seasonStats ?? {}),
      gamesStarted: p.seasonStats?.gamesStarted ?? 0,
      oreb: p.seasonStats?.oreb ?? 0,
      dreb: p.seasonStats?.dreb ?? 0,
      shotChart: p.seasonStats?.shotChart ?? [],
    },
    seasonStints: Array.isArray(p.seasonStints)
      ? p.seasonStints.map((st) => ({
          ...st,
          stats: {
            ...createEmptySeasonStats(),
            ...(st.stats ?? {}),
          },
        }))
      : undefined,
    potential:
      typeof p.potential === 'number' && Number.isFinite(p.potential)
        ? Math.max(p.overall, Math.min(96, Math.round(p.potential)))
        : generateInitialPotential({
            age: resolvedAge,
            overall: p.overall,
            seedKey: p.id,
          }),
    gameLog: p.gameLog ?? [],
    careerHistory: filterRealCareerHistory(p.careerHistory),
    onTransferList: p.onTransferList ?? false,
    onLoanList: p.onLoanList ?? false,
    individualFocus: p.individualFocus ?? 'Nessuno',
    trainingProgram: p.trainingProgram ?? undefined,
    naturalizedNationality: getNaturalizedNationalityForPlayer(
      p.firstName,
      p.lastName,
      p.naturalizedNationality
    ),
    contractOption:
      p.contractOption === 'none' ||
      p.contractOption === 'player_option' ||
      p.contractOption === 'team_option'
        ? p.contractOption
        : undefined,
    promotionBonus:
      typeof p.promotionBonus === 'number' &&
      Number.isFinite(p.promotionBonus) &&
      p.promotionBonus > 0
        ? Math.round(p.promotionBonus)
        : undefined,
    titleBonus:
      typeof p.titleBonus === 'number' &&
      Number.isFinite(p.titleBonus) &&
      p.titleBonus > 0
        ? Math.round(p.titleBonus)
        : undefined,
    youthStats:
      p.youthStats && typeof p.youthStats === 'object'
        ? {
            gamesPlayed: Number.isFinite(p.youthStats.gamesPlayed)
              ? p.youthStats.gamesPlayed
              : 0,
            points: Number.isFinite(p.youthStats.points) ? p.youthStats.points : 0,
            rebounds: Number.isFinite(p.youthStats.rebounds)
              ? p.youthStats.rebounds
              : 0,
            assists: Number.isFinite(p.youthStats.assists) ? p.youthStats.assists : 0,
            steals: Number.isFinite(p.youthStats.steals) ? p.youthStats.steals : 0,
            blocks: Number.isFinite(p.youthStats.blocks) ? p.youthStats.blocks : 0,
            pir: Number.isFinite(p.youthStats.pir) ? p.youthStats.pir : 0,
          }
        : undefined,
  };
}

function normalizePlayoffSeries(series: PlayoffSeries): PlayoffSeries {
  return {
    ...series,
    games: Array.isArray(series.games) ? series.games : [],
  };
}

/** I primi tabelloni ABA non indicavano la lega della formula: li si riconosce dal Play-In. */
function normalizeBracket(playoffs: PlayoffSeries[]): PlayoffSeries[] {
  const isOldAbaBracket =
    playoffs.some((s) => s.stage === 'Play-In') && playoffs.every((s) => !s.formatLeagueId);
  return playoffs.map((s) =>
    normalizePlayoffSeries(isOldAbaBracket ? { ...s, formatLeagueId: 'ADR_ABA' } : s)
  );
}

function migrateAwardRecord(rec: SeasonAwardRecord): SeasonAwardRecord {
  const inferredLeagueId =
    rec.leagueId ??
    LEAGUES.find(
      (l) =>
        l.name.toLowerCase() === (rec.leagueName ?? '').toLowerCase() ||
        l.shortName.toLowerCase() === (rec.leagueName ?? '').toLowerCase()
    )?.id;

  return {
    ...rec,
    seasonLabel: rec.seasonLabel || '2025/26',
    leagueId: inferredLeagueId,
    leagueName: rec.leagueName || 'Serie A LBA',
    championTeamName: rec.championTeamName || '-',
    mvpName: rec.mvpName || '-',
    bestYoungName: rec.bestYoungName || '-',
    sixthManName: rec.sixthManName || '-',
    coachOfTheYearName: rec.coachOfTheYearName || '-',
  };
}

/**
 * Garantisce la piena retrocompatibilità dei salvataggi JSON provenienti da versioni precedenti.
 */
export function migrateCareerSave(rawSave: CareerSave): CareerSave {
  const save = compactCareerMatchDetails(rawSave);
  const rawTeams = save.teams ?? [];
  const isObserverMode = Boolean(save.observerMode);
  const userTeam = isObserverMode
    ? undefined
    : rawTeams.find((t) => t.id === save.userTeamId) ?? rawTeams[0];
  const seasonYear = save.seasonYear ?? 2026;
  const currentRound = save.currentRound ?? 1;
  const legacySave = save as CareerSave & { updatedAt?: string };

  const releasedB2Foreigners: Player[] = [];
  const migratedTeams = rawTeams.map((t) => {
    const normalizedLeagueId = normalizeLegacyLeagueId(t.leagueId) ?? ('ITA_LBA' as const);
    const teamLocalNat = getLocalNationalityCodeForLeague(normalizedLeagueId, t.id);
    const applyTeamFormationCountry = (mp: Player): Player =>
      mp.isItalianFormation && !mp.formationCountry
        ? { ...mp, formationCountry: teamLocalNat }
        : mp;

    let migratedRoster = (t.roster ?? []).map((p, idx) =>
      applyTeamFormationCountry(migratePlayer(p, idx, seasonYear))
    );
    const isCpuB2Team =
      t.id !== save.userTeamId && isSerieB2League(normalizedLeagueId);
    let b2Cleaned = false;
    if (
      isCpuB2Team &&
      migratedRoster.some((p) => isPlayerForeignForLeague(p, normalizedLeagueId))
    ) {
      const localsOnly = migratedRoster.filter(
        (p) => !isPlayerForeignForLeague(p, normalizedLeagueId)
      );
      if (localsOnly.length >= 7) {
        const illegalForeigners = migratedRoster.filter((p) =>
          isPlayerForeignForLeague(p, normalizedLeagueId)
        );
        for (const fp of illegalForeigners) {
          releasedB2Foreigners.push({
            ...fp,
            rosterSlot: 'reserve',
            starterSlot: undefined,
            targetMinutes: 0,
            benchOrder: undefined,
          });
        }
        migratedRoster = autoBalanceRotationMinutes(
          autoFixRosterLineup(localsOnly, normalizedLeagueId)
        );
        b2Cleaned = true;
      } else {
        migratedRoster = autoBalanceRotationMinutes(
          autoFixRosterLineup(migratedRoster, normalizedLeagueId)
        );
        b2Cleaned = true;
      }
    }
    const needsMinutesInit = migratedRoster.every((p) => p.targetMinutes === undefined);

    const existingYouth = t.youthRoster;
    let youthRoster: Player[];
    if (!existingYouth) {
      youthRoster = generateYouthRoster(t.prestige, t.leagueId, t.id);
    } else if (!existingYouth.some((p) => !p.isItalianFormation)) {
      const foreignProspects = generateYouthRoster(t.prestige, t.leagueId, t.id).filter(
        (p) => !p.isItalianFormation
      );
      youthRoster = [...existingYouth, ...foreignProspects].map((p, idx) =>
        applyTeamFormationCountry(migratePlayer(p, idx, seasonYear))
      );
    } else {
      youthRoster = existingYouth.map((p, idx) =>
        applyTeamFormationCountry(migratePlayer(p, idx, seasonYear))
      );
    }

    const migratedTac = migrateTactics(t.tactics);
    return {
      ...t,
      leagueId: normalizedLeagueId,
      lbaRosterFormat:
        t.lbaRosterFormat ?? (normalizedLeagueId === 'ITA_LBA' ? '6+6' : undefined),
      cash: getTeamCash(t),
      chemistry: t.chemistry ?? 68,
      tactics: migratedTac,
      headCoach:
        t.headCoach ??
        generateOpponentCoachForTeam({
          teamId: t.id,
          prestige: t.prestige ?? 65,
          leagueId: normalizedLeagueId,
          tactics: migratedTac,
        }),
      facilities: normalizeClubFacilities(
        t.facilities,
        normalizedLeagueId,
        t.prestige
      ),
      marketTargetId: typeof t.marketTargetId === 'string' ? t.marketTargetId : undefined,
      training: t.training ?? { focus: 'Tattica Pre-Partita' as const, intensity: 'Moderata' as const },
      staff: {
        assistant_coach:
          t.staff?.assistant_coach ??
          createStaffMember('assistant_coach', Math.round(52 + t.prestige * 0.35)),
        fitness_coach:
          t.staff?.fitness_coach ??
          createStaffMember('fitness_coach', Math.round(50 + t.prestige * 0.35)),
        scout_director:
          t.staff?.scout_director ??
          createStaffMember('scout_director', Math.round(50 + t.prestige * 0.35)),
        scout:
          t.staff?.scout ??
          createStaffMember('scout', Math.round(50 + t.prestige * 0.35)),
      },
      roster: normalizeTeamRotationSlots(
        !b2Cleaned && needsMinutesInit
          ? autoBalanceRotationMinutes(migratedRoster)
          : migratedRoster
      ),
      youthRoster,
      localSponsors: Array.isArray(t.localSponsors) ? t.localSponsors : undefined,
      lineupStats: Array.isArray(t.lineupStats) ? t.lineupStats : undefined,
      financialLedger: Array.isArray(t.financialLedger) ? t.financialLedger : undefined,
      rotationPresets: Array.isArray(t.rotationPresets)
        ? t.rotationPresets.map((rp) => (rp && typeof rp === 'object' ? rp : null))
        : undefined,
      clubHistory:
        t.clubHistory && typeof t.clubHistory === 'object'
          ? {
              ...t.clubHistory,
              retiredJerseys: Array.isArray(t.clubHistory.retiredJerseys)
                ? t.clubHistory.retiredJerseys
                : [],
              allTimeLeaders:
                t.clubHistory.allTimeLeaders &&
                typeof t.clubHistory.allTimeLeaders === 'object'
                  ? t.clubHistory.allTimeLeaders
                  : {},
            }
          : undefined,
    };
  });

  const baseManager =
    save.managerProfile ?? createDefaultManagerProfile(save.managerName || 'Coach');
  const migratedUserTeam =
    migratedTeams.find((t) => t.id === save.userTeamId) ?? migratedTeams[0];
  const userLeagueTotalRounds = getLeagueConfig(
    (isObserverMode ? undefined : migratedUserTeam?.leagueId) ?? 'ITA_LBA'
  ).totalRounds;
  const cupWeekStart = getNationalCupWeekDates(
    seasonYear,
    userLeagueTotalRounds
  ).cupWeekStart;
  const resolvedCurrentDate =
    save.currentDate ??
    getRoundDate(seasonYear, currentRound, userLeagueTotalRounds);

  const migratedNationalCups = (() => {
    const defaults = createInitialNationalCups(seasonYear);
    const merged = save.nationalCups
      ? { ...defaults, ...save.nationalCups }
      : defaults;
    if (save.coppaItalia?.started && !merged.ITA_LBA_CUP.started) {
      merged.ITA_LBA_CUP = {
        ...merged.ITA_LBA_CUP,
        started: save.coppaItalia.started,
        finished: save.coppaItalia.finished,
        matches: Array.isArray(save.coppaItalia.matches)
          ? save.coppaItalia.matches
          : [],
        winnerId: save.coppaItalia.winnerId,
        winnerName: save.coppaItalia.winnerName,
      };
    }
    if (merged.ITA_B_INT_CUP) {
      merged.ITA_B_INT_CUP = {
        ...merged.ITA_B_INT_CUP,
        leagueIds: [...SERIE_B2_LEAGUE_IDS],
      };
    }
    return merged;
  })();

  const hasValidEuro =
    Boolean(save.euroLeagues) &&
    (save.euroLeagues?.EL?.standings?.length ?? 0) === 20 &&
    (save.euroLeagues?.EC?.standings?.length ?? 0) === 32 &&
    Boolean(save.euroLeagues?.EL?.matches?.[0]?.date) &&
    Boolean(save.euroLeagues?.EC?.matches?.[0]?.date);

  const migratedEuroLeagues = (() => {
    if (!hasValidEuro || !save.euroLeagues) {
      return createInitialEuroCompetitions(migratedTeams, seasonYear, cupWeekStart);
    }
    const existing = save.euroLeagues;
    if (!existing.EL.cupBreakMonday && resolvedCurrentDate < cupWeekStart) {
      return {
        EL: {
          ...existing.EL,
          cupBreakMonday: cupWeekStart,
          matches: (existing.EL.matches ?? []).map((m) =>
            !m.played && m.date
              ? { ...m, date: shiftDatePastCupWeek(m.date, cupWeekStart) }
              : m
          ),
        },
        EC: {
          ...existing.EC,
          cupBreakMonday: cupWeekStart,
          matches: (existing.EC.matches ?? []).map((m) =>
            !m.played && m.date
              ? { ...m, date: shiftDatePastCupWeek(m.date, cupWeekStart) }
              : m
          ),
        },
      };
    }
    return existing;
  })();

  const migratedPersonalPlaybook = Array.isArray(baseManager.personalPlaybook)
    ? baseManager.personalPlaybook
        .filter((cp): cp is CustomPlay => Boolean(cp && typeof cp === 'object'))
        .map((cp, idx) => migrateCustomPlay(cp, idx, true))
    : [...(migratedUserTeam?.tactics.customPlays ?? [])];

  const migratedCareerHistory = (() => {
    if (isObserverMode || !migratedUserTeam) {
      return Array.isArray(baseManager.careerHistory) ? baseManager.careerHistory : [];
    }
    const computed = computeSeasonCoachRecordsFromSave({
      teamId: migratedUserTeam.id,
      schedule: save.schedule ?? [],
      playoffs: save.playoffs ?? [],
      lbaPlayout: save.lbaPlayout,
      nationalCups: migratedNationalCups,
      euroLeagues: migratedEuroLeagues,
    });

    if (Array.isArray(baseManager.careerHistory) && baseManager.careerHistory.length > 0) {
      return baseManager.careerHistory.map((st) => {
        const needsBackfill =
          st.teamId === migratedUserTeam.id &&
          st.seasonYear === seasonYear &&
          st.outcome === 'in_corso' &&
          !st.regularRecord &&
          !st.playoffRecord &&
          !st.nationalCupRecord &&
          !st.euroCupRecord;
        if (!needsBackfill) return st;
        return {
          ...st,
          wins: Math.max(st.wins, computed.totalWins),
          losses: Math.max(st.losses, computed.totalLosses),
          regularRecord: computed.regularRecord,
          playoffRecord: computed.playoffRecord,
          nationalCupRecord: computed.nationalCupRecord,
          euroCupRecord: computed.euroCupRecord,
          ...(computed.euroCupName ? { euroCupName: computed.euroCupName } : {}),
        };
      });
    }

    return [
      createCoachStint({
        team: migratedUserTeam,
        seasonYear,
        wins: computed.totalWins,
        losses: computed.totalLosses,
        regularRecord: computed.regularRecord,
        playoffRecord: computed.playoffRecord,
        nationalCupRecord: computed.nationalCupRecord,
        euroCupRecord: computed.euroCupRecord,
        euroCupName: computed.euroCupName,
      }),
    ];
  })();

  const migratedProfile = {
    ...baseManager,
    level: baseManager.level ?? 1,
    xp: baseManager.xp ?? 0,
    skillPoints: baseManager.skillPoints ?? 0,
    earnedSkillPointsTotal: baseManager.earnedSkillPointsTotal ?? 0,
    treePointsAvailable: baseManager.treePointsAvailable ?? 0,
    treePointsSpent: baseManager.treePointsSpent ?? 0,
    unlockedNodes: baseManager.unlockedNodes ?? {},
    lastRespecSeasonYear: baseManager.lastRespecSeasonYear,
    careerWins: baseManager.careerWins ?? 0,
    careerLosses: baseManager.careerLosses ?? 0,
    trophiesWon: baseManager.trophiesWon ?? 0,
    personalPlaybook: migratedPersonalPlaybook,
    careerHistory: migratedCareerHistory,
  };

  return {
    ...save,
    version: Math.max(CURRENT_SAVE_VERSION, save.version ?? 1),
    slotId: save.slotId?.trim() || 'slot_migrated',
    slotName: save.slotName?.trim() || 'Carriera',
    savedAt: save.savedAt || legacySave.updatedAt || new Date().toISOString(),
    managerName: save.managerName?.trim() || 'Coach',
    observerMode: isObserverMode,
    userTeamId: isObserverMode ? '' : userTeam?.id ?? save.userTeamId ?? '',
    unemployedCoach: save.unemployedCoach ?? false,
    jobApplicationCooldowns:
      save.jobApplicationCooldowns && typeof save.jobApplicationCooldowns === 'object'
        ? { ...save.jobApplicationCooldowns }
        : undefined,
    phase: normalizeSeasonPhase(save.phase),
    managerProfile: migratedProfile,
    allowFiring: save.allowFiring ?? save.managerProfile?.allowFiring ?? true,
    boardObjective: save.boardObjective ?? getTeamBoardObjective(userTeam?.prestige ?? 72),
    boardConfidence: save.boardConfidence ?? 75,
    currentDate: resolvedCurrentDate,
    ignoreFastSimAlerts: save.ignoreFastSimAlerts ?? false,
    staffMarket: save.staffMarket ?? generateStaffMarket(4),
    freeAgents: (() => {
      const baseFreeAgents = (save.freeAgents ?? []).map((p, idx) =>
        migratePlayer(p, idx, seasonYear)
      );
      if (releasedB2Foreigners.length === 0) return baseFreeAgents;
      const existingIds = new Set(baseFreeAgents.map((p) => p.id));
      const extras = releasedB2Foreigners.filter((p) => !existingIds.has(p.id));
      return [...baseFreeAgents, ...extras];
    })(),
    scoutedPlayerIds: save.scoutedPlayerIds ?? [],
    shortlistPlayerIds: save.shortlistPlayerIds ?? [],
    activeScouting: save.activeScouting ?? [],
    competitionScouting: save.competitionScouting ?? [],
    scoutAttributeSearches: save.scoutAttributeSearches ?? [],
    lastDilemmaRound: save.lastDilemmaRound ?? 0,
    incomingOffers: (save.incomingOffers ?? []).map((o) => ({
      ...o,
      offerType: o.offerType ?? 'buyout',
      initialBuyoutAmount: o.initialBuyoutAmount ?? o.buyoutAmount,
      negotiationRounds: o.negotiationRounds ?? 0,
    })),
    incomingTradeProposals: Array.isArray(save.incomingTradeProposals)
      ? save.incomingTradeProposals
      : [],
    youthLeague:
      save.youthLeague && Array.isArray(save.youthLeague.standings) && save.youthLeague.standings.length > 0
        ? {
            ...save.youthLeague,
            standings: save.youthLeague.standings.map((r) => ({
              ...r,
              leagueId: normalizeLegacyLeagueId(r.leagueId) ?? r.leagueId,
            })),
            recentMatches: Array.isArray(save.youthLeague.recentMatches)
              ? save.youthLeague.recentMatches
              : [],
          }
        : initYouthLeague(
            migratedTeams,
            normalizeLegacyLeagueId(userTeam?.leagueId) ?? 'ITA_LBA',
            seasonYear,
            userTeam?.id
          ),
    pendingFreeAgentOffers: Array.isArray(save.pendingFreeAgentOffers)
      ? save.pendingFreeAgentOffers.map((o) => ({
          ...o,
          rivalOffers: Array.isArray(o.rivalOffers) ? o.rivalOffers : [],
          daysRemaining: Math.max(0, o.daysRemaining ?? 1),
        }))
      : [],
    recentFreeAgentOutcomes: Array.isArray(save.recentFreeAgentOutcomes)
      ? save.recentFreeAgentOutcomes
      : [],
    playoffs: normalizeBracket(save.playoffs ?? []),
    lbaPlayout: save.lbaPlayout ? normalizePlayoffSeries(save.lbaPlayout) : undefined,
    nationalCups: migratedNationalCups,
    coppaItalia: syncLegacyCoppaItalia(migratedNationalCups, seasonYear),
    euroLeagues: migratedEuroLeagues,
    schedule: (save.schedule ?? []).map((g) => ({
      ...g,
      leagueId: normalizeLegacyLeagueId(g.leagueId) ?? 'ITA_LBA',
    })),
    friendlies: save.friendlies ?? [],
    transferLog: Array.isArray(save.transferLog)
      ? save.transferLog
      : rebuildTransferLog(migratedTeams, save.freeAgents ?? [], seasonYear),
    news: save.news ?? [],
    messages: save.messages ?? [],
    awardsHistory: (save.awardsHistory ?? [])
      .filter((r): r is SeasonAwardRecord => Boolean(r && typeof r === 'object'))
      .map(migrateAwardRecord),
    chatHistory: save.chatHistory ?? {},
    teams: migratedTeams,
  };
}
