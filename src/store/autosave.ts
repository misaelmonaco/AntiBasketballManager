import { daysBetween } from '../engine/calendarUtils';
import { isCareerSaved } from '../services/saveService';
import { useGameStore } from './gameStore';
import { useSaveStatus } from './saveStatus';
import type { GameStore } from './storeTypes';

/** Giorni di gioco oltre i quali si salva anche se non è successo nulla di importante. */
const MAX_UNSAVED_DAYS = 7;
/** Attesa prima di scrivere: lascia disegnare la schermata e unisce i cambi ravvicinati. */
const DELAY_MS = 1200;

type AutosaveState = Pick<GameStore, 'career' | 'liveMatch' | 'fastSimTarget' | 'firingContext'>;

/** Da un salvataggio all'altro: partita, giornata, fase o stagione nuove, oppure una settimana. */
export function isAutosaveDue(
  saved: AutosaveState['career'],
  current: AutosaveState['career']
): boolean {
  if (!saved || !current || saved === current || saved.slotId !== current.slotId) return false;
  return (
    saved.currentRound !== current.currentRound ||
    saved.phase !== current.phase ||
    saved.seasonYear !== current.seasonYear ||
    saved.userTeamId !== current.userTeamId ||
    (saved.currentDate !== undefined &&
      current.currentDate !== undefined &&
      daysBetween(saved.currentDate, current.currentDate) >= MAX_UNSAVED_DAYS)
  );
}

/** Mai a metà partita o simulazione, né con un esonero in sospeso (la scelta non è nel salvataggio). */
export function canAutosave({ career, liveMatch, fastSimTarget, firingContext }: AutosaveState) {
  return Boolean(career) && !liveMatch && !fastSimTarget && !firingContext;
}

/** Avvia il salvataggio automatico; restituisce la funzione che lo ferma. */
export function startAutosave(): () => void {
  let baseline = useGameStore.getState().career;
  let matchPlayed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const run = async () => {
    timer = undefined;
    const state = useGameStore.getState();
    if (!useSaveStatus.getState().autosave || !canAutosave(state)) return;
    baseline = state.career;
    matchPlayed = false;
    if (state.career && !isCareerSaved(state.career)) await state.saveCurrentCareer(true);
  };

  const unsubscribe = useGameStore.subscribe((state, previous) => {
    if (state.career?.slotId !== baseline?.slotId) {
      baseline = state.career;
      matchPlayed = false;
      return;
    }
    if (previous.liveMatch && !state.liveMatch && state.career !== previous.career) {
      matchPlayed = true;
    }
    if (timer || !canAutosave(state)) return;
    if (matchPlayed || isAutosaveDue(baseline, state.career)) {
      timer = setTimeout(() => void run(), DELAY_MS);
    }
  });

  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}
