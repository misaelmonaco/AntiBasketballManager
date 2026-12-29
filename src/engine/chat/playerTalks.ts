import { ChatTone, Player, Team } from '../../types';
import { byTone, findTalk, TalkResult } from './talkResult';

export interface PlayerTalkContext {
  player: Player;
  tone: ChatTone;
  userTeam: Team;
  /** Morale in più dato dalla gestione dello spogliatoio dell'allenatore. */
  lockerBonus: number;
  isEgocentric: boolean;
  isLeader: boolean;
}

function praiseForm({ player, tone, lockerBonus, isEgocentric }: PlayerTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `Grande lavoro ultimamente ${player.firstName}, il tuo atteggiamento sta trascinando tutto il gruppo.`,
    diplomatic: `Apprezzo molto la continuità che stai dando alla squadra nelle ultime uscite, continua così.`,
    demanding: `Stai facendo quello che mi aspetto da uno del tuo livello: non abbassare la guardia ora.`,
  });

  const lastGame = player.gameLog?.[0];
  const playedBadly =
    lastGame && (lastGame.points ?? 0) <= 2 && lastGame.pir <= 1 && player.morale < 60;
  if (playedBadly && tone === 'encouraging') {
    return {
      coachLine,
      npcLine: `Coach, apprezzerei di più essere onesto: so che l’ultima gara non è andata bene, ma darò una risposta in campo.`,
      effects: [`+${2 + lockerBonus} Morale`],
      playerMoraleDelta: 2 + lockerBonus,
    };
  }

  const moraleGain = (isEgocentric ? 8 : 6) + lockerBonus + (tone === 'encouraging' ? 2 : 0);
  return {
    coachLine,
    npcLine: isEgocentric
      ? `Fa sempre piacere quando il lavoro viene riconosciuto, Coach. Quando tocca a me la metto sempre dentro.`
      : `Grazie Coach, la tua fiducia è fondamentale. Continuerò a mettermi a disposizione dei compagni.`,
    effects: [`+${moraleGain} Morale`, '+1 Chimica'],
    playerMoraleDelta: moraleGain,
    chemistryDelta: 1,
  };
}

function encourageMorale({
  tone,
  lockerBonus,
  isEgocentric,
  isLeader,
}: PlayerTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `So che non è un momento semplice, ma credo al 100% nelle tue qualità. Gioca libero.`,
    diplomatic: `La stagione è lunga e i momenti di calo capitano a tutti. Ripartiamo dalle cose semplici in campo.`,
    demanding: `Hai mezzi tecnici troppo importanti per lasciarti condizionare: pretendo una reazione già dalla prossima gara.`,
  });

  if (tone === 'demanding' && isEgocentric) {
    return {
      coachLine,
      npcLine: `Non è alzando la voce che mi metti nelle condizioni di rendere al meglio, Coach.`,
      effects: ['-3 Morale'],
      playerMoraleDelta: -3,
    };
  }

  const moraleGain =
    (tone === 'demanding' && isLeader ? 7 : tone === 'encouraging' ? 8 : 6) + lockerBonus;
  return {
    coachLine,
    npcLine:
      tone === 'demanding'
        ? `Ricevuto Coach. Avevo bisogno di questa scossa, in partita si vedrà un altro giocatore.`
        : `Grazie davvero Coach, sentirmi sostenuto mi toglie parecchio peso dalle spalle.`,
    effects: [`+${moraleGain} Morale`],
    playerMoraleDelta: moraleGain,
  };
}

function discussRole({ player, tone, lockerBonus }: PlayerTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `Sei un tassello importante per noi: il minutaggio può oscillare ma il tuo ruolo resta centrale.`,
    diplomatic: `Cerchiamo di trovare l’equilibrio migliore nelle rotazioni: in base agli avversari avrai i tuoi spazi.`,
    demanding: `I minuti in campo vanno conquistati ogni settimana con difesa ed esecuzione degli schemi.`,
  });

  const isUnhappyBench =
    (player.promisedRole === 'Stella della squadra' || player.promisedRole === 'Titolare fisso') &&
    player.rosterSlot !== 'starter' &&
    (player.targetMinutes ?? 0) < 18;

  if (isUnhappyBench && tone === 'demanding') {
    return {
      coachLine,
      npcLine: `Ho firmato con altre garanzie sul mio spazio in campo: così faccio fatica ad accettarlo.`,
      effects: ['-4 Morale'],
      playerMoraleDelta: -4,
    };
  }

  const moraleGain = (isUnhappyBench ? 4 : 5) + lockerBonus;
  return {
    coachLine,
    npcLine: isUnhappyBench
      ? `Va bene Coach, apprezzo la franchezza. Aspetterò la mia occasione lavorando duro.`
      : `Tutto chiarissimo Coach, mi trovo bene nel sistema e so esattamente cosa chiede lo staff.`,
    effects: [`+${moraleGain} Morale`, '+1 Chimica'],
    playerMoraleDelta: moraleGain,
    chemistryDelta: 1,
  };
}

function askLeadership({
  player,
  tone,
  lockerBonus,
  isEgocentric,
  isLeader,
}: PlayerTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `Lo spogliatoio guarda a te nei momenti caldi, ${player.firstName}: aiutami a tenere alta l'energia di tutti.`,
    diplomatic: `Con la tua esperienza puoi essere un ponte prezioso tra staff e compagni durante la stagione.`,
    demanding: `Voglio vederti prendere per mano la squadra quando il pallone scotta: è il momento di fare il leader.`,
  });

  if (isEgocentric && tone === 'demanding') {
    return {
      coachLine,
      npcLine: `Io faccio il mio in campo, Coach. Non chiedermi di fare anche da babysitter agli altri.`,
      effects: ['-3 Morale', '-1 Chimica'],
      playerMoraleDelta: -3,
      chemistryDelta: -1,
    };
  }

  const isNaturalLeader = isLeader || player.age >= 28 || player.personality === 'Fedele alla maglia';
  const chemGain = isNaturalLeader ? 3 : 2;
  const teamGain = isNaturalLeader ? 2 : 1;
  const moraleGain = (isNaturalLeader ? 6 : 4) + lockerBonus;
  return {
    coachLine,
    npcLine: isNaturalLeader
      ? `Contaci Coach. Parlerò coi ragazzi prima della prossima gara, non molliamo di un centimetro.`
      : `Grazie della responsabilità Coach, farò del mio meglio per dare l'esempio in palestra e in partita.`,
    effects: [`+${moraleGain} Morale`, `+${chemGain} Chimica`, `+${teamGain} Morale Squadra`],
    playerMoraleDelta: moraleGain,
    teamMoraleDelta: teamGain,
    chemistryDelta: chemGain,
  };
}

function discussFutureRenewal({
  player,
  tone,
  userTeam,
  lockerBonus,
}: PlayerTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `Ti considero un pilastro per il futuro di ${userTeam.shortName}: vogliamo costruire insieme anche oltre questa stagione.`,
    diplomatic: `Volevo capire come ti trovi qui a ${userTeam.city} in vista dei prossimi mesi e del rinnovo.`,
    demanding: `Se vuoi restare al centro del nostro progetto, dimostrami sul campo che sei pronto a legarti a questi colori.`,
  });

  const isMercenary = player.personality === 'Mercenario';
  const isLoyal = player.personality === 'Fedele alla maglia';
  if (isMercenary && tone === 'demanding') {
    return {
      coachLine,
      npcLine: `Coach, parliamoci chiaro: per il rinnovo conteranno soprattutto le cifre e l'ambizione del progetto.`,
      effects: ['-2 Morale'],
      playerMoraleDelta: -2,
    };
  }

  const moraleGain = (isLoyal ? 8 : 5) + lockerBonus;
  return {
    coachLine,
    npcLine: isLoyal
      ? `A ${userTeam.city} mi sento a casa, Coach. Quando la società vorrà sedersi al tavolo sarò felice di rinnovare.`
      : `Fa piacere saperlo Coach: mi sto trovando bene nel sistema, ne riparleremo con grande apertura.`,
    effects: [`+${moraleGain} Morale`, '+1 Chimica'],
    playerMoraleDelta: moraleGain,
    chemistryDelta: 1,
  };
}

function mentorYoungsters({ player, lockerBonus }: PlayerTalkContext): TalkResult {
  const isYoung = player.age <= 23;
  const coachLine = isYoung
    ? `Crediamo moltissimo nel tuo potenziale (${player.potential ?? player.overall}): continua a lavorare sui dettagli e diventerai un fattore.`
    : `I nostri giovani guardano ogni tua lettura in campo: aiutaci a farli crescere velocemente in allenamento.`;

  const moraleGain = (isYoung ? 7 : 5) + lockerBonus;
  const chemGain = isYoung ? 1 : 2;
  const teamGain = isYoung ? 0 : 1;
  return {
    coachLine,
    npcLine: isYoung
      ? `Grazie Coach! Sapere che lo staff punta davvero sulla mia crescita mi dà una carica enorme.`
      : `Con piacere Coach, ci sono ragazzi davvero interessanti in palestra: li prenderò sotto la mia ala.`,
    effects: [
      `+${moraleGain} Morale`,
      `+${chemGain} Chimica`,
      ...(teamGain > 0 ? [`+${teamGain} Morale Squadra`] : []),
    ],
    playerMoraleDelta: moraleGain,
    teamMoraleDelta: teamGain,
    chemistryDelta: chemGain,
  };
}

function warnDiscipline({
  player,
  tone,
  lockerBonus,
  isEgocentric,
}: PlayerTalkContext): TalkResult {
  const coachLine =
    tone === 'demanding'
      ? `Non accetto cali di concentrazione in difesa né falli gratuiti: dalla prossima partita voglio disciplina totale.`
      : `Dobbiamo pulire qualche lettura difensiva e limitare le palle perse: con più attenzione farai un salto enorme.`;

  if (isEgocentric || (tone === 'demanding' && player.morale < 55)) {
    return {
      coachLine,
      npcLine: `Mi sembra un richiamo esagerato Coach, ma vedrò di fare come chiedi.`,
      effects: ['-4 Morale', '+1 Chimica Squadra'],
      playerMoraleDelta: -4,
      chemistryDelta: 1,
    };
  }

  return {
    coachLine,
    npcLine: `Hai ragione Coach, devo essere più solido nella nostra metà campo. Alzerò subito il livello.`,
    effects: [`+${3 + lockerBonus} Morale`, '+2 Chimica'],
    playerMoraleDelta: 3 + lockerBonus,
    chemistryDelta: 2,
  };
}

function pushTraining({
  player,
  tone,
  lockerBonus,
  isEgocentric,
  isLeader,
}: PlayerTalkContext): TalkResult {
  const coachLine = byTone(tone, {
    encouraging: `Hai ancora tanto margine di crescita: con un po’ di lavoro extra in palestra puoi fare il salto di qualità.`,
    diplomatic: `Lo staff ha preparato carichi mirati per te, concentriamoci su quei dettagli.`,
    demanding: `Voglio vederti al massimo in ogni singolo allenamento: è lì che si vincono le partite.`,
  });

  if (isEgocentric && tone === 'demanding') {
    return {
      coachLine,
      npcLine: `Mi alleno già quanto basta, Coach. Non servono prediche continue.`,
      effects: ['-3 Morale'],
      playerMoraleDelta: -3,
    };
  }

  const moraleGain =
    (player.personality === 'Giovane ambizioso' || isLeader ? 6 : 4) + lockerBonus;
  return {
    coachLine,
    npcLine:
      player.personality === 'Giovane ambizioso'
        ? `Non vedo l’ora Coach, voglio migliorare ogni aspetto del mio gioco!`
        : `Messaggio chiaro Coach, alzerò ancora l’attenzione negli allenamenti.`,
    effects: [`+${moraleGain} Morale`],
    playerMoraleDelta: moraleGain,
  };
}

const PLAYER_TALKS: Record<string, (ctx: PlayerTalkContext) => TalkResult> = {
  praise_form: praiseForm,
  encourage_morale: encourageMorale,
  discuss_role: discussRole,
  ask_leadership: askLeadership,
  discuss_future_renewal: discussFutureRenewal,
  mentor_youngsters: mentorYoungsters,
  warn_discipline: warnDiscipline,
  push_training: pushTraining,
};

/** Colloqui con un giocatore: un argomento sconosciuto vale come `push_training`. */
export function resolvePlayerTalk(topicId: string, ctx: PlayerTalkContext): TalkResult {
  return (findTalk(PLAYER_TALKS, topicId) ?? pushTraining)(ctx);
}
