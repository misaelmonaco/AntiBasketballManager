import { X } from 'lucide-react';
import React from 'react';
import { Team } from '../../types';

interface SaveCareerDialogProps {
  setConfirmSaveOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isObserver: boolean;
  userTeam: Team | undefined;
  handleConfirmSave: () => Promise<void>;
}

/** Conferma del salvataggio. */
export const SaveCareerDialog: React.FC<SaveCareerDialogProps> = ({
  setConfirmSaveOpen,
  isObserver,
  userTeam,
  handleConfirmSave,
}) => {
  return (
    <div className="fm-modal rounded-2xl max-w-md w-full p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-white">Conferma Salvataggio</h3>
        <button
          aria-label="Chiudi"
          onClick={() => setConfirmSaveOpen(false)}
          className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-xs text-slate-300 leading-relaxed">
        Vuoi salvare i progressi attuali della carriera nello slot di{' '}
        <span className="font-bold text-orange-400">
          {isObserver ? 'Modalità Simulazione' : userTeam?.name}
        </span>
        ?
      </p>
      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          onClick={() => setConfirmSaveOpen(false)}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
        >
          Annulla
        </button>
        <button
          onClick={handleConfirmSave}
          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black shadow-lg shadow-emerald-500/20 cursor-pointer"
        >
          Salva Ora
        </button>
      </div>
    </div>
  );
};
