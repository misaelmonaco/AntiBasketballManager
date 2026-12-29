import { CalendarClock, ChevronDown, FastForward, Flag, Play } from 'lucide-react';
import React from 'react';
import { CareerSave } from '../../types';
import { DashboardTab, FastSimTarget } from '../../store/storeTypes';

interface AdvanceControlsProps {
  handleAdvanceOne: () => void;
  career: CareerSave;
  daysToNextMatch: number;
  menuRef: React.RefObject<HTMLDivElement>;
  setMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  menuOpen: boolean;
  requestFastSim: (target: FastSimTarget) => void;
  handleOpenDatePicker: () => void;
  setActiveTab: (tab: DashboardTab) => void;
  setToast: (msg: string) => void;
  vacationOn: boolean;
  setIgnoreFastSimAlerts: (val: boolean) => void;
}

/** Pulsante per continuare e simulazione veloce. */
export const AdvanceControls: React.FC<AdvanceControlsProps> = ({
  handleAdvanceOne,
  career,
  daysToNextMatch,
  menuRef,
  setMenuOpen,
  menuOpen,
  requestFastSim,
  handleOpenDatePicker,
  setActiveTab,
  setToast,
  vacationOn,
  setIgnoreFastSimAlerts,
}) => {
  return (
    <div className="flex items-center rounded-lg">
      <button
        onClick={handleAdvanceOne}
        disabled={career.phase === 'finished'}
        className="fm-btn-primary flex items-center gap-1.5 pl-3.5 pr-3 h-8 rounded-l-lg disabled:opacity-40 text-xs cursor-pointer"
      >
        <Play strokeWidth={1.5} className="w-3.5 h-3.5 fill-current" />
        <span>
          {daysToNextMatch === 0 ? 'Gioca / Avanza' : 'Continua'}
        </span>
      </button>

      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setMenuOpen((v) => !v)}
          disabled={career.phase === 'finished'}
          title="Opzioni Simulazione Rapida"
          className="h-8 flex items-center gap-1 px-2.5 rounded-r-lg bg-[#151922] hover:bg-[#1d222e] disabled:opacity-40 border-y border-r border-[rgba(238,240,245,0.12)] text-[#eef0f5] text-xs font-medium transition-colors cursor-pointer"
        >
          <FastForward strokeWidth={1.5} className="w-3.5 h-3.5 text-[#a3a9b8]" />
          <ChevronDown strokeWidth={1.5} className="w-3.5 h-3.5 text-[#7a8296]" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 mt-2 w-72 fm-modal rounded-2xl shadow-2xl z-40 overflow-hidden py-1.5">
            <div className="px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Simulazione Rapida Calendario
            </div>

            <button
              onClick={() => {
                setMenuOpen(false);
                handleAdvanceOne();
              }}
              className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-white/[0.06] flex items-center justify-between cursor-pointer"
            >
              <span>Avanza 1 Giorno</span>
              <span className="font-mono text-[11px] text-slate-400">+1g</span>
            </button>

            <button
              onClick={() => {
                setMenuOpen(false);
                requestFastSim({
                  type: 'days',
                  days: 7,
                  label: 'Simula 1 Settimana (7 giorni)',
                });
              }}
              className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-white/[0.06] flex items-center justify-between cursor-pointer"
            >
              <span>Simula 1 Settimana</span>
              <span className="font-mono text-[11px] text-slate-400">+7g</span>
            </button>

            <button
              onClick={() => {
                setMenuOpen(false);
                requestFastSim({
                  type: 'days',
                  days: 30,
                  label: 'Simula 1 Mese (30 giorni)',
                });
              }}
              className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-white/[0.06] flex items-center justify-between cursor-pointer"
            >
              <span>Simula 1 Mese</span>
              <span className="font-mono text-[11px] text-slate-400">+30g</span>
            </button>

            {career.phase === 'regular' && (
              <button
                onClick={() => {
                  setMenuOpen(false);
                  requestFastSim({
                    type: 'end_regular',
                    label: 'Simula fino a Fine Regular Season',
                  });
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-orange-300 hover:bg-white/[0.06] flex items-center gap-2 font-semibold cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5 text-orange-400" />
                <span>Fino a Fine Regular Season</span>
              </button>
            )}

            <button
              onClick={handleOpenDatePicker}
              className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
            >
              <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
              <span>Simula fino a Data Specifica...</span>
            </button>

            <button
              onClick={() => {
                setMenuOpen(false);
                setActiveTab('calendar');
                setToast(
                  'Clicca su una data nel Calendario Mensile per simulare fino a quel giorno.'
                );
              }}
              className="w-full text-left px-3.5 py-1.5 text-[11px] text-sky-400 hover:bg-white/[0.05] cursor-pointer"
            >
              Scegli data dal Calendario Mensile →
            </button>

            <div className="my-1.5 border-t border-white/10" />

            <label className="px-3.5 py-2 flex items-start gap-2.5 text-xs text-slate-300 hover:bg-white/[0.04] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={vacationOn}
                onChange={(e) => setIgnoreFastSimAlerts(e.target.checked)}
                className="mt-0.5 rounded border-slate-700 bg-slate-950 text-orange-500 focus:ring-orange-500"
              />
              <span>
                Ignora avvisi in simulazione{' '}
                <span className="text-emerald-400 font-semibold">(Vacanza)</span>
              </span>
            </label>
          </div>
        )}
      </div>
    </div>
  );
};
