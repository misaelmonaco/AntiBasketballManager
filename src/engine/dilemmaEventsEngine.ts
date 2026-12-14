import {
  BoardObjective,
  DilemmaChoiceEffects,
  InboxMessage,
  ManagerProfile,
  Player,
  StandingRow,
  Team,
} from '../types';
import { formatEuro } from './ratings';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function nextHigherObjective(current: BoardObjective): BoardObjective | null {
  if (current === 'Salvezza tranquilla') return 'Qualificazione Playoff';
  if (current === 'Qualificazione Playoff') return 'Semifinale Playoff';
  if (current === 'Semifinale Playoff') return 'Vincere lo Scudetto';
  return null;
}

export interface GenerateDilemmaParams {
  userTeam: Team;
  standings: StandingRow[];
  round: number;
  lastDilemmaRound?: number;
  date: string;
  boardConfidence: number;
  boardObjective: BoardObjective;
  existingMessages: InboxMessage[];
  /** Seed/random override for deterministic tests */
  rng?: () => number;
}

/**
 * Genera dinamicamente un evento/dilemma stagionale contestuale in uno dei 4 ambiti:
 * 1. Spogliatoio (minutaggio, tensioni/disciplina, rientro infortuni)
 * 2. Dirigenza (extra-budget, ricalibrazione obiettivi, investimento strutture)
 * 3. Tifosi (politica prezzi biglietti, pressione strisce negative / open day)
 * 4. Sponsor (eventi commerciali e media day: liquidità vs riposo/allenamento)
 */
export function maybeGenerateSeasonalDilemma(
  params: GenerateDilemmaParams
): InboxMessage | null {
  const {
    userTeam,
    standings,
    round,
    lastDilemmaRound = 0,
    date,
    boardConfidence,
    boardObjective,
    existingMessages,
    rng = Math.random,
  } = params;

  // Non sovrapporre più dilemmi irrisolti contemporaneamente e rispetta cadenza minima di 2 giornate
  const hasUnresolvedDilemma = existingMessages.some(
    (m) =>
      m.choices &&
      m.choices.length > 0 &&
      !m.resolvedChoiceId &&
      m.choices.some((c) => Boolean(c.effects))
  );
  if (hasUnresolvedDilemma) return null;
  if (round < 2 || round - lastDilemmaRound < 2) return null;

  const userStandingIndex = standings.findIndex((s) => s.teamId === userTeam.id);
  const rank = userStandingIndex >= 0 ? userStandingIndex + 1 : 8;
  const userRow = userStandingIndex >= 0 ? standings[userStandingIndex] : undefined;
  const streak = userRow?.streak ?? 0;

  const candidates: (() => InboxMessage)[] = [];

  // =========================================================================
  // 1. SPOGLIATOIO: Rientro anticipato da infortunio
  // =========================================================================
  const nearlyRecovered = userTeam.roster.find(
    (p) =>
      p.injuryWeeks === 1 &&
      (p.rosterSlot === 'starter' || p.overall >= 72 || p.minutePriority === 'Alta')
  );
  if (nearlyRecovered) {
    candidates.push(() => ({
      id: `dil_inj_return_${nearlyRecovered.id}_${round}`,
      category: 'staff',
      senderName: 'Staff Medico & Preparatore',
      senderRole: 'Dilemma Spogliatoio • Infortuni',
      subject: `Scelta sul rientro di ${nearlyRecovered.firstName} ${nearlyRecovered.lastName}`,
      body: `Coach, ${nearlyRecovered.firstName} ${nearlyRecovered.lastName} (${nearlyRecovered.primaryPosition}, OVR ${nearlyRecovered.overall}) spinge per tornare subito in campo già dalla prossima gara nonostante manchi ancora una settimana al protocollo completo.\n\nForzare il rientro ti restituisce subito il giocatore ma riduce la sua tenuta atletica e comporta un rischio concreto di ricaduta.`,
      date,
      round,
      read: false,
      urgent: true,
      playerId: nearlyRecovered.id,
      choices: [
        {
          id: 'force_return',
          label: 'Autorizza il rientro immediato con infiltrazione',
          effectHint: 'Subito arruolabile • -14% Condizione • 25% rischio ricaduta (2 sett.)',
          effects: {
            healInjuryPlayerId: nearlyRecovered.id,
            injuryRelapseRisk: 0.25,
            targetPlayerMoraleDelta: 6,
            outcomeSummary: `${nearlyRecovered.lastName} ha forzato il rientro col gruppo.`,
          },
        },
        {
          id: 'medical_caution',
          label: 'Segui la prudenza dello staff medico',
          effectHint: 'Completa il recupero in sicurezza • +4 Chimica • -3 Morale giocatore',
          effects: {
            targetPlayerMoraleDelta: -3,
            chemistryDelta: 4,
            outcomeSummary: `Hai tutelato l'integrità fisica di ${nearlyRecovered.lastName}: rientrerà al 100% tra una settimana.`,
          },
        },
      ],
    }));
  }

  // =========================================================================
  // 1B. SPOGLIATOIO: Tensione interna / Disciplina in allenamento
  // =========================================================================
  const hotheadOrUnhappy: Player | undefined =
    userTeam.roster.find(
      (p) =>
        p.injuryWeeks === 0 &&
        (p.personality === 'Egocentrico' ||
          p.personality === 'Mercenario' ||
          p.morale < 58)
    ) ?? userTeam.roster[0];

  if (hotheadOrUnhappy) {
    candidates.push(() => ({
      id: `dil_locker_disc_${hotheadOrUnhappy.id}_${round}`,
      category: 'vice',
      senderName: 'Vice Allenatore',
      senderRole: 'Dilemma Spogliatoio • Disciplina',
      subject: `Scintille in allenamento: il caso ${hotheadOrUnhappy.lastName}`,
      body: `Durante la seduta tattica di ieri, ${hotheadOrUnhappy.firstName} ${hotheadOrUnhappy.lastName} (${hotheadOrUnhappy.personality}) ha contestato platealmente le rotazioni e ha lasciato il parquet dieci minuti prima della sirena.\n\nLo spogliatoio osserva la tua reazione: pugno duro per proteggere le gerarchie o mediazione diplomatica?`,
      date,
      round,
      read: false,
      urgent: true,
      playerId: hotheadOrUnhappy.id,
      choices: [
        {
          id: 'fine_player',
          label: 'Multa disciplinare secondo regolamento interno',
          effectHint: `+${formatEuro(8_000)} Budget • +6 Chimica squadra • -12 Morale giocatore`,
          effects: {
            budgetDelta: 8_000,
            chemistryDelta: 6,
            targetPlayerMoraleDelta: -12,
            reputationDelta: 1,
            outcomeSummary: `Multa inflitta a ${hotheadOrUnhappy.lastName}: gruppo compatto (+6 Chimica), ma il giocatore ha accusato il colpo.`,
          },
        },
        {
          id: 'private_mediation',
          label: 'Colloquio individuale a porte chiuse',
          effectHint: '+8 Morale giocatore • -2 Chimica squadra',
          effects: {
            targetPlayerMoraleDelta: 8,
            chemistryDelta: -2,
            outcomeSummary: `Hai ricucito lo strappo in privato con ${hotheadOrUnhappy.lastName} (+8 Morale individuale).`,
          },
        },
        {
          id: 'team_dinner',
          label: 'Organizza cena di squadra pagata dal club',
          effectHint: `-${formatEuro(5_000)} Budget • +5 Chimica • +4 Morale tutta la rosa`,
          effects: {
            budgetDelta: -5_000,
            chemistryDelta: 5,
            teamMoraleDelta: 4,
            outcomeSummary: 'La cena di squadra ha rasserenato gli animi nello spogliatoio (+5 Chimica, +4 Morale).',
          },
        },
      ],
    }));
  }

  // =========================================================================
  // 2. DIRIGENZA: Ricalibrazione obiettivi / Extra-budget / Strutture
  // =========================================================================
  const upgradedObj = nextHigherObjective(boardObjective);
  if (rank <= 4 && boardConfidence >= 68 && upgradedObj && round >= 5) {
    const bonusCash = userTeam.leagueId === 'ITA_LBA' ? 140_000 : 65_000;
    candidates.push(() => ({
      id: `dil_board_ambition_${round}`,
      category: 'dirigenza',
      senderName: 'Consiglio di Amministrazione',
      senderRole: 'Dilemma Dirigenza • Obiettivi & Budget',
      subject: 'Vertice societario: ricalibrazione obiettivi ed extra-budget',
      body: `Coach, l'ottimo rendimento (${rank}° posto in classifica) ha entusiasmato i soci.\n\nIl CdA ti propone di alzare ufficialmente l'asticella stagionale da "${boardObjective}" a "${upgradedObj}", sbloccando immediatamente ${formatEuro(bonusCash)} di budget extra per il mercato.`,
      date,
      round,
      read: false,
      urgent: true,
      choices: [
        {
          id: 'raise_ambition',
          label: `Accetta la sfida: punta a "${upgradedObj}"`,
          effectHint: `+${formatEuro(bonusCash)} Budget • Nuovo obiettivo • +4 Reputazione Coach`,
          effects: {
            budgetDelta: bonusCash,
            newBoardObjective: upgradedObj,
            confidenceDelta: 5,
            reputationDelta: 4,
            teamMoraleDelta: 3,
            outcomeSummary: `Obiettivo aggiornato a "${upgradedObj}" con ${formatEuro(bonusCash)} di extra-budget immediatamente disponibili!`,
          },
        },
        {
          id: 'keep_prudence',
          label: 'Mantieni i piedi per terra e conferma il piano iniziale',
          effectHint: '+6 Fiducia Dirigenza • Nessuna pressione extra',
          effects: {
            confidenceDelta: 6,
            outcomeSummary: 'La società ha apprezzato il tuo pragmatismo (+6 Fiducia Dirigenza).',
          },
        },
      ],
    }));
  } else {
    const medLevel = userTeam.facilities?.medicalLevel ?? 2;
    const youthLevel = userTeam.facilities?.youthLevel ?? 2;
    const targetFac: 'medicalLevel' | 'youthLevel' =
      medLevel <= youthLevel ? 'medicalLevel' : 'youthLevel';
    const currentLvl = targetFac === 'medicalLevel' ? medLevel : youthLevel;
    const facLabel =
      targetFac === 'medicalLevel' ? 'Centro Medico & Crioterapia' : 'Foresteria Settore Giovanile';
    const subsidizedCost = userTeam.leagueId === 'ITA_LBA' ? 95_000 : 42_000;

    if (currentLvl < 5 && userTeam.budget >= subsidizedCost + 30_000) {
      candidates.push(() => ({
        id: `dil_board_facility_${targetFac}_${round}`,
        category: 'dirigenza',
        senderName: 'Direttore Generale',
        senderRole: 'Dilemma Dirigenza • Strutture',
        subject: `Bando regionale co-finanziato: upgrade ${facLabel}`,
        body: `Coach, abbiamo accesso a un bando sportivo a tempo limitato che copre metà dell'investimento per potenziare "${facLabel}" al Livello ${currentLvl + 1}.\n\nLa quota a carico del club sarebbe di soli ${formatEuro(subsidizedCost)}, ma verrà scalata dal budget corrente.`,
        date,
        round,
        read: false,
        urgent: false,
        choices: [
          {
            id: 'invest_facility',
            label: `Approva l'investimento su ${facLabel}`,
            effectHint: `-${formatEuro(subsidizedCost)} Budget • +1 Livello struttura • +6 Fiducia`,
            effects: {
              budgetDelta: -subsidizedCost,
              upgradeFacility: targetFac,
              confidenceDelta: 6,
              teamMoraleDelta: 2,
              outcomeSummary: `${facLabel} potenziato al Livello ${currentLvl + 1}!`,
            },
          },
          {
            id: 'preserve_budget',
            label: 'Congela la spesa per proteggere la liquidità mercato',
            effectHint: 'Budget invariato • -2 Fiducia Dirigenza',
            effects: {
              confidenceDelta: -2,
              outcomeSummary: 'Hai scelto di preservare l’intero budget per il roster.',
            },
          },
        ],
      }));
    } else {
      const emergencyGrant = userTeam.leagueId === 'ITA_LBA' ? 80_000 : 35_000;
      candidates.push(() => ({
        id: `dil_board_budget_review_${round}`,
        category: 'dirigenza',
        senderName: 'Amministratore Delegato',
        senderRole: 'Dilemma Dirigenza • Gestione Risorse',
        subject: 'Revisione trimestrale dei conti e premio operatività',
        body: `Il CdA valuta un'iniezione straordinaria di liquidità (${formatEuro(emergencyGrant)}) per dare respiro alle casse societarie, chiedendo però risultati immediati nelle prossime uscite.`,
        date,
        round,
        read: false,
        choices: [
          {
            id: 'take_extra_budget',
            label: 'Richiedi lo stanziamento extra',
            effectHint: `+${formatEuro(emergencyGrant)} Budget • -6 Fiducia iniziale per maggiori aspettative`,
            effects: {
              budgetDelta: emergencyGrant,
              confidenceDelta: -6,
              outcomeSummary: `Stanziati ${formatEuro(emergencyGrant)} extra nel budget societario.`,
            },
          },
          {
            id: 'decline_extra_budget',
            label: 'Garantisci autosufficienza con la rosa attuale',
            effectHint: '+7 Fiducia Dirigenza • +3 Morale squadra',
            effects: {
              confidenceDelta: 7,
              teamMoraleDelta: 3,
              outcomeSummary: 'Attestato di stima alla rosa attuale (+7 Fiducia Dirigenza, +3 Morale).',
            },
          },
        ],
      }));
    }
  }

  // =========================================================================
  // 3. TIFOSI: Striscia negativa / Politica prezzi biglietti & iniziative
  // =========================================================================
  if (streak <= -2) {
    candidates.push(() => ({
      id: `dil_fans_pressure_${round}`,
      category: 'tifosi',
      senderName: 'Coordinamento Tifoseria Organizzata',
      senderRole: 'Dilemma Tifosi • Pressione & Ambiente',
      subject: `Contestazione dopo ${Math.abs(streak)} sconfitte: richiesta di confronto`,
      body: `Dopo le ultime ${Math.abs(streak)} sconfitte consecutive, il tifo organizzato di ${userTeam.city} chiede un segnale forte di attaccamento alla maglia al ${userTeam.arena}.\n\nCome gestisci la pressione ambientale in vista del prossimo impegno?`,
      date,
      round,
      read: false,
      urgent: true,
      choices: [
        {
          id: 'open_training_fans',
          label: 'Allenamento a porte aperte e confronto con la curva',
          effectHint: '+7 Morale squadra • +5 Fiducia • -4% Condizione fisica',
          effects: {
            teamMoraleDelta: 7,
            confidenceDelta: 5,
            chemistryDelta: 4,
            teamConditionDelta: -4,
            outcomeSummary: 'Il bagno di folla al palazzetto ha ricompattato squadra e tifosi (+7 Morale, +5 Fiducia).',
          },
        },
        {
          id: 'ticket_discount_initiative',
          label: 'Lancia promo "Palazzetto Pieno" a prezzi ridotti (-40%)',
          effectHint: `-${formatEuro(10_000)} Incasso • +9 Morale squadra • +5 Chimica`,
          effects: {
            budgetDelta: -10_000,
            teamMoraleDelta: 9,
            chemistryDelta: 5,
            outcomeSummary: 'Iniziativa prezzi popolari accolta con entusiasmo: prevendita sold-out (+9 Morale)!',
          },
        },
        {
          id: 'press_silence',
          label: 'Silenzio stampa e ritiro blindato in palestra',
          effectHint: '+5% Condizione fisica • -4 Fiducia ambientale',
          effects: {
            teamConditionDelta: 5,
            confidenceDelta: -4,
            outcomeSummary: 'Squadra isolata dalle pressioni esterne: focus totale sul lavoro fisico (+5% Condizione).',
          },
        },
      ],
    }));
  } else {
    const premiumBoxTake = Math.round((userTeam.arenaCapacity || 4000) * 8.5);
    const familyPackTake = Math.round((userTeam.arenaCapacity || 4000) * 3.2);
    candidates.push(() => ({
      id: `dil_fans_ticketing_${round}`,
      category: 'tifosi',
      senderName: 'Resp. Biglietteria & Marketing',
      senderRole: 'Dilemma Tifosi • Politica Prezzi',
      subject: `Politica prezzi biglietti e iniziative al ${userTeam.arena}`,
      body: `La domanda di tagliandi in città è in crescita. L'area marketing ti sottopone due strategie per il prossimo ciclo casalingo al ${userTeam.arena} (${userTeam.arenaCapacity.toLocaleString('it-IT')} posti): massimizzare il botteghino o riempire ogni settore con prezzi popolari per le famiglie e le scuole basket.`,
      date,
      round,
      read: false,
      choices: [
        {
          id: 'popular_family_pack',
          label: 'Prezzi popolari & invito scuole minibasket',
          effectHint: `+${formatEuro(familyPackTake)} Budget • +6 Morale squadra • +4 Chimica`,
          effects: {
            budgetDelta: familyPackTake,
            teamMoraleDelta: 6,
            chemistryDelta: 4,
            reputationDelta: 1,
            outcomeSummary: `Atmosfera caldissima al ${userTeam.arena}: +${formatEuro(familyPackTake)} e spinta emotiva alla squadra!`,
          },
        },
        {
          id: 'premium_matchday_pricing',
          label: 'Listino "Top Match" e pacchetti Hospitality VIP',
          effectHint: `+${formatEuro(premiumBoxTake)} Budget • -3 Morale ambientale`,
          effects: {
            budgetDelta: premiumBoxTake,
            teamMoraleDelta: -2,
            confidenceDelta: 2,
            outcomeSummary: `Incasso record al botteghino (+${formatEuro(premiumBoxTake)}), nonostante qualche mugugno in curva.`,
          },
        },
      ],
    }));
  }

  // =========================================================================
  // 4. SPONSOR: Impegni commerciali vs riposo/allenamenti
  // =========================================================================
  const sponsorLabel = userTeam.facilities?.sponsorName ?? `Main Sponsor ${userTeam.shortName}`;
  const fullEventCash = userTeam.leagueId === 'ITA_LBA' ? 58_000 : 28_000;
  const lightShootCash = userTeam.leagueId === 'ITA_LBA' ? 24_000 : 12_000;

  candidates.push(() => ({
    id: `dil_sponsor_media_${round}`,
    category: 'sponsor',
    senderName: `Relazioni Esterne — ${sponsorLabel}`,
    senderRole: 'Dilemma Sponsor • Impegni Commerciali',
    subject: `Richiesta evento commerciale e shooting con ${sponsorLabel}`,
    body: `Il partner commerciale "${sponsorLabel}" vuole organizzare un grande evento mediatico con tutta la prima squadra nel giorno originariamente dedicato al recupero atletico e alla seduta video.\n\nPartecipare al completo garantisce un bonus immediato in cassa, ma toglie energie preziose alle gambe dei giocatori.`,
    date,
    round,
    read: false,
    choices: [
      {
        id: 'full_commercial_event',
        label: 'Partecipa con tutta la rosa all’evento serale',
        effectHint: `+${formatEuro(fullEventCash)} Budget • -7% Condizione fisica • +4 Fiducia`,
        effects: {
          budgetDelta: fullEventCash,
          teamConditionDelta: -7,
          confidenceDelta: 4,
          outcomeSummary: `Evento "${sponsorLabel}" riuscito: +${formatEuro(fullEventCash)} in cassa, ma squadra affaticata (-7% Condizione).`,
        },
      },
      {
        id: 'delegated_shooting',
        label: 'Invia solo 2 rappresentanti per uno shooting rapido',
        effectHint: `+${formatEuro(lightShootCash)} Budget • -2% Condizione fisica`,
        effects: {
          budgetDelta: lightShootCash,
          teamConditionDelta: -2,
          outcomeSummary: `Compromesso raggiunto con ${sponsorLabel}: +${formatEuro(lightShootCash)} e impatto minimo sugli allenamenti.`,
        },
      },
      {
        id: 'protect_training_week',
        label: 'Rifiuta l’evento: priorità assoluta a riposo e palestra',
        effectHint: '+5% Condizione fisica • +2 Chimica • -5 Fiducia Dirigenza',
        effects: {
          teamConditionDelta: 5,
          chemistryDelta: 2,
          confidenceDelta: -5,
          outcomeSummary: 'Hai blindato la settimana di lavoro atletico (+5% Condizione), scontentando l’area commerciale (-5 Fiducia).',
        },
      },
    ],
  }));

  if (candidates.length === 0) return null;

  // Priorità al rientro infortunio se presente e rng < 0.55, altrimenti rotazione equilibrata sui 4 ambiti
  if (nearlyRecovered && rng() < 0.55) {
    return candidates[0]();
  }
  const pickedIndex = Math.floor(rng() * candidates.length);
  return candidates[clamp(pickedIndex, 0, candidates.length - 1)]();
}

export interface ApplyDilemmaEffectsParams {
  effects: DilemmaChoiceEffects;
  teams: Team[];
  userTeamId: string;
  targetPlayerId?: string;
  boardConfidence: number;
  boardObjective: BoardObjective;
  managerProfile?: ManagerProfile;
  rng?: () => number;
}

export interface ApplyDilemmaEffectsResult {
  teams: Team[];
  boardConfidence: number;
  boardObjective: BoardObjective;
  managerProfile?: ManagerProfile;
  resolutionNote: string;
}

/**
 * Applica in modo immediato e trasparente tutte le conseguenze gestionali di una scelta:
 * budget, fiducia dirigenza, obiettivo stagionale, morale (singolo/squadra), chimica,
 * condizione atletica, strutture, reputazione allenatore e rientro/ricaduta infortuni.
 */
export function applyDilemmaChoiceEffects(
  params: ApplyDilemmaEffectsParams
): ApplyDilemmaEffectsResult {
  const {
    effects,
    teams,
    userTeamId,
    targetPlayerId,
    boardConfidence,
    boardObjective,
    managerProfile,
    rng = Math.random,
  } = params;

  const impactTags: string[] = [];
  let relapsedPlayerName: string | null = null;

  const updatedTeams = teams.map((team) => {
    if (team.id !== userTeamId) return team;

    const nextBudget = Math.max(0, team.budget + (effects.budgetDelta ?? 0));
    const nextChemistry = clamp(
      team.chemistry + (effects.chemistryDelta ?? 0),
      15,
      100
    );

    let nextFacilities = team.facilities ?? {
      arenaLevel: 2,
      youthLevel: 2,
      medicalLevel: 2,
    };
    if (effects.upgradeFacility) {
      const key = effects.upgradeFacility;
      nextFacilities = {
        ...nextFacilities,
        [key]: clamp((nextFacilities[key] ?? 2) + 1, 1, 5),
      };
    }

    const nextRoster = team.roster.map((player) => {
      let morale = player.morale + (effects.teamMoraleDelta ?? 0);
      let condition = player.condition + (effects.teamConditionDelta ?? 0);
      let injuryWeeks = player.injuryWeeks;
      let injuryDescription = player.injuryDescription;

      if (targetPlayerId && player.id === targetPlayerId) {
        morale += effects.targetPlayerMoraleDelta ?? 0;
      }

      if (effects.healInjuryPlayerId && player.id === effects.healInjuryPlayerId) {
        condition -= 14;
        if (effects.injuryRelapseRisk && rng() < effects.injuryRelapseRisk) {
          injuryWeeks = 2;
          injuryDescription = 'Ricaduta muscolare per rientro forzato';
          morale -= 8;
          relapsedPlayerName = `${player.firstName} ${player.lastName}`;
        } else {
          injuryWeeks = 0;
          injuryDescription = undefined;
        }
      }

      return {
        ...player,
        morale: clamp(Math.round(morale), 15, 99),
        condition: clamp(Math.round(condition), 30, 100),
        injuryWeeks,
        injuryDescription,
      };
    });

    return {
      ...team,
      budget: nextBudget,
      chemistry: nextChemistry,
      facilities: nextFacilities,
      roster: nextRoster,
    };
  });

  const nextConfidence = clamp(
    boardConfidence + (effects.confidenceDelta ?? 0),
    5,
    99
  );
  const nextObjective = effects.newBoardObjective ?? boardObjective;
  const nextProfile = managerProfile
    ? {
        ...managerProfile,
        reputation: clamp(
          managerProfile.reputation + (effects.reputationDelta ?? 0),
          10,
          99
        ),
      }
    : undefined;

  if (effects.budgetDelta) {
    impactTags.push(
      `${effects.budgetDelta > 0 ? '+' : '-'}${formatEuro(Math.abs(effects.budgetDelta))} Budget`
    );
  }
  if (effects.confidenceDelta) {
    impactTags.push(
      `${effects.confidenceDelta > 0 ? '+' : ''}${effects.confidenceDelta} Fiducia Dirigenza`
    );
  }
  if (effects.teamMoraleDelta) {
    impactTags.push(
      `${effects.teamMoraleDelta > 0 ? '+' : ''}${effects.teamMoraleDelta} Morale Squadra`
    );
  }
  if (effects.targetPlayerMoraleDelta) {
    impactTags.push(
      `${effects.targetPlayerMoraleDelta > 0 ? '+' : ''}${effects.targetPlayerMoraleDelta} Morale Giocatore`
    );
  }
  if (effects.chemistryDelta) {
    impactTags.push(
      `${effects.chemistryDelta > 0 ? '+' : ''}${effects.chemistryDelta} Chimica`
    );
  }
  if (effects.teamConditionDelta) {
    impactTags.push(
      `${effects.teamConditionDelta > 0 ? '+' : ''}${effects.teamConditionDelta}% Condizione`
    );
  }
  if (effects.upgradeFacility) {
    impactTags.push('+1 Livello Struttura');
  }
  if (effects.newBoardObjective) {
    impactTags.push(`Obiettivo: ${effects.newBoardObjective}`);
  }

  let baseSummary = effects.outcomeSummary ?? 'Decisione applicata con successo.';
  if (relapsedPlayerName) {
    baseSummary = `ATTENZIONE: ${relapsedPlayerName} ha accusato una ricaduta durante il test in campo (2 settimane di stop)!`;
  }

  const resolutionNote =
    impactTags.length > 0
      ? `${baseSummary} [${impactTags.join(' • ')}]`
      : baseSummary;

  return {
    teams: updatedTeams,
    boardConfidence: nextConfidence,
    boardObjective: nextObjective,
    managerProfile: nextProfile,
    resolutionNote,
  };
}
