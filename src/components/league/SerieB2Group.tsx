import { ChevronDown } from 'lucide-react';
import React from 'react';
import { SERIE_B2_CONFERENCES } from '../../data/teams';
import { LeagueConfig, LeagueId } from '../../types';

interface SerieB2GroupProps<T extends string> {
  b2GroupActive: boolean;
  setB2Open: React.Dispatch<React.SetStateAction<boolean>>;
  leagues: LeagueConfig[];
  showMeta: boolean;
  avg: number;
  b2Open: boolean;
  b2Set: Set<string>;
  value: T;
  leagueCounts: Partial<Record<LeagueId, number>> | undefined;
  selectValue: (nextVal: T) => void;
}

/** Conference e gironi della Serie B2. */
export function SerieB2Group<T extends string>({
  b2GroupActive,
  setB2Open,
  leagues,
  showMeta,
  avg,
  b2Open,
  b2Set,
  value,
  leagueCounts,
  selectValue,
}: SerieB2GroupProps<T>) {
  return (
    <div
      className={`rounded-xl border transition-colors ${
        b2GroupActive
          ? 'border-orange-500/40 bg-orange-500/[0.06]'
          : 'border-slate-800/80 bg-slate-900/40'
      }`}
    >
      <button
        type="button"
        onClick={() => setB2Open((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-bold text-slate-100 hover:text-white cursor-pointer"
      >
        <span className="truncate">Serie B2 Interregionale</span>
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
              b2Open ? 'rotate-180 text-orange-400' : ''
            }`}
          />
        </span>
      </button>

      {b2Open && (
        <div className="px-2 pb-2 space-y-1.5">
          {SERIE_B2_CONFERENCES.map((conf) => {
            const divisions = conf.divisions.filter((d) => b2Set.has(d));
            if (divisions.length === 0) return null;
            return (
              <div
                key={conf.id}
                className="flex items-center gap-2 rounded-lg bg-slate-950/60 border border-slate-800/70 px-2 py-1.5"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 w-12 shrink-0">
                  {conf.label.replace('Conference ', '')}
                </span>
                <div className="flex-1 grid grid-cols-2 gap-1.5">
                  {divisions.map((divId) => {
                    const selected = value === (divId as unknown as T);
                    const letter = divId.slice(-1);
                    const count = leagueCounts?.[divId];
                    return (
                      <button
                        key={divId}
                        type="button"
                        onClick={() => selectValue(divId as unknown as T)}
                        className={`flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-orange-500 text-slate-950 border-orange-400'
                            : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        <span>Gir. {letter}</span>
                        {count !== undefined && (
                          <span className="text-[10px] font-mono opacity-75">
                            ({count})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
