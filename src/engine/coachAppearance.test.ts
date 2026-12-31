import { describe, expect, it } from 'vitest';
import {
  createRandomAvatar,
  getAvatarSource,
  getCoachFigure,
  HAIR_COLORS,
  SKIN_TONES,
  toCustomAvatar,
} from './coachAppearance';
import { COACH_FACE_PRESETS, DEFAULT_AVATAR } from './managerEngine';

describe('Aspetto dell’allenatore', () => {
  it('modificare un tratto passa dal modello (o dalla foto) al ritratto disegnato', () => {
    expect(getAvatarSource(DEFAULT_AVATAR)).toBe('model');
    const withPhoto = { ...DEFAULT_AVATAR, customPhotoDataUrl: 'data:image/png;base64,x' };
    expect(getAvatarSource(withPhoto)).toBe('photo');
    const custom = toCustomAvatar(withPhoto, { hairStyle: 'curly' });
    expect(getAvatarSource(custom)).toBe('custom');
    expect(custom).toMatchObject({ hairStyle: 'curly', skinTone: DEFAULT_AVATAR.skinTone });
  });

  it('nello spogliatoio usa il modello scelto o quello più somigliante', () => {
    for (const preset of COACH_FACE_PRESETS) {
      expect(getCoachFigure(preset.avatar).id).toBe(preset.id);
      expect(getCoachFigure(toCustomAvatar(preset.avatar)).id).toBe(preset.id);
    }
  });

  it('il ritratto casuale usa solo colori presenti tra le scelte', () => {
    for (let i = 0; i < 50; i += 1) {
      const avatar = createRandomAvatar();
      expect(SKIN_TONES).toContain(avatar.skinTone);
      expect(HAIR_COLORS).toContain(avatar.hairColor);
      expect(getAvatarSource(avatar)).toBe('custom');
    }
  });
});
