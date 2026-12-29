import { describe, expect, it } from 'vitest';
import {
  createPlayer,
  generateFreeAgents,
  generateLeagueTeams,
  generateSchedule,
} from '../data/generator';
import { createInitialEuroCompetitions } from './competitionsEngine';
import {
  getTradeDeadlineDate,
  isTradeWindowOpen,
  leagueUsesTradeDeadline,
} from './calendarUtils';
import {
  getClubLegendCandidates,
  retirePlayerJersey,
  updateClubHistoryAfterMatch,
  updateClubHistoryAtSeasonEnd,
} from './clubHistoryEngine';
import { evaluateDynamicContractProposal } from './contractNegotiationEngine';
import { advanceCareerToNextSeason } from './seasonTransition';
import { runTradeDeadlineDayEvent } from './tradeDeadlineEngine';
import {
  initYouthLeague,
  resetYouthStatsForNewSeason,
  simulateYouthLeagueRound,
} from './youthLeagueEngine';
import { useGameStore } from '../store/gameStore';
import type { CareerSave, MatchState, Team } from '../types';

function makeYouthPlayer(position: 'PG' | 'SG' | 'SF' | 'PF' | 'C', tier: number) {
  return createPlayer({
    position,
    tier,
    isItalian: true,
    rosterSlot: 'reserve',
    minutePriority: 'Bassa',
    age: 17,
    salaryScale: 0.1,
  });
}

function createMinimalCareer(): CareerSave {
  const teams = generateLeagueTeams();
  const lbaTeams = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
  const schedule = generateSchedule(teams);
  const freeAgents = generateFreeAgents(30);
  const userTeamId = lbaTeams[0].id;
  return {
    version: 5,
    slotId: 'slot_test_depth',
    slotName: 'Test Career Depth',
    savedAt: '2026-09-01T10:00:00.000Z',
    managerName: 'Coach Test',
    seasonYear: 2026,
    currentRound: 18,
    currentDate: '2027-02-15',
    phase: 'regular',
    userTeamId,
    teams,
    freeAgents,
    staffMarket: [],
    schedule,
    friendlies: [],
    playoffs: [],
    coppaItalia: { seasonYear: 2026, started: false, finished: false, matches: [] },
    euroLeagues: createInitialEuroCompetitions(teams, 2026),
    incomingOffers: [],
    incomingTradeProposals: [],
    pendingFreeAgentOffers: [],
    recentFreeAgentOutcomes: [],
    activeScouting: [],
    scoutedPlayerIds: [],
    messages: [],
    news: [],
    awardsHistory: [],
    youthLeague: initYouthLeague(teams, 'ITA_LBA', 2026, userTeamId),
  };
}

describe('Career Depth Pack — 4 Pilastri', () => {
  it('1. NextGen Cup U19: inizializza girone, simula turni con stats e resetta a fine stagione', () => {
    const teams = generateLeagueTeams().map((t) => ({
      ...t,
      youthRoster: [
        makeYouthPlayer('PG', 58),
        makeYouthPlayer('SG', 57),
        makeYouthPlayer('SF', 56),
        makeYouthPlayer('PF', 57),
        makeYouthPlayer('C', 58),
        makeYouthPlayer('PG', 55),
      ],
    }));
    const lbaTeams = teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA');
    const userTeamId = lbaTeams[0].id;

    const initialYouth = initYouthLeague(teams, 'ITA_LBA', 2026, userTeamId);
    expect(initialYouth.standings.length).toBeGreaterThanOrEqual(8);
    expect(initialYouth.standings.some((r) => r.teamId === userTeamId)).toBe(true);
    expect(initialYouth.roundsPlayed).toBe(0);

    const sim = simulateYouthLeagueRound({
      youthLeague: initialYouth,
      teams,
      userTeamId,
      userLeagueId: 'ITA_LBA',
      seasonYear: 2026,
      currentDate: '2026-10-14',
    });

    expect(sim.youthLeague.roundsPlayed).toBe(1);
    expect(sim.youthLeague.recentMatches.length).toBeGreaterThan(0);

    const updatedUser = sim.teams.find((t) => t.id === userTeamId)!;
    const totalGames = (updatedUser.youthRoster ?? []).reduce(
      (sum, p) => sum + (p.youthStats?.gamesPlayed ?? 0),
      0
    );
    const totalPts = (updatedUser.youthRoster ?? []).reduce(
      (sum, p) => sum + (p.youthStats?.points ?? 0),
      0
    );
    expect(totalGames).toBeGreaterThan(0);
    expect(totalPts).toBeGreaterThan(30);

    const resetTeams = resetYouthStatsForNewSeason(sim.teams);
    const resetUser = resetTeams.find((t) => t.id === userTeamId)!;
    expect(resetUser.youthRoster!.every((p) => p.youthStats === undefined)).toBe(true);
  });

  it('2. Trade Deadline riservata a futura NBA: disattivata in Europa, attiva su USA_NBA', () => {
    expect(leagueUsesTradeDeadline('ITA_LBA')).toBe(false);
    expect(leagueUsesTradeDeadline('ESP_ACB')).toBe(false);
    expect(leagueUsesTradeDeadline('USA_NBA')).toBe(true);

    // Nei campionati europei la finestra resta sempre aperta anche dopo il 15 febbraio
    expect(isTradeWindowOpen('regular', '2027-02-16', 2026, 'ITA_LBA')).toBe(true);

    // Predisposizione per futura NBA
    expect(getTradeDeadlineDate(2026)).toBe('2027-02-15');
    expect(isTradeWindowOpen('regular', '2027-02-14', 2026, 'USA_NBA')).toBe(true);
    expect(isTradeWindowOpen('regular', '2027-02-15', 2026, 'USA_NBA')).toBe(true);
    expect(isTradeWindowOpen('regular', '2027-02-16', 2026, 'USA_NBA')).toBe(false);
    expect(isTradeWindowOpen('offseason', '2027-07-10', 2026, 'USA_NBA')).toBe(true);

    const career = createMinimalCareer();

    // Verifica store: in Europa scambi NON bloccati dopo il 15 febbraio
    useGameStore.setState({
      career: {
        ...career,
        currentDate: '2027-02-16',
      },
    });

    const userTeam = useGameStore.getState().career!.teams.find(
      (t) => t.id === career.userTeamId
    )!;
    const rivalTeam = useGameStore.getState().career!.teams.find(
      (t) => t.id !== career.userTeamId && (t.leagueId ?? 'ITA_LBA') === 'ITA_LBA'
    )!;
    const euroTradeRes = useGameStore
      .getState()
      .proposePlayerTrade(rivalTeam.id, userTeam.roster[0].id, rivalTeam.roster[0].id, 0);
    expect(euroTradeRes.message.toLowerCase()).not.toContain('deadline');

    // Il motore Trade Deadline Day resta funzionante e pronto per una futura NBA
    const eventRes = runTradeDeadlineDayEvent({
      career,
      currentDate: '2027-02-15',
    });
    expect(eventRes.incomingTradeProposals.length).toBeGreaterThanOrEqual(1);
    expect(eventRes.messages.some((m) => m.urgent && m.category === 'mercato')).toBe(true);

    const proposal = eventRes.incomingTradeProposals[0];
    useGameStore.setState((s) => ({
      career: s.career
        ? {
            ...s.career,
            currentDate: '2027-02-15',
            incomingTradeProposals: eventRes.incomingTradeProposals,
            teams: eventRes.teams.map((t) =>
              t.id === career.userTeamId
                ? { ...t, budget: 50_000_000, cash: 5_000_000 }
                : t
            ),
          }
        : null,
    }));

    const acceptRes = useGameStore
      .getState()
      .respondToIncomingTradeProposal(proposal.id, true);
    expect(acceptRes.ok).toBe(true);

    const postCareer = useGameStore.getState().career!;
    const postUser = postCareer.teams.find((t) => t.id === career.userTeamId)!;
    expect(postUser.roster.some((p) => p.id === proposal.offeredPlayerId)).toBe(true);
    expect(postUser.roster.some((p) => p.id === proposal.requestedPlayerId)).toBe(false);
  });

  it('3. Hall of Fame, Record di Franchigia & Ritiro Maglia', () => {
    const teams = generateLeagueTeams();
    const club = teams[0];
    const star = {
      ...club.roster[0],
      jerseyNumber: 12,
      seasonStats: {
        ...club.roster[0].seasonStats,
        gamesPlayed: 30,
        points: 630,
        defRebounds: 90,
        offRebounds: 30,
        assists: 140,
      },
    };
    const clubWithStats: Team = {
      ...club,
      roster: [star, ...club.roster.slice(1)],
    };

    const mockMatch: MatchState = {
      gameId: 'm_hof_1',
      round: 5,
      isPlayoff: false,
      quarter: 4,
      clockRemaining: 0,
      possession: 'home',
      possessionCount: 72,
      finished: true,
      home: {
        teamId: clubWithStats.id,
        name: clubWithStats.name,
        shortName: clubWithStats.shortName,
        primaryColor: clubWithStats.primaryColor,
        secondaryColor: clubWithStats.secondaryColor,
        tactics: clubWithStats.tactics,
        score: 102,
        quarterScores: [26, 24, 28, 24],
        teamFoulsThisQuarter: 3,
        timeoutsRemaining: 2,
        momentum: 3,
        players: [
          {
            playerId: star.id,
            name: `${star.firstName[0]}. ${star.lastName}`,
            position: star.primaryPosition,
            isItalianFormation: star.isItalianFormation,
            isStarter: true,
            onCourt: true,
            secondsPlayed: 2040,
            points: 39,
            rebounds: 8,
            oreb: 2,
            dreb: 6,
            assists: 7,
            steals: 2,
            blocks: 1,
            turnovers: 2,
            fouls: 2,
            fouledOut: false,
            fgm: 13,
            fga: 21,
            tpm: 6,
            tpa: 10,
            ftm: 7,
            fta: 8,
            pir: 42,
            stamina: 82,
          },
        ],
      },
      away: {
        teamId: teams[1].id,
        name: teams[1].name,
        shortName: teams[1].shortName,
        primaryColor: teams[1].primaryColor,
        secondaryColor: teams[1].secondaryColor,
        tactics: teams[1].tactics,
        score: 70,
        quarterScores: [18, 16, 20, 16],
        teamFoulsThisQuarter: 4,
        timeoutsRemaining: 1,
        momentum: -3,
        players: [],
      },
      playByPlay: [],
      shotLog: [],
      visual: {
        possessionTeamId: clubWithStats.id,
        attackSide: 'home',
        actionType: 'pass',
        ballX: 50,
        ballY: 50,
      },
    };

    const afterMatch = updateClubHistoryAfterMatch(
      clubWithStats,
      mockMatch,
      '2026-11-15'
    );
    expect(afterMatch.clubHistory?.singleGameHighPoints?.points).toBe(39);
    expect(afterMatch.clubHistory?.biggestWin?.margin).toBe(32);

    const afterSeason = updateClubHistoryAtSeasonEnd(
      afterMatch,
      25,
      5,
      '2026/27',
      'Serie A LBA'
    );
    expect(afterSeason.clubHistory?.bestSeasonRecord?.wins).toBe(25);
    expect(afterSeason.clubHistory?.allTimeLeaders?.points?.value).toBeGreaterThanOrEqual(630);

    const career = createMinimalCareer();
    const candidates = getClubLegendCandidates(afterSeason, {
      ...career,
      teams: [afterSeason, ...teams.slice(1)],
    });
    expect(candidates.length).toBeGreaterThan(0);

    const retireRes = retirePlayerJersey(
      afterSeason,
      candidates[0],
      '2026/27',
      'Leader storico'
    );
    expect(retireRes.ok).toBe(true);
    expect(retireRes.team.clubHistory?.retiredJerseys).toHaveLength(1);

    // Doppia cerimonia sullo stesso numero/giocatore bloccata
    const dupRes = retirePlayerJersey(retireRes.team, candidates[0], '2027/28');
    expect(dupRes.ok).toBe(false);
  });

  it('4. Clausole Contrattuali Evolute: valutazione, estensione mid-season, opzioni e bonus titolo', () => {
    const teams = generateLeagueTeams();
    const a2Team = teams.find((t) => t.leagueId === 'ITA_A2')!;
    const club: Team = {
      ...a2Team,
      budget: 8_000_000,
      cash: 1_500_000,
    };
    const player = {
      ...createPlayer({
        position: 'PG',
        tier: 74,
        isItalian: true,
        rosterSlot: 'starter',
        minutePriority: 'Alta',
        age: 25,
      }),
      salary: 140_000,
      contractYears: 1 as const,
      morale: 42,
    };

    const baseEval = evaluateDynamicContractProposal({
      player,
      team: club,
      offeredSalary: 140_000,
      contractYears: 2,
      promisedRole: 'Titolare fisso',
      contractOption: 'none',
      promotionBonus: 0,
      titleBonus: 0,
      clubRank: 2,
      totalTeams: 16,
      coachReputation: 70,
    });

    const bonusAndPoEval = evaluateDynamicContractProposal({
      player,
      team: club,
      offeredSalary: 140_000,
      contractYears: 2,
      promisedRole: 'Titolare fisso',
      contractOption: 'player_option',
      promotionBonus: 50_000,
      titleBonus: 35_000,
      clubRank: 2,
      totalTeams: 16,
      coachReputation: 70,
    });

    const toEval = evaluateDynamicContractProposal({
      player,
      team: club,
      offeredSalary: 140_000,
      contractYears: 2,
      promisedRole: 'Titolare fisso',
      contractOption: 'team_option',
      promotionBonus: 0,
      titleBonus: 0,
      clubRank: 2,
      totalTeams: 16,
      coachReputation: 70,
    });

    // Player Option + Bonus abbassano la richiesta salariale minima; Team Option l'alza
    expect(bonusAndPoEval.minAcceptableSalary).toBeLessThan(baseEval.minAcceptableSalary);
    expect(toEval.minAcceptableSalary).toBeGreaterThan(baseEval.minAcceptableSalary);

    // Verifica renewPlayerContract mid-season tramite store
    const career = createMinimalCareer();
    const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
    const targetPlayer = {
      ...userTeam.roster[0],
      personality: 'Professionista' as const,
      contractYears: 1 as const,
      morale: 85,
    };
    useGameStore.setState({
      career: {
        ...career,
        phase: 'regular',
        teams: career.teams.map((t) =>
          t.id === userTeam.id
            ? {
                ...t,
                budget: 50_000_000,
                cash: 4_000_000,
                roster: [targetPlayer, ...t.roster.slice(1)],
              }
            : t
        ),
      },
    });

    const renewRes = useGameStore.getState().renewPlayerContract(
      targetPlayer.id,
      Math.max(250_000, Math.round(targetPlayer.salary * 1.6)),
      2,
      'Stella della squadra',
      0,
      false,
      {
        contractOption: 'player_option',
        promotionBonus: 25_000,
        titleBonus: 35_000,
      }
    );
    expect(renewRes.accepted).toBe(true);

    const updatedTarget = useGameStore
      .getState()
      .career!.teams.find((t) => t.id === userTeam.id)!
      .roster.find((p) => p.id === targetPlayer.id)!;
    expect(updatedTarget.contractOption).toBe('player_option');
    expect(updatedTarget.promotionBonus).toBe(25_000);
    expect(updatedTarget.titleBonus).toBe(35_000);
    expect(updatedTarget.extendedSeasonYear).toBe(career.seasonYear);

    // Verifica advanceCareerToNextSeason su Player Option opt-out (morale < 58) & Team Option rifiutata & titleBonus azzerato dopo pagamento
    const poUser = career.teams.find((t) => t.id === career.userTeamId)!;
    const poPlayerOptOut = {
      ...poUser.roster[0],
      id: 'p_opt_out',
      age: 26,
      contractYears: 2 as const,
      contractOption: 'player_option' as const,
      morale: 40, // < 58 => opt-out
    };
    const toPlayerDeclined = {
      ...poUser.roster[1],
      id: 'p_to_declined',
      age: 26,
      contractYears: 2 as const,
      contractOption: 'team_option' as const,
      morale: 85,
    };
    const titleBonusPlayer = {
      ...poUser.roster[2],
      id: 'p_title_bonus',
      age: 26,
      contractYears: 2 as const,
      titleBonus: 30_000,
    };
    const keepIds = new Set([
      'p_title_bonus',
      ...poUser.roster.slice(3).map((p) => p.id),
    ]);

    const seasonEndCareer: CareerSave = {
      ...career,
      phase: 'finished',
      championTeamId: poUser.id,
      userTeamId: poUser.id,
      teams: career.teams.map((t) =>
        t.id === poUser.id
          ? {
              ...t,
              cash: 2_000_000,
              roster: [
                poPlayerOptOut,
                toPlayerDeclined,
                titleBonusPlayer,
                ...t.roster.slice(3),
              ],
            }
          : t
      ),
    };

    const { nextCareer, releasedUserPlayers } = advanceCareerToNextSeason(
      seasonEndCareer,
      {
        userRetainPlayerIds: keepIds,
      }
    );
    const nextUser = nextCareer.teams.find((t) => t.id === poUser.id)!;
    expect(nextUser.roster.some((p) => p.id === 'p_opt_out')).toBe(false);
    expect(nextUser.roster.some((p) => p.id === 'p_to_declined')).toBe(false);
    const optOutLeftClub =
      nextCareer.freeAgents.some((p) => p.id === 'p_opt_out') ||
      nextCareer.teams.some(
        (t) => t.id !== poUser.id && t.roster.some((p) => p.id === 'p_opt_out')
      );
    const toDeclinedLeftClub =
      nextCareer.freeAgents.some((p) => p.id === 'p_to_declined') ||
      nextCareer.teams.some(
        (t) => t.id !== poUser.id && t.roster.some((p) => p.id === 'p_to_declined')
      );
    expect(optOutLeftClub).toBe(true);
    expect(toDeclinedLeftClub).toBe(true);
    expect(releasedUserPlayers.length).toBeGreaterThanOrEqual(2);
    expect(
      (nextCareer.messages ?? []).some((m) => m.id.startsWith('msg_clauses_'))
    ).toBe(true);
    // Il bonus titolo pagato al campione viene consumato dopo la vittoria
    const postTitlePlayer = nextUser.roster.find((p) => p.id === 'p_title_bonus');
    expect(postTitlePlayer?.titleBonus).toBeUndefined();
  });
});
