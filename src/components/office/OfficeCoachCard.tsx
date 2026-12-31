import React from 'react';
import { ChevronRight } from 'lucide-react';
import { createDefaultManagerProfile, getTeamBoardObjective } from '../../engine/managerEngine';
import { useGameStore } from '../../store/gameStore';
import { CareerSave, Team } from '../../types';
import { ManagerAvatar } from '../ManagerAvatar';

function getConfidenceTone(confidence: number) {
  if (confidence >= 70) return { label: 'Salda', bar: 'bg-emerald-500', text: 'text-emerald-400' };
  if (confidence >= 40) return { label: 'Stabile', bar: 'bg-amber-500', text: 'text-amber-400' };
  return { label: 'A rischio esonero', bar: 'bg-red-500', text: 'text-red-400' };
}

/** La tua panchina: chi sei, cosa chiede la società e quanta fiducia hai. */
export const OfficeCoachCard: React.FC<{ career: CareerSave; userTeam: Team }> = ({
  career,
  userTeam,
}) => {
  const openCoachCardModal = useGameStore((s) => s.openCoachCardModal);
  const profile = career.managerProfile ?? createDefaultManagerProfile(career.managerName);
  const confidence = career.boardConfidence ?? 75;
  const tone = getConfidenceTone(confidence);

  return (
    <section className="fm-card rounded-2xl p-5 space-y-4">
      <button
        type="button"
        onClick={openCoachCardModal}
        className="group w-full flex items-center gap-3 text-left cursor-pointer"
      >
        <ManagerAvatar avatar={profile.avatar} clubColor={userTeam.primaryColor} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-sm font-bold text-white truncate">
            {profile.firstName} {profile.lastName}
          </span>
          <span className="block text-xs text-[#a3a9b8]">Reputazione {profile.reputation}/100</span>
        </span>
        <ChevronRight className="w-4 h-4 text-[#7a8296] group-hover:text-white transition-colors" />
      </button>

      <div className="text-xs">
        <div className="text-[#7a8296]">Obiettivo della società</div>
        <div className="font-semibold text-white mt-0.5">
          {career.boardObjective ?? getTeamBoardObjective(userTeam.prestige)}
        </div>
      </div>

      <div className="text-xs space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#7a8296]">Fiducia della dirigenza</span>
          <span className={`font-bold tabular-nums ${tone.text}`}>
            {confidence}% • {tone.label}
          </span>
        </div>
        <div className="h-2 bg-slate-950 rounded-full overflow-hidden">
          <div className={`h-full ${tone.bar}`} style={{ width: `${confidence}%` }} />
        </div>
        <div className="text-[11px] text-[#7a8296]">
          {(career.allowFiring ?? true) ? 'Rischio esonero sotto il 20%' : 'Panchina blindata'}
        </div>
      </div>
    </section>
  );
};
