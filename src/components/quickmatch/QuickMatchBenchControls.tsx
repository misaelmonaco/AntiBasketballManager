import { Timer, Users, Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { toggleSoundEnabled } from '../../services/soundEffectsService';
import { MatchState, MatchTeamState } from '../../types';

interface QuickMatchBenchControlsProps {
  isSpectator: boolean;
  match: MatchState;
  setAutoSubs: React.Dispatch<React.SetStateAction<boolean>>;
  autoSubs: boolean;
  managedState: MatchTeamState;
  setSubOutId: React.Dispatch<React.SetStateAction<string>>;
  setShowSubModal: React.Dispatch<React.SetStateAction<boolean>>;
  handleOpenTimeout: () => void;
  soundEnabled: boolean;
}

/** Timeout e cambi della partita rapida. */
export const QuickMatchBenchControls: React.FC<QuickMatchBenchControlsProps> = ({
  isSpectator,
  match,
  setAutoSubs,
  autoSubs,
  managedState,
  setSubOutId,
  setShowSubModal,
  handleOpenTimeout,
  soundEnabled,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!isSpectator && !match.finished && (
        <>
          <button
            type="button"
            onClick={() => setAutoSubs((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
              autoSubs
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            Auto-Cambi: {autoSubs ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => {
              const firstOnCourt = managedState.players.find((p) => p.onCourt);
              setSubOutId(firstOnCourt?.playerId ?? '');
              setShowSubModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-sky-400" />
            Cambi
          </button>

          <button
            type="button"
            disabled={managedState.timeoutsRemaining <= 0}
            onClick={handleOpenTimeout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-500/40 text-[11px] font-bold text-amber-300 cursor-pointer"
          >
            <Timer className="w-3.5 h-3.5" />
            Timeout ({managedState.timeoutsRemaining})
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() => toggleSoundEnabled()}
        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
        title={soundEnabled ? 'Disattiva audio' : 'Attiva audio'}
      >
        {soundEnabled ? (
          <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <VolumeX className="w-3.5 h-3.5 text-slate-500" />
        )}
      </button>
    </div>
  );
};
