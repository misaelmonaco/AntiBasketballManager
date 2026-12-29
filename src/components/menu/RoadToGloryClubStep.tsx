import React from 'react';
import { CheckCircle2, Palette } from 'lucide-react';
import {
  ROAD_TO_GLORY_PROFILES,
  RoadToGloryProfileId,
} from '../../engine/customClubEngine';
import { MANAGER_PHILOSOPHIES } from '../../engine/managerEngine';
import { formatEuro } from '../../engine/ratings';
import { getLeagueConfig, SERIE_B2_LEAGUE_IDS, TeamTemplate } from '../../data/teams';
import { ManagerPhilosophy } from '../../types';
import { ClubBadge } from '../ClubBadge';

const COLOR_PRESETS: { label: string; primary: string; secondary: string }[] = [
  { label: 'Oro & Blu Notte', primary: '#1e3a8a', secondary: '#f59e0b' },
  { label: 'Rosso & Bianco', primary: '#dc2626', secondary: '#ffffff' },
  { label: 'Verde & Oro', primary: '#15803d', secondary: '#facc15' },
  { label: 'Arancio & Nero', primary: '#ea580c', secondary: '#0f172a' },
  { label: 'Viola & Argento', primary: '#7e22ce', secondary: '#e2e8f0' },
  { label: 'Granata & Celeste', primary: '#881337', secondary: '#38bdf8' },
];

interface RoadToGloryClubStepProps {
  clubName: string;
  onChangeClubName: (val: string) => void;
  shortName: string;
  onChangeShortName: (val: string) => void;
  city: string;
  onChangeCity: (val: string) => void;
  arena: string;
  onChangeArena: (val: string) => void;
  primaryColor: string;
  onChangePrimaryColor: (val: string) => void;
  secondaryColor: string;
  onChangeSecondaryColor: (val: string) => void;
  b2Clubs: TeamTemplate[];
  replaceTeamId: string;
  onChangeReplaceTeamId: (id: string) => void;
  replacedClub?: TeamTemplate;
  coachFirstName: string;
  onChangeCoachFirstName: (val: string) => void;
  coachLastName: string;
  onChangeCoachLastName: (val: string) => void;
  philosophy: ManagerPhilosophy;
  onChangePhilosophy: (val: ManagerPhilosophy) => void;
  profileId: RoadToGloryProfileId;
  onChangeProfile: (id: RoadToGloryProfileId) => void;
  slotName: string;
  onChangeSlotName: (val: string) => void;
}

export const RoadToGloryClubStep: React.FC<RoadToGloryClubStepProps> = ({
  clubName,
  onChangeClubName,
  shortName,
  onChangeShortName,
  city,
  onChangeCity,
  arena,
  onChangeArena,
  primaryColor,
  onChangePrimaryColor,
  secondaryColor,
  onChangeSecondaryColor,
  b2Clubs,
  replaceTeamId,
  onChangeReplaceTeamId,
  replacedClub,
  coachFirstName,
  onChangeCoachFirstName,
  coachLastName,
  onChangeCoachLastName,
  philosophy,
  onChangePhilosophy,
  profileId,
  onChangeProfile,
  slotName,
  onChangeSlotName,
}) => {
  const selectedDivision = replacedClub?.leagueId ?? SERIE_B2_LEAGUE_IDS[0];
  const filteredB2Clubs = b2Clubs.filter((c) => c.leagueId === selectedDivision);
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div
          className="lg:col-span-5 rounded-2xl border border-white/15 p-5 flex flex-col justify-between gap-4 relative overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}55 0%, rgba(12,18,34,0.95) 60%, rgba(7,11,21,0.99) 100%)`,
          }}
        >
          <div className="flex items-center gap-3.5">
            <ClubBadge
              shortName={shortName.trim().toUpperCase().slice(0, 4) || 'RTG'}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              size="lg"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                Titolo Sportivo Serie B2
              </div>
              <div className="text-lg font-black text-white truncate">
                {clubName.trim() || 'Nome Squadra'}
              </div>
              <div className="text-xs text-slate-300">
                {city.trim() || 'Città'} • {arena.trim() || 'Palazzetto'}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-black/35 border border-white/10 p-3 text-xs text-slate-200 leading-relaxed">
            “La società <b className="text-white">{clubName.trim() || '---'}</b> ha acquistato il titolo sportivo in <b>Serie B2</b>
            {replacedClub ? ` (rilevando ${replacedClub.name})` : ''}. La squadra ti è stata affidata: portala alla gloria!”
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-orange-400" />
              Colori Sociali
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => onChangePrimaryColor(e.target.value)}
                  className="w-8 h-8 rounded-lg border border-white/20 bg-transparent cursor-pointer"
                />
                Primario
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => onChangeSecondaryColor(e.target.value)}
                  className="w-8 h-8 rounded-lg border border-white/20 bg-transparent cursor-pointer"
                />
                Secondario
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {COLOR_PRESETS.map((cp) => (
                <button
                  key={cp.label}
                  type="button"
                  onClick={() => {
                    onChangePrimaryColor(cp.primary);
                    onChangeSecondaryColor(cp.secondary);
                  }}
                  title={cp.label}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-[11px] text-slate-300 cursor-pointer"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/25"
                    style={{ backgroundColor: cp.primary }}
                  />
                  <span
                    className="w-3 h-3 rounded-full border border-white/25"
                    style={{ backgroundColor: cp.secondary }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 fm-card rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Nome Squadra
              </label>
              <input
                type="text"
                maxLength={34}
                value={clubName}
                onChange={(e) => onChangeClubName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-bold text-white focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Sigla (3-4 lett.)
              </label>
              <input
                type="text"
                maxLength={4}
                value={shortName}
                onChange={(e) => onChangeShortName(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono font-black text-orange-300 uppercase focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Città
              </label>
              <input
                type="text"
                maxLength={28}
                value={city}
                onChange={(e) => onChangeCity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Nome Palazzetto
              </label>
              <input
                type="text"
                maxLength={36}
                value={arena}
                onChange={(e) => onChangeArena(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-400">
              Girone Serie B2 &amp; Titolo Sportivo da Rilevare (90 Squadre • 3 Conference)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SERIE_B2_LEAGUE_IDS.map((lid) => {
                const cfg = getLeagueConfig(lid);
                const active = selectedDivision === lid;
                return (
                  <button
                    key={lid}
                    type="button"
                    onClick={() => {
                      const firstInDiv = b2Clubs.find((c) => c.leagueId === lid);
                      if (firstInDiv) onChangeReplaceTeamId(firstInDiv.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-500 text-slate-950 border-orange-400'
                        : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {cfg.shortName}
                  </button>
                );
              })}
            </div>
            <select
              value={replaceTeamId}
              onChange={(e) => onChangeReplaceTeamId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-slate-200 focus:outline-none focus:border-orange-500"
            >
              {filteredB2Clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-800">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Nome Coach
              </label>
              <input
                type="text"
                value={coachFirstName}
                onChange={(e) => onChangeCoachFirstName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Cognome Coach
              </label>
              <input
                type="text"
                value={coachLastName}
                onChange={(e) => onChangeCoachLastName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Filosofia Tattica
              </label>
              <select
                value={philosophy}
                onChange={(e) =>
                  onChangePhilosophy(e.target.value as ManagerPhilosophy)
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-slate-200"
              >
                {MANAGER_PHILOSOPHIES.map((ph) => (
                  <option key={ph.id} value={ph.id}>
                    {ph.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Profilo Societario Iniziale
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {ROAD_TO_GLORY_PROFILES.map((prof) => {
            const selected = prof.id === profileId;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => onChangeProfile(prof.id)}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  selected
                    ? 'bg-orange-500/15 border-orange-500 shadow-lg'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-white">
                    {prof.label}
                  </span>
                  {selected && (
                    <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                  {prof.subtitle}
                </p>
                <div className="mt-2.5 pt-2 border-t border-white/10 grid grid-cols-2 gap-1 text-[11px]">
                  <span className="text-slate-400">
                    Budget: <b className="font-mono text-emerald-300">{formatEuro(prof.budget)}</b>
                  </span>
                  <span className="text-slate-400">
                    Cassa: <b className="font-mono text-amber-300">{formatEuro(prof.cash)}</b>
                  </span>
                  <span className="text-slate-400">
                    Posti: <b className="text-slate-200">{prof.arenaCapacity}</b>
                  </span>
                  <span className="text-slate-400">
                    OVR base: <b className="text-orange-300">{prof.avgOverall}</b>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold text-slate-400 mb-1">
          Nome Salvataggio
        </label>
        <input
          type="text"
          value={slotName}
          onChange={(e) => onChangeSlotName(e.target.value)}
          className="w-full max-w-md px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
        />
      </div>
    </>
  );
};
