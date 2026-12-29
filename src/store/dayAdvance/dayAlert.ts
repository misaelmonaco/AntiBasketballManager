import { getPlayoffName } from '../../data/teams';
import { FastSimAlert, Player } from '../../types';
import { DayState } from './dayState';

/** Motivi per fermare la simulazione veloce, dal più urgente. */
function findRosterAlert(day: DayState, isMatchDay: boolean): Omit<FastSimAlert, 'date'> | undefined {
  const { career } = day;
  const userTeam = day.teams.find((t) => t.id === career.userTeamId);
  // Allenatore senza panchina o osservatore: nessuna squadra da controllare
  if (!userTeam) return undefined;
  const isKeyPlayer = (p: Player) =>
    p.rosterSlot === 'starter' || p.promisedRole === 'Stella della squadra';

  const injured = userTeam.roster.find(
    (p) =>
      !day.injuredBefore.has(p.id) &&
      p.injuryWeeks >= 2 &&
      (p.rosterSlot === 'starter' || p.minutePriority !== 'Bassa')
  );
  if (injured) {
    return {
      reason: 'injury',
      title: 'Infortunio Grave in Rotazione',
      message: `${injured.firstName} ${injured.lastName} ha subito un infortunio (${
        injured.injuryWeeks * 7
      } giorni di stop).`,
    };
  }
  if (day.tradeDeadlineToday && !day.isObserver) {
    return {
      reason: 'buyout_offer',
      title: 'Trade Deadline Day (15 Febbraio)!',
      message:
        day.tradeProposals.length > 0
          ? `Ultimo giorno di mercato invernale: hai ${day.tradeProposals.length} proposte di scambio sul tavolo!`
          : 'Oggi alle 23:59 chiude il mercato invernale (scambi, prestiti e buyout).',
    };
  }
  if (day.starterBuyoutOffer) {
    const offer = day.incomingOffers[0];
    return {
      reason: 'buyout_offer',
      title: 'Offerta di Buyout per un Titolare',
      message: `${offer.fromTeamName} ha presentato un'offerta di buyout (€${offer.buyoutAmount.toLocaleString(
        'it-IT'
      )}) per ${offer.playerName}.`,
    };
  }
  const unhappy = isMatchDay
    ? userTeam.roster.find((p) => isKeyPlayer(p) && p.morale < 45)
    : undefined;
  return (
    unhappy && {
      reason: 'morale_warning',
      title: 'Richiesta Chiarimento sul Minutaggio',
      message: `${unhappy.firstName} ${unhappy.lastName} ha il morale molto basso (${unhappy.morale}/100) e chiede garanzie sul ruolo/minutaggio.`,
    }
  );
}

/** Avviso da mostrare a fine giornata: esonero e fine stagione sempre, gli altri solo se richiesti. */
export function buildDayAlert(day: DayState, isMatchDay: boolean): FastSimAlert | undefined {
  const date = day.nextDate;
  if (day.firingContext) {
    return {
      reason: 'coach_fired',
      title: `Esonero da ${day.firingContext.oldClubName}`,
      message:
        'La dirigenza ti ha esonerato per i risultati sotto le attese. Scegli la tua prossima squadra per continuare la carriera.',
      date,
    };
  }
  if (day.phase === 'finished') {
    const champion = day.teams.find((t) => t.id === day.championTeamId)?.name ?? 'Campione';
    const winnerLabel = day.userLeagueId === 'ITA_LBA' ? "Campione d'Italia" : 'Vincitrice';
    return {
      reason: 'season_finished',
      title: 'Stagione Conclusa!',
      message: `I ${getPlayoffName(day.userLeagueId)} sono terminati. ${winnerLabel}: ${champion}.`,
      date,
    };
  }
  if (!day.isFastSim || day.ignoreAlerts) return undefined;
  if (day.career.phase === 'regular' && day.phase === 'playoffs') {
    return {
      reason: 'playoffs_start',
      title: `Iniziano i ${getPlayoffName(day.userLeagueId)}!`,
      message:
        'La Regular Season è conclusa. Controlla il tabellone dei Playoff e prepara la squadra.',
      date,
    };
  }
  const alert = findRosterAlert(day, isMatchDay);
  return alert && { ...alert, date };
}
