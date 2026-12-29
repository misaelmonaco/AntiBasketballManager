import { describe, expect, it } from 'vitest';
import {
  createPlayer,
  generateFreeAgents,
  generateLeagueTeams,
  generateSchedule,
} from '../data/generator';
import { getSoundSettings, playBuzzer, setSoundEnabled, toggleSoundEnabled } from '../services/soundEffectsService';
import { useGameStore } from '../store/gameStore';
import type { CareerSave, ManagerProfile } from '../types';
import {
  closeStintOnClubChange,
  computeSeasonCoachRecordsFromSave,
  createCoachStint,
  finalizeSeasonInCoachHistory,
  recordMatchResultInCoachHistory,
} from './coachHistoryEngine';
import {
  buildCustomRoadToGloryTeam,
  generateRoadToGloryStarterRoster,
} from './customClubEngine';
import { createInitialEuroCompetitions } from './competitionsEngine';
import { appendTeamLedgerEntry, buildMonthlyCashflowSummary } from './financialLedgerEngine';
import {
  createDefaultManagerProfile,
  evaluateCoachJobApplication,
} from './managerEngine';
import { generateMarketRumors } from './marketRumorsEngine';
import {
  applyViceRotationToQuickMatchTeam,
  buildQuickMatchTeam,
  getQuickMatchSummary,
  rebalanceQuickMatchMinutes,
  setQuickMatchPlayerMinutes,
  updateQuickMatchPlayerSlot,
} from './quickMatchEngine';
import { initMatchState, simulateFullMatch, simulateNextPossession } from './matchSimulator';
import {
  createInitialNationalCups,
  initializeNationalCupsIfReady,
} from './nationalCupEngine';
import { buildOpponentTacticalReport } from './opponentReportEngine';
import { computeAssistantTactics, computeAssistantTimeoutPlan } from './assistantCoachTactics';
import { computeAssistantRotation } from './assistantRotationEngine';
import { runCpuInSeasonMarket } from './cpuMarketEngine';
import {
  getForeignLimitForLeague,
  isPlayerForeignForLeague,
  validateRoster6Plus6,
} from './ratings';
import { migrateCareerSave } from './saveMigration';
import {
  applyMatchStatsToTeams,
  checkAndAdvancePlayoffs,
  computeStandings,
  createSerieB2ConferencePlayoffs,
  getNextPlayoffGameTeams,
  mergeConferenceStandings,
} from './seasonEngine';
import { advanceCareerToNextSeason } from './seasonTransition';
import { findYouthLoanDestinations } from './youthLoanEngine';
import { initYouthLeague } from './youthLeagueEngine';

function createBaseTestCareer(): CareerSave {
  const teams = generateLeagueTeams();
  const lba = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
  const userTeamId = lba[0].id;
  const schedule = generateSchedule(teams, userTeamId);
  return {
    version: 4,
    slotId: 'slot_tactical_pack',
    slotName: 'Test Pack',
    savedAt: '2026-10-15T12:00:00.000Z',
    managerName: 'Coach Test',
    managerProfile: createDefaultManagerProfile('Coach Test'),
    seasonYear: 2026,
    currentRound: 1,
    currentDate: '2026-10-18',
    phase: 'regular',
    userTeamId,
    teams,
    freeAgents: generateFreeAgents(40),
    staffMarket: [],
    scoutedPlayerIds: [],
    activeScouting: [],
    incomingOffers: [],
    incomingTradeProposals: [],
    schedule,
    playoffs: [],
    nationalCups: createInitialNationalCups(2026),
    euroLeagues: createInitialEuroCompetitions(teams, 2026),
    youthLeague: initYouthLeague(teams, 'ITA_LBA', 2026, userTeamId),
    news: [],
    messages: [],
  };
}

describe('Tactical, Career, Economy & Audio Pack', () => {
  it('1. Clutch Time: fallo sistematico negli ultimi 2 minuti e congela cronometro funzionano nel simulatore', () => {
    const teams = generateLeagueTeams();
    const lba = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
    const home = lba[0];
    const away = lba[1];

    const state = initMatchState('clutch_test', 1, home, away, false);
    state.quarter = 4;
    state.clockRemaining = 75;
    state.possession = 'away';
    state.home.score = 72;
    state.away.score = 77;
    state.home.clutchSettings = {
      intentionalFoul: true,
      defendThree: false,
      useClock: false,
    };
    state.away.teamFoulsThisQuarter = 5;
    state.home.teamFoulsThisQuarter = 5;

    const after = simulateNextPossession(state, home, away, false);
    expect(
      after.playByPlay.some((e) => e.text.toUpperCase().includes('FALLO SISTEMATICO'))
    ).toBe(true);
    expect(after.clockRemaining).toBeGreaterThanOrEqual(70);
  });

  it('2. Lineup +/- tracking: simulateFullMatch popola lineupStats a 5 giocatori e applyMatchStatsToTeams li aggrega sul club', () => {
    const teams = generateLeagueTeams();
    const lba = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
    const home = lba[0];
    const away = lba[1];

    const match = simulateFullMatch('lineup_test', 1, home, away, false);
    const homeStints = Object.values(match.home.lineupStats ?? {});
    const awayStints = Object.values(match.away.lineupStats ?? {});
    expect(homeStints.length).toBeGreaterThan(0);
    expect(awayStints.length).toBeGreaterThan(0);
    expect(homeStints[0].playerIds).toHaveLength(5);

    const updatedTeams = applyMatchStatsToTeams(teams, match);
    const updatedHome = updatedTeams.find((t) => t.id === home.id)!;
    expect((updatedHome.lineupStats ?? []).length).toBeGreaterThan(0);
    expect(updatedHome.lineupStats![0].secondsPlayed).toBeGreaterThan(0);
  });

  it('3. Report Avversario Azionabile genera 2-3 insight tattici e una combinedPatch valida', () => {
    const career = createBaseTestCareer();
    const lba = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
    const userTeam = lba[0];
    const oppTeam = {
      ...lba[1],
      tactics: {
        ...lba[1].tactics,
        pace: 'Run & Gun' as const,
        offensiveFocus: 'Tiro da 3' as const,
      },
      roster: lba[1].roster.map((p) => ({
        ...p,
        attributes: {
          ...p.attributes,
          threePoint: 82,
          postDef: 59,
          perimeterDef: 74,
          rebounding: 62,
        },
      })),
    };

    const report = buildOpponentTacticalReport(userTeam, oppTeam, career.schedule);
    expect(report.findings.length).toBeGreaterThanOrEqual(2);
    expect(report.findings.length).toBeLessThanOrEqual(3);
    expect(Object.keys(report.combinedPatch).length).toBeGreaterThan(0);
  });

  it('Taglio: un giocatore in prestito resta in rosa, uno di proprietà viene svincolato', () => {
    const base = createBaseTestCareer();
    const owner = base.teams.find((t) => t.id !== base.userTeamId)!;
    const roster = base.teams.find((t) => t.id === base.userTeamId)!.roster;
    const [loaned, owned] = roster;
    const career = {
      ...base,
      teams: base.teams.map((t) =>
        t.id === base.userTeamId
          ? {
              ...t,
              roster: t.roster.map((p) =>
                p.id === loaned.id
                  ? { ...p, loanedFromTeamId: owner.id, loanedFromTeamName: owner.name }
                  : p
              ),
            }
          : t
      ),
    };
    useGameStore.setState({ career });

    const refused = useGameStore.getState().cutPlayer(loaned.id);
    expect(refused.ok).toBe(false);
    expect(refused.message).toContain('prestito');
    expect(useGameStore.getState().career).toBe(career);

    expect(useGameStore.getState().cutPlayer(owned.id).ok).toBe(true);
    const after = useGameStore.getState().career!;
    expect(after.freeAgents.some((p) => p.id === owned.id)).toBe(true);
    expect(after.freeAgents.some((p) => p.id === loaned.id)).toBe(false);
  });

  it('4. Prestito Giovani U19: trova destinazioni inferiori, invia in prestito via store e rientra a fine stagione', () => {
    const career = createBaseTestCareer();
    const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
    const youthTarget = userTeam.youthRoster?.[0];
    expect(youthTarget).toBeDefined();

    const destinations = findYouthLoanDestinations(youthTarget!, userTeam, career.teams);
    expect(destinations.length).toBeGreaterThan(0);
    expect(destinations[0].guaranteedMinutes).toBeGreaterThanOrEqual(14);

    useGameStore.setState({ career });
    const res = useGameStore
      .getState()
      .loanOutYouthPlayer(
        youthTarget!.id,
        destinations[0].team.id,
        destinations[0].guaranteedMinutes,
        destinations[0].salarySharePct
      );
    expect(res.ok).toBe(true);

    const updatedCareer = useGameStore.getState().career!;
    const hostClub = updatedCareer.teams.find((t) => t.id === destinations[0].team.id)!;
    const loaned = hostClub.roster.find((p) => p.id === youthTarget!.id);
    expect(loaned).toBeDefined();
    expect(loaned?.loanedFromTeamId).toBe(userTeam.id);
    expect(loaned?.loanReturnToYouth).toBe(true);

    const nextSeason = advanceCareerToNextSeason(updatedCareer, {
      userRetainPlayerIds: new Set(
        updatedCareer.teams.find((t) => t.id === userTeam.id)!.roster.map((p) => p.id)
      ),
      userRetainYouthIds: new Set(
        (updatedCareer.teams.find((t) => t.id === userTeam.id)!.youthRoster ?? []).map(
          (p) => p.id
        )
      ),
    });
    const userNext = nextSeason.nextCareer.teams.find((t) => t.id === userTeam.id)!;
    const returnedSomewhere =
      userNext.roster.some((p) => p.id === youthTarget!.id && !p.loanedFromTeamId) ||
      (userNext.youthRoster ?? []).some(
        (p) => p.id === youthTarget!.id && !p.loanedFromTeamId
      );
    expect(returnedSomewhere).toBe(true);
  });

  it('5. Voci di Mercato rileva giocatori scontenti e sul mercato', () => {
    const career = createBaseTestCareer();
    const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
    const rival = career.teams.find(
      (t) => t.id !== userTeam.id && (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA'
    )!;
    const unhappyStar = {
      ...rival.roster[0],
      morale: 42,
      overall: 80,
      onTransferList: true,
    };
    const patchedTeams = career.teams.map((t) =>
      t.id === rival.id ? { ...t, roster: [unhappyStar, ...t.roster.slice(1)] } : t
    );

    const rumors = generateMarketRumors({
      teams: patchedTeams,
      userTeam,
      seasonYear: 2026,
      currentRound: 12,
    });
    expect(rumors.length).toBeGreaterThan(0);
    expect(rumors.some((r) => r.player.id === unhappyStar.id && r.type === 'unhappy')).toBe(
      true
    );
  });

  it('6. Storico Finanziario aggrega correttamente entrate, uscite e flussi mensili', () => {
    const career = createBaseTestCareer();
    let team = career.teams.find((t) => t.id === career.userTeamId)!;

    team = {
      ...team,
      financialLedger: appendTeamLedgerEntry(
        team,
        {
          date: '2026-10-05',
          seasonYear: 2026,
          category: 'matchday',
          label: 'Botteghino G1',
          amount: 40_000,
        },
        540_000
      ),
    };
    team = {
      ...team,
      financialLedger: appendTeamLedgerEntry(
        team,
        {
          date: '2026-11-12',
          seasonYear: 2026,
          category: 'facility',
          label: 'Upgrade Arena',
          amount: -120_000,
        },
        420_000
      ),
    };

    const summary = buildMonthlyCashflowSummary(team.financialLedger, 420_000, 2026);
    expect(summary.buckets).toHaveLength(2);
    expect(summary.totalIncome).toBe(40_000);
    expect(summary.totalExpense).toBe(120_000);
    expect(summary.netCashflow).toBe(-80_000);
  });

  it('7. Storia Carriera Coach traccia W-L, fine stagione con trofei e cambio panchina', () => {
    const career = createBaseTestCareer();
    const club1 = career.teams[0];
    const club2 = career.teams[1];
    let profile: ManagerProfile = {
      ...createDefaultManagerProfile('Coach Storico'),
      careerHistory: [createCoachStint({ team: club1, seasonYear: 2026 })],
    };

    profile = recordMatchResultInCoachHistory(profile, club1, 2026, true, 'regular')!;
    profile = recordMatchResultInCoachHistory(profile, club1, 2026, false, 'playoff')!;
    profile = recordMatchResultInCoachHistory(profile, club1, 2026, true, 'national_cup')!;
    profile = recordMatchResultInCoachHistory(
      profile,
      club1,
      2026,
      true,
      'euro_cup',
      'EuroLega'
    )!;
    expect(profile.careerHistory?.[0].wins).toBe(3);
    expect(profile.careerHistory?.[0].losses).toBe(1);
    expect(profile.careerHistory?.[0].regularRecord).toEqual({ wins: 1, losses: 0 });
    expect(profile.careerHistory?.[0].playoffRecord).toEqual({ wins: 0, losses: 1 });
    expect(profile.careerHistory?.[0].nationalCupRecord).toEqual({ wins: 1, losses: 0 });
    expect(profile.careerHistory?.[0].euroCupRecord).toEqual({ wins: 1, losses: 0 });
    expect(profile.careerHistory?.[0].euroCupName).toBe('EuroLega');

    profile = finalizeSeasonInCoachHistory({
      profile,
      team: club1,
      nextTeamLeagueId: club1.leagueId ?? 'ITA_LBA',
      finishedSeasonYear: 2026,
      nextSeasonYear: 2027,
      finalRank: 1,
      trophies: ['Coppa Italia LBA'],
      promoted: false,
      relegated: false,
    })!;
    expect(profile.careerHistory).toHaveLength(2);
    expect(profile.careerHistory?.[0].trophies).toContain('Coppa Italia LBA');
    expect(profile.careerHistory?.[0].outcome).toBe('confermato');

    profile = closeStintOnClubChange({
      profile,
      oldTeam: club1,
      newTeam: club2,
      seasonYear: 2027,
      outcome: 'cambio_club',
    })!;
    expect(profile.careerHistory).toHaveLength(3);
    expect(profile.careerHistory?.[1].outcome).toBe('cambio_club');
    expect(profile.careerHistory?.[2].teamId).toBe(club2.id);
    expect(profile.careerHistory?.[2].outcome).toBe('in_corso');
  });

  it('8. SoundEffectsService gestisce toggle on/off e non lancia eccezioni in ambiente headless', () => {
    setSoundEnabled(true);
    expect(getSoundSettings().enabled).toBe(true);
    expect(() => playBuzzer()).not.toThrow();
    const afterToggle = toggleSoundEnabled();
    expect(afterToggle).toBe(false);
    expect(getSoundSettings().enabled).toBe(false);
    setSoundEnabled(true);
  });

  it('9. Storico Coach: include gare LIVE di Coppa Europea, Coppa Nazionale e Playoff e fa backfill in migrazione', () => {
    const career = createBaseTestCareer();
    const euroComp = career.euroLeagues!.EL;
    const firstEuroMatch = euroComp.matches![0];
    const userTeamId = firstEuroMatch.homeTeamId;
    const oppTeamId = firstEuroMatch.awayTeamId;
    const homeTeam = career.teams.find((t) => t.id === userTeamId)!;
    const awayTeam = career.teams.find((t) => t.id === oppTeamId)!;

    // 9a. Partita LIVE di EuroLega completata aggiorna euroCupRecord e careerWins/Losses
    const liveEuro = {
      ...initMatchState(firstEuroMatch.id, firstEuroMatch.round, homeTeam, awayTeam, false),
      euroCupId: 'EL' as const,
      euroMatchId: firstEuroMatch.id,
      euroMatchDate: firstEuroMatch.date,
      finished: true,
    };
    liveEuro.home.score = 89;
    liveEuro.away.score = 81;

    useGameStore.setState({
      career: {
        ...career,
        userTeamId,
        managerProfile: {
          ...career.managerProfile!,
          careerHistory: [createCoachStint({ team: homeTeam, seasonYear: 2026 })],
        },
      },
      liveMatch: liveEuro,
    });

    useGameStore.getState().completeLiveMatchAndAdvance();
    const postEuroCareer = useGameStore.getState().career!;
    const stintAfterEuro = postEuroCareer.managerProfile?.careerHistory?.[0];
    expect(stintAfterEuro?.wins).toBe(1);
    expect(stintAfterEuro?.euroCupRecord).toEqual({ wins: 1, losses: 0 });
    expect(stintAfterEuro?.euroCupName).toBe('EuroLega');
    expect(postEuroCareer.managerProfile?.careerWins).toBe(1);

    // 9b. computeSeasonCoachRecordsFromSave e migrateCareerSave ricostruiscono tutte e 4 le competizioni
    const saveWithAllComps: CareerSave = {
      ...postEuroCareer,
      schedule: postEuroCareer.schedule.map((g, idx) =>
        idx === 0
          ? {
              ...g,
              homeTeamId: userTeamId,
              awayTeamId: oppTeamId,
              played: true,
              homeScore: 84,
              awayScore: 76,
            }
          : g
      ),
      playoffs: [
        {
          id: 'po_test_1',
          stage: 'Quarti',
          bestOf: 5,
          higherSeedId: userTeamId,
          lowerSeedId: oppTeamId,
          higherSeedWins: 1,
          lowerSeedWins: 0,
          games: [
            {
              id: 'po_g1',
              homeTeamId: userTeamId,
              awayTeamId: oppTeamId,
              homeScore: 91,
              awayScore: 82,
            },
          ],
        },
      ],
      nationalCups: {
        ...postEuroCareer.nationalCups,
        ITA_LBA_CUP: {
          ...postEuroCareer.nationalCups!.ITA_LBA_CUP!,
          started: true,
          matches: [
            {
              id: 'cup_qf_1',
              stage: 'Quarti',
              homeTeamId: userTeamId,
              homeTeamName: homeTeam.name,
              homeShort: homeTeam.shortName,
              awayTeamId: oppTeamId,
              awayTeamName: awayTeam.name,
              awayShort: awayTeam.shortName,
              played: true,
              homeScore: 72,
              awayScore: 79,
              winnerId: oppTeamId,
            },
          ],
        },
      },
      managerProfile: {
        ...postEuroCareer.managerProfile!,
        careerHistory: undefined,
      },
    };

    const records = computeSeasonCoachRecordsFromSave({
      teamId: userTeamId,
      schedule: saveWithAllComps.schedule,
      playoffs: saveWithAllComps.playoffs,
      nationalCups: saveWithAllComps.nationalCups,
      euroLeagues: saveWithAllComps.euroLeagues,
    });
    expect(records.regularRecord).toEqual({ wins: 1, losses: 0 });
    expect(records.playoffRecord).toEqual({ wins: 1, losses: 0 });
    expect(records.nationalCupRecord).toEqual({ wins: 0, losses: 1 });
    expect(records.euroCupRecord).toEqual({ wins: 1, losses: 0 });
    expect(records.totalWins).toBe(3);
    expect(records.totalLosses).toBe(1);

    const migrated = migrateCareerSave(saveWithAllComps);
    const migratedStint = migrated.managerProfile?.careerHistory?.[0];
    expect(migratedStint?.wins).toBe(3);
    expect(migratedStint?.losses).toBe(1);
    expect(migratedStint?.euroCupRecord).toEqual({ wins: 1, losses: 0 });
    expect(migratedStint?.nationalCupRecord).toEqual({ wins: 0, losses: 1 });
    expect(migratedStint?.playoffRecord).toEqual({ wins: 1, losses: 0 });
  });

  it('10. Rotazione del Vice rispetta profondità 8-12 uomini, 200/200 min, quote referto, lucchetti e scala col VAL', () => {
    const career = createBaseTestCareer();
    const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;

    // 8 uomini
    const res8 = computeAssistantRotation({
      team: userTeam,
      rotationSize: 8,
      assistantRating: 88,
    });
    const active8WithMin = res8.roster.filter(
      (p) => p.rosterSlot !== 'reserve' && (p.targetMinutes ?? 0) > 0
    );
    const totalMin8 = res8.roster.reduce((s, p) => s + (p.targetMinutes ?? 0), 0);
    expect(active8WithMin).toHaveLength(8);
    expect(totalMin8).toBe(200);
    expect(
      validateRoster6Plus6(res8.roster, userTeam.leagueId, userTeam.lbaRosterFormat ?? '6+6').valid
    ).toBe(true);

    // 11 uomini
    const res11 = computeAssistantRotation({
      team: userTeam,
      rotationSize: 11,
      assistantRating: 88,
    });
    const active11WithMin = res11.roster.filter(
      (p) => p.rosterSlot !== 'reserve' && (p.targetMinutes ?? 0) > 0
    );
    const totalMin11 = res11.roster.reduce((s, p) => s + (p.targetMinutes ?? 0), 0);
    expect(active11WithMin).toHaveLength(11);
    expect(totalMin11).toBe(200);

    // Lucchetto manuale rispettato + store action applyAssistantRotation
    const lockedTarget = res8.roster.find((p) => p.rosterSlot === 'starter')!;
    const teamWithLock = {
      ...userTeam,
      roster: res8.roster.map((p) =>
        p.id === lockedTarget.id
          ? { ...p, rotationLocked: true, targetMinutes: 33 }
          : p
      ),
    };
    useGameStore.setState({
      career: {
        ...career,
        teams: career.teams.map((t) => (t.id === userTeam.id ? teamWithLock : t)),
      },
    });
    useGameStore.getState().applyAssistantRotation(10);
    const afterStoreTeam = useGameStore
      .getState()
      .career!.teams.find((t) => t.id === userTeam.id)!;
    const lockedAfter = afterStoreTeam.roster.find((p) => p.id === lockedTarget.id)!;
    expect(lockedAfter.targetMinutes).toBe(33);
    expect(afterStoreTeam.roster.reduce((s, p) => s + (p.targetMinutes ?? 0), 0)).toBe(200);

    // Vice VAL 88 vs VAL 54: in media su tutta la LBA il Vice esperto sceglie un quintetto non peggiore.
    // Su una squadra sola non è garantito: conta anche l'adattamento tattico, non solo l'OVR.
    const lbaTeams = career.teams.filter((t) => t.leagueId === 'ITA_LBA');
    expect(lbaTeams.length).toBeGreaterThan(10);
    const averageStarterOverall = (assistantRating: number) =>
      lbaTeams.reduce((sum, team) => {
        const starters = computeAssistantRotation({
          team,
          rotationSize: 8,
          assistantRating,
        }).roster.filter((p) => p.rosterSlot === 'starter');
        return sum + starters.reduce((s, p) => s + p.overall, 0) / 5;
      }, 0) / lbaTeams.length;
    const highStarterAvg = averageStarterOverall(88);
    const lowStarterAvg = averageStarterOverall(54);
    expect(highStarterAvg).toBeGreaterThanOrEqual(lowStarterAvg - 1);
  });

  it('11. Qualità tattica del Vice scala con la sua valutazione (VAL 58 vs VAL 86)', () => {
    const career = createBaseTestCareer();
    const lba = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
    const baseUser = lba[0];
    const opp = lba[1];

    const lowStaffUser = {
      ...baseUser,
      staff: {
        ...baseUser.staff,
        assistant_coach: baseUser.staff.assistant_coach
          ? { ...baseUser.staff.assistant_coach, rating: 58 }
          : null,
      },
    };
    const highStaffUser = {
      ...baseUser,
      staff: {
        ...baseUser.staff,
        assistant_coach: baseUser.staff.assistant_coach
          ? { ...baseUser.staff.assistant_coach, rating: 86 }
          : null,
      },
    };

    const lowTac = computeAssistantTactics(lowStaffUser, opp);
    const highTac = computeAssistantTactics(highStaffUser, opp);
    expect(lowTac.tactics.opponentFocus).toBe('Equilibrata');
    expect(lowTac.tactics.pnrCoverage).toBe('Hedge & Recover');
    expect(
      Object.keys(lowTac.tactics.opponentGamePlan?.playerInstructions ?? {}).length
    ).toBeLessThanOrEqual(1);
    expect(
      Object.keys(highTac.tactics.opponentGamePlan?.playerInstructions ?? {}).length
    ).toBeGreaterThan(1);

    const match = initMatchState('vice_rating_to', 1, highStaffUser, opp, false);
    match.quarter = 4;
    match.clockRemaining = 120;
    match.home.score = 68;
    match.away.score = 77; // sotto di 9

    const lowTimeout = computeAssistantTimeoutPlan(
      match.home,
      match.away,
      4,
      120,
      'Vice Base',
      58
    );
    const highTimeout = computeAssistantTimeoutPlan(
      match.home,
      match.away,
      4,
      120,
      'Vice Top',
      86
    );
    expect(Object.keys(lowTimeout.plan.defensiveMatchups)).toHaveLength(0);
    expect(Object.keys(highTimeout.plan.defensiveMatchups).length).toBeGreaterThan(0);
    expect(highTimeout.plan.pace).toBe('Run & Gun');
  });

  it('12. Simulazione multi-categoria: Serie B2 (inclusa Road to Glory startup) e Serie B Nazionale hanno punteggi e distribuzioni realistici', () => {
    const teams = generateLeagueTeams();
    const b2Teams = teams.filter((t) => t.leagueId === 'ITA_B2_A');
    const bTeams = teams.filter((t) => t.leagueId === 'ITA_B');
    const { roster: rtgRoster, youthRoster: rtgYouth } = generateRoadToGloryStarterRoster(
      'startup',
      2026
    );
    const rtgClub = buildCustomRoadToGloryTeam({
      config: {
        name: 'Virtus Quartiere Test',
        shortName: 'VQT',
        city: 'Bologna',
        arena: 'PalaTest',
        primaryColor: '#0284c7',
        secondaryColor: '#f8fafc',
        profileId: 'startup',
        roster: rtgRoster,
        youthRoster: rtgYouth,
      },
      templateB2Team: b2Teams[0],
    });
    const b2Pool = [rtgClub, ...b2Teams.slice(1)];

    let b2Pts = 0;
    let b2TwoM = 0;
    let b2TwoA = 0;
    let b2ThreeM = 0;
    let b2ThreeA = 0;
    const rtgPlayersWithFga = new Set<string>();
    const b2Games = 30;

    for (let i = 0; i < b2Games; i++) {
      const home = i % 2 === 0 ? b2Pool[0] : b2Pool[1 + (i % (b2Pool.length - 1))];
      const away = b2Pool[1 + ((i + 3) % (b2Pool.length - 1))];
      const match = simulateFullMatch(`b2_cal_${i}`, 1, home, away);
      expect(match.finished).toBe(true);
      expect(match.home.score).not.toBe(match.away.score);

      b2Pts += match.home.score + match.away.score;
      for (const p of [...match.home.players, ...match.away.players]) {
        b2TwoM += p.fgm - p.tpm;
        b2TwoA += p.fga - p.tpa;
        b2ThreeM += p.tpm;
        b2ThreeA += p.tpa;
        if (home.id === rtgClub.id && match.home.players.includes(p) && p.fga > 0) {
          rtgPlayersWithFga.add(p.playerId);
        }
      }
    }

    const b2AvgPts = b2Pts / (b2Games * 2);
    const b2TwoPct = (b2TwoM / b2TwoA) * 100;
    const b2ThreePct = (b2ThreeM / b2ThreeA) * 100;
    const b2Avg3pa = b2ThreeA / (b2Games * 2);

    expect(b2AvgPts).toBeGreaterThanOrEqual(65);
    expect(b2AvgPts).toBeLessThanOrEqual(82);
    expect(b2TwoPct).toBeGreaterThanOrEqual(42);
    expect(b2TwoPct).toBeLessThanOrEqual(53);
    expect(b2ThreePct).toBeGreaterThanOrEqual(27);
    expect(b2ThreePct).toBeLessThanOrEqual(38);
    expect(b2Avg3pa).toBeGreaterThanOrEqual(16);
    expect(rtgPlayersWithFga.size).toBeGreaterThanOrEqual(8);

    let bPts = 0;
    const bGames = 120; // campione ampio: con 25 gare la media oscillava fino al limite
    for (let i = 0; i < bGames; i++) {
      const home = bTeams[i % 9];
      const away = bTeams[9 + (i % 9)];
      const match = simulateFullMatch(`b_cal_${i}`, 1, home, away);
      expect(match.finished).toBe(true);
      bPts += match.home.score + match.away.score;
    }
    const bAvgPts = bPts / (bGames * 2);
    expect(bAvgPts).toBeGreaterThanOrEqual(66);
    expect(bAvgPts).toBeLessThanOrEqual(85);
  });

  it('13. Serie B Interregionale: 90 club reali, Playoff Conference Bo3 (1-1-1), invarianza slot 4+4 e migrazione ITA_B_INT', () => {
    const teams = generateLeagueTeams();
    const divCounts: Record<string, number> = {};
    for (const t of teams) {
      if (t.leagueId?.startsWith('ITA_B2_')) {
        divCounts[t.leagueId] = (divCounts[t.leagueId] ?? 0) + 1;
        expect(validateRoster6Plus6(t.roster, t.leagueId).valid).toBe(true);
        for (const p of t.roster) {
          expect(p.firstName).not.toMatch(/[©*]/);
          expect(p.lastName).not.toMatch(/[©*]/);
        }
      }
    }
    expect(divCounts).toEqual({
      ITA_B2_A: 15,
      ITA_B2_B: 15,
      ITA_B2_C: 15,
      ITA_B2_D: 15,
      ITA_B2_E: 16,
      ITA_B2_F: 14,
    });

    // Playoff di Conference Bo3: Ottavi(8) -> Quarti(4) -> Semifinali(2) -> Finale(1)
    const sched = generateSchedule(teams);
    const stA = computeStandings(
      teams.filter((t) => t.leagueId === 'ITA_B2_A'),
      sched.filter((g) => g.leagueId === 'ITA_B2_A')
    );
    const stB = computeStandings(
      teams.filter((t) => t.leagueId === 'ITA_B2_B'),
      sched.filter((g) => g.leagueId === 'ITA_B2_B')
    );
    const confSt = mergeConferenceStandings(stA, stB);
    let po = createSerieB2ConferencePlayoffs(stA, stB);
    expect(po).toHaveLength(8);
    expect(po.every((s) => s.stage === 'Ottavi' && s.bestOf === 3)).toBe(true);

    // Formato Bo3 1-1-1: G1 e G3 in casa seed alta, G2 in casa seed bassa
    const g1 = getNextPlayoffGameTeams(po[0]);
    expect(g1.homeTeamId).toBe(po[0].higherSeedId);
    const g2 = getNextPlayoffGameTeams({
      ...po[0],
      games: [{ homeTeamId: g1.homeTeamId, awayTeamId: g1.awayTeamId, homeScore: 70, awayScore: 65 }],
    });
    expect(g2.homeTeamId).toBe(po[0].lowerSeedId);
    const g3 = getNextPlayoffGameTeams({
      ...po[0],
      games: [
        { homeTeamId: g1.homeTeamId, awayTeamId: g1.awayTeamId, homeScore: 70, awayScore: 65 },
        { homeTeamId: g2.homeTeamId, awayTeamId: g2.awayTeamId, homeScore: 70, awayScore: 65 },
      ],
    });
    expect(g3.homeTeamId).toBe(po[0].higherSeedId);

    // Avanzamento completo Ottavi -> Quarti -> Semifinali -> Finale preservando bestOf: 3
    po = po.map((s) => ({ ...s, winnerId: s.higherSeedId }));
    po = checkAndAdvancePlayoffs(po, confSt).playoffs;
    expect(po.filter((s) => s.stage === 'Quarti')).toHaveLength(4);
    expect(po.filter((s) => s.stage === 'Quarti').every((s) => s.bestOf === 3)).toBe(true);
    po = po.map((s) => (s.stage === 'Quarti' ? { ...s, winnerId: s.higherSeedId } : s));
    po = checkAndAdvancePlayoffs(po, confSt).playoffs;
    expect(po.filter((s) => s.stage === 'Semifinali')).toHaveLength(2);
    po = po.map((s) => (s.stage === 'Semifinali' ? { ...s, winnerId: s.higherSeedId } : s));
    po = checkAndAdvancePlayoffs(po, confSt).playoffs;
    expect(po.filter((s) => s.stage === 'Finale')).toHaveLength(1);
    expect(po.find((s) => s.stage === 'Finale')?.bestOf).toBe(3);

    // Invarianza capienze gironi dopo advanceCareerToNextSeason (4 su / 4 giù)
    const baseCareer = createBaseTestCareer();
    const { nextCareer, movements } = advanceCareerToNextSeason(baseCareer);
    expect(movements.promotedToB).toHaveLength(4);
    expect(movements.relegatedFromB).toHaveLength(4);
    const nextCounts: Record<string, number> = {};
    for (const t of nextCareer.teams) {
      if (t.leagueId?.startsWith('ITA_B2_')) {
        nextCounts[t.leagueId] = (nextCounts[t.leagueId] ?? 0) + 1;
      }
    }
    expect(nextCounts).toEqual(divCounts);

    // Migrazione salvataggio legacy ITA_B_INT -> ITA_B2_A
    const legacySave = {
      ...baseCareer,
      teams: baseCareer.teams.map((t, idx) =>
        idx === 0 ? { ...t, leagueId: 'ITA_B_INT' as unknown as CareerSave['teams'][number]['leagueId'] } : t
      ),
      schedule: baseCareer.schedule.map((g, idx) =>
        idx === 0 ? { ...g, leagueId: 'ITA_B_INT' as unknown as CareerSave['teams'][number]['leagueId'] } : g
      ),
    };
    const migrated = migrateCareerSave(legacySave);
    expect(migrated.teams[0].leagueId).toBe('ITA_B2_A');
    expect(migrated.schedule[0].leagueId).toBe('ITA_B2_A');
    expect(migrated.nationalCups?.ITA_B_INT_CUP?.leagueIds).toHaveLength(6);

    // Coppa Italia Serie B2 (ITA_B_INT_CUP): 6 capoliste + 2 migliori seconde -> 4 Quarti Final Eight
    const b2Ids = ['ITA_B2_A', 'ITA_B2_B', 'ITA_B2_C', 'ITA_B2_D', 'ITA_B2_E', 'ITA_B2_F'] as const;
    const cupSchedule = sched.map((g, idx) =>
      g.leagueId?.startsWith('ITA_B2_') && g.round <= 15
        ? {
            ...g,
            played: true,
            homeScore: 76 + (idx % 7),
            awayScore: 68 + ((idx * 3) % 7),
          }
        : g
    );
    const cupRes = initializeNationalCupsIfReady({
      teams,
      schedule: cupSchedule,
      currentDate: '2027-01-17',
      seasonYear: 2026,
      observerMode: true,
    });
    const b2Cup = cupRes.nationalCups.ITA_B_INT_CUP;
    expect(b2Cup.started).toBe(true);
    expect(b2Cup.matches).toHaveLength(4);
    const qfTeams = new Set(b2Cup.matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]));
    expect(qfTeams.size).toBe(8);
    for (const lid of b2Ids) {
      const divSt = computeStandings(
        teams.filter((t) => t.leagueId === lid),
        cupSchedule.filter((g) => g.leagueId === lid)
      );
      expect(qfTeams.has(divSt[0].teamId)).toBe(true);
    }
  });

  it('14. Partita Rapida standalone: genera singola squadra, gestisce convocati/rotazioni e simula con il motore reale senza toccare career', () => {
    const careerBefore = useGameStore.getState().career;
    let home = buildQuickMatchTeam('ita_lba_milano_rossi');
    let away = buildQuickMatchTeam('ita_lba_v_nera_bologna');
    expect(home.roster.every((p) => p.injuryWeeks === 0 && p.condition === 100)).toBe(true);
    expect(away.roster.every((p) => p.injuryWeeks === 0 && p.condition === 100)).toBe(true);
    expect(getQuickMatchSummary(home).startersCount).toBe(5);
    expect(getQuickMatchSummary(home).totalMinutes).toBe(200);

    // Promuovi un panchinaro a titolare -> resta sempre 5 titolari e <= 12 attivi
    const benchCandidate = home.roster.find((p) => p.rosterSlot === 'bench')!;
    home = updateQuickMatchPlayerSlot(home, benchCandidate.id, 'starter');
    expect(getQuickMatchSummary(home).startersCount).toBe(5);
    expect(home.roster.find((p) => p.id === benchCandidate.id)?.rosterSlot).toBe('starter');

    // Rotazione manuale minuti + ribilanciamento 200' + Rotazione del Vice a 9 uomini
    home = setQuickMatchPlayerMinutes(home, benchCandidate.id, 30);
    expect(home.roster.find((p) => p.id === benchCandidate.id)?.targetMinutes).toBe(30);
    home = rebalanceQuickMatchMinutes(home);
    expect(getQuickMatchSummary(home).totalMinutes).toBe(200);
    home = applyViceRotationToQuickMatchTeam(home, 9);
    expect(getQuickMatchSummary(home).startersCount).toBe(5);
    expect(getQuickMatchSummary(home).totalMinutes).toBe(200);

    // Simulazione live (autoSubAway = false per controllo manuale ospite) + simulazione completa
    const live = initMatchState('quick_test_live', 1, home, away, false);
    const stepped = simulateNextPossession(live, home, away, true, false);
    expect(stepped.possessionCount).toBe(1);
    const finished = simulateFullMatch('quick_test_full', 1, home, away, false);
    expect(finished.finished).toBe(true);
    expect(finished.home.score).not.toBe(finished.away.score);
    expect(useGameStore.getState().career).toBe(careerBefore);
  });

  it('15. Serie B2 vieta giocatori stranieri (STR): consente solo italiani o formazione ITA e pulisce i salvataggi CPU', () => {
    expect(getForeignLimitForLeague('ITA_B2_A')).toMatchObject({
      maxForeign: 0,
      minIta: 7,
    });
    expect(getForeignLimitForLeague('ITA_B')).toMatchObject({
      maxForeign: 1,
      minIta: 6,
    });

    const teams = generateLeagueTeams();
    const b2Team = teams.find((t) => t.leagueId === 'ITA_B2_A')!;
    const americanStr = {
      ...createPlayer({
        position: 'SG',
        tier: 62,
        isItalian: false,
        nationality: 'USA',
        isItalianFormation: false,
        rosterSlot: 'starter',
        minutePriority: 'Alta',
      }),
      id: 'test_b2_us_str',
      formationCountry: undefined,
    };
    const americanForm = {
      ...americanStr,
      id: 'test_b2_us_form',
      isItalianFormation: true,
      formationCountry: 'ITA' as const,
    };

    const baseEleven = b2Team.roster.slice(0, 11).map((p, idx) => ({
      ...p,
      isItalianFormation: true,
      formationCountry: 'ITA' as const,
      rosterSlot: idx < 4 ? ('starter' as const) : ('bench' as const),
    }));

    expect(
      validateRoster6Plus6([...baseEleven, americanStr], 'ITA_B2_A').valid
    ).toBe(false);
    expect(
      validateRoster6Plus6([...baseEleven, americanForm], 'ITA_B2_A').valid
    ).toBe(true);

    // Road to Glory (balanced e consortium) generano 0 giocatori STR
    for (const profileId of ['startup', 'balanced', 'consortium'] as const) {
      const generated = generateRoadToGloryStarterRoster(profileId, 2026);
      expect(
        generated.roster.filter((p) => isPlayerForeignForLeague(p, 'ITA_B2_A'))
      ).toHaveLength(0);
      expect(validateRoster6Plus6(generated.roster, 'ITA_B2_A').valid).toBe(true);
    }

    // runCpuInSeasonMarket non firma STR in Serie B2 nemmeno se più forti e convenienti
    const shortB2Team = {
      ...b2Team,
      budget: 500_000,
      roster: baseEleven.slice(0, 9),
    };
    const marketRes = runCpuInSeasonMarket(
      [shortB2Team],
      [{ ...americanStr, salary: 10_000 }],
      'other_user_team',
      2
    );
    expect(
      marketRes.teams[0].roster.some((p) => p.id === americanStr.id)
    ).toBe(false);
    expect(
      marketRes.teams[0].roster.every(
        (p) => !isPlayerForeignForLeague(p, 'ITA_B2_A')
      )
    ).toBe(true);

    // migrateCareerSave sposta eventuali STR delle squadre CPU di Serie B2 tra i Free Agent
    const baseCareer = createBaseTestCareer();
    const dirtySave: CareerSave = {
      ...baseCareer,
      userTeamId: baseCareer.teams.find((t) => t.leagueId === 'ITA_LBA')!.id,
      teams: baseCareer.teams.map((t) =>
        t.id === b2Team.id
          ? { ...t, roster: [...t.roster.slice(0, 11), americanStr] }
          : t
      ),
      freeAgents: [],
    };
    const migrated = migrateCareerSave(dirtySave);
    const cleanedB2 = migrated.teams.find((t) => t.id === b2Team.id)!;
    expect(cleanedB2.roster.some((p) => p.id === americanStr.id)).toBe(false);
    expect(migrated.freeAgents.some((p) => p.id === americanStr.id)).toBe(true);
  });

  it('16. Candidatura alla panchina (con barriera prestigio/EuroLega e cooldown) e dimissioni in Modalità Osservatore', () => {
    const base = createBaseTestCareer();
    const serieBTeam = base.teams.find((t) => t.leagueId === 'ITA_B')!;
    const euroLeagueClub =
      base.teams.find((t) => t.euroCup === 'EL' && t.prestige >= 82) ??
      base.teams.find((t) => t.prestige >= 85)!;
    const sameTierTarget = base.teams.find(
      (t) =>
        t.id !== serieBTeam.id &&
        t.leagueId === 'ITA_B' &&
        t.prestige <= 58
    )!;

    const rookieProfile = {
      ...createDefaultManagerProfile('Coach Rookie'),
      reputation: 45,
      level: 1,
      trophiesWon: 0,
      careerHistory: [
        createCoachStint({
          team: serieBTeam,
          seasonYear: base.seasonYear,
          outcome: 'in_corso',
        }),
      ],
    };

    const startCareer: CareerSave = {
      ...base,
      userTeamId: serieBTeam.id,
      observerMode: false,
      unemployedCoach: false,
      boardConfidence: 70,
      currentDate: '2026-11-15',
      managerName: 'Coach Rookie',
      managerProfile: rookieProfile,
    };
    useGameStore.setState({ career: startCareer, liveMatch: null });

    // 1. Rookie di Serie B non può ottenere un club di EuroLega
    const elEval = evaluateCoachJobApplication({
      targetTeam: euroLeagueClub,
      profile: rookieProfile,
      currentTeam: serieBTeam,
      boardConfidence: 70,
      isUnemployed: false,
      phase: 'regular',
      targetRank: 12,
      targetTotalInLeague: 16,
      targetGamesPlayed: 8,
      currentDate: '2026-11-15',
    });
    expect(elEval.chancePct).toBe(0);
    expect(elEval.fitLabel).toBe('Fuori portata');

    const elRes = useGameStore.getState().applyForClubJob(euroLeagueClub.id, () => 0.01);
    expect(elRes.ok).toBe(true);
    expect(elRes.accepted).toBe(false);
    expect(elRes.chancePct).toBe(0);
    expect(useGameStore.getState().career?.boardConfidence).toBe(66);
    expect(
      useGameStore.getState().career?.jobApplicationCooldowns?.[euroLeagueClub.id]
    ).toBeDefined();

    // 2. Cooldown attivo blocca un secondo tentativo immediato
    const retryRes = useGameStore.getState().applyForClubJob(euroLeagueClub.id, () => 0.01);
    expect(retryRes.ok).toBe(false);
    expect(retryRes.accepted).toBe(false);

    // 3. Dimissioni passano in Modalità Osservatore da coach svincolato
    const resignRes = useGameStore.getState().resignToObserver();
    expect(resignRes.ok).toBe(true);
    const afterResign = useGameStore.getState().career!;
    expect(afterResign.observerMode).toBe(true);
    expect(afterResign.unemployedCoach).toBe(true);
    expect(afterResign.userTeamId).toBe('');
    expect(
      afterResign.managerProfile?.careerHistory?.some(
        (s) => s.teamId === serieBTeam.id && s.outcome === 'dimissioni'
      )
    ).toBe(true);
    expect(
      afterResign.teams.find((t) => t.id === serieBTeam.id)?.headCoach
    ).toBeDefined();

    // 4. Da svincolato, candidatura accettata su club di fascia compatibile
    const hireRes = useGameStore
      .getState()
      .applyForClubJob(sameTierTarget.id, () => 0.01);
    expect(hireRes.ok).toBe(true);
    expect(hireRes.accepted).toBe(true);
    const afterHire = useGameStore.getState().career!;
    expect(afterHire.observerMode).toBe(false);
    expect(afterHire.unemployedCoach).toBe(false);
    expect(afterHire.userTeamId).toBe(sameTierTarget.id);
    expect(afterHire.boardConfidence).toBe(75);
    expect(
      afterHire.managerProfile?.careerHistory?.some(
        (s) => s.teamId === sameTierTarget.id && s.outcome === 'in_corso'
      )
    ).toBe(true);
    expect(afterHire.messages).toHaveLength(2);
    expect(afterHire.messages?.[0].category).toBe('dirigenza');
    expect(afterHire.messages?.[0].subject).toContain(sameTierTarget.name);
    expect(afterHire.messages?.[0].body).toContain('Giocatori chiave della rosa:');
    expect(afterHire.messages?.[1].category).toBe('vice');

    // 5. Reset mail e nuova prima mail societaria a inizio nuova stagione
    const careerWithOldMail: CareerSave = {
      ...afterHire,
      messages: [
        {
          id: 'msg_old_season_test',
          category: 'lega',
          senderName: 'Vecchia Stagione',
          senderRole: 'Archivio',
          subject: 'Mail della vecchia stagione da eliminare',
          body: 'Contenuto obsoleto',
          date: '2026-12-01',
          round: 10,
          read: true,
        },
      ],
    };
    const { nextCareer } = advanceCareerToNextSeason(careerWithOldMail);
    expect(
      (nextCareer.messages ?? []).some((m) => m.id === 'msg_old_season_test')
    ).toBe(false);
    expect(nextCareer.messages?.[0].id).toBe(
      `msg_new_season_board_${nextCareer.seasonYear}`
    );
    expect(nextCareer.messages?.[0].category).toBe('dirigenza');
    expect(nextCareer.messages?.[0].body).toContain('Obiettivo stagionale:');
    expect(nextCareer.messages?.[0].body).toContain('Budget totale:');
    expect(nextCareer.messages?.[0].body).toContain('Giocatori chiave sotto contratto:');
  });
});
