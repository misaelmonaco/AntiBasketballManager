import React, { useEffect, useState } from 'react';
import { Check, Palette, RotateCcw, Shield } from 'lucide-react';
import { Team } from '../../types';
import { ClubBadge } from '../ClubBadge';

interface Props {
  team: Team;
  onSaveIdentity: (patch: {
    name: string;
    shortName: string;
    city: string;
    arena: string;
    primaryColor: string;
    secondaryColor: string;
  }) => void;
}

const CLUB_COLOR_PRESETS: { label: string; primary: string; secondary: string }[] = [
  { label: 'Rosso & Bianco', primary: '#dc2626', secondary: '#ffffff' },
  { label: 'Bianco & Nero', primary: '#1e293b', secondary: '#f8fafc' },
  { label: 'Oro & Blu Notte', primary: '#1e3a8a', secondary: '#f59e0b' },
  { label: 'Arancio & Nero', primary: '#ea580c', secondary: '#0f172a' },
  { label: 'Verde & Oro', primary: '#15803d', secondary: '#facc15' },
  { label: 'Granata & Celeste', primary: '#881337', secondary: '#38bdf8' },
];

export const ClubIdentityCard: React.FC<Props> = ({ team, onSaveIdentity }) => {
  const [name, setName] = useState(team.name);
  const [shortName, setShortName] = useState(team.shortName);
  const [city, setCity] = useState(team.city);
  const [arena, setArena] = useState(team.arena);
  const [primaryColor, setPrimaryColor] = useState(team.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(team.secondaryColor);

  useEffect(() => {
    setName(team.name);
    setShortName(team.shortName);
    setCity(team.city);
    setArena(team.arena);
    setPrimaryColor(team.primaryColor);
    setSecondaryColor(team.secondaryColor);
  }, [
    team.id,
    team.name,
    team.shortName,
    team.city,
    team.arena,
    team.primaryColor,
    team.secondaryColor,
  ]);

  const hasChanges =
    name.trim() !== team.name ||
    shortName.trim().toUpperCase() !== team.shortName ||
    city.trim() !== team.city ||
    arena.trim() !== team.arena ||
    primaryColor !== team.primaryColor ||
    secondaryColor !== team.secondaryColor;

  const handleReset = () => {
    setName(team.name);
    setShortName(team.shortName);
    setCity(team.city);
    setArena(team.arena);
    setPrimaryColor(team.primaryColor);
    setSecondaryColor(team.secondaryColor);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) return;
    onSaveIdentity({
      name,
      shortName,
      city,
      arena,
      primaryColor,
      secondaryColor,
    });
  };

  return (
    <form
      onSubmit={handleSave}
      className="fm-card rounded-2xl p-5 border border-white/10 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            Identità &amp; Colori Societari
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Personalizza nome del club, sigla, città, palazzetto e colori sociali (aggiorna subito stemma e tema dell’interfaccia).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasChanges && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ripristina
            </button>
          )}
          <button
            type="submit"
            disabled={!hasChanges}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-extrabold cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            Salva Identità Club
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Live Crest & Colors Preview */}
        <div
          className="lg:col-span-4 rounded-xl border border-white/15 p-4 space-y-3"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}55 0%, rgba(12,18,34,0.95) 68%)`,
          }}
        >
          <div className="flex items-center gap-3">
            <ClubBadge
              shortName={shortName.trim().toUpperCase().slice(0, 4) || team.shortName}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              size="md"
            />
            <div className="min-w-0">
              <div className="text-sm font-black text-white truncate">
                {name.trim() || team.name}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {city.trim() || team.city} • {arena.trim() || team.arena}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-200 font-semibold cursor-pointer">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-7 h-7 rounded-lg border border-white/20 bg-transparent cursor-pointer"
              />
              Primario
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-200 font-semibold cursor-pointer">
              <input
                type="color"
                value={secondaryColor}
                onChange={(e) => setSecondaryColor(e.target.value)}
                className="w-7 h-7 rounded-lg border border-white/20 bg-transparent cursor-pointer"
              />
              Secondario
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
            {CLUB_COLOR_PRESETS.map((cp) => (
              <button
                key={cp.label}
                type="button"
                title={cp.label}
                onClick={() => {
                  setPrimaryColor(cp.primary);
                  setSecondaryColor(cp.secondary);
                }}
                className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-white/10 cursor-pointer"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/30"
                  style={{ backgroundColor: cp.primary }}
                />
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/30"
                  style={{ backgroundColor: cp.secondary }}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Inputs */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              Nome Società
            </label>
            <input
              type="text"
              maxLength={36}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-orange-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              Sigla (2-4 lett.)
            </label>
            <input
              type="text"
              maxLength={4}
              value={shortName}
              onChange={(e) => setShortName(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono font-black text-orange-300 uppercase focus:outline-none focus:border-orange-500"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              Città
            </label>
            <input
              type="text"
              maxLength={28}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:border-orange-500"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              Nome Palazzetto
            </label>
            <input
              type="text"
              maxLength={44}
              value={arena}
              onChange={(e) => setArena(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:border-orange-500"
            />
          </div>
        </div>
      </div>
    </form>
  );
};
