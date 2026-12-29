import React from 'react';
import { Binoculars, Clock } from 'lucide-react';
import { ScoutingAssignment } from '../../types';

/** Osservazioni in corso, sopra i filtri della ricerca. */
export const ActiveScoutingBar: React.FC<{
  activeScouting: ScoutingAssignment[];
  onAdvanceScouting: () => void;
}> = ({ activeScouting, onAdvanceScouting }) => (
  <div className="fm-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="flex items-center gap-2 text-xs font-extrabold text-sky-300">
        <Binoculars className="w-4 h-4 text-sky-400" />
        Centrale Scouting ({activeScouting.length}/5):
      </div>
      {activeScouting.length === 0 ? (
        <span className="text-xs text-slate-400">
          Nessun giocatore in osservazione. Scegli &ldquo;Osserva&rdquo; dal menu di una riga per
          sbloccare i valori esatti.
        </span>
      ) : (
        activeScouting.map((a) => (
          <span
            key={a.playerId}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-200"
          >
            <Clock className="w-3 h-3 text-amber-400" />
            <b>{a.playerName}</b>
            <span className="text-slate-400">({a.daysRemaining}g)</span>
          </span>
        ))
      )}
    </div>
    {activeScouting.length > 0 && (
      <button
        onClick={onAdvanceScouting}
        className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer"
      >
        +3 Giorni Scouting
      </button>
    )}
  </div>
);
