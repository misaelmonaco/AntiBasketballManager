import { ChatChannel } from '../../types';

export interface ChatTopicOption {
  id: string;
  label: string;
  description: string;
}

const CHAT_TOPICS: Record<ChatChannel, ChatTopicOption[]> = {
  player: [
    {
      id: 'praise_form',
      label: 'Elogia prestazioni e atteggiamento',
      description: 'Riconosci il contributo recente per rafforzare fiducia e morale.',
    },
    {
      id: 'encourage_morale',
      label: 'Incoraggia e sostieni',
      description: 'Parla a tu per tu per sbloccare il giocatore nei momenti difficili.',
    },
    {
      id: 'discuss_role',
      label: 'Chiarisci ruolo e minutaggio',
      description: 'Allinea le aspettative tra minutaggio attuale e gerarchie di squadra.',
    },
    {
      id: 'push_training',
      label: 'Chiedi più intensità in allenamento',
      description: 'Stimola l’impegno in palestra per crescere nelle prossime settimane.',
    },
    {
      id: 'ask_leadership',
      label: 'Chiedi leadership nello spogliatoio',
      description: 'Coinvolgi il giocatore come punto di riferimento per alzare la chimica del gruppo.',
    },
    {
      id: 'discuss_future_renewal',
      label: 'Parla di futuro e rinnovo',
      description: 'Sonda le intenzioni sul contratto e rafforza il legame col progetto club.',
    },
    {
      id: 'mentor_youngsters',
      label: 'Percorso giovani & crescita (POT)',
      description: 'Chiedi a un veterano di fare da chioccia o valorizza il potenziale di un Under 23.',
    },
    {
      id: 'warn_discipline',
      label: 'Richiamo su difesa e disciplina',
      description: 'Chiedi maggiore applicazione difensiva e rispetto delle scelte tecniche.',
    },
  ],
  board: [
    {
      id: 'request_patience',
      label: 'Chiedi fiducia sul progetto tecnico',
      description: 'Rassicura la società sul percorso di crescita del roster.',
    },
    {
      id: 'request_budget',
      label: 'Richiedi extra-budget mercato',
      description:
        'Con fiducia alta (≥72%) puoi ottenere un’integrazione salariale sacrificando un po’ di margine politico.',
    },
    {
      id: 'request_facilities_investment',
      label: 'Richiedi fondi per Strutture & Palazzetto',
      description: 'Proponi un contributo societario mirato per potenziare gli impianti del club.',
    },
    {
      id: 'propose_youth_project',
      label: 'Proponi progetto giovani & Vivaio',
      description: 'Allinea la dirigenza sulla valorizzazione dei talenti U23 e del settore giovanile.',
    },
    {
      id: 'defend_roster_strategy',
      label: 'Difendi le scelte di mercato e il roster',
      description: 'Fai quadrato con la proprietà sul valore della squadra attuale.',
    },
    {
      id: 'review_objectives',
      label: 'Confronto sugli obiettivi stagionali',
      description: 'Verifica lo stato dei risultati rispetto alle aspettative del club.',
    },
  ],
  media: [
    {
      id: 'praise_group',
      label: 'Elogia lo spogliatoio alla stampa',
      description: 'Compatta ambiente, tifosi e chimica di squadra davanti ai microfoni.',
    },
    {
      id: 'shield_team',
      label: 'Proteggi il gruppo e togli pressione',
      description: 'Assumi la responsabilità mediatica per sollevare morale ai giocatori.',
    },
    {
      id: 'rally_fans',
      label: 'Appello ai tifosi per il palazzetto',
      description: 'Scalda la piazza e chiama il tutto esaurito per le prossime sfide casalinghe.',
    },
    {
      id: 'praise_youth_media',
      label: 'Esalta i giovani e il vivaio',
      description: 'Metti in vetrina i talenti emergenti del club: ottimo effetto su dirigenza e stampa.',
    },
    {
      id: 'mind_games_rivals',
      label: 'Mind games verso le rivali',
      description: 'Frecciata mediatica ai coach avversari: alto impatto su reputazione, rischio se sei indietro.',
    },
    {
      id: 'comment_referees',
      label: 'Commenta il metro arbitrale',
      description: 'Difendi la squadra sul piano fisico: carica lo spogliatoio ma può costare una multa.',
    },
    {
      id: 'bold_statement',
      label: 'Dichiarazione ambiziosa alle rivali',
      description: 'Alza la posta prima delle prossime sfide: effetto su reputazione e spogliatoio.',
    },
  ],
};

export function getChatTopicsForChannel(channel: ChatChannel): ChatTopicOption[] {
  return CHAT_TOPICS[channel];
}
