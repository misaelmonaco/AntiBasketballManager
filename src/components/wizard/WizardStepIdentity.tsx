import React from 'react';
import { Dices } from 'lucide-react';
import { ALL_NATIONALITIES, ManagerAvatarConfig, Nationality } from '../../types';
import { NAME_POOLS } from '../../data/playerNames';
import { COUNTRY_NAMES, CountryFlag } from '../CountryFlag';
import { AvatarEditor } from '../avatar/AvatarEditor';

const NATIONALITIES = [...ALL_NATIONALITIES].sort((a, b) =>
  (COUNTRY_NAMES[a] ?? a).localeCompare(COUNTRY_NAMES[b] ?? b, 'it')
);

const pickOne = (list: string[]) => list[Math.floor(Math.random() * list.length)];

interface WizardStepIdentityProps {
  firstName: string;
  lastName: string;
  age: number;
  nationality: Nationality;
  avatar: ManagerAvatarConfig;
  clubColor?: string;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onFirstNameChange: (v: string) => void;
  onLastNameChange: (v: string) => void;
  onAgeChange: (v: number) => void;
  onNationalityChange: (v: Nationality) => void;
  onAvatarChange: React.Dispatch<React.SetStateAction<ManagerAvatarConfig>>;
  onUploadPhoto: () => void;
  onBrowserFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const WizardStepIdentity: React.FC<WizardStepIdentityProps> = ({
  firstName,
  lastName,
  age,
  nationality,
  avatar,
  clubColor,
  fileInputRef,
  onFirstNameChange,
  onLastNameChange,
  onAgeChange,
  onNationalityChange,
  onAvatarChange,
  onUploadPhoto,
  onBrowserFileChange,
}) => (
  <>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label className="block text-xs font-semibold text-slate-400 mb-1">Nome</label>
        <input
          value={firstName}
          onChange={(e) => onFirstNameChange(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-orange-500"
        />
      </div>
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-slate-400 mb-1">
          <span>Cognome</span>
          <button
            type="button"
            onClick={() => {
              onFirstNameChange(pickOne(NAME_POOLS[nationality].first));
              onLastNameChange(pickOne(NAME_POOLS[nationality].last));
            }}
            title="Propone un nome e un cognome della nazionalità scelta"
            className="flex items-center gap-1 text-orange-400 hover:text-orange-300 cursor-pointer"
          >
            <Dices className="w-3.5 h-3.5" />
            Nome casuale
          </button>
        </div>
        <input
          value={lastName}
          onChange={(e) => onLastNameChange(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-orange-500"
        />
      </div>

      <div>
        <div className="flex justify-between text-xs font-semibold text-slate-400 mb-1">
          <span>Età</span>
          <span className="text-orange-400 font-bold">{age} anni</span>
        </div>
        <input
          type="range"
          min={30}
          max={68}
          value={age}
          onChange={(e) => onAgeChange(Number(e.target.value))}
          className="w-full accent-orange-500 cursor-pointer mt-2"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-400 mb-1">Nazionalità</label>
        <div className="flex items-center gap-2.5">
          <CountryFlag nationality={nationality} size="lg" />
          <select
            value={nationality}
            onChange={(e) => onNationalityChange(e.target.value as Nationality)}
            className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-orange-500"
          >
            {NATIONALITIES.map((nat) => (
              <option key={nat} value={nat}>
                {COUNTRY_NAMES[nat] ?? nat} ({nat})
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>

    <AvatarEditor
      avatar={avatar}
      clubColor={clubColor}
      fileInputRef={fileInputRef}
      onAvatarChange={onAvatarChange}
      onUploadPhoto={onUploadPhoto}
      onBrowserFileChange={onBrowserFileChange}
    />
  </>
);
