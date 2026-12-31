import {
  ManagerAvatarConfig,
  ManagerBeardStyle,
  ManagerFaceShape,
  ManagerHairStyle,
  ManagerOutfit,
} from '../types';
import { COACH_FACE_PRESETS, CoachFacePreset } from './managerEngine';

export type AvatarSource = 'model' | 'custom' | 'photo';

export const SKIN_TONES = ['#f5d0b5', '#e8be9e', '#d2996c', '#a86b42', '#6e4228', '#4a2c1a'];
export const HAIR_COLORS = [
  '#1c1917', '#2c1e16', '#78350f', '#a8451f', '#ca8a04', '#e0b973', '#94a3b8', '#e2e8f0',
];
const LIGHT_HAIR = ['#a8451f', '#ca8a04', '#e0b973'];

export const FACE_OPTIONS: [ManagerFaceShape, string][] = [
  ['oval', 'Ovale'],
  ['round', 'Tondo'],
  ['square', 'Squadrato'],
];
export const HAIR_OPTIONS: [ManagerHairStyle, string][] = [
  ['buzz', 'Rasati'],
  ['short', 'Corti'],
  ['classic', 'Con riga'],
  ['slicked', 'All’indietro'],
  ['curly', 'Ricci'],
  ['long', 'Lunghi'],
  ['receding', 'Stempiato'],
  ['bald', 'Calvo'],
];
export const BEARD_OPTIONS: [ManagerBeardStyle, string][] = [
  ['none', 'Senza'],
  ['stubble', 'Corta'],
  ['full', 'Folta'],
  ['goatee', 'Pizzetto'],
  ['mustache', 'Baffi'],
];
export const OUTFIT_OPTIONS: [ManagerOutfit, string][] = [
  ['suit', 'Completo'],
  ['blazer', 'Giacca'],
  ['sweater', 'Dolcevita'],
  ['polo', 'Polo club'],
  ['tracksuit', 'Tuta club'],
];

/** Da dove viene il ritratto: la foto caricata prevale sul modello, il modello sul disegno. */
export function getAvatarSource(avatar: ManagerAvatarConfig): AvatarSource {
  if (avatar.customPhotoDataUrl) return 'photo';
  return avatar.coachPresetId ? 'model' : 'custom';
}

/** Passa al ritratto disegnato mantenendo i tratti attuali, con eventuali modifiche. */
export function toCustomAvatar(
  avatar: ManagerAvatarConfig,
  patch: Partial<ManagerAvatarConfig> = {}
): ManagerAvatarConfig {
  return { ...avatar, ...patch, customPhotoDataUrl: undefined, coachPresetId: undefined };
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const colorDistance = (a: string, b: string) => {
  const other = channels(b);
  return channels(a).reduce((sum, c, i) => sum + Math.abs(c - other[i]), 0) / 765;
};

/** Figura intera per lo spogliatoio: il modello scelto oppure quello che somiglia di più. */
export function getCoachFigure(avatar: ManagerAvatarConfig): CoachFacePreset {
  const chosen = COACH_FACE_PRESETS.find((p) => p.id === avatar.coachPresetId);
  if (chosen) return chosen;
  const distance = ({ avatar: model }: CoachFacePreset) =>
    colorDistance(avatar.skinTone, model.skinTone) * 8 +
    ((avatar.hairStyle === 'bald') !== (model.hairStyle === 'bald') ? 2 : 0) +
    (avatar.hairStyle !== model.hairStyle ? 0.5 : 0) +
    (avatar.hairStyle === 'bald' ? 0 : colorDistance(avatar.hairColor, model.hairColor) * 2) +
    ((avatar.beardStyle === 'none') !== (model.beardStyle === 'none') ? 1 : 0) +
    (avatar.glasses !== model.glasses ? 1 : 0) +
    (avatar.outfit !== model.outfit ? 0.75 : 0);
  return COACH_FACE_PRESETS.reduce((best, p) => (distance(p) < distance(best) ? p : best));
}

export function createRandomAvatar(random: () => number = Math.random): ManagerAvatarConfig {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const skinTone = pick(SKIN_TONES);
  // Biondi e rossi solo sulle carnagioni chiare; a mano resta possibile ogni abbinamento
  const hairColors =
    SKIN_TONES.indexOf(skinTone) < 2 ? HAIR_COLORS : HAIR_COLORS.filter((c) => !LIGHT_HAIR.includes(c));
  return {
    skinTone,
    faceShape: pick(FACE_OPTIONS)[0],
    hairStyle: pick(HAIR_OPTIONS)[0],
    hairColor: pick(hairColors),
    beardStyle: pick(BEARD_OPTIONS)[0],
    glasses: random() < 0.35,
    outfit: pick(OUTFIT_OPTIONS)[0],
  };
}
