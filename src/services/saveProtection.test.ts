import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computePlayerSeasonHighs } from '../engine/careerStatsUtils';
import { compactGameLog, compactTeamDetails } from '../engine/saveCompaction';
import { canAutosave, isAutosaveDue } from '../store/autosave';
import { useGameStore } from '../store/gameStore';
import { CareerSave, PlayerGameLogEntry } from '../types';
import { decodeSave, encodeSave } from './saves/saveCodec';
import {
  deleteSaveSlot,
  isCareerSaved,
  listSaveSlots,
  loadSaveSlot,
  saveCareerToSlot,
} from './saveService';

/** Disco finto dell'app desktop. */
const disk = vi.hoisted(() => ({
  files: new Map<string, Uint8Array>(),
  reads: [] as string[],
  failRename: false,
}));

vi.mock('@tauri-apps/plugin-fs', () => ({
  BaseDirectory: { AppLocalData: 1 },
  exists: async (path: string) => path === 'saves' || disk.files.has(path),
  mkdir: async () => {},
  readDir: async (dir: string) =>
    [...disk.files.keys()]
      .filter((p) => p.startsWith(`${dir}/`))
      .map((p) => ({ name: p.slice(dir.length + 1), isFile: true })),
  readFile: async (path: string) => {
    disk.reads.push(path);
    return disk.files.get(path)!;
  },
  readTextFile: async (path: string) => new TextDecoder().decode(disk.files.get(path)),
  writeFile: async (path: string, data: Uint8Array) => void disk.files.set(path, data),
  writeTextFile: async (path: string, text: string) =>
    void disk.files.set(path, new TextEncoder().encode(text)),
  remove: async (path: string) => void disk.files.delete(path),
  rename: async (from: string, to: string) => {
    if (disk.failRename) throw new Error('disco pieno');
    disk.files.set(to, disk.files.get(from)!);
    disk.files.delete(from);
  },
}));

const broken = new TextEncoder().encode('{"teams": [');

async function newCareer(): Promise<CareerSave> {
  await useGameStore.getState().startNewCareer('ita_lba_milano_rossi', 'Coach Test', 'Prova');
  return useGameStore.getState().career!;
}

describe('Protezione dei salvataggi (app desktop)', { timeout: 60000 }, () => {
  let career: CareerSave;
  const path = (ext: string) => `saves/${career.slotId}${ext}`;

  beforeEach(async () => {
    career = await newCareer();
    disk.files.clear();
    disk.reads = [];
    disk.failRename = false;
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('salva, elenca senza aprire la carriera e ricarica gli stessi dati', async () => {
    expect(isCareerSaved(career)).toBe(false);
    await saveCareerToSlot(career);
    expect(isCareerSaved(career)).toBe(true);

    const [slot] = await listSaveSlots();
    expect(slot).toMatchObject({ slotId: career.slotId, slotName: 'Prova', hasBackup: false });
    expect(disk.reads).toEqual([]);

    const loaded = await loadSaveSlot(career.slotId);
    expect(loaded?.version).toBe('current');
    expect(loaded?.career.teams.length).toBe(career.teams.length);
    expect(loaded?.career.userTeamId).toBe(career.userTeamId);
  });

  it('se il salvataggio è rovinato riprende dalla versione precedente', async () => {
    await saveCareerToSlot({ ...career, currentRound: 3 });
    await saveCareerToSlot({ ...career, currentRound: 4 });
    expect((await loadSaveSlot(career.slotId, 'backup'))?.career.currentRound).toBe(3);

    disk.files.set(path('.sav'), broken);
    const loaded = await loadSaveSlot(career.slotId);
    expect(loaded?.version).toBe('backup');
    expect(loaded?.career.currentRound).toBe(3);

    // Il file rovinato non prende il posto della copia buona
    await saveCareerToSlot({ ...career, currentRound: 5 });
    expect((await loadSaveSlot(career.slotId))?.career.currentRound).toBe(5);
    expect((await loadSaveSlot(career.slotId, 'backup'))?.career.currentRound).toBe(3);
  });

  it('mostra tra le carriere quelle illeggibili, segnate come danneggiate', async () => {
    disk.files.set('saves/slot_rotto.json', broken);
    const [slot] = await listSaveSlots();
    expect(slot).toMatchObject({ slotId: 'slot_rotto', damaged: true });
    expect(await loadSaveSlot('slot_rotto')).toBeNull();
    await deleteSaveSlot('slot_rotto');
    expect(await listSaveSlots()).toEqual([]);
  });

  it('apre i vecchi .json e li tiene come copia di riserva', async () => {
    disk.files.set(path('.json'), new TextEncoder().encode(JSON.stringify(career)));
    expect((await listSaveSlots())[0].slotName).toBe('Prova');
    await saveCareerToSlot({ ...career, currentRound: 2 });
    expect(disk.files.has(path('.json'))).toBe(false);
    expect((await loadSaveSlot(career.slotId))?.career.currentRound).toBe(2);
    expect((await loadSaveSlot(career.slotId, 'backup'))?.career.currentRound).toBe(
      career.currentRound
    );
  });

  it('una scrittura fallita non tocca il salvataggio buono e avvisa l’utente', async () => {
    await saveCareerToSlot({ ...career, currentRound: 5 });
    disk.failRename = true;
    useGameStore.setState({ career: { ...career, currentRound: 6 } });
    expect(await useGameStore.getState().saveCurrentCareer()).toBe(false);
    expect(useGameStore.getState().toast).toContain('non riuscito');
    expect(isCareerSaved(useGameStore.getState().career!)).toBe(false);
    expect((await loadSaveSlot(career.slotId))?.career.currentRound).toBe(5);
  });
});

describe('Peso dei salvataggi', { timeout: 60000 }, () => {
  it('comprime senza perdite e legge anche il JSON semplice', async () => {
    const career = await newCareer();
    const bytes = await encodeSave(career);
    const plain = JSON.stringify(career);
    expect(bytes.length).toBeLessThan(plain.length * 0.2);
    expect(await decodeSave(bytes)).toEqual(JSON.parse(plain));
    expect(await decodeSave(new TextEncoder().encode(plain))).toEqual(JSON.parse(plain));
  });

  it('accorcia il registro partite senza cambiare i massimi stagionali', () => {
    const log = Array.from({ length: 34 }, (_, i) => ({
      gameId: `g${i}`,
      points: (i * 7) % 31,
      minutes: 10 + ((i * 5) % 28),
      rebounds: (i * 3) % 13,
      oreb: i % 4,
      dreb: (i * 3) % 9,
      assists: (i * 11) % 12,
      steals: i % 5,
      blocks: (i * 2) % 5,
      turnovers: (i * 3) % 7,
      pir: ((i * 13) % 40) - 5,
      fgm: i % 9,
      fga: 6 + (i % 11),
      tpm: i % 4,
      tpa: i % 8,
      ftm: i % 5,
      fta: i % 7,
    })) as PlayerGameLogEntry[];
    const short = compactGameLog(log);
    expect(short.length).toBeLessThan(20);
    expect(short.slice(0, 5)).toEqual(log.slice(0, 5));
    expect(computePlayerSeasonHighs(short)).toEqual(computePlayerSeasonHighs(log));
  });

  it('non tocca i giocatori del campionato dell’utente', async () => {
    const career = await newCareer();
    const shots = [{ hx: 1, hy: 1, made: true, pts: 2 as const }];
    const teams = career.teams.map((t) => ({
      ...t,
      roster: t.roster.map((p) => ({
        ...p,
        seasonStats: { ...p.seasonStats, shotChart: shots },
      })),
    }));
    for (const team of compactTeamDetails(teams, career.userTeamId)) {
      const kept = team.roster.every((p) => p.seasonStats.shotChart?.length === 1);
      if (team.roster.length > 0) expect(kept).toBe(team.leagueId === 'ITA_LBA');
    }
  });
});

describe('Salvataggio automatico', () => {
  const saved = {
    slotId: 's',
    currentRound: 4,
    phase: 'regular',
    seasonYear: 2026,
    userTeamId: 't',
    currentDate: '2026-11-01',
  } as CareerSave;

  it('scatta a giornata, fase o settimana nuove, non a ogni modifica', () => {
    expect(isAutosaveDue(saved, { ...saved })).toBe(false);
    expect(isAutosaveDue(saved, { ...saved, currentDate: '2026-11-04' })).toBe(false);
    expect(isAutosaveDue(saved, { ...saved, currentDate: '2026-11-08' })).toBe(true);
    expect(isAutosaveDue(saved, { ...saved, currentRound: 5 })).toBe(true);
    expect(isAutosaveDue(saved, { ...saved, phase: 'playoffs' })).toBe(true);
    expect(isAutosaveDue(saved, { ...saved, slotId: 'altro', currentRound: 9 })).toBe(false);
  });

  it('non scatta a metà partita, durante la simulazione o con un esonero in sospeso', () => {
    const idle = { career: saved, liveMatch: null, fastSimTarget: null, firingContext: null };
    expect(canAutosave(idle)).toBe(true);
    expect(canAutosave({ ...idle, liveMatch: {} as never })).toBe(false);
    expect(canAutosave({ ...idle, fastSimTarget: {} as never })).toBe(false);
    expect(canAutosave({ ...idle, firingContext: {} as never })).toBe(false);
    expect(canAutosave({ ...idle, career: null })).toBe(false);
  });
});
