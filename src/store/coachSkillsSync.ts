import type { StateCreator } from 'zustand';
import { syncCoachSkills } from '../engine/coachSkills';
import { GameStore } from './storeTypes';

/** Attributi del coach, cambio panchina e caricamenti: il club dell'utente resta sempre allineato. */
export function withCoachSkills(creator: StateCreator<GameStore>): StateCreator<GameStore> {
  return (set, get, api) => {
    const setSynced = (
      partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)
    ) =>
      set((state) => {
        const next = typeof partial === 'function' ? partial(state) : partial;
        if (!next.career) return next;
        const career = syncCoachSkills(next.career);
        return career === next.career ? next : { ...next, career };
      });
    return creator(setSynced as typeof set, get, api);
  };
}
