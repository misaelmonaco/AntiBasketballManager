import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { finishLeaving, saveAndLeave } from '../store/leaveGame';
import { useSaveStatus } from '../store/saveStatus';

/** Avviso prima di uscire con progressi non salvati. */
export const LeaveGameDialog: React.FC = () => {
  const leaving = useSaveStatus((s) => s.leaving);
  const inMatch = useGameStore((s) => Boolean(s.liveMatch));
  const [saving, setSaving] = useState(false);
  if (!leaving) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveAndLeave(leaving);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="alertdialog"
        aria-labelledby="leave-game-title"
        className="fm-modal rounded-2xl max-w-md w-full p-6 space-y-4"
      >
        <h3
          id="leave-game-title"
          className="font-display text-lg font-bold text-white flex items-center gap-2"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          Progressi non salvati
        </h3>
        <p className="text-xs text-slate-300 leading-relaxed">
          {inMatch
            ? 'La partita in corso andrà persa: salvando, la riprenderai dall’inizio.'
            : 'Se esci adesso perdi quello che hai fatto dall’ultimo salvataggio.'}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            onClick={() => useSaveStatus.setState({ leaving: null })}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Annulla
          </button>
          <button
            onClick={() => void finishLeaving(leaving)}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-200 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Esci senza salvare
          </button>
          <button
            onClick={() => void handleSave()}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Salvataggio…' : 'Salva ed esci'}
          </button>
        </div>
      </div>
    </div>
  );
};
