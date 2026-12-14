import React, { useState } from 'react';
import { Bookmark, Download, Save, Trash2 } from 'lucide-react';
import { Player, RotationPreset } from '../../types';

interface RotationPresetsBarProps {
  presets?: (RotationPreset | null)[];
  roster: Player[];
  onSaveSlot: (slotIndex: 0 | 1 | 2, customName?: string) => void;
  onLoadSlot: (slotIndex: 0 | 1 | 2) => void;
  onDeleteSlot: (slotIndex: 0 | 1 | 2) => void;
}

const SLOTS: (0 | 1 | 2)[] = [0, 1, 2];

export const RotationPresetsBar: React.FC<RotationPresetsBarProps> = ({
  presets,
  roster,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
}) => {
  const [draftNames, setDraftNames] = useState<Record<number, string>>({});

  const playerMap = new Map(roster.map((p) => [p.id, p]));

  return (
    <div className="fm-card rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-400">
          <Bookmark className="w-3.5 h-3.5" />
          Slot Rotazioni Tipo (Salvataggio &amp; Caricamento Rapido)
        </div>
        <span className="text-[11px] text-slate-400">
          Salva fino a 3 assetti (es. Campionato, Coppa, Small Ball) e ricaricali in un clic
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {SLOTS.map((slotIndex) => {
          const preset = presets?.[slotIndex] ?? null;
          const displayName =
            draftNames[slotIndex] ?? preset?.name ?? `Rotazione ${slotIndex + 1}`;

          const starterNames = preset
            ? preset.entries
                .filter((e) => e.rosterSlot === 'starter')
                .map((e) => playerMap.get(e.playerId)?.lastName)
                .filter((n): n is string => Boolean(n))
            : [];
          const savedMins = preset
            ? preset.entries
                .filter((e) => e.rosterSlot !== 'reserve' && playerMap.has(e.playerId))
                .reduce((s, e) => s + e.targetMinutes, 0)
            : 0;

          return (
            <div
              key={slotIndex}
              className={`fm-subcard rounded-xl p-3 flex flex-col justify-between gap-2.5 border ${
                preset ? 'border-orange-500/25' : 'border-slate-800/80'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Slot {slotIndex + 1}
                  </span>
                  {preset ? (
                    <span className="text-[10px] font-mono font-bold text-emerald-400">
                      {savedMins}/200 min
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-500 italic">Vuoto</span>
                  )}
                </div>

                <input
                  type="text"
                  value={displayName}
                  maxLength={26}
                  onChange={(e) =>
                    setDraftNames((prev) => ({ ...prev, [slotIndex]: e.target.value }))
                  }
                  placeholder={`Rotazione ${slotIndex + 1}`}
                  className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700/80 text-xs font-bold text-white focus:outline-none focus:border-orange-500"
                />

                {preset ? (
                  <div className="text-[11px] text-slate-400 truncate">
                    {starterNames.length > 0
                      ? `5: ${starterNames.join(', ')}`
                      : 'Assetto salvato'}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500">
                    Imposta quintetto e minuti, poi salva qui.
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                {preset && (
                  <button
                    type="button"
                    onClick={() => onLoadSlot(slotIndex)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-[11px] font-extrabold transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    Carica
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSaveSlot(slotIndex, displayName);
                    setDraftNames((prev) => {
                      const next = { ...prev };
                      delete next[slotIndex];
                      return next;
                    });
                  }}
                  className={`${
                    preset ? 'px-2.5' : 'flex-1'
                  } inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 transition-colors cursor-pointer`}
                >
                  <Save className="w-3 h-3 text-sky-400" />
                  {preset ? 'Aggiorna' : 'Salva qui'}
                </button>
                {preset && (
                  <button
                    type="button"
                    title="Svuota slot"
                    onClick={() => onDeleteSlot(slotIndex)}
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-950/60 border border-slate-800 hover:border-red-500/40 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
