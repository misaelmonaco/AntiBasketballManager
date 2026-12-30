import React, { useState } from 'react';
import { ArrowLeft, FileUp, History, Trash2 } from 'lucide-react';
import { isTauriRuntime } from '../../services/saveService';
import { SaveSlotMeta } from '../../types';

interface MainMenuLoadCareerViewProps {
  saveSlots: SaveSlotMeta[];
  onBack: () => void;
  onLoadCareer: (slotId: string, version?: 'backup') => void;
  onDeleteSlot: (slotId: string) => void;
  onImportJson: () => void;
}

export const MainMenuLoadCareerView: React.FC<MainMenuLoadCareerViewProps> = ({
  saveSlots,
  onBack,
  onLoadCareer,
  onDeleteSlot,
  onImportJson,
}) => {
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  return (
    <div className="w-full max-w-2xl fm-modal rounded-3xl p-6 relative z-10">
      <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange-400">
              Archivio Carriere
            </div>
            <h2 className="font-display text-lg font-bold text-white">
              Carica Salvataggio Locale
            </h2>
          </div>
        </div>

        {isTauriRuntime() && (
          <button
            onClick={onImportJson}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-bold text-orange-400 border border-white/10 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            Sfoglia .json
          </button>
        )}
      </div>

      {saveSlots.length === 0 ? (
        <div className="py-14 text-center text-slate-400 text-sm bg-black/25 rounded-2xl border border-white/[0.06]">
          Nessun salvataggio trovato. Avvia una Nuova Carriera per creare il primo slot.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {saveSlots.map((slot) => (
            <div
              key={slot.slotId}
              className="fm-card-interactive flex items-center justify-between p-4 rounded-2xl"
            >
              <div className="min-w-0 pr-3">
                <div className="font-display font-bold text-white text-sm truncate">
                  {slot.slotName}
                </div>
                {slot.damaged ? (
                  <div className="text-xs text-amber-300 mt-0.5">
                    File illeggibile, senza copia di riserva utilizzabile ({slot.slotId}).
                  </div>
                ) : (
                  <>
                    <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-orange-300 font-bold">{slot.teamName}</span>
                      <span>•</span>
                      <span>{slot.managerName}</span>
                      <span>•</span>
                      <span className="font-mono text-[11px] text-slate-300">
                        {slot.phase === 'offseason'
                          ? 'Offseason / Mercato'
                          : slot.phase === 'regular'
                          ? `Giornata ${slot.currentRound}`
                          : slot.phase === 'playoffs'
                          ? 'Playoff'
                          : 'Fine Stagione'}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 mt-1">
                      Salvato il {new Date(slot.savedAt).toLocaleString('it-IT')}
                    </div>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {slot.hasBackup && !slot.damaged && (
                  <button
                    onClick={() => onLoadCareer(slot.slotId, 'backup')}
                    title="Riprendi dal salvataggio precedente"
                    aria-label="Riprendi dal salvataggio precedente"
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <History className="w-4 h-4" />
                  </button>
                )}
                {!slot.damaged && (
                  <button
                    onClick={() => onLoadCareer(slot.slotId)}
                    className="fm-btn-primary px-4 py-2 rounded-xl text-xs cursor-pointer"
                  >
                    Carica
                  </button>
                )}
                {confirmDelete === slot.slotId && (
                  <button
                    onClick={() => {
                      setConfirmDelete(null);
                      onDeleteSlot(slot.slotId);
                    }}
                    className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 text-xs font-bold cursor-pointer"
                  >
                    Elimina?
                  </button>
                )}
                <button
                  onClick={() =>
                    setConfirmDelete(confirmDelete === slot.slotId ? null : slot.slotId)
                  }
                  title="Elimina salvataggio"
                  aria-label="Elimina salvataggio"
                  className="p-2 rounded-xl bg-slate-900 hover:bg-red-950/70 border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
