import { CareerSave, ChatTone, LeagueConfig, Team } from '../../types';
import { byTone, findTalk, TalkResult } from './talkResult';

export interface MediaTalkContext {
  career: CareerSave;
  userTeam: Team;
  tone: ChatTone;
  currentDate: string;
  userRank: number;
  reputation: number;
  lockerSkill: number;
  leagueCfg: LeagueConfig;
}

function praiseGroup({
  career,
  userTeam,
  tone,
  currentDate,
  leagueCfg,
}: MediaTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `Sono orgoglioso di questi ragazzi: in settimana sudano la maglia e meritano il sostegno del nostro palazzetto.`,
    diplomatic: `Il merito della crescita è tutto del lavoro quotidiano dello spogliatoio e dello staff.`,
    demanding: `Questa squadra ha carattere da vendere e in ${leagueCfg.shortName} lo dimostreremo contro chiunque.`,
  });

  const chemGain = tone === 'encouraging' ? 3 : 2;
  const teamMorale = 2;
  return {
    coachLine,
    npcLine: `Le tue parole di elogio vengono riprese dai principali portali sportivi locali e fanno sorridere lo spogliatoio.`,
    effects: [`+${chemGain} Chimica`, `+${teamMorale} Morale Squadra`, '+1 Reputazione'],
    teamMoraleDelta: teamMorale,
    chemistryDelta: chemGain,
    reputationDelta: 1,
    newsItem: {
      id: `news_media_${currentDate}_${Date.now()}`,
      round: career.currentRound,
      category: 'Lega',
      title: `${userTeam.shortName}, Coach ${career.managerName}: "Orgoglioso di questo gruppo"`,
      body: `Dichiarazioni distensive in sala stampa da parte del tecnico di ${userTeam.name}: entusiasmo alle stelle tra tifosi e spogliatoio.`,
    },
  };
}

function shieldTeam({ tone }: MediaTalkContext): TalkResult {
  const coachLine =
    tone === 'encouraging'
      ? `Se qualcosa non gira la responsabilità è mia, non dei ragazzi: lasciateli lavorare tranquilli.`
      : `Il gruppo è unito e giovane, giudicatemi pure sulle mie scelte tattiche ma proteggete chi scende sul parquet.`;

  return {
    coachLine,
    npcLine: `I giornalisti prendono nota: hai spostato l’attenzione mediatica su di te togliendo pressione alla squadra.`,
    effects: ['+3 Morale Squadra', '+1 Chimica'],
    teamMoraleDelta: 3,
    chemistryDelta: 1,
  };
}

function rallyFans({ career, userTeam, currentDate }: MediaTalkContext): TalkResult {
  const coachLine = `Chiedo a tutta ${userTeam.city} di riempire il ${userTeam.arena}: col nostro pubblico diventiamo una squadra ancora più difficile da battere.`;
  return {
    coachLine,
    npcLine: `L'appello diventa subito virale tra i tifosi: attesa una grande cornice di pubblico e spogliatoio carichissimo!`,
    effects: ['+3 Morale Squadra', '+2 Chimica', '+1 Reputazione'],
    teamMoraleDelta: 3,
    chemistryDelta: 2,
    confidenceDelta: 1,
    reputationDelta: 1,
    newsItem: {
      id: `news_media_fans_${currentDate}_${Date.now()}`,
      round: career.currentRound,
      category: 'Lega',
      title: `${userTeam.shortName}, appello al pubblico: "Riempiamo il ${userTeam.arena}!"`,
      body: `Coach ${career.managerName} chiama a raccolta i tifosi di ${userTeam.city} in vista dei prossimi impegni casalinghi.`,
    },
  };
}

function praiseYouthMedia({ career, userTeam, currentDate }: MediaTalkContext): TalkResult {
  const coachLine = `Sono orgoglioso di come stanno lavorando i nostri giovani: il futuro di ${userTeam.name} passa dal loro coraggio in campo.`;
  return {
    coachLine,
    npcLine: `Ottima risonanza sui giornali sportivi: dirigenza soddisfatta e giovani dello spogliatoio galvanizzati!`,
    effects: ['+2 Morale Squadra', '+2 Chimica', '+2 Fiducia', '+2 Reputazione'],
    teamMoraleDelta: 2,
    chemistryDelta: 2,
    confidenceDelta: 2,
    reputationDelta: 2,
    newsItem: {
      id: `news_media_youth_${currentDate}_${Date.now()}`,
      round: career.currentRound,
      category: 'Lega',
      title: `Linea verde ${userTeam.shortName}: Coach ${career.managerName} esalta i giovani`,
      body: `In sala stampa il tecnico ha speso parole importanti per i talenti emergenti del roster e del settore giovanile.`,
    },
  };
}

function mindGamesRivals({
  career,
  userTeam,
  tone,
  currentDate,
  userRank,
  reputation,
  leagueCfg,
}: MediaTalkContext): TalkResult {
  const coachLine =
    tone === 'demanding'
      ? `Qualcuno parla molto fuori dal campo, ma noi preferiamo rispondere sul parquet con 40 minuti di intensità.`
      : `Rispettiamo tutte le avversarie, ma sappiamo benissimo quali sono i loro punti deboli e come colpirli.`;
  const works = userRank <= 6 || reputation >= 64;
  return {
    coachLine,
    npcLine: works
      ? `La stoccata fa il giro della lega: ambiente elettrico e grande attenzione mediatica sulla prossima sfida!`
      : `La frecciata divide gli opinionisti: spogliatoio acceso, ma la dirigenza invita alla prudenza.`,
    effects: works
      ? ['+3 Reputazione', '+2 Morale Squadra']
      : ['+1 Reputazione', '+1 Morale Squadra', '-2 Fiducia'],
    teamMoraleDelta: works ? 2 : 1,
    confidenceDelta: works ? 0 : -2,
    reputationDelta: works ? 3 : 1,
    newsItem: {
      id: `news_media_mind_${currentDate}_${Date.now()}`,
      round: career.currentRound,
      category: 'Lega',
      title: `SCINTILLE IN ${leagueCfg.shortName}: frecciata di Coach ${career.managerName}`,
      body: `Conferenza stampa ad alta tensione per il tecnico di ${userTeam.name}, che accende la vigilia verso le rivali dirette.`,
    },
  };
}

function commentReferees({ tone }: MediaTalkContext): TalkResult {
  const coachLine =
    tone === 'demanding'
      ? `Chiediamo solo uniformità di metro arbitrale: i nostri giocatori subiscono contatti continui senza essere tutelati.`
      : `La lega è molto fisica e ci adatteremo, ma spero che certi contatti sul perimetro vengano letti con equilibrio.`;
  const fined = tone === 'demanding';
  return {
    coachLine,
    npcLine: fined
      ? `Lo spogliatoio apprezza moltissimo la tua difesa a spada tratta, ma la lega infligge una multa simbolica di €15k.`
      : `Dichiarazione misurata ma chiara: il gruppo si sente protetto e non scattano sanzioni.`,
    effects: fined
      ? ['+4 Morale Squadra', '+2 Chimica', '-€15k Multa Lega']
      : ['+3 Morale Squadra', '+1 Chimica'],
    teamMoraleDelta: fined ? 4 : 3,
    chemistryDelta: fined ? 2 : 1,
    confidenceDelta: fined ? -1 : 0,
    budgetDelta: fined ? -15000 : 0,
    reputationDelta: 1,
  };
}

function boldStatement({
  career,
  userTeam,
  tone,
  currentDate,
  userRank,
  lockerSkill,
  leagueCfg,
}: MediaTalkContext): TalkResult {
  const coachLine =
    tone === 'demanding'
      ? `Non guardiamo in faccia nessuno: chi viene nel nostro palazzetto dovrà faticare su ogni singolo possesso.`
      : `Puntiamo a stupire tutta la ${leagueCfg.shortName}: questo roster ha qualità per competere ai vertici.`;

  const highRiskSuccess = userRank <= 6 || lockerSkill >= 11;
  if (highRiskSuccess) {
    return {
      coachLine,
      npcLine: `Dichiarazione forte che infiamma i tifosi di ${userTeam.city} e carica l’ambiente prima delle prossime gare!`,
      effects: ['+2 Reputazione', '+3 Morale Squadra', '+1 Fiducia'],
      teamMoraleDelta: 3,
      confidenceDelta: 1,
      reputationDelta: 2,
      newsItem: {
        id: `news_media_bold_${currentDate}_${Date.now()}`,
        round: career.currentRound,
        category: 'Lega',
        title: `SCONTRO A DISTANZA: ${userTeam.shortName} alza l’asticella`,
        body: `Coach ${career.managerName} suona la carica davanti ai media: "Non temiamo nessuno in ${leagueCfg.name}."`,
      },
    };
  }

  return {
    coachLine,
    npcLine: `Qualche opinionista storce il naso vista l'attuale classifica (${userRank}° posto), aumentando leggermente la pressione.`,
    effects: ['-1 Fiducia', '+1 Reputazione'],
    confidenceDelta: -1,
    reputationDelta: 1,
  };
}

const MEDIA_TALKS: Record<string, (ctx: MediaTalkContext) => TalkResult> = {
  praise_group: praiseGroup,
  shield_team: shieldTeam,
  rally_fans: rallyFans,
  praise_youth_media: praiseYouthMedia,
  mind_games_rivals: mindGamesRivals,
  comment_referees: commentReferees,
  bold_statement: boldStatement,
};

/** Dichiarazioni in sala stampa: un argomento sconosciuto vale come `bold_statement`. */
export function resolveMediaTalk(topicId: string, ctx: MediaTalkContext): TalkResult {
  return (findTalk(MEDIA_TALKS, topicId) ?? boldStatement)(ctx);
}
