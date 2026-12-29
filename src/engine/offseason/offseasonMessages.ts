import { getLeagueConfig } from '../../data/teams';
import { InboxMessage, Team } from '../../types';
import { getArenaExpansionOffer } from '../facilitiesEngine';
import { SeasonContext, SeasonDepartures } from './seasonContext';

/** Offerte di panchina da club di altre categorie o altri campionati. */
export function createJobOfferMessages(
  { career, userTeam, nextSeasonYear }: SeasonContext,
  suitors: Team[],
  date: string
): InboxMessage[] {
  return suitors.map((suitor) => {
    const suitorLeagueName = getLeagueConfig(suitor.leagueId ?? 'ITA_LBA').shortName;
    return {
      id: `msg_job_offer_${nextSeasonYear}_${suitor.id}`,
      category: 'dirigenza',
      senderName: `Presidenza ${suitor.name}`,
      senderRole: 'Offerta Panchina',
      subject: `Proposta di Contratto: ${suitor.name} (${suitorLeagueName})`,
      body: `Gentile Coach ${career.managerName},\n\nabbiamo apprezzato molto la tua stagione alla guida di ${userTeam?.name}. Ti offriamo la panchina di ${suitor.name} (${suitorLeagueName}) per la stagione ${nextSeasonYear}/${String(nextSeasonYear + 1).slice(-2)} (Budget ${Math.round(suitor.budget / 1000)}k €).\n\nVuoi accettare la nuova sfida o restare nel tuo club attuale?`,
      date,
      round: 1,
      read: false,
      urgent: true,
      jobOfferTeamId: suitor.id,
      choices: [
        {
          id: 'accept_job',
          label: `Accetta la panchina di ${suitor.shortName}`,
          effectHint: `Diventi il nuovo Coach di ${suitor.name}`,
        },
        {
          id: 'decline_job',
          label: 'Rifiuta e resta al tuo club',
          effectHint: '+5 Fiducia Dirigenza attuale',
        },
      ],
    };
  });
}

/** Riepilogo di opzioni esercitate e bonus contrattuali pagati. */
export function createClauseSummaryMessages(
  { career, nextSeasonYear }: SeasonContext,
  { userOptionEvents, userPaidClausesCash }: SeasonDepartures,
  date: string
): InboxMessage[] {
  if (career.observerMode || (userOptionEvents.length === 0 && userPaidClausesCash <= 0)) {
    return [];
  }
  return [
    {
      id: `msg_clauses_${nextSeasonYear}_${Date.now()}`,
      category: 'dirigenza',
      senderName: 'Direzione Amministrativa',
      senderRole: 'Contratti & Clausole',
      subject: `Riepilogo Clausole Contrattuali ${nextSeasonYear}/${String(
        nextSeasonYear + 1
      ).slice(-2)}`,
      body: [
        ...userOptionEvents,
        ...(userPaidClausesCash > 0
          ? [
              `Corrisposti €${userPaidClausesCash.toLocaleString(
                'it-IT'
              )} dalla Cassa per bonus promozione/titolo contrattuali.`,
            ]
          : []),
      ].join('\n'),
      date,
      round: 1,
      read: false,
      actionTab: 'roster',
      actionLabel: 'Vedi Roster',
    },
  ];
}

/** Note per la prima mail della dirigenza: Europa, prestigio e palazzetto da ampliare. */
export function buildClubNotes(
  { career, userTeam, promotedIds }: SeasonContext,
  nextUserTeam: Team,
  nextEuroCup: Team['euroCup']
): string[] {
  const notes: string[] = [];
  if (nextEuroCup && nextEuroCup !== userTeam?.euroCup) {
    notes.push(
      `Traguardo europeo: la prossima stagione giocheremo in ${
        nextEuroCup === 'EL' ? 'EuroLega' : 'EuroCup'
      }!`
    );
  } else if (userTeam?.euroCup && !nextEuroCup) {
    notes.push(
      'Il piazzamento dello scorso campionato non è bastato: quest’anno non giocheremo le coppe europee.'
    );
  }
  if (userTeam && nextUserTeam.prestige !== userTeam.prestige) {
    notes.push(
      `Dopo la scorsa stagione il prestigio del club ${
        nextUserTeam.prestige > userTeam.prestige ? 'sale' : 'scende'
      } da ${userTeam.prestige} a ${nextUserTeam.prestige}.`
    );
  }
  const arenaOffer = getArenaExpansionOffer(nextUserTeam);
  if (promotedIds.has(career.userTeamId) && arenaOffer) {
    notes.push(
      `${nextUserTeam.arena} ha ${arenaOffer.currentCapacity.toLocaleString(
        'it-IT'
      )} posti, pochi per la nuova categoria: in Club & Strutture puoi ampliarlo fino a ${arenaOffer.newCapacity.toLocaleString(
        'it-IT'
      )}.`
    );
  }
  return notes;
}
