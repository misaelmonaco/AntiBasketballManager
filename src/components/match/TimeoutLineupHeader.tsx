import { ArrowLeftRight } from 'lucide-react';
import React from 'react';

export function getStaminaTextClass(staminaPct: number): string {
  if (staminaPct >= 65) return 'text-emerald-300';
  if (staminaPct >= 40) return 'text-amber-300';
  return 'text-red-400';
}

interface TimeoutLineupHeaderProps {
  avgStamina: number;
  teamFoulsThisQuarter: number;
  userTeamShortName: string;
}

/** Intestazione con le metriche del quintetto. */
export const TimeoutLineupHeader: React.FC<TimeoutLineupHeaderProps> = ({
  avgStamina,
  teamFoulsThisQuarter,
  userTeamShortName,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-500/35 flex items-center justify-center">
          <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
        </div>
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Lavagnetta Quintetto &amp; Cambi
          </h3>
          <p className="text-[11px] text-slate-400">
            Clicca due giocatori (campo ↔ panchina) o trascina dalla panchina
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] font-bold">
        <span
          className={`px-2 py-0.5 rounded-md bg-slate-950/80 border border-slate-800 tabular-nums ${getStaminaTextClass(
            avgStamina
          )}`}
        >
          Stamina {avgStamina}%
        </span>
        <span
          className={`px-2 py-0.5 rounded-md border tabular-nums ${
            teamFoulsThisQuarter >= 4
              ? 'bg-red-500/15 border-red-500/40 text-red-300'
              : 'bg-slate-950/80 border-slate-800 text-slate-300'
          }`}
        >
          Falli {userTeamShortName} {Math.min(teamFoulsThisQuarter, 5)}/4
          {teamFoulsThisQuarter >= 4 ? ' BONUS' : ''}
        </span>
      </div>
    </div>
  );
};
