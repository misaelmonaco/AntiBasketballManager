import React, { useMemo } from 'react';
import { RotateCcw, Search, Wallet } from 'lucide-react';
import { LEAGUES } from '../../data/teams';
import { BuyoutFilters } from '../../engine/buyoutMarketEngine';
import { formatEuro } from '../../engine/ratings';
import { LeagueId, Position, Team } from '../../types';
import { LeagueDropdown } from '../LeagueDropdown';

interface MarketRivalsFiltersProps {
  rivalTeams: Team[];
  filters: BuyoutFilters;
  hasActiveFilters: boolean;
  cash: number;
  freeCap: number;
  onChange: (patch: Partial<BuyoutFilters>) => void;
  onReset: () => void;
}

const FIELD =
  'h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:border-orange-500';
const OVERALL_STEPS = [60, 65, 70, 75, 80];
const PRICE_STEPS = [50_000, 100_000, 250_000, 500_000, 1_000_000];

export const MarketRivalsFilters: React.FC<MarketRivalsFiltersProps> = ({
  rivalTeams,
  filters,
  hasActiveFilters,
  cash,
  freeCap,
  onChange,
  onReset,
}) => {
  const leagueCounts = useMemo(() => {
    const counts: Partial<Record<LeagueId, number>> = {};
    for (const t of rivalTeams) {
      const lid = t.leagueId ?? 'ITA_LBA';
      counts[lid] = (counts[lid] ?? 0) + 1;
    }
    return counts;
  }, [rivalTeams]);

  const clubGroups = LEAGUES.filter(
    (league) => filters.leagueId === 'ALL' || league.id === filters.leagueId
  )
    .map((league) => ({
      league,
      teams: rivalTeams.filter((t) => (t.leagueId ?? 'ITA_LBA') === league.id),
    }))
    .filter((group) => group.teams.length > 0);

  return (
    <div className="fm-card rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => onChange({ query: e.target.value })}
            placeholder="Cerca giocatore o club"
            aria-label="Cerca giocatore o club"
            className={`${FIELD} w-full pl-9`}
          />
        </div>
        <LeagueDropdown<'ALL' | LeagueId>
          value={filters.leagueId}
          onChange={(leagueId) => onChange({ leagueId, teamId: 'ALL' })}
          extraOptions={[
            { value: 'ALL', label: `Tutti i Campionati (${rivalTeams.length})` },
          ]}
          leagueCounts={leagueCounts}
          hideEmptyLeagues
          ariaLabel="Campionato"
        />
        <select
          value={filters.teamId}
          onChange={(e) => onChange({ teamId: e.target.value })}
          aria-label="Club"
          className={`${FIELD} max-w-[220px]`}
        >
          <option value="ALL">Tutti i club</option>
          {clubGroups.map(({ league, teams }) => (
            <optgroup key={league.id} label={league.name}>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <select
          value={filters.position}
          onChange={(e) => onChange({ position: e.target.value as 'ALL' | Position })}
          aria-label="Ruolo"
          className={FIELD}
        >
          <option value="ALL">Tutti i ruoli</option>
          <option value="PG">Playmaker (PG)</option>
          <option value="SG">Guardia (SG)</option>
          <option value="SF">Ala piccola (SF)</option>
          <option value="PF">Ala grande (PF)</option>
          <option value="C">Centro (C)</option>
        </select>
        <select
          value={filters.minOverall}
          onChange={(e) => onChange({ minOverall: Number(e.target.value) })}
          aria-label="OVR minimo"
          className={FIELD}
        >
          <option value={0}>Qualsiasi OVR</option>
          {OVERALL_STEPS.map((v) => (
            <option key={v} value={v}>
              OVR {v}+
            </option>
          ))}
        </select>
        <select
          value={filters.maxPrice}
          onChange={(e) => onChange({ maxPrice: Number(e.target.value) })}
          aria-label="Clausola massima"
          className={FIELD}
        >
          <option value={0}>Qualsiasi clausola</option>
          {PRICE_STEPS.map((v) => (
            <option key={v} value={v}>
              Fino a {formatEuro(v)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
        <span className="inline-flex items-center gap-2">
          <Wallet className="w-4 h-4 text-slate-500" />
          Cassa <b className="text-white tabular-nums">{formatEuro(cash)}</b>
        </span>
        <span>
          Spazio salariale{' '}
          <b className={`tabular-nums ${freeCap >= 0 ? 'text-white' : 'text-red-400'}`}>
            {formatEuro(freeCap)}
          </b>
        </span>
        <label className="inline-flex items-center gap-2 font-semibold text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.onlyAffordable}
            onChange={(e) => onChange({ onlyAffordable: e.target.checked })}
            className="w-4 h-4 accent-orange-500 cursor-pointer"
          />
          Solo alla mia portata
        </label>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="ml-auto inline-flex items-center gap-1.5 font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Azzera filtri
          </button>
        )}
      </div>
    </div>
  );
};
