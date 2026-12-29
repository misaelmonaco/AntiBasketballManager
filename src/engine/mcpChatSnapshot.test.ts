import { describe, expect, it } from 'vitest';
import { executeMcpCommand } from '../services/mcpCommandDispatcher';
import { ChatTone, LeagueId, Player } from '../types';
import {
  career,
  describeCareer,
  fingerprint,
  skipToRound,
  start,
  store,
  useFrozenGame,
} from './behaviourTestKit';
import { getChatTopicsForChannel, resolveChatInteraction } from './interactionChatEngine';

/**
 * Rete di sicurezza per i comandi MCP e i colloqui: ogni comando, con ogni azione e i suoi errori,
 * e ogni argomento di colloquio devono dare sempre la stessa risposta. Va eseguito per intero.
 */

type Args = Record<string, unknown>;

const game = () => store.getState();
const userTeam = () => career().teams.find((t) => t.id === career().userTeamId)!;
const rival = () =>
  career().teams.find((t) => t.leagueId === userTeam().leagueId && t.id !== userTeam().id)!;

describe('Comandi MCP e colloqui danno le stesse risposte', () => {
  useFrozenGame();

  it('ogni comando MCP, con azioni valide ed errori', async () => {
    store.setState({ career: null });
    const log: string[] = [];
    const call = async (tool: string, args?: Args) => {
      const result = await executeMcpCommand(tool, args);
      const outcome = result.ok ? `ok ${fingerprint(result)}` : `ERRORE ${result.error}`;
      log.push(`${tool} ${JSON.stringify(args ?? {})} → ${outcome}`);
      return result;
    };
    const callAll = async (tool: string, list: Args[]) => {
      for (const args of list) await call(tool, args);
    };

    await call('get_roster');
    await start('ITA_LBA', 201, (t) => t.euroCup === 'EL');
    await call('comando_inesistente');

    const readEverything = async () => {
      await call('get_career_overview');
      await callAll('get_roster', [{}, { includeYouth: false }]);
      await callAll('get_standings', [{}, { leagueId: 'ITA_A2' }, { euroCup: 'EC' }]);
      await call('get_finances');
      await callAll('search_free_agents', [
        {},
        { position: 'C', minOverall: 60, maxAge: 30, maxSalary: 400000, onlyLocal: true, limit: 50 },
        { query: ' ro ', limit: 0 },
      ]);
      await callAll('search_players', [
        {},
        { leagueId: 'ITA_A2', position: 'PG', maxOverall: 72, maxAge: 25, onlyExpiring: true },
        { teamId: userTeam().id, includeYouth: true, onlyLocal: true, maxSalary: 90000 },
        { includeOwnTeam: true, maxBuyout: 60000, query: 'an', limit: 30 },
        { onlyTransferListed: true },
        { onlyLoanListed: true },
      ]);
      await callAll('get_inbox_messages', [{}, { onlyUnread: true, limit: 3 }]);
      await call('get_pending_offers');
      await callAll('get_schedule', [{}, { upcomingLimit: 25, recentLimit: 20 }]);
      await callAll('get_match_boxscore', [{}, { includeScoringPlays: true }]);
    };
    await readEverything();
    await callAll('get_player_details', [
      {},
      { playerId: 'nessuno' },
      { playerId: userTeam().roster[0].id },
      { playerId: rival().youthRoster![0].id },
      { playerId: career().freeAgents[3].id },
    ]);
    await callAll('advance_days', [{ days: 7 }, {}, { days: 99 }]);
    await readEverything();
    const played = career().schedule.find((g) => g.played)!;
    const unplayed = career().schedule.find((g) => !g.played)!;
    await callAll('get_match_boxscore', [
      { gameId: played.id, includeScoringPlays: true },
      { gameId: unplayed.id },
      { gameId: 'boh' },
    ]);

    await callAll('set_tactics', [
      { pace: 'Ritmo Alto', offensiveFocus: 'Tiro da 3', defense: 'Zona 2-3', autoBalanceMinutes: true },
      { defensiveIntensity: 'Aggressiva', pnrCoverage: 'Switch', reboundPolicy: 'Transizione' },
      {},
    ]);
    await callAll('set_active_view', [{ tab: 'roster' }, { tab: 'cantina' }]);
    const ids = userTeam().roster.map((p) => p.id);
    const reserve = userTeam().roster.find((p) => p.rosterSlot === 'reserve')?.id ?? ids[11];
    await callAll('manage_rotations', [
      {},
      { action: 'set_starter' },
      { action: 'set_starter', playerId: 'x', position: 'PG' },
      { action: 'set_starter', playerId: ids[6], position: userTeam().roster[6].primaryPosition },
      { action: 'set_minutes', playerId: ids[1] },
      { action: 'set_minutes', playerId: 'x', minutes: 3 },
      { action: 'set_minutes', playerId: ids[1], minutes: 77 },
      { action: 'toggle_matchday' },
      { action: 'toggle_matchday', playerId: reserve },
      { action: 'swap', playerId: ids[0] },
      { action: 'swap', playerId: ids[0], otherPlayerId: ids[7] },
      { action: 'auto_balance' },
      { action: 'auto_injuries' },
      { action: 'save_preset', slotIndex: 5 },
      { action: 'save_preset', slotIndex: 1, presetName: ' Piccolo ' },
      { action: 'load_preset', slotIndex: 1 },
      { action: 'delete_preset', slotIndex: 1 },
      { action: 'set_lba_format', lbaFormat: '4+4' },
      { action: 'set_lba_format', lbaFormat: '5+5' },
      { action: 'set_lba_format', lbaFormat: '6+6' },
      { action: 'boh' },
    ]);
    await call('set_tactics', { rotationPresetSlot: 0 });
    await callAll('manage_training', [
      {},
      { action: 'set_weekly_plan' },
      { action: 'set_weekly_plan', focus: 'Difesa', intensity: 'Alta' },
      { action: 'start_individual_program' },
      { action: 'start_individual_program', playerId: ids[2], individualFocus: 'Tiro da 3' },
      { action: 'start_individual_program', playerId: 'x', individualFocus: 'Tiro da 3' },
      { action: 'cancel_individual_program' },
      { action: 'cancel_individual_program', playerId: ids[2] },
      { action: 'boh' },
    ]);
    const candidate = career().staffMarket[0];
    await callAll('manage_staff', [
      {},
      { role: candidate.role },
      { action: 'hire' },
      { action: 'hire', staffId: 'x' },
      { action: 'hire', staffId: candidate.id },
      { action: 'fire' },
      { action: 'fire', role: candidate.role },
      { action: 'fire', role: candidate.role },
      { action: 'boh' },
    ]);
    const target = rival().roster[2].id;
    await callAll('manage_scouting', [
      {},
      { action: 'scout_player' },
      { action: 'scout_player', playerId: 'x' },
      { action: 'scout_player', playerId: target },
      { action: 'assign_competition' },
      { action: 'assign_competition', target: 'ITA_A2', focus: 'young' },
      { action: 'remove_competition' },
      { action: 'toggle_shortlist' },
      { action: 'toggle_shortlist', playerId: target },
      { action: 'boh' },
    ]);
    const assignment = career().competitionScouting?.[0];
    await call('manage_scouting', { action: 'remove_competition', assignmentId: assignment?.id });

    store.setState({
      career: {
        ...career(),
        messages: [
          {
            ...career().messages![0],
            id: 'msg_prova',
            read: false,
            resolvedChoiceId: undefined,
            choices: [{ id: 'si', label: 'Sì', effectHint: 'ok' }],
          },
          ...career().messages!,
        ],
      },
    });
    await callAll('handle_inbox_and_talks', [
      {},
      { action: 'mark_read' },
      { action: 'mark_read', messageId: 'msg_prova' },
      { action: 'resolve_choice', messageId: 'msg_prova' },
      { action: 'resolve_choice', messageId: 'x', choiceId: 'si' },
      { action: 'resolve_choice', messageId: 'msg_prova', choiceId: 'si' },
      { action: 'resolve_choice', messageId: 'msg_prova', choiceId: 'si' },
      { action: 'delete_message' },
      { action: 'delete_message', messageId: 'msg_prova' },
      { action: 'mark_all_read' },
      { action: 'list_talk_topics' },
      { action: 'list_talk_topics', channel: 'board' },
      { action: 'list_talk_topics', channel: 'radio' },
      { action: 'talk', channel: 'board' },
      { action: 'talk', channel: 'board', topicId: 'request_budget' },
      { action: 'talk', channel: 'board', topicId: 'request_budget' },
      { action: 'talk', channel: 'player', playerId: ids[0], topicId: 'praise_form', tone: 'encouraging' },
      { action: 'talk', channel: 'media', topicId: 'rally_fans' },
    ]);
    await callAll('manage_finances', [
      {},
      { adjustBudgetDelta: 20000, signLocalSponsorIndex: 0 },
      { signLocalSponsorIndex: 99 },
      { upgradeFacility: 'training' },
      { upgradeFacility: 'arena' },
      { requestBoardExtraBudget: true },
      { requestBoardExtraBudget: true },
    ]);

    // Mercato
    store.setState({
      career: {
        ...career(),
        teams: career().teams.map((t) =>
          t.id === career().userTeamId ? { ...t, budget: 20_000_000, cash: 9_000_000 } : t
        ),
      },
    });
    const agent = career().freeAgents[0];
    const seller = career().teams.find((t) => t.leagueId === 'ITA_B')!;
    const terms = { offeredSalary: 900000, contractYears: 2, promisedRole: 'Titolare fisso' };
    await callAll('negotiate_free_agent', [
      {},
      { playerId: 'x', ...terms },
      { playerId: agent.id, ...terms, offeredSalary: 1000 },
      { playerId: agent.id, ...terms, signingBonus: 9000, sixMonthExitClause: true },
    ]);
    await callAll('renew_player_contract', [
      {},
      { playerId: 'x', ...terms },
      { playerId: ids[3], ...terms, contractYears: 3 },
    ]);
    await callAll('buyout_rival_player', [
      {},
      { fromTeamId: seller.id, playerId: 'x', ...terms },
      { fromTeamId: seller.id, playerId: seller.roster[1].id, ...terms, contractYears: 7 },
    ]);
    const swap = [...rival().roster].sort((a, b) => a.overall - b.overall)[0];
    const best = [...userTeam().roster].sort((a, b) => b.overall - a.overall)[0];
    await callAll('propose_trade', [
      {},
      { rivalTeamId: rival().id, offeredPlayerId: 'x', requestedPlayerId: swap.id },
      { rivalTeamId: rival().id, offeredPlayerId: best.id, requestedPlayerId: swap.id, cashAdjustment: 0 },
    ]);
    const loanable = [...seller.roster].sort((a, b) => a.overall - b.overall)[0];
    await callAll('manage_loans', [
      {},
      { action: 'request_loan' },
      { action: 'request_loan', fromTeamId: seller.id, playerId: 'x' },
      { action: 'request_loan', fromTeamId: seller.id, playerId: loanable.id, buyoutOption: 5000 },
      { action: 'exercise_buyout' },
      { action: 'exercise_buyout', playerId: ids[2] },
      { action: 'list_loans' },
      { action: 'exercise_buyout', playerId: loanable.id },
      { action: 'boh' },
    ]);
    const youth = userTeam().youthRoster![0].id;
    await callAll('manage_roster_and_youth', [
      {},
      { action: 'promote_youth', playerId: 'x' },
      { action: 'promote_youth', playerId: youth },
      { action: 'demote_to_youth', playerId: 'x' },
      { action: 'demote_to_youth', playerId: youth },
      { action: 'call_up_youth_ita' },
      { action: 'toggle_transfer_list' },
      { action: 'toggle_transfer_list', playerId: ids[1] },
      { action: 'toggle_loan_list', playerId: 'x' },
      { action: 'toggle_loan_list', playerId: ids[8] },
      { action: 'exercise_exit_clause' },
      { action: 'exercise_exit_clause', playerId: ids[2] },
      { action: 'exercise_exit_clause', playerId: agent.id },
      { action: 'cut_player' },
      { action: 'cut_player', playerId: ids[9] },
      { action: 'boh' },
    ]);
    const offers = career().incomingOffers;
    expect(offers.length).toBeGreaterThan(0);
    await callAll('respond_incoming_offer', [
      {},
      { offerId: offers[0].id, action: 'counter' },
      { offerId: 'x', action: 'counter', counterAmount: 5 },
      ...offers.map((o) => ({
        offerId: o.id,
        action: 'counter',
        counterAmount: Math.round(o.buyoutAmount * 1.2) || 1000,
      })),
      { offerId: offers[0].id, action: 'reject' },
      ...offers.slice(1).map((o) => ({ offerId: o.id, action: 'accept' })),
    ]);

    // Partita live
    game().autoFixUserRoster();
    await callAll('control_live_match', [
      { autoSub: false },
      { action: 'step_possession' },
      { action: 'start_friendly' },
      { action: 'start_friendly', friendlyId: 'x' },
      { action: 'start' },
      { action: 'start' },
      { action: 'step_possession' },
    ]);
    const live = game().liveMatch!;
    const side = live.home.teamId === userTeam().id ? live.home : live.away;
    const [onCourt, benched] = [true, false].map((on) =>
      side.players.find((p) => p.onCourt === on)!.playerId
    );
    await callAll('control_live_match', [
      {},
      { action: 'complete_and_advance' },
      { action: 'timeout', tactics: { pace: 'Ritmo Lento', goToPlayerId: onCourt } },
      { action: 'timeout' },
      { action: 'substitute' },
      { action: 'substitute', outPlayerId: onCourt, inPlayerId: benched },
      { action: 'boh' },
      { action: 'simulate_quarter' },
    ]);
    await call('get_match_boxscore', { includeScoringPlays: true });
    await call('get_match_boxscore', { gameId: live.gameId });
    await callAll('control_live_match', [
      { action: 'simulate_to_end', autoSub: true },
      { action: 'step_possession' },
      { action: 'complete_and_advance' },
    ]);
    await readEverything();

    // Playoff
    skipToRound(undefined, true);
    for (let i = 0; i < 3; i++) await call('advance_days', { days: 7 });
    await readEverything();

    // Estate: amichevoli, trattative e avvio della stagione
    store.setState({
      career: { ...career(), phase: 'offseason', currentDate: '2026-08-20', friendlies: [] },
    });
    await callAll('manage_club_and_save', [
      {},
      { action: 'update_tickets' },
      { action: 'update_tickets', ticketPrice: 24, pricingStrategy: 'popolare' },
      { action: 'update_tickets', ticketPrice: 24 },
      { action: 'update_identity' },
      { action: 'update_identity', name: 'Nuovo Nome', shortName: 'NUO', city: 'Como', arena: 'PalaX' },
      { action: 'update_identity', primaryColor: '#112233', secondaryColor: '#445566' },
      { action: 'schedule_friendly' },
      { action: 'schedule_friendly', opponentTeamId: rival().id, date: '2026-08-25' },
      { action: 'schedule_friendly', opponentTeamId: rival().id, date: '2026-08-29', isHome: false },
      { action: 'schedule_friendly', opponentTeamId: 'x', date: '2026-08-29' },
      { action: 'cancel_friendly' },
    ]);
    const [first, second] = career().friendlies!;
    await call('control_live_match', { action: 'start_friendly', friendlyId: first.id });
    await call('control_live_match', { action: 'simulate_to_end' });
    await call('get_match_boxscore');
    await call('control_live_match', { action: 'complete_and_advance' });
    await call('get_schedule');
    await call('get_match_boxscore', { gameId: first.id });
    await call('manage_club_and_save', { action: 'cancel_friendly', friendlyId: second?.id ?? 'x' });
    const wanted = career().freeAgents[8];
    await call('negotiate_free_agent', { playerId: wanted.id, ...terms });
    await call('get_pending_offers');
    await callAll('withdraw_free_agent_offer', [{}, { playerId: wanted.id }]);
    await call('manage_club_and_save', { action: 'start_season' });
    await call('manage_club_and_save', { action: 'save_career' });
    await call('manage_club_and_save', { action: 'boh' });
    store.setState({ career: { ...career(), userTeamId: '' } });
    await call('get_roster');

    // Id e nomi generati dipendono dal seme: il registro resta leggibile e confrontabile
    expect(log).toMatchSnapshot('risposte');
    expect(describeCareer(career())).toMatchSnapshot('carriera');
  }, 90000);

  it('ogni argomento di colloquio, con ogni tono e situazione', async () => {
    await start('ITA_LBA', 202);
    const base = career();
    const club = userTeam();
    const tones: ChatTone[] = ['encouraging', 'demanding', 'diplomatic'];
    const summary: Record<string, string> = {};

    const profiles: Partial<Player>[] = [
      { personality: 'Egocentrico', morale: 40, age: 24 },
      { personality: 'Leader', morale: 80, age: 31 },
      { personality: 'Professionista', morale: 50, age: 27, promisedRole: 'Titolare fisso' },
      { personality: 'Mercenario', morale: 70, age: 22, rosterSlot: 'bench', targetMinutes: 5 },
      { personality: 'Fedele alla maglia', morale: 60, age: 26 },
      {
        personality: 'Giovane ambizioso', morale: 54, age: 20, rosterSlot: 'reserve',
        targetMinutes: 8, promisedRole: 'Stella della squadra',
      },
    ];
    const badGame = { points: 1, pir: -2 } as Player['gameLog'][number];
    const coaches = [9, 12, 16].map((lockerRoom, i) => ({
      ...base.managerProfile!,
      reputation: [50, 66, 75][i],
      attributes: { ...base.managerProfile!.attributes, lockerRoom },
    }));
    const leagues: LeagueId[] = ['ITA_LBA', 'ITA_A2', 'ITA_B', 'ESP_ACB', 'FRA_PROB', 'ITA_B2_A'];
    const goals = ['Vincere lo Scudetto', 'Semifinale Playoff', 'Salvezza tranquilla', undefined];

    for (const channel of ['player', 'board', 'media'] as const) {
      const topics = [...getChatTopicsForChannel(channel).map((t) => t.id), 'sconosciuto'];
      for (const topicId of topics) {
        const outcomes: unknown[] = [];
        for (const tone of tones) {
          for (const managerProfile of [...coaches, undefined]) {
            const common = { channel, topicId, tone, currentDate: '2026-11-02' };
            if (channel === 'player') {
              for (const profile of profiles) {
                for (const gameLog of [[], [badGame]]) {
                  outcomes.push(
                    resolveChatInteraction({
                      ...common,
                      career: { ...base, managerProfile },
                      userTeam: club,
                      player: { ...club.roster[0], ...profile, gameLog },
                    })
                  );
                }
              }
              continue;
            }
            for (const leagueId of leagues) {
              for (const [i, goal] of goals.entries()) {
                outcomes.push(
                  resolveChatInteraction({
                    ...common,
                    career: {
                      ...base,
                      managerProfile,
                      boardConfidence: [80, 40, undefined, 60][i],
                      boardObjective: goal as typeof base.boardObjective,
                    },
                    userTeam: {
                      ...club,
                      leagueId,
                      roster: i % 2 ? club.roster : club.roster.map((p) => ({ ...p, age: 21 })),
                    },
                    userRank: [2, 6, 12, undefined][i],
                  })
                );
              }
            }
          }
        }
        // Campi in ordine alfabetico: conta il contenuto, non come è scritto l'oggetto
        summary[`${channel}/${topicId}`] = fingerprint(
          outcomes.map((o) => Object.entries(o as object).sort(([a], [b]) => (a < b ? -1 : 1)))
        );
      }
    }
    expect(summary).toMatchSnapshot();
  }, 60000);
});
