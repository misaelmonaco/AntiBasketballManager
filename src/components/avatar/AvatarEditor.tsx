import React, { useState } from 'react';
import { Check, Dices, Glasses, ImageUp } from 'lucide-react';
import {
  AvatarSource,
  BEARD_OPTIONS,
  createRandomAvatar,
  FACE_OPTIONS,
  getAvatarSource,
  HAIR_COLORS,
  HAIR_OPTIONS,
  OUTFIT_OPTIONS,
  SKIN_TONES,
  toCustomAvatar,
} from '../../engine/coachAppearance';
import { COACH_FACE_PRESETS } from '../../engine/managerEngine';
import { ManagerAvatarConfig } from '../../types';
import { ManagerAvatar } from '../ManagerAvatar';

const SOURCE_TABS: [AvatarSource, string][] = [
  ['model', 'Modelli pronti'],
  ['custom', 'Crea il tuo'],
  ['photo', 'La tua foto'],
];

const tileClass = (selected: boolean) =>
  `rounded-xl border transition-colors cursor-pointer ${
    selected
      ? 'bg-orange-500/15 border-orange-500 text-orange-200'
      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-orange-500/40'
  }`;

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <div className="text-xs font-semibold text-slate-400 mb-1.5">{label}</div>
    {children}
  </div>
);

const Swatches: React.FC<{
  label: string;
  colors: string[];
  value: string;
  onPick: (color: string) => void;
}> = ({ label, colors, value, onPick }) => (
  <Field label={label}>
    <div className="flex flex-wrap gap-2">
      {colors.map((color, idx) => (
        <button
          key={color}
          type="button"
          onClick={() => onPick(color)}
          aria-label={`${label} ${idx + 1}`}
          aria-pressed={value === color}
          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
            value === color ? 'border-orange-400 ring-2 ring-orange-500/40' : 'border-slate-700'
          }`}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  </Field>
);

interface AvatarEditorProps {
  avatar: ManagerAvatarConfig;
  clubColor?: string;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onAvatarChange: React.Dispatch<React.SetStateAction<ManagerAvatarConfig>>;
  onUploadPhoto: () => void;
  onBrowserFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const AvatarEditor: React.FC<AvatarEditorProps> = ({
  avatar,
  clubColor,
  fileInputRef,
  onAvatarChange,
  onUploadPhoto,
  onBrowserFileChange,
}) => {
  const source = getAvatarSource(avatar);
  const [tab, setTab] = useState<AvatarSource>(source);
  // La foto tolta passando a un altro ritratto si può riprendere finché l'editor è aperto
  const [lastPhoto, setLastPhoto] = useState(avatar.customPhotoDataUrl);
  const photo = avatar.customPhotoDataUrl ?? lastPhoto;

  const openTab = (next: AvatarSource) => {
    if (avatar.customPhotoDataUrl) setLastPhoto(avatar.customPhotoDataUrl);
    if (next === 'custom') onAvatarChange((a) => toCustomAvatar(a));
    setTab(next);
  };
  const setTrait = (patch: Partial<ManagerAvatarConfig>) =>
    onAvatarChange((a) => toCustomAvatar(a, patch));

  /** Ogni scelta mostra il ritratto attuale con quel solo tratto cambiato. */
  const traitTiles = <K extends 'faceShape' | 'hairStyle' | 'beardStyle' | 'outfit'>(
    label: string,
    key: K,
    options: [NonNullable<ManagerAvatarConfig[K]>, string][],
    current: ManagerAvatarConfig[K]
  ) => (
    <Field label={label}>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, name]) => {
          const patch = { [key]: id } as Partial<ManagerAvatarConfig>;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={current === id}
              onClick={() => setTrait(patch)}
              className={`w-[76px] p-1.5 flex flex-col items-center gap-1 ${tileClass(current === id)}`}
            >
              <ManagerAvatar avatar={toCustomAvatar(avatar, patch)} clubColor={clubColor} size="md" />
              <span className="text-[11px] font-semibold leading-tight">{name}</span>
            </button>
          );
        })}
      </div>
    </Field>
  );

  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-extrabold text-white">Aspetto</h3>
        <div className="fm-tabs">
          {SOURCE_TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => openTab(id)}
              className={`fm-tab cursor-pointer ${tab === id ? 'fm-tab-active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'model' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {COACH_FACE_PRESETS.map((preset) => {
            const selected = source === 'model' && avatar.coachPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  if (avatar.customPhotoDataUrl) setLastPhoto(avatar.customPhotoDataUrl);
                  onAvatarChange({ ...preset.avatar });
                }}
                className={`relative p-3 flex flex-col items-center gap-2 text-center ${tileClass(selected)}`}
              >
                {selected && <Check className="absolute top-2 right-2 w-4 h-4 text-orange-400" />}
                <img
                  src={preset.thumbPath}
                  alt=""
                  className="w-24 h-24 rounded-xl object-cover object-top border border-white/15"
                />
                <span>
                  <span className="block text-xs font-bold text-white">{preset.label}</span>
                  <span className="block text-[11px] text-slate-400">{preset.subtitle}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'custom' && (
        <div className="flex flex-col sm:flex-row gap-5">
          <div className="sm:w-40 shrink-0 space-y-2.5 sm:sticky sm:top-0 self-start">
            <ManagerAvatar avatar={avatar} clubColor={clubColor} size="2xl" />
            <button
              type="button"
              onClick={() => onAvatarChange(createRandomAvatar())}
              className="w-40 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <Dices className="w-4 h-4 text-orange-400" />
              Aspetto casuale
            </button>
          </div>
          <div className="flex-1 min-w-0 space-y-4">
            <Swatches
              label="Carnagione"
              colors={SKIN_TONES}
              value={avatar.skinTone}
              onPick={(skinTone) => setTrait({ skinTone })}
            />
            <Swatches
              label="Colore di capelli e barba"
              colors={HAIR_COLORS}
              value={avatar.hairColor}
              onPick={(hairColor) => setTrait({ hairColor })}
            />
            {traitTiles('Viso', 'faceShape', FACE_OPTIONS, avatar.faceShape ?? 'oval')}
            {traitTiles('Capelli', 'hairStyle', HAIR_OPTIONS, avatar.hairStyle)}
            {traitTiles('Barba', 'beardStyle', BEARD_OPTIONS, avatar.beardStyle)}
            {traitTiles('Abbigliamento', 'outfit', OUTFIT_OPTIONS, avatar.outfit)}
            <button
              type="button"
              aria-pressed={avatar.glasses}
              onClick={() => setTrait({ glasses: !avatar.glasses })}
              className={`flex items-center gap-2 px-3 py-2 text-xs font-bold ${tileClass(avatar.glasses)}`}
            >
              <Glasses className="w-4 h-4" />
              Occhiali: {avatar.glasses ? 'sì' : 'no'}
            </button>
          </div>
        </div>
      )}

      {tab === 'photo' && (
        <div className="flex items-center gap-5">
          {photo && (
            <ManagerAvatar avatar={{ ...avatar, customPhotoDataUrl: photo }} size="2xl" />
          )}
          <div className="space-y-3">
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              Scegli un’immagine dal computer: viene ritagliata quadrata e resta solo nei tuoi
              salvataggi.
            </p>
            <div className="flex flex-wrap gap-2">
              {photo && source !== 'photo' && (
                <button
                  type="button"
                  onClick={() => onAvatarChange((a) => ({ ...a, customPhotoDataUrl: photo }))}
                  className="fm-btn-primary px-3 py-2 rounded-xl text-xs cursor-pointer"
                >
                  Usa questa foto
                </button>
              )}
              <button
                type="button"
                onClick={onUploadPhoto}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <ImageUp className="w-4 h-4 text-orange-400" />
                {photo ? 'Cambia foto' : 'Carica una foto'}
              </button>
            </div>
          </div>
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={onBrowserFileChange}
        className="hidden"
      />
    </div>
  );
};
