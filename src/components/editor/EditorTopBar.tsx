import { ArrowLeft, Check, FileSpreadsheet, RotateCcw, Save } from 'lucide-react';
import React from 'react';
import { TeamTemplate } from '../../data/teams';

interface EditorTopBarProps {
  effTeam: Pick<
    TeamTemplate,
    'name' | 'shortName' | 'city' | 'arena' | 'primaryColor' | 'secondaryColor'
  >;
  onClose: () => void;
  modifiedTeamsCount: number;
  customTeams: TeamTemplate[];
  modifiedRostersCount: number;
  fileInputRef: React.RefObject<HTMLInputElement>;
  handleImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  setExternalModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleResetAll: () => void;
  handleSave: () => void;
  dirty: boolean;
}

/** Barra in alto dell'editor: ricerca, importazione e uscita. */
export const EditorTopBar: React.FC<EditorTopBarProps> = ({
  effTeam,
  onClose,
  modifiedTeamsCount,
  customTeams,
  modifiedRostersCount,
  fileInputRef,
  handleImportFile,
  setExternalModalOpen,
  handleResetAll,
  handleSave,
  dirty,
}) => {
  return (
    <div
      className="relative px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0 overflow-hidden"
      style={{
        background: `linear-gradient(135deg, ${effTeam.primaryColor}a8 0%, #090d16f5 55%)`,
      }}
    >
      <div className="relative z-10 flex items-center gap-3">
        <button
          onClick={onClose}
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h2 className="text-base font-extrabold text-white">
            Editor Database Pre-Carriera
          </h2>
          <p className="text-[11px] text-slate-400">
            {modifiedTeamsCount} club modificati • {customTeams.length} creati • {modifiedRostersCount} roster personalizzati
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.csv,application/json,text/csv"
          onChange={handleImportFile}
          className="hidden"
        />
        <button
          onClick={() => setExternalModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-xs font-bold text-sky-300 cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Import / Export Esterno (JSON / CSV)
        </button>
        <button
          onClick={handleResetAll}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-950/60 hover:bg-red-900 border border-red-800/60 text-xs font-semibold text-red-200 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Ripristina Tutto
        </button>
        <button
          onClick={handleSave}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
            dirty
              ? 'bg-orange-500 hover:bg-orange-400 text-slate-950 shadow-lg shadow-orange-500/20'
              : 'bg-emerald-600/80 hover:bg-emerald-500 text-white'
          }`}
        >
          {dirty ? <Save className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
          {dirty ? 'Salva Modifiche' : 'Salvato'}
        </button>
      </div>
    </div>
  );
};
