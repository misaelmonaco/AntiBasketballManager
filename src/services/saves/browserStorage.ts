import { SaveSlotMeta } from '../../types';
import { SaveStorage, StoredSlot } from './saveStorage';

const DB_NAME = 'basket_manager_italia_db';
const DB_VERSION = 2;
const SAVES = 'saves';
const METAS = 'metas';
/** Salvataggi delle primissime versioni, ancora leggibili */
const LEGACY_KEY = 'basket_manager_italia_saves_v1';

interface SaveRecord {
  slotId: string;
  data?: Uint8Array;
  backup?: Uint8Array;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      for (const name of [SAVES, METAS]) {
        if (!request.result.objectStoreNames.contains(name)) {
          request.result.createObjectStore(name, { keyPath: 'slotId' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB non disponibile'));
    request.onblocked = () =>
      reject(new Error('Il gioco è aperto in un’altra scheda: chiudila e riprova.'));
  });
}

const result = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** Esegue le operazioni in un'unica transazione: o riescono tutte o non cambia nulla. */
async function transaction<T>(
  mode: IDBTransactionMode,
  work: (saves: IDBObjectStore, metas: IDBObjectStore) => Promise<T>
): Promise<T> {
  const db = await openDb();
  try {
    const tx = db.transaction([SAVES, METAS], mode);
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Scrittura annullata'));
      tx.onerror = () => reject(tx.error);
    });
    const [value] = await Promise.all([work(tx.objectStore(SAVES), tx.objectStore(METAS)), done]);
    return value;
  } finally {
    db.close();
  }
}

function readLegacy(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
}

function removeLegacy(slotId: string): void {
  const saves = readLegacy();
  if (!(slotId in saves)) return;
  delete saves[slotId];
  if (Object.keys(saves).length === 0) localStorage.removeItem(LEGACY_KEY);
  else localStorage.setItem(LEGACY_KEY, JSON.stringify(saves));
}

export const browserStorage: SaveStorage = {
  async list() {
    const slots = await transaction('readonly', async (saves, metas) => {
      const [ids, known] = await Promise.all([
        result(saves.getAllKeys()),
        result(metas.getAll() as IDBRequest<SaveSlotMeta[]>),
      ]);
      const byId = new Map(known.map((m) => [m.slotId, m]));
      return ids.map((id): StoredSlot => {
        const meta = byId.get(String(id)) ?? null;
        return { slotId: String(id), meta, hasBackup: Boolean(meta?.hasBackup) };
      });
    });
    const found = new Set(slots.map((s) => s.slotId));
    const legacy = Object.keys(readLegacy()).filter((id) => !found.has(id));
    return [...slots, ...legacy.map((slotId) => ({ slotId, meta: null, hasBackup: false }))];
  },

  async read(slotId, version) {
    const record = await transaction('readonly', (saves) =>
      result(saves.get(slotId) as IDBRequest<SaveRecord | undefined>)
    );
    if (version === 'backup') return record?.backup ?? null;
    // I record senza `data` sono carriere intere delle versioni precedenti
    return record?.data ?? record ?? readLegacy()[slotId] ?? null;
  },

  async write(meta, bytes, keepBackup) {
    await transaction('readwrite', async (saves, metas) => {
      const previous = await result(saves.get(meta.slotId) as IDBRequest<SaveRecord | undefined>);
      const backup = keepBackup ? previous?.backup : previous?.data;
      saves.put({ slotId: meta.slotId, data: bytes, backup } satisfies SaveRecord);
      metas.put({ ...meta, hasBackup: Boolean(backup) });
    });
    removeLegacy(meta.slotId);
  },

  async writeMeta(meta) {
    await transaction('readwrite', async (_saves, metas) => {
      metas.put(meta);
    });
  },

  async remove(slotId) {
    await transaction('readwrite', async (saves, metas) => {
      saves.delete(slotId);
      metas.delete(slotId);
    });
    removeLegacy(slotId);
  },
};
