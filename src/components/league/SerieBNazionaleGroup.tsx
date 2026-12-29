import { ChevronDown } from 'lucide-react';
import React from 'react';
import { getSerieBNazionaleLetter, type SerieBNazionaleLeagueId } from '../../data/teams';
import { LeagueConfig, LeagueId } from '../../types';

interface SerieBNazionaleGroupProps<T extends string> {
  bNazGroupActive: boolean;
  setBNazOpen: React.Dispatch<React.SetStateAction<boolean>>;
  leagues: LeagueConfig[];
  showMeta: boolean;
  avg: number;
  bNazOpen: boolean;
  value: T;
  leagueCounts: Partial<Record<LeagueId, number>> | undefined;
  selectValue: (nextVal: T) => void;
}

/** Gironi della Serie B Nazionale. */
export function SerieBNazionaleGroup<T extends string>({
  bNazGroupActive,
  setBNazOpen,
  leagues,
  showMeta,
  avg,
  bNazOpen,
  value,
  leagueCounts,
  selectValue,
}: SerieBNazionaleGroupProps<T>) {
  return (
    <div
      className={`rounded-xl border transition-colors ${
        bNazGroupActive
          ? 'border-orange-500/40 bg-orange-500/[0.06]'
          : 'border-slate-800/80 bg-slate-900/40'
      }`}
    >
      <button
        type="button"
        onClick={() => setBNazOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-bold text-slate-100 hover:text-white cursor-pointer"
      >
        <span className="truncate">Serie B Nazionale</span>
        <span className="inline-flex items-center gap-1.5 shrink-0">
          <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-[9.5px] font-mono text-slate-300">
            {leagues.length}{' '}
            {leagues.length === 1 ? 'girone' : 'gironi'}
          </span>
          {showMeta && (
            <span className="text-[10px] font-mono text-slate-400">
              OVR {avg}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
              bNazOpen ? 'rotate-180 text-orange-400' : ''
            }`}
          />
        </span>
      </button>

      {bNazOpen && (
        <div className="px-2 pb-2 grid grid-cols-2 gap-1.5">
          {leagues.map((lg) => {
            const id = lg.id as SerieBNazionaleLeagueId;
            const selected = value === (id as unknown as T);
            const letter = getSerieBNazionaleLetter(id);
            const count = leagueCounts?.[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectValue(id as unknown as T)}
                className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-orange-500 text-slate-950 border-orange-400'
                    : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                <span>Girone {letter}</span>
                {count !== undefined && (
                  <span className="text-[10px] font-mono opacity-75">
                    ({count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
