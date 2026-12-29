import { Timer, Users, Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { ManagerAvatar } from '../ManagerAvatar';
import { computeAssistantTimeoutPlan } from '../../engine/assistantCoachTactics';
import { playTimeoutHorn, toggleSoundEnabled } from '../../services/soundEffectsService';
import { ManagerProfile, MatchState, MatchTeamState, StaffMember, Team } from '../../types';
import { useGameStore } from '../../store/gameStore';

interface LiveBenchControlsProps {
  managerProfile: ManagerProfile;
  userClub: Team | undefined;
  pauseOnQuarterEnd: boolean;
  setPauseOnQuarterEnd: React.Dispatch<React.SetStateAction<boolean>>;
  delegateTactics: boolean;
  userTeamState: MatchTeamState;
  opponentTeamState: MatchTeamState;
  liveMatch: MatchState;
  assistantLabel: string;
  assistantStaff: StaffMember | null | undefined;
  soundEnabled: boolean;
  setPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  setShowTimeoutModal: React.Dispatch<React.SetStateAction<boolean>>;
  setSubOutId: React.Dispatch<React.SetStateAction<string>>;
  setShowSubModal: React.Dispatch<React.SetStateAction<boolean>>;
}

/** Timeout, cambi e chiusura della partita. */
export const LiveBenchControls: React.FC<LiveBenchControlsProps> = ({
  managerProfile,
  userClub,
  pauseOnQuarterEnd,
  setPauseOnQuarterEnd,
  delegateTactics,
  userTeamState,
  opponentTeamState,
  liveMatch,
  assistantLabel,
  assistantStaff,
  soundEnabled,
  setPlaying,
  setShowTimeoutModal,
  setSubOutId,
  setShowSubModal,
}) => {
  const {
    autoSubUser,
    setAutoSubUser,
    setDelegateTacticsToAssistant,
    userApplyTimeoutTactics,
    setToast,
    userCallTimeout,
  } = useGameStore();
  return (
    <div className="flex items-center gap-2">
      <div className="hidden md:flex items-center gap-2 mr-3 pr-3 border-r border-slate-800">
        <ManagerAvatar
          avatar={managerProfile.avatar}
          clubColor={userClub?.primaryColor}
          size="sm"
        />
        <span className="text-xs font-bold text-slate-200">
          {managerProfile.firstName} {managerProfile.lastName}
        </span>
      </div>

      <label className="flex items-center gap-1.5 text-xs text-slate-400 mr-2 cursor-pointer">
        <input
          type="checkbox"
          checked={pauseOnQuarterEnd}
          onChange={(e) => setPauseOnQuarterEnd(e.target.checked)}
          className="accent-sky-500"
        />
        Pausa fine quarto
      </label>

      <label className="flex items-center gap-1.5 text-xs text-slate-400 mr-2 cursor-pointer">
        <input
          type="checkbox"
          checked={autoSubUser}
          onChange={(e) => setAutoSubUser(e.target.checked)}
          className="accent-orange-500"
        />
        Cambi automatici
      </label>

      <label className="flex items-center gap-1.5 text-xs text-amber-300 mr-2 cursor-pointer">
        <input
          type="checkbox"
          checked={delegateTactics}
          onChange={(e) => {
            const enabled = e.target.checked;
            setDelegateTacticsToAssistant(enabled);
            if (enabled) {
              const { plan, summary } = computeAssistantTimeoutPlan(
                userTeamState,
                opponentTeamState,
                liveMatch.quarter,
                liveMatch.clockRemaining,
                assistantLabel,
                assistantStaff?.rating ?? 58
              );
              userApplyTimeoutTactics(plan);
              setToast(summary);
            }
          }}
          className="accent-amber-500"
        />
        Tattica al Vice
      </label>

      <button
        type="button"
        onClick={() => toggleSoundEnabled()}
        title={soundEnabled ? 'Disattiva Audio Partita' : 'Attiva Audio Partita'}
        className={`p-2 rounded-lg border transition-colors cursor-pointer ${
          soundEnabled
            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
            : 'bg-slate-900 border-slate-700 text-slate-500 hover:text-slate-300'
        }`}
      >
        {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
      </button>

      <button
        type="button"
        onClick={() => {
          setPlaying(false);
          userCallTimeout();
          playTimeoutHorn();
          setShowTimeoutModal(true);
        }}
        disabled={liveMatch.finished || userTeamState.timeoutsRemaining <= 0}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-amber-300 text-xs font-bold border border-slate-700 cursor-pointer"
      >
        <Timer className="w-3.5 h-3.5" />
        Timeout ({userTeamState.timeoutsRemaining})
      </button>

      <button
        type="button"
        onClick={() => {
          setPlaying(false);
          const firstOnCourt = userTeamState.players.find((p) => p.onCourt);
          setSubOutId(firstOnCourt?.playerId ?? '');
          setShowSubModal(true);
        }}
        disabled={liveMatch.finished}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-sky-300 text-xs font-bold border border-slate-700 cursor-pointer"
      >
        <Users className="w-3.5 h-3.5" />
        Sostituzioni
      </button>
    </div>
  );
};
