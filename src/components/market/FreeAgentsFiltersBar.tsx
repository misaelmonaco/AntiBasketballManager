import React from 'react';
import { RotateCcw, Search, ShieldCheck, Star } from 'lucide-react';
import { LEAGUES } from '../../data/teams';
import { getLocalFilterLabelForLeague } from '../../engine/ratings';
import { LeagueId, Position } from '../../types';

export type AgeFilter = 'ALL' | 'U22' | '23_27' | '28_32' | '33_PLUS';
export type LeagueOriginFilter = 'ALL' | 'MY_LEAGUE' | LeagueId | 'NCAA';

interface FreeAgentsFiltersBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  posFilter: 'ALL' | Position;
  onPosChange: (value: 'ALL' | Position) => void;
  natFilter: 'ALL' | 'ITA' | 'FOREIGN';
  onNatChange: (value: 'ALL' | 'ITA' | 'FOREIGN') => void;
  leagueFilter: LeagueOriginFilter;
  onLeagueChange: (value: LeagueOriginFilter) => void;
  ageFilter: AgeFilter;
  onAgeChange: (value: AgeFilter) => void;
  minOvr: number;
  onMinOvrChange: (value: number) => void;
  maxSalary: number;
  onMaxSalaryChange: (value: number) => void;
  onlyAffordable: boolean;
  onToggleAffordable: () => void;
  onlyShortlist: boolean;
  onToggleShortlist: () => void;
  shortlistCount: number;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  userLeagueId?: LeagueId;
  userLeagueShortName: string;
  userTeamShortName?: string;
}

export const FreeAgentsFiltersBar: React.FC<FreeAgentsFiltersBarProps> = ({
  searchQuery,
  onSearchChange,
  posFilter,
  onPosChange,
  natFilter,
  onNatChange,
  leagueFilter,
  onLeagueChange,
  ageFilter,
  onAgeChange,
  minOvr,
  onMinOvrChange,
  maxSalary,
  onMaxSalaryChange,
  onlyAffordable,
  onToggleAffordable,
  onlyShortlist,
  onToggleShortlist,
  shortlistCount,
  hasActiveFilters,
  onResetFilters,
  userLeagueId,
  userLeagueShortName,
  userTeamShortName,
}) => (
  <div className="fm-card rounded-2xl p-4 space-y-3">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
        <input
          type="text"
          placeholder="Cerca nome..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
        />
      </div>

      <select
        value={posFilter}
        onChange={(e) => onPosChange(e.target.value as 'ALL' | Position)}
        className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
      >
        <option value="ALL">Tutti i Ruoli</option>
        <option value="PG">Playmaker (PG)</option>
        <option value="SG">Guardia (SG)</option>
        <option value="SF">Ala Piccola (SF)</option>
        <option value="PF">Ala Grande (PF)</option>
        <option value="C">Centro (C)</option>
      </select>

      <select
        value={natFilter}
        onChange={(e) => onNatChange(e.target.value as 'ALL' | 'ITA' | 'FOREIGN')}
        className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
      >
        <option value="ALL">Tutte le Nazionalità</option>
        <option value="ITA">{getLocalFilterLabelForLeague(userLeagueId)}</option>
        <option value="FOREIGN">Solo Stranieri</option>
      </select>

      <select
        value={leagueFilter}
        onChange={(e) => onLeagueChange(e.target.value as LeagueOriginFilter)}
        className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
      >
        <option value="ALL">Provenienza: Tutte</option>
        <option value="MY_LEAGUE">Solo {userLeagueShortName}</option>
        {LEAGUES.map((lg) => (
          <option key={lg.id} value={lg.id}>
            Ex {lg.shortName} ({lg.name})
          </option>
        ))}
        <option value="NCAA">NCAA / Esordienti</option>
      </select>

      <select
        value={ageFilter}
        onChange={(e) => onAgeChange(e.target.value as AgeFilter)}
        className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
      >
        <option value="ALL">Età: Tutte</option>
        <option value="U22">Under 22 (≤22 anni)</option>
        <option value="23_27">23 - 27 anni</option>
        <option value="28_32">28 - 32 anni</option>
        <option value="33_PLUS">Over 33 (33+ anni)</option>
      </select>

      <select
        value={minOvr}
        onChange={(e) => onMinOvrChange(Number(e.target.value))}
        className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
      >
        <option value={0}>Overall: Tutti</option>
        <option value={55}>Stima: ~55+</option>
        <option value={65}>Stima: ~65+</option>
        <option value={70}>Stima: ~70+</option>
        <option value={74}>Stima: ~74+</option>
      </select>

      <select
        value={maxSalary}
        onChange={(e) => onMaxSalaryChange(Number(e.target.value))}
        className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
      >
        <option value={1500000}>Richiesta: Qualsiasi</option>
        <option value={150000}>Max ~150k €</option>
        <option value={250000}>Max ~250k €</option>
        <option value={400000}>Max ~400k €</option>
      </select>
    </div>

    <div className="flex flex-wrap items-center gap-3">
      <button
        onClick={onToggleAffordable}
        className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
          onlyAffordable
            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
        }`}
      >
        <ShieldCheck className="w-3.5 h-3.5" />
        {onlyAffordable
          ? `Solo alla portata di ${userTeamShortName ?? 'club'} (attivo)`
          : 'Solo alla portata del club (budget & categoria)'}
      </button>

      <button
        onClick={onToggleShortlist}
        className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
          onlyShortlist
            ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
        }`}
      >
        <Star className="w-3.5 h-3.5" />
        {onlyShortlist
          ? `Mostrando solo Lista di Monitoraggio (${shortlistCount})`
          : `Filtra Lista di Monitoraggio (${shortlistCount})`}
      </button>

      {hasActiveFilters && (
        <button
          onClick={onResetFilters}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Filtri
        </button>
      )}
    </div>
  </div>
);
