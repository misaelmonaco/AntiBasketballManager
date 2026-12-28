const SOUND_ENABLED_KEY = 'bmi_sound_enabled_v1';
const SOUND_VOLUME_KEY = 'bmi_sound_volume_v1';

export interface SoundSettingsSnapshot {
  enabled: boolean;
  volume: number;
}

type SoundListener = (snap: SoundSettingsSnapshot) => void;
const listeners = new Set<SoundListener>();

let cachedEnabled: boolean | null = null;
let cachedVolume: number | null = null;
let audioCtx: AudioContext | null = null;
const lastPlayedAt = new Map<string, number>();

function readStorageBool(key: string, fallback: boolean): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
}

function readStorageNum(key: string, fallback: number): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, val: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // ignore storage errors
  }
}

export function getSoundSettings(): SoundSettingsSnapshot {
  if (cachedEnabled === null) {
    cachedEnabled = readStorageBool(SOUND_ENABLED_KEY, true);
  }
  if (cachedVolume === null) {
    cachedVolume = readStorageNum(SOUND_VOLUME_KEY, 0.55);
  }
  return {
    enabled: cachedEnabled,
    volume: cachedVolume,
  };
}

function notifySoundListeners(): void {
  const snap = getSoundSettings();
  for (const fn of listeners) fn(snap);
}

export function setSoundEnabled(enabled: boolean): void {
  cachedEnabled = enabled;
  writeStorage(SOUND_ENABLED_KEY, String(enabled));
  notifySoundListeners();
}

export function toggleSoundEnabled(): boolean {
  const next = !getSoundSettings().enabled;
  setSoundEnabled(next);
  return next;
}

export function setSoundVolume(volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume));
  cachedVolume = clamped;
  writeStorage(SOUND_VOLUME_KEY, String(clamped));
  notifySoundListeners();
}

export function subscribeSoundSettings(listener: SoundListener): () => void {
  listeners.add(listener);
  listener(getSoundSettings());
  return () => {
    listeners.delete(listener);
  };
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const { enabled } = getSoundSettings();
  if (!enabled) return null;

  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function canPlayRateLimited(tag: string, minIntervalMs: number): boolean {
  const now = Date.now();
  const prev = lastPlayedAt.get(tag) ?? 0;
  if (now - prev < minIntervalMs) return false;
  lastPlayedAt.set(tag, now);
  return true;
}

/** Sirena di fine quarto / fine partita (doppio oscillatore caldo da palazzetto) */
export function playBuzzer(): void {
  if (!canPlayRateLimited('buzzer', 500)) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const vol = getSoundSettings().volume * 0.24;
  const now = ctx.currentTime;

  for (const freq of [148, 222]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.01, vol), now + 0.03);
    gain.gain.setValueAtTime(Math.max(0.01, vol), now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.74);
  }
}

/** Fischio arbitrale breve */
export function playWhistle(): void {
  if (!canPlayRateLimited('whistle', 250)) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const vol = getSoundSettings().volume * 0.16;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(2850, now);
  lfo.frequency.setValueAtTime(34, now);
  lfoGain.gain.setValueAtTime(95, now);

  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.01, vol), now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

  osc.connect(gain);
  gain.connect(ctx.destination);
  lfo.start(now);
  osc.start(now);
  lfo.stop(now + 0.25);
  osc.stop(now + 0.25);
}

/** Fruscio della retina (white-noise band-pass breve) */
export function playSwish(): void {
  if (!canPlayRateLimited('swish', 220)) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const vol = getSoundSettings().volume * 0.22;
  const now = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * 0.18);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2400, now);
  filter.Q.setValueAtTime(1.4, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.01, vol), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

/** Boato del pubblico su tripla o schiacciata importante */
export function playCrowdRoar(): void {
  if (!canPlayRateLimited('roar', 700)) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const vol = getSoundSettings().volume * 0.25;
  const now = ctx.currentTime;
  const duration = 0.55;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(780, now);
  filter.frequency.linearRampToValueAtTime(1350, now + 0.18);
  filter.frequency.linearRampToValueAtTime(520, now + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.01, vol), now + 0.09);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

/** Segnale timeout dal tavolo */
export function playTimeoutHorn(): void {
  if (!canPlayRateLimited('timeout', 400)) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const vol = getSoundSettings().volume * 0.18;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(340, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.01, vol), now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.34);
}
