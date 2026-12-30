import {
  BaseDirectory,
  exists,
  mkdir,
  readDir,
  readFile,
  readTextFile,
  remove,
  rename,
  writeFile,
  writeTextFile,
} from '@tauri-apps/plugin-fs';
import { SaveSlotMeta } from '../../types';
import { SaveStorage, StoredSlot } from './saveStorage';

/**
 * Per ogni slot: `.sav` salvataggio, `.bak` versione precedente, `.meta.json` riepilogo per
 * l'elenco. I vecchi `.json` restano leggibili e al primo salvataggio diventano la copia di riserva.
 */
const DIR = 'saves';
const META_EXT = '.meta.json';
const inAppData = { baseDir: BaseDirectory.AppLocalData };
const fromTo = {
  oldPathBaseDir: BaseDirectory.AppLocalData,
  newPathBaseDir: BaseDirectory.AppLocalData,
};
const file = (slotId: string, ext: string) => `${DIR}/${slotId}${ext}`;

async function ensureDir(): Promise<void> {
  if (!(await exists(DIR, inAppData))) await mkdir(DIR, { ...inAppData, recursive: true });
}

async function readMeta(slotId: string): Promise<SaveSlotMeta | null> {
  try {
    const meta = JSON.parse(await readTextFile(file(slotId, META_EXT), inAppData)) as SaveSlotMeta;
    return meta.slotId === slotId ? meta : null;
  } catch {
    return null;
  }
}

export const desktopStorage: SaveStorage = {
  async list() {
    await ensureDir();
    const names = new Set(
      (await readDir(DIR, inAppData)).filter((e) => e.isFile).map((e) => e.name)
    );
    const slotIds = new Set<string>();
    for (const name of names) {
      if (name.endsWith(META_EXT)) continue;
      const match = /^(.+)\.(sav|bak|json)$/.exec(name);
      if (match) slotIds.add(match[1]);
    }
    return Promise.all(
      [...slotIds].map(async (slotId): Promise<StoredSlot> => ({
        slotId,
        meta: names.has(`${slotId}${META_EXT}`) ? await readMeta(slotId) : null,
        hasBackup: names.has(`${slotId}.bak`),
      }))
    );
  },

  async read(slotId, version) {
    for (const ext of version === 'backup' ? ['.bak'] : ['.sav', '.json']) {
      if (await exists(file(slotId, ext), inAppData)) return readFile(file(slotId, ext), inAppData);
    }
    return null;
  },

  async write(meta, bytes, keepBackup) {
    await ensureDir();
    const { slotId } = meta;
    // Prima il file nuovo per intero, poi gli scambi: un'interruzione lascia sempre una copia buona
    await writeFile(file(slotId, '.tmp'), bytes, inAppData);
    for (const ext of ['.json', '.sav']) {
      if (!(await exists(file(slotId, ext), inAppData))) continue;
      if (keepBackup) {
        await remove(file(slotId, ext), inAppData);
      } else {
        await rename(file(slotId, ext), file(slotId, '.bak'), fromTo);
      }
    }
    await rename(file(slotId, '.tmp'), file(slotId, '.sav'), fromTo);
    await this.writeMeta(meta);
  },

  async writeMeta(meta) {
    await writeTextFile(file(meta.slotId, META_EXT), JSON.stringify(meta), inAppData);
  },

  async remove(slotId) {
    for (const ext of ['.sav', '.bak', '.tmp', '.json', META_EXT]) {
      if (await exists(file(slotId, ext), inAppData)) await remove(file(slotId, ext), inAppData);
    }
  },
};
