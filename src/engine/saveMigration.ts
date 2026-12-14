import {
  createStaffMember,
  generateStaffMarket,
  generateYouthRoster,
} from '../data/generator';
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
import { LBA_REAL_BIRTHDATES_BY_NAME } from '../data/lbaRealRosters';
import { SERIE_B_REAL_BIRTHDATES_BY_NAME } from '../data/serieBRealRosters';

const REAL_BIRTHDATES_BY_NAME: Record<string, string> = {
  ...SERIE_B_REAL_BIRTHDATES_BY_NAME,
  ...A2_REAL_BIRTHDATES_BY_NAME,
  ...LBA_REAL_BIRTHDATES_BY_NAME,
  ...GRE_REAL_BIRTHDATES_BY_NAME,
  ...FRA_REAL_BIRTHDATES_BY_NAME,
  ...TUR_REAL_BIRTHDATES_BY_NAME,
  ...ESP_REAL_BIRTHDATES_BY_NAME,
  ...GER_BBL_REAL_BIRTHDATES_BY_NAME,
  ...EURO_REST_REAL_BIRTHDATES_BY_NAME,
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
import {
  computeAgeFromBirthDate,
  getRoundDate,
  getSeasonAgeReferenceDate,
} from './calendarUtils';
import { createEmptySeasonStats, filterRealCareerHistory } from './careerStatsUtils';
import {
  createInitialCoppaItalia,
  createInitialEuroCompetitions,
} from './competitionsEngine';
import { migrateCustomPlay } from './customPlayEngine';
import { createDefaultManagerProfile, getTeamBoardObjective } from './managerEngine';
import {
  autoBalanceRotationMinutes,
  getNaturalizedNationalityForPlayer,
  normalizeTeamRotationSlots,
} from './ratings';

export const CURRENT_SAVE_VERSION = 2;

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
  };
}

function normalizePlayoffSeries(series: PlayoffSeries): PlayoffSeries {
  return {
    ...series,
    games: Array.isArray(series.games) ? series.games : [],
  };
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
export function migrateCareerSave(save: CareerSave): CareerSave {
  const rawTeams = save.teams ?? [];
  const isObserverMode = Boolean(save.observerMode);
  const userTeam = isObserverMode
    ? undefined
    : rawTeams.find((t) => t.id === save.userTeamId) ?? rawTeams[0];
  const seasonYear = save.seasonYear ?? 2026;
  const currentRound = save.currentRound ?? 1;
  const legacySave = save as CareerSave & { updatedAt?: string };

  const migratedTeams = rawTeams.map((t) => {
    const teamLocalNat = getLocalNationalityCodeForLeague(t.leagueId);
    const applyTeamFormationCountry = (mp: Player): Player =>
      mp.isItalianFormation && !mp.formationCountry
        ? { ...mp, formationCountry: teamLocalNat }
        : mp;

    const migratedRoster = (t.roster ?? []).map((p, idx) =>
      applyTeamFormationCountry(migratePlayer(p, idx, seasonYear))
    );
    const needsMinutesInit = migratedRoster.every((p) => p.targetMinutes === undefined);

    const existingYouth = t.youthRoster;
    let youthRoster: Player[];
    if (!existingYouth) {
      youthRoster = generateYouthRoster(t.prestige, t.leagueId);
    } else if (!existingYouth.some((p) => !p.isItalianFormation)) {
      const foreignProspects = generateYouthRoster(t.prestige, t.leagueId).filter(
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
      leagueId: t.leagueId ?? ('ITA_LBA' as const),
      lbaRosterFormat:
        t.lbaRosterFormat ?? ((t.leagueId ?? 'ITA_LBA') === 'ITA_LBA' ? '6+6' : undefined),
      cash: getTeamCash(t),
      chemistry: t.chemistry ?? 68,
      tactics: migratedTac,
      headCoach:
        t.headCoach ??
        generateOpponentCoachForTeam({
          teamId: t.id,
          prestige: t.prestige ?? 65,
          leagueId: t.leagueId ?? 'ITA_LBA',
          tactics: migratedTac,
        }),
      facilities: normalizeClubFacilities(
        t.facilities,
        t.leagueId ?? 'ITA_LBA',
        t.prestige
      ),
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
        needsMinutesInit ? autoBalanceRotationMinutes(migratedRoster) : migratedRoster
      ),
      youthRoster,
    };
  });

  const baseManager =
    save.managerProfile ?? createDefaultManagerProfile(save.managerName || 'Coach');
  const migratedUserTeam =
    migratedTeams.find((t) => t.id === save.userTeamId) ?? migratedTeams[0];
  const migratedPersonalPlaybook = Array.isArray(baseManager.personalPlaybook)
    ? baseManager.personalPlaybook
        .filter((cp): cp is CustomPlay => Boolean(cp && typeof cp === 'object'))
        .map((cp, idx) => migrateCustomPlay(cp, idx, true))
    : [...(migratedUserTeam?.tactics.customPlays ?? [])];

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
    phase: normalizeSeasonPhase(save.phase),
    managerProfile: migratedProfile,
    allowFiring: save.allowFiring ?? save.managerProfile?.allowFiring ?? true,
    boardObjective: save.boardObjective ?? getTeamBoardObjective(userTeam?.prestige ?? 72),
    boardConfidence: save.boardConfidence ?? 75,
    currentDate: save.currentDate ?? getRoundDate(seasonYear, currentRound),
    ignoreFastSimAlerts: save.ignoreFastSimAlerts ?? false,
    staffMarket: save.staffMarket ?? generateStaffMarket(4),
    freeAgents: (save.freeAgents ?? []).map((p, idx) =>
      migratePlayer(p, idx, seasonYear)
    ),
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
    pendingFreeAgentOffers: Array.isArray(save.pendingFreeAgentOffers)
      ? save.pendingFreeAgentOffers
      : [],
    recentFreeAgentOutcomes: Array.isArray(save.recentFreeAgentOutcomes)
      ? save.recentFreeAgentOutcomes
      : [],
    playoffs: (save.playoffs ?? []).map(normalizePlayoffSeries),
    lbaPlayout: save.lbaPlayout ? normalizePlayoffSeries(save.lbaPlayout) : undefined,
    coppaItalia: save.coppaItalia ?? createInitialCoppaItalia(seasonYear),
    euroLeagues:
      save.euroLeagues &&
      (save.euroLeagues.EL?.standings?.length ?? 0) === 20 &&
      (save.euroLeagues.EC?.standings?.length ?? 0) === 32 &&
      Boolean(save.euroLeagues.EL?.matches?.[0]?.date) &&
      Boolean(save.euroLeagues.EC?.matches?.[0]?.date)
        ? save.euroLeagues
        : createInitialEuroCompetitions(migratedTeams, seasonYear),
    schedule: (save.schedule ?? []).map((g) => ({
      ...g,
      leagueId: g.leagueId ?? 'ITA_LBA',
    })),
    friendlies: save.friendlies ?? [],
    news: save.news ?? [],
    messages: save.messages ?? [],
    awardsHistory: (save.awardsHistory ?? [])
      .filter((r): r is SeasonAwardRecord => Boolean(r && typeof r === 'object'))
      .map(migrateAwardRecord),
    chatHistory: save.chatHistory ?? {},
    teams: migratedTeams,
  };
}
