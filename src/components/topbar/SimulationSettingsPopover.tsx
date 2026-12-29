import { Settings, Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { toggleSoundEnabled } from '../../services/soundEffectsService';

interface SimulationSettingsPopoverProps {
  settingsRef: React.RefObject<HTMLDivElement>;
  setSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  vacationOn: boolean;
  settingsOpen: boolean;
  setIgnoreFastSimAlerts: (val: boolean) => void;
  soundEnabled: boolean;
}

/** Impostazioni della simulazione. */
export const SimulationSettingsPopover: React.FC<SimulationSettingsPopoverProps> = ({
  settingsRef,
  setSettingsOpen,
  vacationOn,
  settingsOpen,
  setIgnoreFastSimAlerts,
  soundEnabled,
}) => {
  return (
    <div className="relative" ref={settingsRef}>
      <button
        onClick={() => setSettingsOpen((v) => !v)}
        title="Impostazioni Simulazione"
        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
          vacationOn
            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
            : 'bg-slate-900/90 hover:bg-slate-800 border-white/10 text-slate-300'
        }`}
      >
        <Settings className="w-4 h-4" />
      </button>

      {settingsOpen && (
        <div className="absolute right-0 mt-2 w-80 fm-modal rounded-2xl shadow-2xl z-40 p-4 space-y-3">
          <div className="text-xs font-extrabold text-white flex items-center gap-2">
            <Settings className="w-3.5 h-3.5 text-orange-400" />
            Impostazioni Simulazione Rapida
          </div>
          <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={vacationOn}
              onChange={(e) => setIgnoreFastSimAlerts(e.target.checked)}
              className="mt-0.5 rounded border-slate-700 bg-slate-950 text-orange-500 focus:ring-orange-500"
            />
            <span>Ignora avvisi durante la simulazione rapida (Modalità Vacanza)</span>
          </label>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Quando attiva, il Vice Allenatore gestirà automaticamente eventuali infortuni,
            sostituzioni per le quote federali e offerte di mercato senza interrompere la
            simulazione.
          </p>

          <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-200 font-semibold flex items-center gap-1.5">
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-500" />
              )}
              Audio Partita Live (Sirene &amp; Palazzetto)
            </span>
            <button
              type="button"
              onClick={() => toggleSoundEnabled()}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                soundEnabled
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-800 border-white/10 text-slate-400'
              }`}
            >
              {soundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
