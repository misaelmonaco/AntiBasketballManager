import { CareerSave, ChatTone, Team } from '../../types';
import { byTone, findTalk, TalkResult } from './talkResult';

export interface BoardTalkContext {
  career: CareerSave;
  userTeam: Team;
  tone: ChatTone;
  userRank: number;
  reputation: number;
  /** Fiducia della dirigenza. */
  conf: number;
  /** La classifica è in linea con l'obiettivo stagionale. */
  onTarget: boolean;
}

function requestFacilitiesInvestment({
  userTeam,
  tone,
  conf,
  onTarget,
}: BoardTalkContext): TalkResult {
  const coachLine =
    tone === 'diplomatic'
      ? `Un investimento mirato su palazzetto e centro di allenamento ci ripagherebbe sia negli incassi sia nella crescita dei giovani.`
      : `Per competere stabilmente ai massimi livelli dobbiamo fare un salto di qualità nelle strutture societarie.`;

  if (conf >= 72 || onTarget) {
    const grant =
      userTeam.leagueId === 'ITA_LBA' ||
      userTeam.leagueId === 'GRE_GBL' ||
      userTeam.leagueId === 'FRA_LNB' ||
      userTeam.leagueId === 'TUR_BSL' ||
      userTeam.leagueId === 'ESP_ACB' ||
      userTeam.leagueId === 'GER_BBL' ||
      userTeam.leagueId === 'ADR_ABA' ||
      userTeam.leagueId === 'ISR_WL'
        ? 180000
        : userTeam.leagueId === 'ITA_A2' ||
          userTeam.leagueId === 'FRA_PROB' ||
          userTeam.leagueId === 'ESP_FEB1' ||
          userTeam.leagueId === 'GRE_A2' ||
          userTeam.leagueId === 'TUR_TBL' ||
          userTeam.leagueId === 'GER_PROA'
        ? 95000
        : 55000;
    return {
      coachLine,
      npcLine: `Proposta lungimirante, Coach. Stanziati +€${Math.round(grant / 1000)}k nel budget club da investire nelle strutture.`,
      effects: [`+€${Math.round(grant / 1000)}k Budget`, '-2 Fiducia', '+1 Reputazione'],
      confidenceDelta: -2,
      budgetDelta: grant,
      reputationDelta: 1,
    };
  }
  return {
    coachLine,
    npcLine: `L'idea è buona, ma prima vogliamo vedere più continuità in classifica per sbloccare investimenti straordinari.`,
    effects: ['-1 Fiducia'],
    confidenceDelta: -1,
  };
}

function proposeYouthProject({ userTeam }: BoardTalkContext): TalkResult {
  const youngCount = userTeam.roster.filter((p) => p.age <= 23).length;
  const coachLine = `Vogliamo dare spazio ai nostri Under 23 e valorizzare il vivaio per creare patrimonio tecnico ed economico.`;
  const confGain = youngCount >= 3 ? 5 : 3;
  return {
    coachLine,
    npcLine:
      youngCount >= 3
        ? `Linea pienamente condivisa, Coach! Avere ${youngCount} Under 23 pronti a crescere è un grande valore per il club.`
        : `Apprezziamo la visione sul settore giovanile: continua a inserire qualche talento U19 nelle rotazioni.`,
    effects: [`+${confGain} Fiducia`, '+2 Morale Squadra', '+1 Reputazione'],
    teamMoraleDelta: 2,
    chemistryDelta: 1,
    confidenceDelta: confGain,
    reputationDelta: 1,
  };
}

function defendRosterStrategy({ tone, onTarget }: BoardTalkContext): TalkResult {
  const coachLine =
    tone === 'demanding'
      ? `Questo roster ha tutto ciò che serve per fare bene: serve solo compattezza societaria intorno alla squadra.`
      : `Le scelte fatte sul mercato stanno costruendo un'identità precisa: sono convinto che pagheranno sul lungo periodo.`;
  const confGain = onTarget ? 4 : 2;
  return {
    coachLine,
    npcLine: `Condividiamo la tua fiducia nel gruppo, Coach. La società è compatta al tuo fianco.`,
    effects: [`+${confGain} Fiducia`, '+2 Morale Squadra'],
    teamMoraleDelta: 2,
    chemistryDelta: 1,
    confidenceDelta: confGain,
  };
}

function requestBudget({
  userTeam,
  tone,
  reputation,
  conf,
  onTarget,
}: BoardTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `Con un piccolo sforzo economico possiamo aggiungere un tassello decisivo per centrare gli obiettivi.`,
    diplomatic: `Chiedo alla proprietà di valutare una piccola integrazione al budget salari per cogliere eventuali occasioni.`,
    demanding: `Se vogliamo competere davvero fino in fondo servono risorse aggiuntive sul mercato adesso.`,
  });

  const maxCapByLeague =
    userTeam.leagueId === 'ITA_LBA'
      ? 280000
      : userTeam.leagueId === 'ITA_A2'
      ? 100000
      : 45000;
  const bonusAmount = Math.min(
    maxCapByLeague,
    Math.round((userTeam.budget * 0.05) / 5000) * 5000
  );

  if (conf >= 72 && (onTarget || reputation >= 68)) {
    const confCost = tone === 'demanding' ? -6 : -4;
    return {
      coachLine,
      npcLine: `Apprezziamo il lavoro fatto finora. La proprietà ha approvato un’integrazione una tantum di €${bonusAmount.toLocaleString('it-IT')}, ma si aspetta risultati immediati.`,
      effects: [
        `+€${bonusAmount.toLocaleString('it-IT')} Budget`,
        `${confCost} Fiducia`,
      ],
      confidenceDelta: confCost,
      budgetDelta: bonusAmount,
    };
  }

  const confDrop = tone === 'demanding' ? -4 : -1;
  return {
    coachLine,
    npcLine: `In questo momento non ci sono le condizioni né i risultati per ampliare il monte ingaggi. Lavora con il gruppo attuale e risali in classifica.`,
    effects: [`${confDrop} Fiducia`],
    confidenceDelta: confDrop,
  };
}

function requestPatience({ tone, conf }: BoardTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `Il gruppo sta assimilando i nostri principi di gioco: chiedo compattezza societaria in questa fase.`,
    diplomatic: `Stiamo costruendo basi solide per il medio periodo, presto la classifica ci darà ragione.`,
    demanding: `Non cerco alibi, ma serve stabilità per lavorare serenamente sul progetto tecnico.`,
  });

  const gain = tone === 'diplomatic' ? 4 : tone === 'encouraging' ? 3 : 1;
  return {
    coachLine,
    npcLine:
      conf < 45
        ? `Comprendiamo le difficoltà, Coach. Ti accordiamo credito ma vogliamo vedere un cambio di passo concreto già dalle prossime partite.`
        : `Hai la nostra piena stima, Coach. Continua a lavorare con serenità insieme allo staff.`,
    effects: [`+${gain} Fiducia`],
    confidenceDelta: gain,
  };
}

function reviewObjectives({ career, tone, userRank, onTarget }: BoardTalkContext): TalkResult {
  const coachLine = `Voglio fare il punto sugli obiettivi (${career.boardObjective ?? 'Playoff'}) considerando l'attuale ${userRank}° posto.`;
  const deltaConf = onTarget ? 3 : tone === 'diplomatic' ? 2 : -1;
  return {
    coachLine,
    npcLine: onTarget
      ? `Siamo in linea con l'obiettivo "${career.boardObjective ?? 'stagionale'}". Avanti così, la proprietà è soddisfatta.`
      : `Al momento il ${userRank}° posto non ci lascia tranquilli rispetto all'obiettivo "${career.boardObjective ?? 'stagionale'}": servono più vittorie.`,
    effects: [deltaConf >= 0 ? `+${deltaConf} Fiducia` : `${deltaConf} Fiducia`],
    confidenceDelta: deltaConf,
  };
}

const BOARD_TALKS: Record<string, (ctx: BoardTalkContext) => TalkResult> = {
  request_facilities_investment: requestFacilitiesInvestment,
  propose_youth_project: proposeYouthProject,
  defend_roster_strategy: defendRosterStrategy,
  request_budget: requestBudget,
  request_patience: requestPatience,
  review_objectives: reviewObjectives,
};

/** Colloqui con la dirigenza: un argomento sconosciuto vale come `review_objectives`. */
export function resolveBoardTalk(topicId: string, ctx: BoardTalkContext): TalkResult {
  return (findTalk(BOARD_TALKS, topicId) ?? reviewObjectives)(ctx);
}
