import { Briefcase, Eye } from 'lucide-react';
import React from 'react';
import { LEAGUES } from '../../data/teams';
import { CareerSave } from '../../types';
import { DashboardTab } from '../../store/gameStore';

interface SidebarObserverCardProps {
  isUnemployedCoach: boolean;
  career: CareerSave | null;
  setActiveTab: (tab: DashboardTab) => void;
  setTakeoverModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

/** Scheda della modalità osservatore. */
export const SidebarObserverCard: React.FC<SidebarObserverCardProps> = ({
  isUnemployedCoach,
  career,
  setActiveTab,
  setTakeoverModalOpen,
}) => {
  return (
    <div className="relative overflow-hidden rounded-xl p-3 bg-[#151922] border border-purple-500/30 space-y-2.5">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-0.5 bg-purple-400" />
      <div className="flex items-center gap-2.5 pl-1">
        <div className="w-8 h-8 rounded-lg bg-purple-500/15 border border-purple-500/35 flex items-center justify-center text-purple-300 shrink-0">
          <Eye className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-xs font-semibold text-[#eef0f5] truncate">
            {isUnemployedCoach ? 'Coach Svincolato' : 'Modalità Simulazione'}
          </div>
          <div className="text-[11px] text-[#7a8296] truncate mt-0.5">
            {isUnemployedCoach
              ? `Rep. ${career?.managerProfile?.reputation ?? 58} • Lv. ${career?.managerProfile?.level ?? 1}`
              : `${LEAGUES.length} Leghe • ${career?.teams.length ?? 0} Club`}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          if (isUnemployedCoach) {
            setActiveTab('opponents');
          } else {
            setTakeoverModalOpen(true);
          }
        }}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-orange-300 text-[11px] font-bold transition-colors cursor-pointer"
      >
        <Briefcase className="w-3.5 h-3.5" />
        {isUnemployedCoach ? 'Cerca Panchina' : 'Prendi una panchina'}
      </button>
    </div>
  );
};
