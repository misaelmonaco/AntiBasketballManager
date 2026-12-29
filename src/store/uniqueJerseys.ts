import type { StateCreator } from 'zustand';
import { keepJerseyNumbersUnique } from '../engine/jerseyNumbers';
import { GameStore } from './storeTypes';

/**
 * Acquisti, scambi, prestiti e promozioni passano da punti diversi del gioco: il controllo sui
 * numeri di maglia sta qui, così ogni cambio di rosa viene coperto.
 */
export function withUniqueJerseys(creator: StateCreator<GameStore>): StateCreator<GameStore> {
  return (set, get, api) => {
    const setChecked = (
      partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)
    ) =>
      set((state) => {
        const next = typeof partial === 'function' ? partial(state) : partial;
        if (!next.career) return next;
        const career = keepJerseyNumbersUnique(next.career, state.career);
        return career === next.career ? next : { ...next, career };
      });
    return creator(setChecked as typeof set, get, api);
  };
}
