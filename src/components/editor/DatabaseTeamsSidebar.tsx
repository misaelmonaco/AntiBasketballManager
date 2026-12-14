import React, { useMemo } from 'react';
import { Plus, Search } from 'lucide-react';
import { LEAGUES, TeamTemplate } from '../../data/teams';
import { CustomEditorDatabase } from '../../services/editorDbService';
import { LeagueConfig, LeagueId } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { COUNTRY_NAMES, CountryFlag } from '../CountryFlag';

interface DatabaseTeamsSidebarProps {
  activeLeague: LeagueId;
  search: string;
  selectedTeamId: string;
  filteredTeams: TeamTemplate[];
  customTeamIds: Set<string>;
  db: CustomEditorDatabase;
  onSelectLeague: (leagueId: LeagueId) => void;
  onChangeSearch: (query: string) => void;
  onSelectTeam: (teamId: string) => void;
  onCreateTeam: () => void;
}

export const DatabaseTeamsSidebar: React.FC<DatabaseTeamsSidebarProps> = ({
  activeLeague,
  search,
  selectedTeamId,
  filteredTeams,
  customTeamIds,
  db,
  onSelectLeague,
  onChangeSearch,
  onSelectTeam,
  onCreateTeam,
}) => {
  const leaguesByCountry = useMemo(() => {
    const groups: { country: string; label: string; leagues: LeagueConfig[] }[] = [];
    const map = new Map<string, LeagueConfig[]>();
    for (const lg of LEAGUES) {
      const code = lg.country ?? 'ITA';
      const arr = map.get(code) ?? [];
      arr.push(lg);
      map.set(code, arr);
    }
    for (const [country, leagues] of map.entries()) {
      groups.push({
        country,
        label: COUNTRY_NAMES[country] ?? country,
        leagues,
      });
    }
    return groups;
  }, []);

  const activeCountry =
    LEAGUES.find((l) => l.id === activeLeague)?.country ?? 'ITA';
  const visibleLeagues =
    leaguesByCountry.find((g) => g.country === activeCountry)?.leagues ?? LEAGUES;

  return (
    <aside className="lg:col-span-4 bg-slate-950/70 border-r border-slate-800 flex flex-col overflow-hidden">
      <div className="p-3.5 border-b border-slate-800 space-y-2.5">
        {/* Row 1: Selettore Nazioni con Bandiera */}
        <div className="flex flex-wrap gap-1.5">
          {leaguesByCountry.map((grp) => {
            const isCountryActive = grp.country === activeCountry;
            return (
              <button
                key={grp.country}
                type="button"
                onClick={() => {
                  if (!isCountryActive && grp.leagues[0]) {
                    onSelectLeague(grp.leagues[0].id);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                  isCountryActive
                    ? 'bg-slate-800/95 text-white border-orange-500/60 shadow-sm shadow-orange-500/15'
                    : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                }`}
              >
                <CountryFlag nationality={grp.country} size="sm" />
                <span>{grp.label}</span>
                <span className="text-[9.5px] font-mono opacity-65">
                  ({grp.leagues.length})
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Campionati della nazione selezionata */}
        <div className="flex flex-wrap gap-1">
          {visibleLeagues.map((lg) => (
            <button
              key={lg.id}
              type="button"
              onClick={() => onSelectLeague(lg.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                activeLeague === lg.id
                  ? 'bg-orange-500 text-slate-950 border-orange-400'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {visibleLeagues.length === 1 ? lg.name : lg.shortName}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Cerca squadra o città..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-orange-500"
          />
        </div>

        <button
          type="button"
          onClick={onCreateTeam}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-300 text-xs font-extrabold cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Crea Squadra
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredTeams.map((t) => {
          const ov = db.teams[t.id];
          const name = ov?.name ?? t.name;
          const short = ov?.shortName ?? t.shortName;
          const city = ov?.city ?? t.city;
          const pColor = ov?.primaryColor ?? t.primaryColor;
          const sColor = ov?.secondaryColor ?? t.secondaryColor;
          const isCustom = customTeamIds.has(t.id);
          const isModified = Boolean(db.teams[t.id] || db.rosters[t.id]);
          const isSelected = t.id === selectedTeamId;

          return (
            <button
              key={t.id}
              onClick={() => onSelectTeam(t.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left border transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-orange-500/15 border-orange-500/60 text-white'
                  : 'bg-transparent border-transparent hover:bg-slate-900 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ClubBadge
                  shortName={short}
                  primaryColor={pColor}
                  secondaryColor={sColor}
                  size="xs"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate flex items-center gap-1.5">
                    <span className="truncate">{name}</span>
                    {isCustom && (
                      <span className="px-1 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/35 text-[8.5px] font-black text-emerald-300 uppercase shrink-0">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{city}</div>
                </div>
              </div>
              {isModified && (
                <span
                  title="Modificato"
                  className="w-2 h-2 rounded-full bg-orange-400 shrink-0"
                />
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
};
