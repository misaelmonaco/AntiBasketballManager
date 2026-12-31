import React from 'react';
import { getLocalFilterLabelForLeague } from '../../engine/ratings';
import { LeagueId, Position } from '../../types';

export const STAT_CATS: { id: PlayerStatCategory; label: string; short: string }[] = [
  { id: 'ppg', label: 'Punti (PPG)', short: 'PPG' },
  { id: 'pir', label: 'Valutazione MVP (PIR)', short: 'PIR' },
  { id: 'rpg', label: 'Rimbalzi (RPG)', short: 'RPG' },
  { id: 'apg', label: 'Assist (APG)', short: 'APG' },
  { id: 'spg', label: 'Recuperi (SPG)', short: 'SPG' },
  { id: 'bpg', label: 'Stoppate (BPG)', short: 'BPG' },
  { id: 'tpPct', label: 'Tiro da 3 (3P%)', short: '3P%' },
  { id: 'fgPct', label: 'Dal Campo (FG%)', short: 'FG%' },
];

export type PlayerStatCategory =
  | 'gp'
  | 'mpg'
  | 'ppg'
  | 'rpg'
  | 'apg'
  | 'pir'
  | 'spg'
  | 'bpg'
  | 'tpPct'
  | 'fgPct';

interface LeagueStatsFiltersProps {
  setStatCat: React.Dispatch<React.SetStateAction<PlayerStatCategory>>;
  statCat: PlayerStatCategory;
  setPosFilter: React.Dispatch<React.SetStateAction<Position | "ALL">>;
  posFilter: Position | "ALL";
  eligFilter: "all" | "ita" | "foreign" | "u22";
  setEligFilter: React.Dispatch<React.SetStateAction<"all" | "ita" | "foreign" | "u22">>;
  selectedLeagueId: LeagueId;
}

/** Filtri della classifica individuale. */
export const LeagueStatsFilters: React.FC<LeagueStatsFiltersProps> = ({
  setStatCat,
  statCat,
  setPosFilter,
  posFilter,
  eligFilter,
  setEligFilter,
  selectedLeagueId,
}) => {
  return (
    <div className="fm-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {STAT_CATS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setStatCat(c.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statCat === c.id
                ? 'fm-btn-primary'
                : 'bg-slate-950/80 border border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="fm-tabs">
          {(['ALL', 'PG', 'SG', 'SF', 'PF', 'C'] as const).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => setPosFilter(pos)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                posFilter === pos
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {pos === 'ALL' ? 'Tutti Ruoli' : pos}
            </button>
          ))}
        </div>

        <select
          value={eligFilter}
          onChange={(e) =>
            setEligFilter(e.target.value as 'all' | 'ita' | 'foreign' | 'u22')
          }
          className="px-3 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
        >
          <option value="all">Tutti i giocatori</option>
          <option value="ita">{getLocalFilterLabelForLeague(selectedLeagueId)}</option>
          <option value="foreign">Solo Stranieri</option>
          <option value="u22">Solo Under 22</option>
        </select>
      </div>
    </div>
  );
};
