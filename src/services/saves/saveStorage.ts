import { SaveSlotMeta } from '../../types';

export type SaveVersion = 'current' | 'backup';

/** Slot trovato: `meta` manca se va ricavata leggendo il salvataggio. */
export interface StoredSlot {
  slotId: string;
  meta: SaveSlotMeta | null;
  hasBackup: boolean;
}

/** Dove finiscono i salvataggi: file nell'app desktop, IndexedDB nel browser. */
export interface SaveStorage {
  list(): Promise<StoredSlot[]>;
  /** Byte del salvataggio oppure, per quelli vecchi del browser, l'oggetto già pronto */
  read(slotId: string, version: SaveVersion): Promise<unknown>;
  /**
   * Sostituisce il salvataggio; quello precedente diventa la copia di riserva, tranne con
   * `keepBackup` (il precedente è rovinato e la copia buona è già quella di riserva).
   */
  write(meta: SaveSlotMeta, bytes: Uint8Array, keepBackup?: boolean): Promise<void>;
  writeMeta(meta: SaveSlotMeta): Promise<void>;
  remove(slotId: string): Promise<void>;
}
