import type { StateCreator } from 'zustand';
import { recordTransfers } from '../engine/transferLogEngine';
import { GameStore } from './storeTypes';

/** Annota nel registro ogni cambio di rosa, da qualunque parte del gioco arrivi. */
export function withTransferLog(creator: StateCreator<GameStore>): StateCreator<GameStore> {
  return (set, get, api) => {
    const setTracked = (
      partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)
    ) =>
      set((state) => {
        const next = typeof partial === 'function' ? partial(state) : partial;
        const prev = state.career;
        // Registro diverso: carriera appena caricata, oppure cambio stagione che l'ha già compilato
        if (
          !next.career ||
          !prev ||
          next.career.slotId !== prev.slotId ||
          next.career.transferLog !== prev.transferLog
        ) {
          return next;
        }
        const career = recordTransfers(prev, next.career);
        return career === next.career ? next : { ...next, career };
      });
    return creator(setTracked as typeof set, get, api);
  };
}
