import { ChevronDown, Globe } from 'lucide-react';
import React from 'react';
import { CountryFlag } from '../CountryFlag';
import { LeagueConfig } from '../../types';
import {
  getSerieBNazionaleLetter,
  isSerieB2League,
  isSerieBNazionaleLeague,
} from '../../data/teams';

export function getCompactLeagueLabel(lg: LeagueConfig): string {
  if (isSerieBNazionaleLeague(lg.id)) {
    return `Serie B • Gir. ${getSerieBNazionaleLetter(lg.id)}`;
  }
  if (isSerieB2League(lg.id)) {
    return `Serie B2 • Gir. ${lg.id.slice(-1)}`;
  }
  return lg.name;
}

export interface LeagueDropdownExtraOption<T extends string> {
  value: T;
  label: string;
  badge?: string;
  position?: 'top' | 'bottom';
}

interface LeagueDropdownTriggerProps<T extends string> {
  triggerRef: React.MutableRefObject<HTMLButtonElement | null>;
  ariaLabel: string | undefined;
  open: boolean;
  handleToggle: () => void;
  sizeClasses: string;
  fullWidth: boolean;
  className: string;
  activeExtra: LeagueDropdownExtraOption<T> | undefined;
  activeLeague: LeagueConfig | undefined;
  leagueLabelPrefix: string;
  value: T;
}

/** Pulsante che apre la tendina. */
export function LeagueDropdownTrigger<T extends string>({
  triggerRef,
  ariaLabel,
  open,
  handleToggle,
  sizeClasses,
  fullWidth,
  className,
  activeExtra,
  activeLeague,
  leagueLabelPrefix,
  value,
}: LeagueDropdownTriggerProps<T>) {
  return (
    <button
      ref={triggerRef}
      type="button"
      aria-label={ariaLabel}
      aria-haspopup="listbox"
      aria-expanded={open}
      onClick={handleToggle}
      className={`inline-flex items-center justify-between gap-2 bg-slate-950/90 border font-bold text-slate-100 transition-colors cursor-pointer focus:outline-none ${
        open
          ? 'border-orange-500 ring-1 ring-orange-500/30'
          : 'border-slate-700/80 hover:border-slate-600'
      } ${sizeClasses} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        {activeExtra ? (
          <>
            <Globe className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span className="truncate">{activeExtra.label}</span>
          </>
        ) : activeLeague ? (
          <>
            <CountryFlag
              nationality={activeLeague.country ?? 'ITA'}
              size="sm"
              className="shrink-0"
            />
            <span className="truncate">
              {leagueLabelPrefix}
              {getCompactLeagueLabel(activeLeague)}
            </span>
          </>
        ) : (
          <span className="truncate">{value}</span>
        )}
      </span>
      <ChevronDown
        className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
          open ? 'rotate-180 text-orange-400' : ''
        }`}
      />
    </button>
  );
}
