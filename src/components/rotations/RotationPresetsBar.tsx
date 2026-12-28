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
    <div className="fm-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <div
        className="flex items-center gap-2 text-xs font-semibold text-slate-300"
        title="Salva fino a 3 assetti (es. Campionato, Coppa, Small Ball) e ricaricali in un clic"
      >
        <Bookmark className="w-3.5 h-3.5 text-orange-400" />
        Assetti salvati
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 flex-1 min-w-[280px]">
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
              title={
                preset
                  ? `Quintetto: ${starterNames.join(', ') || 'non disponibile'} • ${savedMins}/200 min`
                  : 'Slot vuoto'
              }
              className={`fm-subcard rounded-xl p-1.5 flex items-center gap-1.5 ${
                preset ? 'border-orange-500/30' : ''
              }`}
            >
              <input
                type="text"
                value={displayName}
                maxLength={26}
                aria-label={`Nome assetto ${slotIndex + 1}`}
                onChange={(e) =>
                  setDraftNames((prev) => ({ ...prev, [slotIndex]: e.target.value }))
                }
                placeholder={`Rotazione ${slotIndex + 1}`}
                className={`min-w-0 flex-1 px-2 py-1 rounded-lg bg-transparent border border-transparent hover:border-slate-700 focus:border-orange-500 focus:outline-none text-xs font-semibold ${
                  preset ? 'text-white' : 'text-slate-400'
                }`}
              />
              <div className="flex items-center gap-1 shrink-0">
                {preset && (
                  <button
                    type="button"
                    onClick={() => onLoadSlot(slotIndex)}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-[11px] font-extrabold transition-colors cursor-pointer"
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
                  aria-label={
                    preset ? `Sovrascrivi ${displayName}` : `Salva in ${displayName}`
                  }
                  title={preset ? 'Sovrascrivi con la rotazione attuale' : 'Salva la rotazione attuale'}
                  className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 transition-colors cursor-pointer`}
                >
                  <Save className="w-3 h-3 text-sky-400" />
                  {!preset && 'Salva'}
                </button>
                {preset && (
                  <button
                    type="button"
                    title="Svuota slot"
                    aria-label={`Svuota ${displayName}`}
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
