import { Timer, UserCog, X } from 'lucide-react';
import React from 'react';
import { MatchTeamState } from '../../types';

interface TimeoutHeaderProps {
  quarterLabel: string;
  clockFormatted: string;
  userTeam: MatchTeamState;
  opponentTeam: MatchTeamState;
  handleDelegateToAssistant: () => void;
  onClose: () => void;
}

/** Punteggio e motivo del timeout. */
export const TimeoutHeader: React.FC<TimeoutHeaderProps> = ({
  quarterLabel,
  clockFormatted,
  userTeam,
  opponentTeam,
  handleDelegateToAssistant,
  onClose,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-950/90 border-b border-slate-800">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
          <Timer className="w-5 h-5 text-amber-400" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
              TIMEOUT — Lavagna Tattica
            </h2>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/35 tabular-nums">
              {quarterLabel} • {clockFormatted}
            </span>
            <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-slate-100 tabular-nums">
              <span className="text-orange-300">{userTeam.shortName}</span>{' '}
              {userTeam.score} – {opponentTeam.score}{' '}
              <span className="text-sky-300">{opponentTeam.shortName}</span>
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
              +11% Stamina
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">
            Inerzia avversaria spezzata. Imposta quintetto sulla lavagna e adegua piano partita live.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleDelegateToAssistant}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold cursor-pointer transition"
        >
          <UserCog className="w-3.5 h-3.5" />
          Delega al Vice Allenatore
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          title="Chiudi senza modificare"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
