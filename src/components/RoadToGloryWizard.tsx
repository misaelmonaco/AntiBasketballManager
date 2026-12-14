import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dices,
  GraduationCap,
  Palette,
  Trophy,
  Users,
} from 'lucide-react';
import { getEffectiveTeamTemplates } from '../services/editorDbService';
import { useGameStore } from '../store/gameStore';
import {
  generateRoadToGloryStarterRoster,
  ROAD_TO_GLORY_PROFILES,
  RoadToGloryClubConfig,
  RoadToGloryProfileId,
} from '../engine/customClubEngine';
import {
  createDefaultManagerProfile,
  MANAGER_PHILOSOPHIES,
} from '../engine/managerEngine';
import { formatEuro, isPlayerForeignForLeague, validateRoster6Plus6 } from '../engine/ratings';
import { ManagerPhilosophy, Nationality, Player, Position } from '../types';
import { ClubBadge } from './ClubBadge';

interface Props {
  onBack: () => void;
}

const COLOR_PRESETS: { label: string; primary: string; secondary: string }[] = [
  { label: 'Oro & Blu Notte', primary: '#1e3a8a', secondary: '#f59e0b' },
  { label: 'Rosso & Bianco', primary: '#dc2626', secondary: '#ffffff' },
  { label: 'Verde & Oro', primary: '#15803d', secondary: '#facc15' },
  { label: 'Arancio & Nero', primary: '#ea580c', secondary: '#0f172a' },
  { label: 'Viola & Argento', primary: '#7e22ce', secondary: '#e2e8f0' },
  { label: 'Granata & Celeste', primary: '#881337', secondary: '#38bdf8' },
];

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const NATIONALITIES: { code: Nationality; label: string }[] = [
  { code: 'ITA', label: 'ITA (Formato)' },
  { code: 'USA', label: 'USA (Straniero)' },
  { code: 'SRB', label: 'SRB (Straniero)' },
  { code: 'ESP', label: 'ESP (Straniero)' },
  { code: 'FRA', label: 'FRA (Straniero)' },
  { code: 'GRE', label: 'GRE (Straniero)' },
  { code: 'ARG', label: 'ARG (Straniero)' },
  { code: 'LTU', label: 'LTU (Straniero)' },
];

export const RoadToGloryWizard: React.FC<Props> = ({ onBack }) => {
  const startRoadToGloryCareer = useGameStore((s) => s.startRoadToGloryCareer);

  const b2Clubs = useMemo(
    () =>
      getEffectiveTeamTemplates().filter((t) => t.leagueId === 'ITA_B_INT'),
    []
  );

  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);

  // Step 1: Identità Club & Coach
  const [clubName, setClubName] = useState('Nuova Pallacanestro Aurora');
  const [shortName, setShortName] = useState('AUR');
  const [city, setCity] = useState('Bologna');
  const [arena, setArena] = useState('PalaAurora');
  const [primaryColor, setPrimaryColor] = useState('#ea580c');
  const [secondaryColor, setSecondaryColor] = useState('#0f172a');
  const [profileId, setProfileId] = useState<RoadToGloryProfileId>('balanced');
  const [replaceTeamId, setReplaceTeamId] = useState<string>(
    b2Clubs[b2Clubs.length - 1]?.id ?? ''
  );

  const [coachFirstName, setCoachFirstName] = useState('Marco');
  const [coachLastName, setCoachLastName] = useState('Rossi');
  const [philosophy, setPhilosophy] =
    useState<ManagerPhilosophy>('pick_and_roll_master');
  const [slotName, setSlotName] = useState('Road to Glory — B2 2026');

  // Step 2: Rosa & Giovanili modificabili
  const [rosterState, setRosterState] = useState<{
    roster: Player[];
    youthRoster: Player[];
  }>(() => generateRoadToGloryStarterRoster('balanced', 2026));

  const selectedProfile =
    ROAD_TO_GLORY_PROFILES.find((p) => p.id === profileId) ??
    ROAD_TO_GLORY_PROFILES[1];
  const replacedClub = b2Clubs.find((t) => t.id === replaceTeamId);

  const handleProfileChange = (nextProfile: RoadToGloryProfileId) => {
    setProfileId(nextProfile);
    setRosterState(generateRoadToGloryStarterRoster(nextProfile, 2026));
  };

  const handleRegenerateRoster = () => {
    setRosterState(generateRoadToGloryStarterRoster(profileId, 2026));
  };

  const updateFirstTeamPlayer = (
    playerId: string,
    patch: Partial<Player>
  ) => {
    setRosterState((prev) => ({
      ...prev,
      roster: prev.roster.map((p) => (p.id === playerId ? { ...p, ...patch } : p)),
    }));
  };

  const updateYouthPlayer = (playerId: string, patch: Partial<Player>) => {
    setRosterState((prev) => ({
      ...prev,
      youthRoster: prev.youthRoster.map((p) =>
        p.id === playerId ? { ...p, ...patch } : p
      ),
    }));
  };

  const foreignCount = rosterState.roster.filter((p) =>
    isPlayerForeignForLeague(p, 'ITA_B_INT')
  ).length;
  const validation = validateRoster6Plus6(rosterState.roster, 'ITA_B_INT');

  const handleLaunch = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const cleanShort =
        shortName
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 4) || 'RTG';

      const baseProfile = createDefaultManagerProfile(
        `${coachFirstName.trim() || 'Coach'} ${coachLastName.trim() || 'Rossi'}`
      );
      const philDef = MANAGER_PHILOSOPHIES.find((p) => p.id === philosophy);
      const managerProfile = {
        ...baseProfile,
        firstName: coachFirstName.trim() || 'Marco',
        lastName: coachLastName.trim() || 'Rossi',
        philosophy,
        attributes: baseProfile.attributes,
        personalPlaybook: philDef?.tactics.playbook ? [] : [],
      };

      const config: RoadToGloryClubConfig = {
        name: clubName.trim() || 'Nuova Pallacanestro',
        shortName: cleanShort,
        city: city.trim() || 'Italia',
        arena: arena.trim() || `Pala${city.trim() || 'Basket'}`,
        primaryColor,
        secondaryColor,
        profileId,
        replaceTeamId: replaceTeamId || undefined,
        roster: rosterState.roster,
        youthRoster: rosterState.youthRoster,
      };

      await startRoadToGloryCareer(config, managerProfile, slotName);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-5xl fm-modal rounded-3xl p-6 sm:p-7 relative z-10 max-h-[90vh] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={step === 1 ? onBack : () => setStep(1)}
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-400 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              Modalità Road to Glory • Partenza dalla Serie B2
            </div>
            <h2 className="font-display text-xl font-black text-white">
              {step === 1
                ? 'Step 1/2 — Identità del Club, Colori & Coach'
                : 'Step 2/2 — Personalizza Rosa & Giovanili'}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
              step === 1
                ? 'bg-orange-500/20 border-orange-500/50 text-orange-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            1. Club &amp; Coach
          </span>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
              step === 2
                ? 'bg-orange-500/20 border-orange-500/50 text-orange-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            2. Giocatori
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1">
        {step === 1 ? (
          <>
            {/* Preview Banner + Club Identity */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 rounded-2xl border border-white/15 p-5 flex flex-col justify-between gap-4 relative overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${primaryColor}55 0%, rgba(12,18,34,0.95) 60%, rgba(7,11,21,0.99) 100%)`,
                }}
              >
                <div className="flex items-center gap-3.5">
                  <ClubBadge
                    shortName={
                      shortName.trim().toUpperCase().slice(0, 4) || 'RTG'
                    }
                    primaryColor={primaryColor}
                    secondaryColor={secondaryColor}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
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
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-orange-400" />
                    Colori Sociali
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-8 h-8 rounded-lg border border-white/20 bg-transparent cursor-pointer"
                      />
                      Primario
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="color"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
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
                          setPrimaryColor(cp.primary);
                          setSecondaryColor(cp.secondary);
                        }}
                        title={cp.label}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-[10px] text-slate-300 cursor-pointer"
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
                      onChange={(e) => setClubName(e.target.value)}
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
                      onChange={(e) => setShortName(e.target.value.toUpperCase())}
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
                      onChange={(e) => setCity(e.target.value)}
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
                      onChange={(e) => setArena(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Titolo Sportivo da Rilevare (Serie B2 — Girone a 14 Squadre)
                  </label>
                  <select
                    value={replaceTeamId}
                    onChange={(e) => setReplaceTeamId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-slate-200 focus:outline-none focus:border-orange-500"
                  >
                    {b2Clubs.map((c) => (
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
                      onChange={(e) => setCoachFirstName(e.target.value)}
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
                      onChange={(e) => setCoachLastName(e.target.value)}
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
                        setPhilosophy(e.target.value as ManagerPhilosophy)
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

            {/* Profilo Societario */}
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
                      onClick={() => handleProfileChange(prof.id)}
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
                onChange={(e) => setSlotName(e.target.value)}
                className="w-full max-w-md px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white"
              />
            </div>
          </>
        ) : (
          <>
            {/* Top Toolbar Step 2 */}
            <div className="flex flex-wrap items-center justify-between gap-3 fm-card rounded-2xl p-4">
              <div className="space-y-0.5">
                <div className="text-xs font-extrabold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-orange-400" />
                  Rosa Generata ({rosterState.roster.length} Prima Squadra +{' '}
                  {rosterState.youthRoster.length} U19)
                </div>
                <div className="text-[11px] text-slate-400">
                  Modifica liberamente numeri di maglia, nomi, cognomi, ruoli, età e nazionalità prima di iniziare.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    foreignCount <= 1 && validation.valid
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {foreignCount <= 1 && validation.valid ? (
                    'Conforme B2 (max 1 straniero)'
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Stranieri: {foreignCount}/1 max
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleRegenerateRoster}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5 text-orange-400" />
                  Rigenera Rosa Casuale
                </button>
              </div>
            </div>

            {/* First Team Editor Table */}
            <div className="fm-card rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-800 text-xs font-extrabold uppercase tracking-wider text-orange-300">
                Prima Squadra (12 Giocatori)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="fm-table-head">
                    <tr>
                      <th className="py-2 px-3 w-16">#</th>
                      <th className="py-2 px-2">Nome</th>
                      <th className="py-2 px-2">Cognome</th>
                      <th className="py-2 px-2 w-24">Ruolo</th>
                      <th className="py-2 px-2 w-20">Età</th>
                      <th className="py-2 px-2 w-36">Nazionalità</th>
                      <th className="py-2 px-2 text-center">OVR</th>
                      <th className="py-2 px-3 text-right">Ingaggio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {rosterState.roster.map((p) => {
                      const isIta = p.nationality === 'ITA' || p.isItalianFormation;
                      return (
                        <tr key={p.id} className="hover:bg-slate-800/30">
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              min={0}
                              max={99}
                              value={p.jerseyNumber}
                              onChange={(e) =>
                                updateFirstTeamPlayer(p.id, {
                                  jerseyNumber: Math.max(
                                    0,
                                    Math.min(99, Number(e.target.value) || 0)
                                  ),
                                })
                              }
                              className="w-12 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-white text-center"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              maxLength={20}
                              value={p.firstName}
                              onChange={(e) =>
                                updateFirstTeamPlayer(p.id, {
                                  firstName: e.target.value,
                                })
                              }
                              className="w-full min-w-[95px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              maxLength={22}
                              value={p.lastName}
                              onChange={(e) =>
                                updateFirstTeamPlayer(p.id, {
                                  lastName: e.target.value,
                                })
                              }
                              className="w-full min-w-[105px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-bold"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <select
                              value={p.primaryPosition}
                              onChange={(e) =>
                                updateFirstTeamPlayer(p.id, {
                                  primaryPosition: e.target.value as Position,
                                })
                              }
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-orange-300"
                            >
                              {POSITIONS.map((pos) => (
                                <option key={pos} value={pos}>
                                  {pos}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              min={16}
                              max={40}
                              value={p.age}
                              onChange={(e) =>
                                updateFirstTeamPlayer(p.id, {
                                  age: Math.max(
                                    16,
                                    Math.min(40, Number(e.target.value) || 20)
                                  ),
                                })
                              }
                              className="w-14 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 font-mono text-white text-center"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <select
                              value={isIta ? 'ITA' : p.nationality}
                              onChange={(e) => {
                                const nat = e.target.value as Nationality;
                                const nextIta = nat === 'ITA';
                                updateFirstTeamPlayer(p.id, {
                                  nationality: nat,
                                  isItalianFormation: nextIta,
                                  formationCountry: nextIta ? 'ITA' : undefined,
                                });
                              }}
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-200"
                            >
                              {NATIONALITIES.map((n) => (
                                <option key={n.code} value={n.code}>
                                  {n.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-slate-800 font-mono font-extrabold text-orange-400">
                              {p.overall}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono text-emerald-400">
                            {formatEuro(p.salary)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Youth Team Editor Table */}
            <div className="fm-card rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-800 text-xs font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                <GraduationCap className="w-4 h-4" />
                Settore Giovanile U19 (4 Prospetti)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="fm-table-head">
                    <tr>
                      <th className="py-2 px-3 w-16">#</th>
                      <th className="py-2 px-2">Nome</th>
                      <th className="py-2 px-2">Cognome</th>
                      <th className="py-2 px-2 w-24">Ruolo</th>
                      <th className="py-2 px-2 text-center">Età</th>
                      <th className="py-2 px-2 text-center">OVR</th>
                      <th className="py-2 px-3 text-center">POT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {rosterState.youthRoster.map((yp) => (
                      <tr key={yp.id} className="hover:bg-slate-800/30">
                        <td className="py-1.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={99}
                            value={yp.jerseyNumber}
                            onChange={(e) =>
                              updateYouthPlayer(yp.id, {
                                jerseyNumber: Math.max(
                                  0,
                                  Math.min(99, Number(e.target.value) || 0)
                                ),
                              })
                            }
                            className="w-12 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-white text-center"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            maxLength={20}
                            value={yp.firstName}
                            onChange={(e) =>
                              updateYouthPlayer(yp.id, { firstName: e.target.value })
                            }
                            className="w-full min-w-[95px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            maxLength={22}
                            value={yp.lastName}
                            onChange={(e) =>
                              updateYouthPlayer(yp.id, { lastName: e.target.value })
                            }
                            className="w-full min-w-[105px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-bold"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <select
                            value={yp.primaryPosition}
                            onChange={(e) =>
                              updateYouthPlayer(yp.id, {
                                primaryPosition: e.target.value as Position,
                              })
                            }
                            className="px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-emerald-300"
                          >
                            {POSITIONS.map((pos) => (
                              <option key={pos} value={pos}>
                                {pos}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono text-slate-300">
                          {yp.age}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono font-bold text-orange-400">
                          {yp.overall}
                        </td>
                        <td className="py-1.5 px-3 text-center font-mono font-bold text-sky-300">
                          {yp.potential ?? yp.overall}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="text-xs text-slate-400">
          Profilo: <b className="text-white">{selectedProfile.label}</b> • Budget{' '}
          <b className="font-mono text-emerald-300">
            {formatEuro(selectedProfile.budget)}
          </b>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={step === 1 ? onBack : () => setStep(1)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
          >
            {step === 1 ? 'Annulla' : '← Indietro'}
          </button>
          {step === 1 ? (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              Personalizza Rosa
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLaunch()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              {busy ? 'Acquisto Titolo B2...' : 'Acquista Titolo B2 & Avvia Road to Glory'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
