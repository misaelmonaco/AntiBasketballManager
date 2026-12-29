import { Zap } from 'lucide-react';
import React from 'react';
import {
  DefenseType,
  OffensiveFocus,
  PaceType,
  PickAndRollCoverage,
  TacticsPreset,
} from '../../types';

interface TimeoutPresetBarProps {
  allPresets: TacticsPreset[];
  applyPreset: (preset: TacticsPreset) => void;
  pace: PaceType;
  offensiveFocus: OffensiveFocus;
  defense: DefenseType;
  pnrCoverage: PickAndRollCoverage;
}

/** Piani rapidi e riepilogo delle scelte. */
export const TimeoutPresetBar: React.FC<TimeoutPresetBarProps> = ({
  allPresets,
  applyPreset,
  pace,
  offensiveFocus,
  defense,
  pnrCoverage,
}) => {
  return (
    <div className="px-5 py-2 bg-slate-950/65 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1 mr-1">
          <Zap className="w-3 h-3 text-amber-400" />
          Preset:
        </span>
        {allPresets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => applyPreset(preset)}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-orange-500/50 text-[11px] font-bold text-slate-200 cursor-pointer transition"
          >
            {preset.name}
          </button>
        ))}
      </div>

      <div className="hidden md:flex items-center gap-1.5 text-[11px] font-bold">
        <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/30 text-orange-300">
          {pace} · {offensiveFocus}
        </span>
        <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300">
          {defense} · {pnrCoverage}
        </span>
      </div>
    </div>
  );
};
