import { CalendarClock } from 'lucide-react';
import React from 'react';
import { addDays, formatItalianDate } from '../../engine/calendarUtils';

interface SimulateToDateDialogProps {
  currentDate: string;
  pickedDate: string;
  setPickedDate: React.Dispatch<React.SetStateAction<string>>;
  setDateModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleConfirmDateSim: () => void;
}

/** Scelta della data fino a cui simulare. */
export const SimulateToDateDialog: React.FC<SimulateToDateDialogProps> = ({
  currentDate,
  pickedDate,
  setPickedDate,
  setDateModalOpen,
  handleConfirmDateSim,
}) => {
  return (
    <div className="w-full max-w-sm fm-modal rounded-2xl p-5 space-y-4 shadow-2xl">
      <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
        <CalendarClock className="w-4 h-4 text-sky-400" />
        Simula fino a Data Specifica
      </h3>
      <p className="text-xs text-slate-400">
        Data attuale:{' '}
        <strong className="font-mono text-slate-200">{formatItalianDate(currentDate)}</strong>
      </p>
      <input
        type="date"
        value={pickedDate}
        min={addDays(currentDate, 1)}
        onChange={(e) => setPickedDate(e.target.value)}
        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-orange-500"
      />
      <div className="flex justify-end gap-2 pt-2">
        <button
          onClick={() => setDateModalOpen(false)}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
        >
          Annulla
        </button>
        <button
          onClick={handleConfirmDateSim}
          className="fm-btn-primary px-4 py-2 rounded-xl text-xs cursor-pointer"
        >
          Avvia Simulazione
        </button>
      </div>
    </div>
  );
};
