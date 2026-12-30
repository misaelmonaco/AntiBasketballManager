#!/usr/bin/env node
import http from 'node:http';
import readline from 'node:readline';
import crypto from 'node:crypto';

const PORT = Number(process.env.BASKET_MCP_PORT || 47821);
const HOST = '127.0.0.1';
const POLL_TIMEOUT_MS = 20_000;
const COMMAND_TIMEOUT_MS = 25_000;
const APP_CONNECTED_WINDOW_MS = 30_000;

const TOOLS = [
  {
    name: 'get_career_overview',
    description:
      'Restituisce lo stato attuale della carriera: data, fase, giornata, club gestito, posizione in classifica, cassa liquida, budget ingaggi, cap libero, fiducia dirigenza, obiettivo, messaggi non letti e trattative pendenti.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'get_roster',
    description:
      'Restituisce i giocatori della Prima Squadra e delle Giovanili U19 con ID, ruolo, età, OVR, POT, formazione locale, stipendio, anni contratto, slot rotazione, target minuti, infortuni, morale, medie stagionali e stato conformità regolamentare.',
    inputSchema: {
      type: 'object',
      properties: {
        includeYouth: {
          type: 'boolean',
          description: 'Se true (default), include anche il settore giovanile U19.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_standings',
    description:
      'Restituisce la classifica attuale di un campionato nazionale (default lega utente) oppure delle Coppe Europee (EuroLega EL o EuroCup EC).',
    inputSchema: {
      type: 'object',
      properties: {
        leagueId: {
          type: 'string',
          description:
            'ID lega nazionale (es. ITA_LBA, ITA_A2, ITA_B, ITA_B2, ITA_B_INT, ESP_ACB, GRE_GBL, FRA_LNB, TUR_BSL, GER_BBL, GER_PROA, ADR_ABA, ISR_WL).',
        },
        euroCup: {
          type: 'string',
          enum: ['EL', 'EC'],
          description: 'Se impostato a EL o EC restituisce la classifica di EuroLega o EuroCup.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_finances',
    description:
      'Restituisce il quadro economico completo del club: cassa liquida, budget ingaggi, monte stipendi giocatori e staff, cap hold FA, sponsor principale, partner locali attivi + proposte disponibili e livelli strutture.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'search_free_agents',
    description:
      'Cerca tra i Free Agent disponibili applicando filtri compatti (ruolo, OVR minimo, età massima, stipendio massimo, formazione locale, testo nome) e restituisce risultati ordinati per OVR.',
    inputSchema: {
      type: 'object',
      properties: {
        position: {
          type: 'string',
          enum: ['PG', 'SG', 'SF', 'PF', 'C'],
        },
        minOverall: { type: 'number' },
        maxAge: { type: 'number' },
        maxSalary: { type: 'number' },
        onlyLocal: {
          type: 'boolean',
          description: 'Se true, filtra solo giocatori formati/locali per la lega del club.',
        },
        query: {
          type: 'string',
          description: 'Filtro testuale su nome o cognome.',
        },
        limit: {
          type: 'number',
          description: 'Numero massimo di risultati (default 15, max 30).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_inbox_messages',
    description:
      'Legge i messaggi recenti in Inbox (dirigenza, staff, mercato, dilemmi).',
    inputSchema: {
      type: 'object',
      properties: {
        onlyUnread: { type: 'boolean' },
        limit: {
          type: 'number',
          description: 'Numero massimo di messaggi (default 15, max 30).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_pending_offers',
    description:
      'Restituisce le offerte di buyout/prestito ricevute per i propri giocatori e le trattative Free Agency estive pendenti con interesse % e offerte rivali.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'advance_days',
    description:
      'Avanza il calendario di 1..7 giorni chiamando advanceOneDay(false). Si ferma automaticamente se scatta un alert regolamentare/infortunio/offerta o una partita da gestire.',
    inputSchema: {
      type: 'object',
      properties: {
        days: {
          type: 'number',
          description: 'Giorni da avanzare (1..7, default 1).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'set_tactics',
    description:
      'Aggiorna le tattiche della squadra e/o carica uno dei 3 slot preset rotazioni o ribilancia i minuti.',
    inputSchema: {
      type: 'object',
      properties: {
        pace: {
          type: 'string',
          enum: ['Controllo', 'Lento', 'Bilanciato', 'Ritmo Alto', 'Run & Gun'],
        },
        offensiveFocus: {
          type: 'string',
          enum: ['Tiro da 3', 'Gioco interno', 'Pick & Roll', 'Motion', 'Isolamento', 'Transizione'],
        },
        defense: {
          type: 'string',
          enum: ['Uomo', 'Cambio Sistematico', 'Zona 2-3', 'Zona 3-2', 'Zona 1-3-1', 'Box-and-One', 'Pressing'],
        },
        defensiveIntensity: {
          type: 'string',
          enum: ['Conservativa', 'Standard', 'Fisica'],
        },
        pnrCoverage: {
          type: 'string',
          enum: ['Drop', 'Hedge & Recover', 'Switch', 'Trap'],
        },
        reboundPolicy: {
          type: 'string',
          enum: ['Aggredisci Rimbalzo', 'Equilibrato', 'Rientro Difensivo'],
        },
        rotationPresetSlot: {
          type: 'number',
          enum: [0, 1, 2],
          description: 'Carica lo slot preset rotazioni salvato (0, 1 o 2).',
        },
        autoBalanceMinutes: {
          type: 'boolean',
          description: 'Se true, esegue autoBalanceMinutes sul roster attuale.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'negotiate_free_agent',
    description:
      'Presenta un offerta (o rilancio in offseason) per un Free Agent specifico.',
    inputSchema: {
      type: 'object',
      required: ['playerId', 'offeredSalary', 'contractYears', 'promisedRole'],
      properties: {
        playerId: { type: 'string' },
        offeredSalary: { type: 'number' },
        contractYears: { type: 'number', enum: [1, 2, 3] },
        promisedRole: {
          type: 'string',
          enum: [
            'Stella della squadra',
            'Titolare fisso',
            'Sesto uomo',
            'Giocatore di rotazione',
          ],
        },
        signingBonus: { type: 'number' },
        sixMonthExitClause: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'withdraw_free_agent_offer',
    description:
      'Ritira una trattativa Free Agency pendente in offseason liberando il Cap Hold.',
    inputSchema: {
      type: 'object',
      required: ['playerId'],
      properties: {
        playerId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'respond_incoming_offer',
    description:
      'Accetta, rifiuta o controbatte un offerta di buyout/prestito ricevuta per un giocatore del roster.',
    inputSchema: {
      type: 'object',
      required: ['offerId', 'action'],
      properties: {
        offerId: { type: 'string' },
        action: { type: 'string', enum: ['accept', 'reject', 'counter'] },
        counterAmount: {
          type: 'number',
          description: 'Importo richiesto in caso di action = counter.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'manage_finances',
    description:
      'Esegue operazioni economiche sul club: sposta fondi tra Cassa e Budget Ingaggi, firma un partner locale disponibile, potenzia una struttura o chiede un extra-budget alla proprietà.',
    inputSchema: {
      type: 'object',
      properties: {
        adjustBudgetDelta: {
          type: 'number',
          description: 'Importo in € da spostare dalla Cassa al Budget Ingaggi (negativo = verso Cassa).',
        },
        signLocalSponsorIndex: {
          type: 'number',
          description: 'Indice (0..2) della proposta partner locale da firmare tra quelle disponibili.',
        },
        upgradeFacility: {
          type: 'string',
          enum: ['arenaLevel', 'trainingLevel', 'youthLevel', 'medicalLevel', 'hospitalityLevel'],
        },
        requestBoardExtraBudget: {
          type: 'boolean',
          description: 'Se true, presenta la richiesta annuale di extra-budget alla proprietà.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'set_active_view',
    description:
      'Cambia la schermata visibile nella dashboard dell app in tempo reale.',
    inputSchema: {
      type: 'object',
      required: ['tab'],
      properties: {
        tab: {
          type: 'string',
          enum: [
            'office',
            'messages',
            'roster',
            'rotations',
            'tactics',
            'training',
            'staff',
            'market',
            'free_agents',
            'transfers',
            'search',
            'opponents',
            'calendar',
            'standings',
            'stats_center',
            'playoffs_hub',
            'euro_cups',
            'awards',
            'finances',
            'facilities',
          ],
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'manage_rotations',
    description:
      'Gestisce quintetto titolare, minuti target, convocati a referto (6+6/5+5), scambi di ruolo, ribilanciamento automatico/infortuni e salvataggio/caricamento dei 3 slot preset di rotazione.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'get',
            'set_starter',
            'set_minutes',
            'toggle_matchday',
            'swap',
            'auto_balance',
            'auto_injuries',
            'save_preset',
            'load_preset',
            'delete_preset',
            'set_lba_format',
          ],
          description: 'Operazione da eseguire (default get).',
        },
        playerId: { type: 'string' },
        otherPlayerId: {
          type: 'string',
          description: 'Secondo giocatore per action = swap.',
        },
        position: {
          type: 'string',
          enum: ['PG', 'SG', 'SF', 'PF', 'C'],
          description: 'Slot quintetto per action = set_starter.',
        },
        minutes: {
          type: 'number',
          description: 'Minuti target 0..40 per action = set_minutes.',
        },
        slotIndex: {
          type: 'number',
          enum: [0, 1, 2],
          description: 'Indice slot preset (0, 1 o 2).',
        },
        presetName: {
          type: 'string',
          description: 'Nome personalizzato per action = save_preset.',
        },
        lbaFormat: {
          type: 'string',
          enum: ['6+6', '5+5'],
          description: 'Formato referto LBA per action = set_lba_format.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'manage_roster_and_youth',
    description:
      'Promuove/retrocede giocatori tra Prima Squadra e Giovanili U19, convoca un U19 italiano, taglia giocatori, inserisce/rimuove da lista trasferimenti o prestiti ed esercita clausole di uscita semestrali.',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: {
          type: 'string',
          enum: [
            'promote_youth',
            'demote_to_youth',
            'call_up_youth_ita',
            'cut_player',
            'toggle_transfer_list',
            'toggle_loan_list',
            'exercise_exit_clause',
          ],
        },
        playerId: {
          type: 'string',
          description: 'Richiesto per tutte le azioni tranne call_up_youth_ita.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'search_players',
    description:
      'Cerca giocatori sotto contratto in tutte le squadre del mondo (LBA, A2, Serie B, campionati esteri, EuroLega/EuroCup) con filtri per lega, club, ruolo, OVR, età, stipendio, buyout, scadenza contratto e liste mercato/prestiti.',
    inputSchema: {
      type: 'object',
      properties: {
        leagueId: { type: 'string' },
        teamId: { type: 'string' },
        includeOwnTeam: { type: 'boolean' },
        includeYouth: { type: 'boolean' },
        position: { type: 'string', enum: ['PG', 'SG', 'SF', 'PF', 'C'] },
        minOverall: { type: 'number' },
        maxOverall: { type: 'number' },
        maxAge: { type: 'number' },
        maxSalary: { type: 'number' },
        maxBuyout: { type: 'number' },
        onlyLocal: { type: 'boolean' },
        onlyExpiring: { type: 'boolean' },
        onlyTransferListed: { type: 'boolean' },
        onlyLoanListed: { type: 'boolean' },
        query: { type: 'string' },
        limit: { type: 'number' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_player_details',
    description:
      'Restituisce il dossier completo di un qualsiasi giocatore (roster tuo, rivale, U19 o Free Agent): dati anagrafici, contratto, clausola buyout, personalità, 14 attributi tecnici/fisici, statistiche stagionali e ultime 5 partite.',
    inputSchema: {
      type: 'object',
      required: ['playerId'],
      properties: {
        playerId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'renew_player_contract',
    description:
      'Negozia il rinnovo contrattuale di un giocatore attualmente nel tuo roster.',
    inputSchema: {
      type: 'object',
      required: ['playerId', 'offeredSalary', 'contractYears', 'promisedRole'],
      properties: {
        playerId: { type: 'string' },
        offeredSalary: { type: 'number' },
        contractYears: { type: 'number', enum: [1, 2, 3] },
        promisedRole: {
          type: 'string',
          enum: [
            'Stella della squadra',
            'Titolare fisso',
            'Sesto uomo',
            'Giocatore di rotazione',
          ],
        },
        signingBonus: { type: 'number' },
        sixMonthExitClause: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'buyout_rival_player',
    description:
      'Paga la clausola buyout di un giocatore sotto contratto in un altro club (inclusi giocatori nelle giovanili U19) presentando l offerta contrattuale al giocatore.',
    inputSchema: {
      type: 'object',
      required: [
        'fromTeamId',
        'playerId',
        'offeredSalary',
        'contractYears',
        'promisedRole',
      ],
      properties: {
        fromTeamId: { type: 'string' },
        playerId: { type: 'string' },
        offeredSalary: { type: 'number' },
        contractYears: { type: 'number', enum: [1, 2, 3] },
        promisedRole: {
          type: 'string',
          enum: [
            'Stella della squadra',
            'Titolare fisso',
            'Sesto uomo',
            'Giocatore di rotazione',
          ],
        },
        signingBonus: { type: 'number' },
        sixMonthExitClause: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'propose_trade',
    description:
      'Propone uno scambio giocatore-per-giocatore (più eventuale conguaglio in Euro) ad un club rivale.',
    inputSchema: {
      type: 'object',
      required: ['rivalTeamId', 'offeredPlayerId', 'requestedPlayerId'],
      properties: {
        rivalTeamId: { type: 'string' },
        offeredPlayerId: { type: 'string' },
        requestedPlayerId: { type: 'string' },
        cashAdjustment: {
          type: 'number',
          description: 'Conguaglio in € (positivo = paghi al rivale, negativo = chiedi al rivale).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'manage_loans',
    description:
      'Elenca i prestiti attivi (in entrata e in uscita), chiede un giocatore in prestito ad un club rivale oppure esercita il diritto di riscatto di un giocatore attualmente in prestito.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list_loans', 'request_loan', 'exercise_buyout'],
        },
        fromTeamId: { type: 'string' },
        playerId: { type: 'string' },
        salarySharePct: {
          type: 'number',
          description: 'Quota stipendio a tuo carico in % (es. 50, 75, 100).',
        },
        buyoutOption: {
          type: 'number',
          description: 'Eventuale diritto di riscatto fissato in €.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_schedule',
    description:
      'Restituisce il calendario imminente del club (campionato, coppe europee, amichevoli, serie playoff/playout attive) e gli ultimi risultati.',
    inputSchema: {
      type: 'object',
      properties: {
        upcomingLimit: { type: 'number' },
        recentLimit: { type: 'number' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_match_boxscore',
    description:
      'Restituisce il tabellino completo (punti, rimbalzi, assist, tiri FG/3P/FT, PIR, minuti, parziali per quarto) di una partita specifica per gameId, della partita live in corso oppure automaticamente dell ultima partita giocata dal club.',
    inputSchema: {
      type: 'object',
      properties: {
        gameId: {
          type: 'string',
          description:
            'ID della partita (es. ottenuto da get_schedule). Se omesso, restituisce la gara live attiva oppure l ultima partita giocata dal club.',
        },
        includeScoringPlays: {
          type: 'boolean',
          description: 'Se true, include anche la sequenza dei canestri principali (max 40).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'control_live_match',
    description:
      'Controlla una partita in diretta come capo allenatore: avvia la gara del giorno o un amichevole, leggi tabellino/falli/stamina in campo e in panchina, simula un possesso, un quarto o fino alla fine, chiama timeout con aggiustamento tattico, effettua cambi e registra il risultato finale.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'status',
            'start',
            'start_friendly',
            'step_possession',
            'simulate_quarter',
            'simulate_to_end',
            'timeout',
            'substitute',
            'complete_and_advance',
          ],
        },
        friendlyId: { type: 'string' },
        autoSub: {
          type: 'boolean',
          description: 'Attiva/disattiva cambi automatici durante la gara live.',
        },
        outPlayerId: { type: 'string' },
        inPlayerId: { type: 'string' },
        tactics: {
          type: 'object',
          description: 'Indicazioni tattiche opzionali da applicare durante action = timeout.',
          properties: {
            pace: {
              type: 'string',
              enum: ['Controllo', 'Lento', 'Bilanciato', 'Ritmo Alto', 'Run & Gun'],
            },
            offensiveFocus: {
              type: 'string',
              enum: ['Tiro da 3', 'Gioco interno', 'Pick & Roll', 'Motion', 'Isolamento', 'Transizione'],
            },
            defense: {
              type: 'string',
              enum: ['Uomo', 'Cambio Sistematico', 'Zona 2-3', 'Zona 3-2', 'Zona 1-3-1', 'Box-and-One', 'Pressing'],
            },
            offensiveAggression: {
              type: 'string',
              enum: ['Normale', 'Attacca il ferro', 'Tiro rapido', 'Gestione cronometro'],
            },
            pnrCoverage: {
              type: 'string',
              enum: ['Drop', 'Hedge & Recover', 'Switch', 'Trap'],
            },
            defensiveIntensity: {
              type: 'string',
              enum: ['Conservativa', 'Standard', 'Fisica'],
            },
            reboundPolicy: {
              type: 'string',
              enum: ['Aggredisci Rimbalzo', 'Equilibrato', 'Rientro Difensivo'],
            },
            opponentFocus: {
              type: 'string',
              enum: [
                'Equilibrata',
                'Raddoppia Stella',
                'Chiudi Arco 3PT',
                'Proteggi Area',
                'Ferma Transizione',
                'Attacca i Lunghi',
              ],
            },
            goToPlayerId: { type: ['string', 'null'] },
            secondaryOptionPlayerId: { type: ['string', 'null'] },
            defensiveFocusPlayerId: { type: ['string', 'null'] },
          },
          additionalProperties: false,
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'manage_training',
    description:
      'Consulta e modifica il piano di allenamento settimanale della squadra e avvia o annulla programmi di allenamento individuale per i giocatori (incluso apprendimento Nuovo Ruolo).',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['get', 'set_weekly_plan', 'start_individual_program', 'cancel_individual_program'],
        },
        focus: {
          type: 'string',
          enum: [
            'Tiro e Spaziature',
            'Difesa di Squadra',
            'Condizione Fisica',
            'Tattica Pre-Partita',
            'Scarico / Riposo',
          ],
        },
        intensity: {
          type: 'string',
          enum: ['Leggera', 'Moderata', 'Intensa'],
        },
        playerId: { type: 'string' },
        individualFocus: {
          type: 'string',
          enum: [
            'Tiro da 3',
            'Tiro da 2 & Finalizzazione',
            'Difesa & Rimbalzi',
            'Palleggio & Passaggio',
            'Atletismo & Resistenza',
            'Nuovo Ruolo',
          ],
        },
        duration: {
          type: 'string',
          enum: ['1_week', '2_weeks', '1_month'],
        },
        targetPosition: {
          type: 'string',
          enum: ['PG', 'SG', 'SF', 'PF', 'C'],
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'manage_staff',
    description:
      'Consulta lo staff tecnico attuale e i profili disponibili sul mercato, oppure assumi/licenzia membri dello staff.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['get', 'hire', 'fire'],
        },
        staffId: { type: 'string' },
        role: {
          type: 'string',
          enum: ['assistant_coach', 'fitness_coach', 'scout_director', 'scout'],
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'manage_scouting',
    description:
      'Consulta le missioni di scouting attive e la shortlist, invia un osservatore su un giocatore, assegna/revoca osservatori su una competizione o aggiungi/rimuovi giocatori dalla shortlist.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['get', 'scout_player', 'assign_competition', 'remove_competition', 'toggle_shortlist'],
        },
        playerId: { type: 'string' },
        target: {
          type: 'string',
          description: 'Lega target (es. ITA_LBA, ITA_A2, ESP_ACB, FREE_AGENTS).',
        },
        focus: {
          type: 'string',
          enum: ['all', 'u23', 'ita', 'bargain'],
        },
        assignmentId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'handle_inbox_and_talks',
    description:
      'Gestisce messaggi Inbox (scelte multiple/dilemmi, segnare letti, eliminare) e i colloqui interattivi con Giocatori, Dirigenza e Stampa.',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: {
          type: 'string',
          enum: ['resolve_choice', 'mark_read', 'mark_all_read', 'delete_message', 'list_talk_topics', 'talk'],
        },
        messageId: { type: 'string' },
        choiceId: { type: 'string' },
        channel: {
          type: 'string',
          enum: ['player', 'board', 'media'],
        },
        playerId: {
          type: 'string',
          description: 'Richiesto per talk su channel = player.',
        },
        topicId: { type: 'string' },
        tone: {
          type: 'string',
          enum: ['encouraging', 'demanding', 'diplomatic'],
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'manage_club_and_save',
    description:
      'Gestisce prezzi biglietti, identità/colori/palazzetto del club, amichevoli pre-stagionali, avvio Regular Season da Offseason e salvataggio su slot carriera.',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: {
          type: 'string',
          enum: [
            'update_tickets',
            'update_identity',
            'schedule_friendly',
            'cancel_friendly',
            'start_season',
            'save_career',
          ],
        },
        ticketPrice: { type: 'number' },
        pricingStrategy: {
          type: 'string',
          enum: ['popolare', 'equilibrata', 'premium', 'famiglie'],
        },
        name: { type: 'string' },
        shortName: { type: 'string' },
        city: { type: 'string' },
        arena: { type: 'string' },
        primaryColor: { type: 'string' },
        secondaryColor: { type: 'string' },
        opponentTeamId: { type: 'string' },
        date: { type: 'string' },
        isHome: { type: 'boolean' },
        friendlyId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
];

// Stato del Live Bridge
let lastPollMs = 0;
const commandQueue = [];
const waitingPolls = new Set();
const inflightCommands = new Map();

function isAppConnected() {
  return lastPollMs > 0 && Date.now() - lastPollMs < APP_CONNECTED_WINDOW_MS;
}

function flushPollers() {
  if (commandQueue.length === 0 || waitingPolls.size === 0) return;
  for (const poller of waitingPolls) {
    if (commandQueue.length === 0) break;
    const cmd = commandQueue.shift();
    waitingPolls.delete(poller);
    poller.resolve(cmd);
  }
}

function dispatchToGame(tool, args = {}) {
  if (!isAppConnected()) {
    return Promise.resolve({
      ok: false,
      error:
        "App di Basket Manager Italia non connessa al Live Bridge (127.0.0.1:" +
        PORT +
        "). Apri il gioco, carica una carriera e attiva il pulsante 'MCP' nella barra in alto.",
    });
  }

  return new Promise((resolve) => {
    const commandId = crypto.randomUUID();
    const timer = setTimeout(() => {
      inflightCommands.delete(commandId);
      const qIdx = commandQueue.findIndex((c) => c.commandId === commandId);
      if (qIdx !== -1) commandQueue.splice(qIdx, 1);
      resolve({
        ok: false,
        error: `Timeout (${COMMAND_TIMEOUT_MS / 1000}s) in attesa che il gioco esegua '${tool}'. Verifica che l'app sia aperta con MCP attivo.`,
      });
    }, COMMAND_TIMEOUT_MS);

    inflightCommands.set(commandId, {
      resolve: (payload) => {
        clearTimeout(timer);
        resolve(payload);
      },
    });

    commandQueue.push({ commandId, tool, args });
    flushPollers();
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2_000_000) {
        reject(new Error('Body troppo grande'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && url.pathname === '/bridge/status') {
    sendJson(res, 200, {
      bridgeReady: true,
      appConnected: isAppConnected(),
      lastPollMs,
      port: PORT,
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/bridge/poll') {
    lastPollMs = Date.now();
    if (commandQueue.length > 0) {
      const cmd = commandQueue.shift();
      sendJson(res, 200, cmd);
      return;
    }

    let settled = false;
    const poller = {
      resolve: (cmd) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        sendJson(res, 200, cmd);
      },
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      waitingPolls.delete(poller);
      lastPollMs = Date.now();
      sendJson(res, 200, { idle: true });
    }, POLL_TIMEOUT_MS);

    waitingPolls.add(poller);
    req.on('close', () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        waitingPolls.delete(poller);
      }
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/bridge/result') {
    lastPollMs = Date.now();
    try {
      const body = await readJsonBody(req);
      const pending = inflightCommands.get(body.commandId);
      if (pending) {
        inflightCommands.delete(body.commandId);
        pending.resolve({
          ok: Boolean(body.ok),
          data: body.data,
          error: body.error,
        });
      }
      sendJson(res, 200, { ack: true });
    } catch (err) {
      sendJson(res, 400, { ack: false, error: String(err) });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.on('error', (err) => {
  process.stderr.write(`[basket-manager-mcp] Errore HTTP bridge su ${HOST}:${PORT}: ${err.message}\n`);
});

server.listen(PORT, HOST, () => {
  process.stderr.write(`[basket-manager-mcp] Live bridge pronto su http://${HOST}:${PORT}\n`);
});

// MCP JSON-RPC 2.0 su stdio (newline-delimited)
function sendRpc(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

async function handleRpcMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  // Notifiche senza id
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === 'initialize') {
      sendRpc({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'basket-manager-italia-mcp',
            version: '1.0.0',
          },
        },
      });
      return;
    }

    if (method === 'ping') {
      sendRpc({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      sendRpc({
        jsonrpc: '2.0',
        id,
        result: { tools: TOOLS },
      });
      return;
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments ?? {};
      const toolDef = TOOLS.find((t) => t.name === toolName);
      if (!toolDef) {
        sendRpc({
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [{ type: 'text', text: `Tool sconosciuto: ${toolName}` }],
          },
        });
        return;
      }

      const result = await dispatchToGame(toolName, toolArgs);
      sendRpc({
        jsonrpc: '2.0',
        id,
        result: {
          isError: !result.ok,
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                result.ok ? result.data : { error: result.error },
                null,
                2
              ),
            },
          ],
        },
      });
      return;
    }

    sendRpc({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    sendRpc({
      jsonrpc: '2.0',
      id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : 'Internal error',
      },
    });
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const msg = JSON.parse(trimmed);
    void handleRpcMessage(msg);
  } catch (err) {
    process.stderr.write(`[basket-manager-mcp] JSON-RPC parse error: ${String(err)}\n`);
  }
});

rl.on('close', () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 500);
});
