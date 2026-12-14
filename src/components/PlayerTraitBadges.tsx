import React from 'react';
import {
  BatteryCharging,
  Brain,
  Crosshair,
  Flame,
  Lock,
  Magnet,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import {
  computeInstantScoutScore,
  getPlayerTraitBadges,
  PlayerTraitId,
} from '../engine/scoutingEngine';
import { Player, Tactics } from '../types';

const TRAIT_ICONS: Record<
  PlayerTraitId,
  React.ComponentType<{ className?: string }>
> = {
  shooter_3pt: Crosshair,
  playmaker: Brain,
  slasher: Flame,
  lockdown: Lock,
  rim_protector: ShieldAlert,
  rebounder: Magnet,
  athlete: Zap,
  motor: BatteryCharging,
};

const TONE_CLASSES: Record<string, string> = {
  orange: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  purple: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
};

export const PlayerTraitBadges: React.FC<{
  player: Player;
  isScouted?: boolean;
  scoutRating?: number;
  compact?: boolean;
}> = ({ player, isScouted = true, scoutRating = 65, compact = false }) => {
  const badges = getPlayerTraitBadges(player, isScouted, scoutRating);
  if (badges.length === 0) return null;

  return (
    <div className="inline-flex flex-wrap items-center gap-1">
      {badges.map((b) => {
        const Icon = TRAIT_ICONS[b.id];
        return (
          <span
            key={b.id}
            title={`${b.label}: ${b.description}`}
            className={`inline-flex items-center gap-1 rounded-md border font-extrabold uppercase tracking-tight ${
              TONE_CLASSES[b.tone]
            } ${compact ? 'px-1.5 py-[1px] text-[9px]' : 'px-2 py-0.5 text-[10px]'}`}
          >
            <Icon className={compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
            <span>{compact ? b.shortLabel : b.label}</span>
          </span>
        );
      })}
    </div>
  );
};

export const ScoutScorePill: React.FC<{
  player: Player;
  isScouted: boolean;
  scoutRating: number;
  userTactics?: Tactics;
}> = ({ player, isScouted, scoutRating, userTactics }) => {
  const evalRes = computeInstantScoutScore({
    player,
    isScouted,
    scoutRating,
    userTactics,
  });

  const gradeColor =
    evalRes.grade === 'S' || evalRes.grade === 'A+'
      ? 'bg-orange-500/20 border-orange-400/50 text-orange-300'
      : evalRes.grade === 'A' || evalRes.grade === 'B+'
      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
      : evalRes.grade === 'B'
      ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
      : 'bg-slate-900 border-white/10 text-slate-400';

  return (
    <span
      title={
        evalRes.isExact
          ? `Valutazione complessiva reale: ${evalRes.score}/99 (Grado ${evalRes.grade})`
          : `Valutazione rapida stimata dallo scout: ~${evalRes.score}/99 (Grado ${evalRes.grade})`
      }
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-mono text-[11px] font-extrabold ${gradeColor}`}
    >
      <span>{evalRes.isExact ? evalRes.score : `~${evalRes.score}`}</span>
      <span className="text-[9.5px] opacity-80">{evalRes.grade}</span>
    </span>
  );
};
