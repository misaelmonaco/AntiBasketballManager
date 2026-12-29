import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Trophy } from 'lucide-react';
import { isSerieB2League } from '../data/teams';
import { getEffectiveTeamTemplates } from '../services/editorDbService';
import { useGameStore } from '../store/gameStore';
import {
  applyRoadToGloryPlayerEdit,
  generateRoadToGloryStarterRoster,
  ROAD_TO_GLORY_PROFILES,
  RoadToGloryClubConfig,
  RoadToGloryProfileId,
} from '../engine/customClubEngine';
import {
  createDefaultManagerProfile,
  MANAGER_PHILOSOPHIES,
} from '../engine/managerEngine';
import {
  formatEuro,
  isPlayerForeignForLeague,
  validateRoster6Plus6,
} from '../engine/ratings';
import { ManagerPhilosophy, Player } from '../types';
import { RoadToGloryClubStep } from './menu/RoadToGloryClubStep';
import { RoadToGloryRosterStep } from './menu/RoadToGloryRosterStep';

interface Props {
  onBack: () => void;
}

export const RoadToGloryWizard: React.FC<Props> = ({ onBack }) => {
  const startRoadToGloryCareer = useGameStore((s) => s.startRoadToGloryCareer);

  const b2Clubs = useMemo(
    () => getEffectiveTeamTemplates().filter((t) => isSerieB2League(t.leagueId)),
    []
  );

  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);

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

  const updateFirstTeamPlayer = (playerId: string, patch: Partial<Player>) => {
    setRosterState((prev) => ({
      ...prev,
      roster: prev.roster.map((p) => 
        p.id === playerId ? applyRoadToGloryPlayerEdit(p, patch) : p
      ),
    }));
  };

  const updateYouthPlayer = (playerId: string, patch: Partial<Player>) => {
    setRosterState((prev) => ({
      ...prev,
      youthRoster: prev.youthRoster.map((p) =>
        p.id === playerId ? applyRoadToGloryPlayerEdit(p, patch) : p
      ),
    }));
  };

  const foreignCount = rosterState.roster.filter((p) =>
    isPlayerForeignForLeague(p, replacedClub?.leagueId ?? 'ITA_B2_A')
  ).length;
  const validation = validateRoster6Plus6(
    rosterState.roster,
    replacedClub?.leagueId ?? 'ITA_B2_A'
  );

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
        leagueId: replacedClub?.leagueId ?? 'ITA_B2_A',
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

      <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1">
        {step === 1 ? (
          <RoadToGloryClubStep
            clubName={clubName}
            onChangeClubName={setClubName}
            shortName={shortName}
            onChangeShortName={setShortName}
            city={city}
            onChangeCity={setCity}
            arena={arena}
            onChangeArena={setArena}
            primaryColor={primaryColor}
            onChangePrimaryColor={setPrimaryColor}
            secondaryColor={secondaryColor}
            onChangeSecondaryColor={setSecondaryColor}
            b2Clubs={b2Clubs}
            replaceTeamId={replaceTeamId}
            onChangeReplaceTeamId={setReplaceTeamId}
            replacedClub={replacedClub}
            coachFirstName={coachFirstName}
            onChangeCoachFirstName={setCoachFirstName}
            coachLastName={coachLastName}
            onChangeCoachLastName={setCoachLastName}
            philosophy={philosophy}
            onChangePhilosophy={setPhilosophy}
            profileId={profileId}
            onChangeProfile={handleProfileChange}
            slotName={slotName}
            onChangeSlotName={setSlotName}
          />
        ) : (
          <RoadToGloryRosterStep
            roster={rosterState.roster}
            youthRoster={rosterState.youthRoster}
            foreignCount={foreignCount}
            isRosterValid={validation.valid}
            onRegenerateRoster={handleRegenerateRoster}
            onUpdateFirstTeamPlayer={updateFirstTeamPlayer}
            onUpdateYouthPlayer={updateYouthPlayer}
          />
        )}
      </div>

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
