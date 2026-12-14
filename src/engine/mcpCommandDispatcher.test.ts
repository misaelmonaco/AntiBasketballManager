import { describe, expect, it } from 'vitest';
import { executeMcpCommand } from '../services/mcpCommandDispatcher';
import { useGameStore } from '../store/gameStore';

describe('MCP Command Dispatcher', () => {
  it('espone lettura stato carriera, roster, classifiche, finanze e azioni live', async () => {
    await useGameStore
      .getState()
      .startNewCareer('ita_lba_milano', 'Coach MCP', 'MCP Test Slot');

    // 1. Overview
    const overview = await executeMcpCommand('get_career_overview');
    expect(overview.ok).toBe(true);
    const ovData = overview.data as {
      club: { name: string; leagueId: string; cash: number; wageBudget: number };
    };
    expect(ovData.club.leagueId).toBe('ITA_LBA');
    expect(ovData.club.cash).toBeGreaterThan(0);
    expect(ovData.club.wageBudget).toBeGreaterThan(0);

    // 2. Roster
    const roster = await executeMcpCommand('get_roster', { includeYouth: true });
    expect(roster.ok).toBe(true);
    const rData = roster.data as {
      firstTeam: { id: string }[];
      youthRoster: { id: string }[];
      compliance: { valid: boolean };
    };
    expect(rData.firstTeam.length).toBeGreaterThanOrEqual(10);
    expect(rData.compliance.valid).toBe(true);

    // 3. Standings (lega nazionale + EuroLega)
    const stLba = await executeMcpCommand('get_standings', { leagueId: 'ITA_LBA' });
    expect(stLba.ok).toBe(true);
    const stEl = await executeMcpCommand('get_standings', { euroCup: 'EL' });
    expect(stEl.ok).toBe(true);
    expect((stEl.data as { standings: unknown[] }).standings.length).toBe(20);

    // 4. Search Free Agents
    const faSearch = await executeMcpCommand('search_free_agents', {
      onlyLocal: true,
      limit: 5,
    });
    expect(faSearch.ok).toBe(true);
    const faPlayers = (faSearch.data as { players: { id: string }[] }).players;
    expect(faPlayers.length).toBeGreaterThan(0);
    expect(faPlayers.length).toBeLessThanOrEqual(5);

    // 5. Finances & manage_finances
    const finBefore = await executeMcpCommand('get_finances');
    expect(finBefore.ok).toBe(true);
    const finMgmt = await executeMcpCommand('manage_finances', {
      signLocalSponsorIndex: 0,
      adjustBudgetDelta: 5000,
    });
    expect(finMgmt.ok).toBe(true);

    // 6. Set Tactics + Auto Balance
    const tac = await executeMcpCommand('set_tactics', {
      pace: 'Ritmo Alto',
      defense: 'Zona 2-3',
      autoBalanceMinutes: true,
    });
    expect(tac.ok).toBe(true);
    expect(useGameStore.getState().getUserTeam()?.tactics.pace).toBe('Ritmo Alto');
    expect(useGameStore.getState().getUserTeam()?.tactics.defense).toBe('Zona 2-3');

    // 7. Set Active View (inclusi tab estesi come stats_center)
    const view = await executeMcpCommand('set_active_view', { tab: 'stats_center' });
    expect(view.ok).toBe(true);
    expect(useGameStore.getState().activeTab).toBe('stats_center');

    // 8. Rotazioni & Preset + Formato LBA
    const rotGet = await executeMcpCommand('manage_rotations', { action: 'get' });
    expect(rotGet.ok).toBe(true);
    const firstPlayerId = rData.firstTeam[0].id;
    const rotSave = await executeMcpCommand('manage_rotations', {
      action: 'save_preset',
      slotIndex: 0,
      presetName: 'Quintetto MCP',
    });
    expect(rotSave.ok).toBe(true);
    const rotMin = await executeMcpCommand('manage_rotations', {
      action: 'set_minutes',
      playerId: firstPlayerId,
      minutes: 28,
    });
    expect(rotMin.ok).toBe(true);
    const rotLoad = await executeMcpCommand('manage_rotations', {
      action: 'load_preset',
      slotIndex: 0,
    });
    expect(rotLoad.ok).toBe(true);
    const rotFormat = await executeMcpCommand('manage_rotations', {
      action: 'set_lba_format',
      lbaFormat: '5+5',
    });
    expect(rotFormat.ok).toBe(true);
    await executeMcpCommand('manage_rotations', {
      action: 'set_lba_format',
      lbaFormat: '6+6',
    });

    // 9. Roster & Youth (lista trasferimenti / prestiti + promozione U19 se presente)
    const tlToggle = await executeMcpCommand('manage_roster_and_youth', {
      action: 'toggle_transfer_list',
      playerId: firstPlayerId,
    });
    expect(tlToggle.ok).toBe(true);
    const llToggle = await executeMcpCommand('manage_roster_and_youth', {
      action: 'toggle_loan_list',
      playerId: firstPlayerId,
    });
    expect(llToggle.ok).toBe(true);
    if (rData.youthRoster.length > 0) {
      const promo = await executeMcpCommand('manage_roster_and_youth', {
        action: 'promote_youth',
        playerId: rData.youthRoster[0].id,
      });
      expect(promo.ok).toBe(true);
    }

    // 10. Ricerca giocatori globali, dossier & prestiti
    const searchAll = await executeMcpCommand('search_players', {
      minOverall: 65,
      limit: 5,
    });
    expect(searchAll.ok).toBe(true);
    const foundPlayers = (searchAll.data as { players: { id: string }[] }).players;
    expect(foundPlayers.length).toBeGreaterThan(0);

    const details = await executeMcpCommand('get_player_details', {
      playerId: foundPlayers[0].id,
    });
    expect(details.ok).toBe(true);
    expect((details.data as { attributes: unknown }).attributes).toBeDefined();

    const loans = await executeMcpCommand('manage_loans', { action: 'list_loans' });
    expect(loans.ok).toBe(true);

    // 11. Allenamento, Staff & Scouting
    const trainPlan = await executeMcpCommand('manage_training', {
      action: 'set_weekly_plan',
      focus: 'Difesa di Squadra',
      intensity: 'Intensa',
    });
    expect(trainPlan.ok).toBe(true);
    const trainStart = await executeMcpCommand('manage_training', {
      action: 'start_individual_program',
      playerId: firstPlayerId,
      individualFocus: 'Tiro da 3',
      intensity: 'Moderata',
      duration: '1_week',
    });
    expect(trainStart.ok).toBe(true);
    const trainCancel = await executeMcpCommand('manage_training', {
      action: 'cancel_individual_program',
      playerId: firstPlayerId,
    });
    expect(trainCancel.ok).toBe(true);

    const staffGet = await executeMcpCommand('manage_staff', { action: 'get' });
    expect(staffGet.ok).toBe(true);
    const staffMarket = (staffGet.data as { market: { id: string }[] }).market;
    if (staffMarket.length > 0) {
      const hire = await executeMcpCommand('manage_staff', {
        action: 'hire',
        staffId: staffMarket[0].id,
      });
      expect(hire.ok).toBe(true);
    }

    const scoutRes = await executeMcpCommand('manage_scouting', {
      action: 'scout_player',
      playerId: foundPlayers[0].id,
    });
    expect(scoutRes.ok).toBe(true);
    const shortlistRes = await executeMcpCommand('manage_scouting', {
      action: 'toggle_shortlist',
      playerId: foundPlayers[0].id,
    });
    expect(shortlistRes.ok).toBe(true);
    expect((shortlistRes.data as { shortlist: unknown[] }).shortlist.length).toBe(1);

    // 12. Inbox & Colloqui + Club & Biglietti
    const topics = await executeMcpCommand('handle_inbox_and_talks', {
      action: 'list_talk_topics',
      channel: 'media',
    });
    expect(topics.ok).toBe(true);
    const firstTopic = (topics.data as { topics: { id: string }[] }).topics[0].id;
    const talkRes = await executeMcpCommand('handle_inbox_and_talks', {
      action: 'talk',
      channel: 'media',
      topicId: firstTopic,
      tone: 'diplomatic',
    });
    expect(talkRes.ok).toBe(true);
    const readAll = await executeMcpCommand('handle_inbox_and_talks', {
      action: 'mark_all_read',
    });
    expect(readAll.ok).toBe(true);

    const tickets = await executeMcpCommand('manage_club_and_save', {
      action: 'update_tickets',
      ticketPrice: 24,
      pricingStrategy: 'equilibrata',
    });
    expect(tickets.ok).toBe(true);
    const identity = await executeMcpCommand('manage_club_and_save', {
      action: 'update_identity',
      arena: 'PalaMCP Arena',
    });
    expect(identity.ok).toBe(true);
    expect(useGameStore.getState().getUserTeam()?.arena).toBe('PalaMCP Arena');

    // 13. Calendario, Partita Live & Avanzamento Giorni
    const sched = await executeMcpCommand('get_schedule');
    expect(sched.ok).toBe(true);

    if (useGameStore.getState().career?.phase === 'offseason') {
      const startReg = await executeMcpCommand('manage_club_and_save', {
        action: 'start_season',
      });
      expect(startReg.ok).toBe(true);
    }

    const liveStart = await executeMcpCommand('control_live_match', {
      action: 'start',
      autoSub: true,
    });
    expect(liveStart.ok).toBe(true);
    const liveTimeout = await executeMcpCommand('control_live_match', {
      action: 'timeout',
      tactics: { pace: 'Ritmo Alto', defense: 'Pressing' },
    });
    expect(liveTimeout.ok).toBe(true);
    const liveBox = await executeMcpCommand('get_match_boxscore');
    expect(liveBox.ok).toBe(true);
    expect((liveBox.data as { isLive: boolean }).isLive).toBe(true);
    const liveEnd = await executeMcpCommand('control_live_match', {
      action: 'simulate_to_end',
    });
    expect(liveEnd.ok).toBe(true);
    expect((liveEnd.data as { match: { finished: boolean } }).match.finished).toBe(true);
    const liveComplete = await executeMcpCommand('control_live_match', {
      action: 'complete_and_advance',
    });
    expect(liveComplete.ok).toBe(true);
    const completeData = liveComplete.data as {
      gameId: string;
      boxScore: { homePlayers: unknown[]; awayPlayers: unknown[] };
    };
    expect(completeData.boxScore.homePlayers.length).toBeGreaterThan(0);
    expect(completeData.boxScore.awayPlayers.length).toBeGreaterThan(0);

    // 14. Tabellino post-partita (automatico + per gameId)
    const latestBox = await executeMcpCommand('get_match_boxscore', {
      includeScoringPlays: true,
    });
    expect(latestBox.ok).toBe(true);
    const latestData = latestBox.data as {
      gameId: string;
      boxScoreAvailable: boolean;
      homePlayers: Array<{ pts: number; fg: string; tp: string; ft: string; pir: number }>;
      awayPlayers: unknown[];
    };
    expect(latestData.boxScoreAvailable).toBe(true);
    expect(latestData.homePlayers.length).toBeGreaterThan(0);
    expect(latestData.awayPlayers.length).toBeGreaterThan(0);
    expect(latestData.homePlayers[0]).toHaveProperty('fg');
    expect(latestData.homePlayers[0]).toHaveProperty('tp');
    expect(latestData.homePlayers[0]).toHaveProperty('ft');
    expect(latestData.homePlayers[0]).toHaveProperty('pir');

    const byIdBox = await executeMcpCommand('get_match_boxscore', {
      gameId: completeData.gameId,
    });
    expect(byIdBox.ok).toBe(true);
    expect((byIdBox.data as { gameId: string }).gameId).toBe(completeData.gameId);

    const adv = await executeMcpCommand('advance_days', { days: 1 });
    expect(adv.ok).toBe(true);
    expect((adv.data as { steps: unknown[] }).steps.length).toBe(1);
  });
});
