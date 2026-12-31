import { X } from 'lucide-react';
import React from 'react';
import { Team } from '../../types';

interface ResignDialogProps {
  setConfirmResignOpen: React.Dispatch<React.SetStateAction<boolean>>;
  userTeam: Team;
  resignToObserver: () => { ok: boolean; message: string; };
}

/** Conferma delle dimissioni. */
export const ResignDialog: React.FC<ResignDialogProps> = ({
  setConfirmResignOpen,
  userTeam,
  resignToObserver,
}) => {
  return (
    <div
      className="fm-modal rounded-2xl max-w-md w-full p-6 space-y-4"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-white">
          Conferma Dimissioni
        </h3>
        <button
          aria-label="Chiudi"
          type="button"
          onClick={() => setConfirmResignOpen(false)}
          className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-xs text-slate-300 leading-relaxed">
        Vuoi rassegnare le dimissioni dalla panchina di{' '}
        <span className="font-bold text-orange-400">{userTeam.name}</span>?
      </p>
      <ul className="text-[11px] text-slate-400 space-y-1.5 list-disc pl-4">
        <li>Il club tornerà subito sotto controllo della CPU mantenendo roster e classifica.</li>
        <li>Conserverai livello, reputazione, abilità e storico carriera del tuo coach.</li>
        <li>
          Passerai in <strong className="text-slate-200">Modalità Osservatore</strong> e potrai
          candidarti ad altre panchine dalla sezione <strong className="text-slate-200">Squadre &amp; Roster</strong>.
        </li>
      </ul>
      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={() => setConfirmResignOpen(false)}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
        >
          Annulla
        </button>
        <button
          type="button"
          onClick={() => {
            setConfirmResignOpen(false);
            resignToObserver();
          }}
          className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black shadow-lg shadow-rose-500/20 cursor-pointer"
        >
          Dimettiti Ora
        </button>
      </div>
    </div>
  );
};
