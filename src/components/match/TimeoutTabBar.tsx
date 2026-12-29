import { Crosshair, Flame, Shield } from 'lucide-react';
import React from 'react';
import { DefenseType, DefensiveIntensity, OffensiveFocus, PaceType } from '../../types';

export type TimeoutTacticsTab = 'offense' | 'defense' | 'matchups';

interface TimeoutTabBarProps {
  setActiveTab: React.Dispatch<React.SetStateAction<TimeoutTacticsTab>>;
  activeTab: TimeoutTacticsTab;
  pace: PaceType;
  offensiveFocus: OffensiveFocus;
  defense: DefenseType;
  defensiveIntensity: DefensiveIntensity;
  activeMatchupsCount: number;
}

/** Schede delle scelte tattiche. */
export const TimeoutTabBar: React.FC<TimeoutTabBarProps> = ({
  setActiveTab,
  activeTab,
  pace,
  offensiveFocus,
  defense,
  defensiveIntensity,
  activeMatchupsCount,
}) => {
  return (
    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950/90 border border-slate-800">
      <button
        type="button"
        onClick={() => setActiveTab('offense')}
        className={`px-3 py-2 rounded-lg text-left transition cursor-pointer ${
          activeTab === 'offense'
            ? 'bg-orange-500/20 border border-orange-500/60 text-white shadow-sm'
            : 'border border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/70'
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold">
          <Flame
            className={`w-3.5 h-3.5 ${
              activeTab === 'offense' ? 'text-orange-400' : 'text-slate-500'
            }`}
          />
          Attacco
        </div>
        <div className="text-[10px] text-slate-400 truncate mt-0.5">
          {pace} · {offensiveFocus}
        </div>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('defense')}
        className={`px-3 py-2 rounded-lg text-left transition cursor-pointer ${
          activeTab === 'defense'
            ? 'bg-sky-500/20 border border-sky-500/60 text-white shadow-sm'
            : 'border border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/70'
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold">
          <Shield
            className={`w-3.5 h-3.5 ${
              activeTab === 'defense' ? 'text-sky-400' : 'text-slate-500'
            }`}
          />
          Difesa
        </div>
        <div className="text-[10px] text-slate-400 truncate mt-0.5">
          {defense} · {defensiveIntensity}
        </div>
      </button>

      <button
        type="button"
        onClick={() => setActiveTab('matchups')}
        className={`px-3 py-2 rounded-lg text-left transition cursor-pointer ${
          activeTab === 'matchups'
            ? 'bg-rose-500/20 border border-rose-500/60 text-white shadow-sm'
            : 'border border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/70'
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold">
          <Crosshair
            className={`w-3.5 h-3.5 ${
              activeTab === 'matchups' ? 'text-rose-400' : 'text-slate-500'
            }`}
          />
          Matchup
        </div>
        <div className="text-[10px] text-slate-400 truncate mt-0.5">
          {activeMatchupsCount > 0 ? `${activeMatchupsCount} attivi` : 'Auto'}
        </div>
      </button>
    </div>
  );
};
