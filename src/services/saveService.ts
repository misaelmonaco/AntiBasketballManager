import { readFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { open, save } from '@tauri-apps/plugin-dialog';
import { CareerSave, SaveSlotMeta } from '../types';
import { packSaveData, unpackSaveData } from '../engine/saveCompaction';
import { migrateCareerSave } from '../engine/saveMigration';
import { browserStorage } from './saves/browserStorage';
import { desktopStorage } from './saves/desktopStorage';
import { decodeSave, encodeSave } from './saves/saveCodec';
import { SaveStorage, SaveVersion } from './saves/saveStorage';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** `null` fuori da app e browser (test): lì non si salva nulla. */
function getStorage(): SaveStorage | null {
  if (isTauriRuntime()) return desktopStorage;
  return typeof window !== 'undefined' && window.indexedDB ? browserStorage : null;
}

export function parseAndMigrateCareerSave(raw: unknown): CareerSave | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const candidate = raw as Partial<CareerSave>;
  if (!candidate.teams) return null;
  const unpacked = unpackSaveData(candidate) as Partial<CareerSave>;
  if (!Array.isArray(unpacked.teams) || unpacked.teams.length === 0) return null;
  return migrateCareerSave(unpacked as CareerSave);
}

function toMeta(saveData: CareerSave): SaveSlotMeta {
  const teams = saveData.teams ?? [];
  const userTeam = teams.find((t) => t.id === saveData.userTeamId);
  return {
    slotId: saveData.slotId || 'slot_migrated',
    slotName: saveData.slotName || 'Carriera',
    savedAt: saveData.savedAt || new Date().toISOString(),
    managerName: saveData.managerName || 'Coach',
    teamName: saveData.observerMode
      ? 'Modalità Simulazione'
      : userTeam?.name ?? saveData.userTeamId ?? 'Club',
    seasonYear: saveData.seasonYear ?? 2026,
    currentRound: saveData.currentRound ?? 1,
    phase: saveData.phase ?? 'regular',
  };
}

async function readCareer(
  storage: SaveStorage,
  slotId: string,
  version: SaveVersion
): Promise<CareerSave | null> {
  try {
    const raw = await storage.read(slotId, version);
    return parseAndMigrateCareerSave(raw instanceof Uint8Array ? await decodeSave(raw) : raw);
  } catch (err) {
    console.error(`Salvataggio illeggibile (${slotId}, ${version}):`, err);
    return null;
  }
}

/** Elenco delle carriere. Quelle illeggibili restano visibili, segnate come danneggiate. */
export async function listSaveSlots(): Promise<SaveSlotMeta[]> {
  const storage = getStorage();
  if (!storage) return [];
  const metas: SaveSlotMeta[] = [];
  for (const { slotId, meta, hasBackup } of await storage.list()) {
    if (meta) {
      metas.push({ ...meta, hasBackup });
      continue;
    }
    const career =
      (await readCareer(storage, slotId, 'current')) ??
      (hasBackup ? await readCareer(storage, slotId, 'backup') : null);
    if (career) {
      const rebuilt = { ...toMeta(career), slotId, hasBackup };
      metas.push(rebuilt);
      await storage.writeMeta(rebuilt).catch(() => {});
    } else {
      metas.push({
        slotId,
        slotName: 'Salvataggio danneggiato',
        savedAt: '',
        managerName: '',
        teamName: '',
        seasonYear: 0,
        currentRound: 0,
        phase: 'regular',
        damaged: true,
      });
    }
  }
  return metas.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

let lastSaved: CareerSave | null = null;
/** Slot ripresi dalla copia di riserva perché il salvataggio era rovinato */
const recoveredSlots = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();

/** Le scritture vanno una alla volta: due salvataggi ravvicinati non si pestano i piedi. */
function enqueue<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => {});
  return next;
}

/** Vero se la carriera, così com'è, è già su disco. */
export const isCareerSaved = (career: CareerSave) => career === lastSaved;

export function markCareerSaved(career: CareerSave | null): void {
  lastSaved = career;
}

export async function saveCareerToSlot(career: CareerSave): Promise<void> {
  const payload: CareerSave = migrateCareerSave({
    ...career,
    savedAt: new Date().toISOString(),
  });
  const storage = getStorage();
  if (!storage) return;
  await enqueue(async () => {
    const { slotId } = payload;
    await storage.write(toMeta(payload), await encodeSave(payload), recoveredSlots.has(slotId));
    recoveredSlots.delete(slotId);
    markCareerSaved(career);
  });
}

/** Carica lo slot; se è illeggibile ripiega sulla copia di riserva. */
export async function loadSaveSlot(
  slotId: string,
  version: SaveVersion = 'current'
): Promise<{ career: CareerSave; version: SaveVersion } | null> {
  const storage = getStorage();
  if (!storage) return null;
  for (const candidate of version === 'current' ? (['current', 'backup'] as const) : [version]) {
    const career = await readCareer(storage, slotId, candidate);
    if (!career) continue;
    if (candidate !== version) recoveredSlots.add(slotId);
    return { career, version: candidate };
  }
  return null;
}

export async function loadCareerFromSlot(slotId: string): Promise<CareerSave | null> {
  return (await loadSaveSlot(slotId))?.career ?? null;
}

export async function deleteSaveSlot(slotId: string): Promise<void> {
  const storage = getStorage();
  if (storage) await enqueue(() => storage.remove(slotId));
}

/** Esporta in JSON semplice, leggibile anche dalle versioni precedenti del gioco. */
export async function exportCareerToFileDialog(career: CareerSave): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  const migrated = migrateCareerSave(career);
  const targetPath = await save({
    defaultPath: `${migrated.slotName.replace(/\s+/g, '_')}.json`,
    filters: [{ name: 'Salvataggio Basket Manager', extensions: ['json'] }],
  });
  if (!targetPath) return false;
  await writeTextFile(targetPath, JSON.stringify(packSaveData(migrated)));
  return true;
}

export async function importCareerFromFileDialog(): Promise<CareerSave | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    multiple: false,
    filters: [{ name: 'Salvataggio Basket Manager', extensions: ['json', 'sav', 'bak'] }],
  });
  if (!selected || Array.isArray(selected)) return null;
  return parseAndMigrateCareerSave(await decodeSave(await readFile(selected)));
}

export async function pickManagerPhotoDialog(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    multiple: false,
    filters: [{ name: 'Immagini', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
  });
  if (!selected || Array.isArray(selected)) return null;
  const bytes = await readFile(selected);
  const ext = selected.split('.').pop()?.toLowerCase() ?? 'png';
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:${mime};base64,${btoa(binary)}`;
}
