import { Play } from 'lucide-react';
import React from 'react';
import { ClubBadge } from '../ClubBadge';
import { ManagerAvatarConfig, SaveSlotMeta } from '../../types';

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffMins = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMins < 2) return 'ADESSO';
  if (diffMins < 60) return `${diffMins} MIN FA`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return diffHours === 1 ? '1 ORA FA' : `${diffHours} ORE FA`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'IERI';
  if (diffDays < 7) return `${diffDays} GIORNI FA`;
  const diffWeeks = Math.floor(diffDays / 7);
  return diffWeeks === 1 ? '1 SETTIMANA FA' : `${diffWeeks} SETTIMANE FA`;
}

export interface RecentCareerContext {
  teamName: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  managerName: string;
  avatar: ManagerAvatarConfig;
  rankLabel: string | null;
  leagueName: string;
}

interface LatestCareerCardProps {
  loadCareer: (slotId: string) => Promise<void>;
  latestSlot: SaveSlotMeta;
  recentContext: RecentCareerContext;
}

/** Ripresa rapida dell'ultima carriera. */
export const LatestCareerCard: React.FC<LatestCareerCardProps> = ({ loadCareer, latestSlot, recentContext }) => {
  return (
    <button
      onClick={() => loadCareer(latestSlot.slotId)}
      className="group w-full text-left p-3.5 rounded-2xl bg-[#070b15]/90 hover:bg-[#0c1324]/95 border border-white/15 hover:border-orange-400/70 backdrop-blur-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex items-center gap-3.5"
    >
      <ClubBadge
        shortName={recentContext.shortName}
        primaryColor={recentContext.primaryColor}
        secondaryColor={recentContext.secondaryColor}
        size="lg"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-orange-300">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Continua • {formatRelativeTime(latestSlot.savedAt)}</span>
        </div>
        <div className="font-display text-base font-bold text-white truncate mt-0.5 group-hover:text-orange-200 transition-colors">
          {latestSlot.teamName}
        </div>
        <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5">
          <span className="text-slate-400">{latestSlot.managerName}</span>
          <span className="text-slate-600">•</span>
          {recentContext.rankLabel && (
            <span className="px-1.5 py-0.2 rounded bg-orange-500/20 text-orange-300 font-mono font-bold text-[10px]">
              {recentContext.rankLabel}
            </span>
          )}
          <span>{recentContext.leagueName}</span>
          <span className="text-slate-600">•</span>
          <span className="font-mono text-[10.5px] text-slate-300">
            {latestSlot.phase === 'offseason'
              ? 'Offseason'
              : latestSlot.phase === 'regular'
              ? `G.${latestSlot.currentRound}`
              : latestSlot.phase === 'playoffs'
              ? 'Playoff'
              : 'Fine Stag.'}
          </span>
        </div>
      </div>
      <div className="w-9 h-9 rounded-xl fm-btn-primary flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
        <Play className="w-4 h-4 fill-current" />
      </div>
    </button>
  );
};
