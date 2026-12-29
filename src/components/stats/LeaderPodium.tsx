import { LucideIcon } from 'lucide-react';
import React from 'react';
import { ClubBadge } from '../ClubBadge';
import { LeaguePlayerRow } from './leaguePlayerRow';

export interface PodiumCard {
  title: string;
  unit: string;
  row: LeaguePlayerRow | null;
  valKey: 'ppg' | 'rpg' | 'apg' | 'pir';
  icon: LucideIcon;
  accent: string;
}

interface LeaderPodiumProps {
  podium: PodiumCard[];
  openPlayerProfile: (playerId: string) => void;
}

/** Migliori quattro della categoria. */
export const LeaderPodium: React.FC<LeaderPodiumProps> = ({ podium, openPlayerProfile }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {podium.map((card) => {
        const Icon = card.icon;
        const r = card.row;
        if (!r) return null;
        return (
          <div
            key={card.title}
            onClick={() => openPlayerProfile(r.player.id)}
            className="fm-card-interactive rounded-2xl p-4 cursor-pointer flex items-center justify-between gap-3 relative overflow-hidden"
          >
            <div
              className="pointer-events-none absolute right-0 top-0 bottom-0 w-20 opacity-15"
              style={{
                clipPath: 'polygon(35% 0, 100% 0, 100% 100%, 0% 100%)',
                backgroundColor: r.team.primaryColor,
              }}
            />
            <div className="min-w-0 relative z-10">
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <Icon className={`w-3.5 h-3.5 ${card.accent}`} />
                <span>{card.title}</span>
              </div>
              <div className="font-display text-sm font-bold text-white truncate mt-1">
                {r.player.firstName} {r.player.lastName}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                <ClubBadge
                  shortName={r.team.shortName}
                  primaryColor={r.team.primaryColor}
                  secondaryColor={r.team.secondaryColor}
                  size="xs"
                />
                <span className="truncate">{r.team.shortName}</span>
                <span>•</span>
                <span className="font-mono">{r.player.primaryPosition}</span>
              </div>
            </div>
            <div className="text-right relative z-10 shrink-0">
              <div className={`font-broadcast text-3xl font-black leading-none ${card.accent}`}>
                {r[card.valKey].toFixed(1)}
              </div>
              <div className="text-[10px] font-mono font-bold text-slate-500 mt-0.5">
                {card.unit}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
