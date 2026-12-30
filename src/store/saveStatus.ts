import { create } from 'zustand';

/** Dove si vuole andare uscendo dalla carriera. */
export type LeaveTarget = 'menu' | 'close';

const AUTOSAVE_KEY = 'bmi_autosave_v1';

function readAutosave(): boolean {
  try {
    return localStorage.getItem(AUTOSAVE_KEY) !== 'false';
  } catch {
    return true;
  }
}

interface SaveStatus {
  autosave: boolean;
  /** Ora dell'ultimo salvataggio riuscito in questa sessione */
  savedAt: string | null;
  /** Uscita in attesa della scelta dell'utente: ci sono progressi non salvati */
  leaving: LeaveTarget | null;
  setAutosave: (enabled: boolean) => void;
}

export const useSaveStatus = create<SaveStatus>((set) => ({
  autosave: readAutosave(),
  savedAt: null,
  leaving: null,
  setAutosave: (autosave) => {
    try {
      localStorage.setItem(AUTOSAVE_KEY, String(autosave));
    } catch {
      // senza memoria locale la scelta vale solo per questa sessione
    }
    set({ autosave });
  },
}));
