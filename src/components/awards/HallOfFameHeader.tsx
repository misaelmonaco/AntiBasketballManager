import { Globe2, Trophy } from 'lucide-react';
import React from 'react';

export type HofMode = 'league' | 'all';

interface HallOfFameHeaderProps {
  availableSeasons: string[];
  setMode: React.Dispatch<React.SetStateAction<HofMode>>;
  mode: HofMode;
  activeLeagueName: string;
  selectedSeason: string;
  setSelectedSeason: React.Dispatch<React.SetStateAction<string>>;
}

/** Scelta della vista e della stagione. */
export const HallOfFameHeader: React.FC<HallOfFameHeaderProps> = ({
  availableSeasons,
  setMode,
  mode,
  activeLeagueName,
  selectedSeason,
  setSelectedSeason,
}) => {
  return (
    <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-sm font-bold text-white">
        <Trophy className="w-4 h-4 text-amber-400" />
        Albo d&apos;Oro &amp; Premi Storici
        <span className="text-[11px] font-semibold text-slate-400">
          ({availableSeasons.length}{' '}
          {availableSeasons.length === 1 ? 'stagione' : 'stagioni'})
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-0.5 text-[11px] font-bold">
          <button
            onClick={() => setMode('league')}
            className={`px-3 py-1 rounded-lg transition cursor-pointer ${
              mode === 'league'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {activeLeagueName}
          </button>
          <button
            onClick={() => setMode('all')}
            className={`px-3 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer ${
              mode === 'all'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            Tutti i Campionati &amp; Coppe
          </button>
        </div>

        {availableSeasons.length > 1 && (
          <select
            value={selectedSeason}
            onChange={(e) => setSelectedSeason(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-[11px] font-bold text-white focus:outline-none focus:border-orange-500"
          >
            <option value="ALL">Tutte le Stagioni</option>
            {availableSeasons.map((s) => (
              <option key={s} value={s}>
                Stagione {s}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
};
