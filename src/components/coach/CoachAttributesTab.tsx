import React from 'react';
import { Shield } from 'lucide-react';
import { BASE_ATTRIBUTE_POINTS } from '../../engine/managerEngine';
import { ManagerAttributes, ManagerPhilosophy } from '../../types';
import { CoachAttributesEditor } from './CoachAttributesEditor';
import { PhilosophyPicker } from './PhilosophyPicker';

interface CoachAttributesTabProps {
  philosophy: ManagerPhilosophy;
  applyPhilTactics: boolean;
  attributes: ManagerAttributes;
  totalPool: number;
  remainingPoints: number;
  earnedBonus: number;
  backgroundPoints: number;
  allowFiring: boolean;
  onPhilosophyChange: (phil: ManagerPhilosophy) => void;
  onApplyPhilTacticsChange: (checked: boolean) => void;
  onAdjustAttr: (key: keyof ManagerAttributes, delta: number) => void;
  onAutoAllocate: () => void;
  onToggleAllowFiring: () => void;
}

export const CoachAttributesTab: React.FC<CoachAttributesTabProps> = ({
  philosophy,
  applyPhilTactics,
  attributes,
  totalPool,
  remainingPoints,
  earnedBonus,
  backgroundPoints,
  allowFiring,
  onPhilosophyChange,
  onApplyPhilTacticsChange,
  onAdjustAttr,
  onAutoAllocate,
  onToggleAllowFiring,
}) => {
  return (
    <div className="space-y-5">
      {/* Filosofia Tattica */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-orange-400">
            Filosofia Tattica dell&apos;Allenatore
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={applyPhilTactics}
              onChange={(e) => onApplyPhilTacticsChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
            <span>Applica subito impostazioni tattiche base al club</span>
          </label>
        </div>

        <PhilosophyPicker value={philosophy} onChange={onPhilosophyChange} />
      </div>

      <CoachAttributesEditor
        attributes={attributes}
        totalPool={totalPool}
        remainingPoints={remainingPoints}
        poolNote={[
          `${BASE_ATTRIBUTE_POINTS} di base`,
          backgroundPoints > 0 && `${backgroundPoints} dal passato`,
          earnedBonus > 0 && `${earnedBonus} dai livelli`,
        ]
          .filter(Boolean)
          .join(' + ')}
        onAdjustAttr={onAdjustAttr}
        onAutoAllocate={onAutoAllocate}
      />

      {/* Regola Esoneri */}
      <div className="fm-subcard rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <div className="text-xs font-bold text-white">
              Sicurezza Panchina &amp; Regola Esoneri
            </div>
            <div className="text-[11px] text-slate-400">
              Decidi se la dirigenza può esonerarti sotto il 20% di fiducia o se attivare la panchina blindata.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleAllowFiring}
          className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
            allowFiring
              ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
          }`}
        >
          {allowFiring ? 'Esoneri Attivi (Realistico)' : 'Panchina Blindata'}
        </button>
      </div>
    </div>
  );
};
