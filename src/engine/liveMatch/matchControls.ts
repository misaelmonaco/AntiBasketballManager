import { ClutchSettings, MatchState, Team } from '../../types';
import { simulateNextPossession } from '../matchSimulator';

/** Comandi dell'utente durante la partita live. */

export function getUserSide(match: MatchState, userTeamId: string): 'home' | 'away' {
  return match.home.teamId === userTeamId ? 'home' : 'away';
}

/**
 * Gioca un possesso: gli auto-cambi seguono la scelta dell'utente (in casa e in trasferta) e l'IA
 * non modifica mai le tattiche della squadra dell'utente.
 */
export function playPossession(
  match: MatchState,
  teams: Team[],
  userTeamId: string,
  autoSubUser: boolean
): MatchState {
  const home = teams.find((t) => t.id === match.home.teamId)!;
  const away = teams.find((t) => t.id === match.away.teamId)!;
  const userIsHome = home.id === userTeamId;
  return simulateNextPossession(
    match,
    home,
    away,
    userIsHome ? autoSubUser : true,
    userIsHome ? true : autoSubUser,
    { home: !userIsHome, away: userIsHome }
  );
}

/** Gioca fino a fine quarto (o supplementare) e restituisce il testo con il parziale. */
export function playQuarter(
  match: MatchState,
  teams: Team[],
  userTeamId: string,
  autoSubUser: boolean
): string {
  const { quarter } = match;
  const startHome = match.home.score;
  const startAway = match.away.score;
  for (let i = 0; i < 220 && !match.finished && match.quarter === quarter; i++) {
    playPossession(match, teams, userTeamId, autoSubUser);
  }
  const { home, away } = match;
  const total = `${home.shortName} ${home.score} - ${away.score} ${away.shortName}`;
  if (match.finished) return `Sirena finale! ${total}`;
  const label = quarter <= 4 ? `${quarter}° Quarto` : `${quarter - 4}° OT`;
  return `Fine ${label} (parziale ${home.score - startHome}-${
    away.score - startAway
  }) • Totale ${total}`;
}

export function playToEnd(
  match: MatchState,
  teams: Team[],
  userTeamId: string,
  autoSubUser: boolean
): void {
  for (let i = 0; i < 500 && !match.finished; i++) {
    playPossession(match, teams, userTeamId, autoSubUser);
  }
}

/** Chiama uno schema per il prossimo possesso offensivo; `null` annulla la chiamata. */
export function callSidelinePlay(
  match: MatchState,
  userTeamId: string,
  playId: string | null
): { match: MatchState; toast: string } {
  const side = getUserSide(match, userTeamId);
  const play = playId
    ? match[side].tactics.customPlays?.find((p) => p.id === playId)
    : undefined;
  return {
    match: { ...match, [side]: { ...match[side], nextAtoPlayId: playId } },
    toast: play
      ? `Schema "${play.name}" chiamato dalla panchina per il prossimo possesso offensivo!`
      : 'Chiamata schema annullata: attacco libero.',
  };
}

export function changeClutchSettings(
  match: MatchState,
  userTeamId: string,
  patch: Partial<ClutchSettings>
): MatchState {
  const side = getUserSide(match, userTeamId);
  const current = match[side].clutchSettings;
  const clutchSettings: ClutchSettings = {
    intentionalFoul: current?.intentionalFoul ?? false,
    defendThree: current?.defendThree ?? false,
    useClock: current?.useClock ?? false,
    ...patch,
  };
  return { ...match, [side]: { ...match[side], clutchSettings } };
}
