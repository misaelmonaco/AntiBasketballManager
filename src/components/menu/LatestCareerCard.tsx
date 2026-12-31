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

/** Ripresa rapida dell'ultima carriera: è l'azione principale della schermata iniziale. */
export const LatestCareerCard: React.FC<LatestCareerCardProps> = ({
  loadCareer,
  latestSlot,
  recentContext,
}) => {
  const moment =
    latestSlot.phase === 'offseason'
      ? 'Mercato estivo'
      : latestSlot.phase === 'regular'
      ? `Giornata ${latestSlot.currentRound}`
      : latestSlot.phase === 'playoffs'
      ? 'Playoff'
      : 'Fine stagione';
  const position = [recentContext.rankLabel, recentContext.leagueName].filter(Boolean).join(' in ');

  return (
    <button
      onClick={() => loadCareer(latestSlot.slotId)}
      className="group w-full text-left p-4 rounded-2xl bg-[#070b15]/90 hover:bg-[#0c1324]/95 border border-orange-400/45 hover:border-orange-400 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] transition-colors cursor-pointer flex items-center gap-4"
    >
      <ClubBadge
        shortName={recentContext.shortName}
        primaryColor={recentContext.primaryColor}
        secondaryColor={recentContext.secondaryColor}
        size="lg"
      />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-orange-300">
          Continua
          <span className="font-normal text-slate-400">
            {' '}
            • {formatRelativeTime(latestSlot.savedAt).toLowerCase()}
          </span>
        </div>
        <div className="font-display text-lg font-bold text-white truncate leading-snug">
          {latestSlot.teamName}
        </div>
        <div className="text-xs text-slate-300 truncate">
          {[position, moment].filter(Boolean).join(' • ')}
        </div>
      </div>
      <div className="w-11 h-11 rounded-xl fm-btn-primary flex items-center justify-center shrink-0">
        <Play className="w-5 h-5 fill-current" />
      </div>
    </button>
  );
};
