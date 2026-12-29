import React, { useMemo, useState } from 'react';
import { ChevronDown, RotateCcw, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { describeActiveFilters, SearchPreset } from '../../engine/playerFilterLabels';
import { IndexedPlayer, PlayerFilters } from '../../engine/playerFilters';
import { getLocalFilterLabelForLeague } from '../../engine/ratings';
import { LeagueId, Nationality, Position } from '../../types';
import { COUNTRY_NAMES } from '../CountryFlag';
import { MARKET_FIELD } from '../market/MarketTableCells';
import { AdvancedPlayerFilters } from './AdvancedPlayerFilters';
import { FilterRange, FilterSelect, FilterToggle } from './FilterFields';

/** Filtro proprio della schermata (campionato, club, portata), mostrato con gli altri. */
export interface ExtraActiveFilter {
  id: string;
  label: string;
  onRemove: () => void;
}

interface PlayerFiltersPanelProps {
  filters: PlayerFilters;
  onChange: (patch: Partial<PlayerFilters>) => void;
  onReset: () => void;
  /** Giocatori su cui si cerca: servono per l'elenco delle nazionalità */
  players: IndexedPlayer[];
  userLeagueId?: LeagueId;
  shortlistCount: number;
  presets?: SearchPreset[];
  onApplyPreset?: (preset: SearchPreset) => void;
  extraActive?: ExtraActiveFilter[];
  searchPlaceholder?: string;
  showContract?: boolean;
  /** Tendine della schermata accanto alla ricerca */
  leading?: React.ReactNode;
  /** Interruttori della schermata accanto a quelli comuni */
  toggles?: React.ReactNode;
  /** Riga finale a destra, per esempio l'ordinamento */
  trailing?: React.ReactNode;
}

const POSITIONS: { id: Position; name: string }[] = [
  { id: 'PG', name: 'Playmaker' },
  { id: 'SG', name: 'Guardia' },
  { id: 'SF', name: 'Ala piccola' },
  { id: 'PF', name: 'Ala grande' },
  { id: 'C', name: 'Centro' },
];
/** Filtri che si impostano dal riquadro esteso: contati sul pulsante quando è chiuso. */
const MAIN_FILTER_IDS = new Set([
  'query', 'positions', 'origin', 'minAge', 'minOverall', 'minSalary', 'onlyHealthy', 'onlyShortlist',
]);

/** Filtri giocatore comuni a Ricerca Avanzata, Free Agent e Mercato. */
export const PlayerFiltersPanel: React.FC<PlayerFiltersPanelProps> = ({
  filters: f,
  onChange,
  onReset,
  players,
  userLeagueId,
  shortlistCount,
  presets,
  onApplyPreset,
  extraActive = [],
  searchPlaceholder = 'Cerca giocatore o club',
  showContract = true,
  leading,
  toggles,
  trailing,
}) => {
  const [expanded, setExpanded] = useState(false);
  const localLabel = getLocalFilterLabelForLeague(userLeagueId);

  const countries = useMemo(() => {
    const counts = new Map<Nationality, number>();
    for (const { player: p } of players) {
      for (const code of new Set([p.nationality, p.naturalizedNationality])) {
        if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
      }
    }
    return [...counts]
      .map(([code, count]) => ({ code, count, label: COUNTRY_NAMES[code] ?? code }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [players]);

  const active = describeActiveFilters(f, {
    local: localLabel,
    country: (code) => COUNTRY_NAMES[code] ?? code,
  });
  const chips: ExtraActiveFilter[] = [
    ...extraActive,
    ...active.map(({ id, label, clear }) => ({ id, label, onRemove: () => onChange(clear) })),
  ];
  const advancedCount = active.filter(({ id }) => !MAIN_FILTER_IDS.has(id)).length;

  return (
    <div className="fm-card rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[190px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="search"
            value={f.query}
            onChange={(e) => onChange({ query: e.target.value })}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className={`${MARKET_FIELD} w-full pl-9`}
          />
        </div>
        {leading}
        <div role="group" aria-label="Ruolo" className="flex rounded-xl border border-slate-700 overflow-hidden">
          {POSITIONS.map(({ id, name }) => {
            const selected = f.positions.includes(id);
            return (
              <button
                key={id}
                type="button"
                title={name}
                aria-pressed={selected}
                onClick={() =>
                  onChange({
                    positions: POSITIONS.map((p) => p.id).filter((p) =>
                      p === id ? !selected : f.positions.includes(p)
                    ),
                  })
                }
                className={`h-[34px] w-10 text-xs font-bold cursor-pointer ${
                  selected
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-slate-950 text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                {id}
              </button>
            );
          })}
        </div>
        <FilterSelect
          label="Formazione"
          value={f.origin}
          onChange={(origin) => onChange({ origin })}
          options={[
            { value: 'ALL', label: 'Locali e stranieri' },
            { value: 'LOCAL', label: localLabel },
            { value: 'FOREIGN', label: 'Solo stranieri' },
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <FilterRange
          label="OVR"
          min={f.minOverall}
          max={f.maxOverall}
          onChange={(minOverall, maxOverall) => onChange({ minOverall, maxOverall })}
        />
        <FilterRange
          label="Età"
          min={f.minAge}
          max={f.maxAge}
          onChange={(minAge, maxAge) => onChange({ minAge, maxAge })}
        />
        <FilterRange
          label="Ingaggio"
          unit="k €"
          scale={1000}
          step={5}
          min={f.minSalary}
          max={f.maxSalary}
          onChange={(minSalary, maxSalary) => onChange({ minSalary, maxSalary })}
        />
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {toggles}
          <FilterToggle active={f.onlyHealthy} onClick={() => onChange({ onlyHealthy: !f.onlyHealthy })}>
            Solo sani
          </FilterToggle>
          <FilterToggle
            active={f.onlyShortlist}
            title="Solo i giocatori nella lista di monitoraggio"
            onClick={() => onChange({ onlyShortlist: !f.onlyShortlist })}
          >
            <Star className="w-3.5 h-3.5" />
            In lista ({shortlistCount})
          </FilterToggle>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Altri filtri{advancedCount > 0 ? ` (${advancedCount})` : ''}
            <ChevronDown className={`w-3.5 h-3.5 ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {expanded && (
        <AdvancedPlayerFilters
          filters={f}
          onChange={onChange}
          countries={countries}
          showContract={showContract}
        />
      )}

      {(presets || trailing) && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-3">
          {presets && (
            <>
              <span className="text-xs font-semibold text-slate-400 mr-1">Ricerche pronte</span>
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.hint}
                  onClick={() => onApplyPreset?.(preset)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </>
          )}
          {trailing && <div className="ml-auto">{trailing}</div>}
        </div>
      )}

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map(({ id, label, onRemove }) => (
            <button
              key={id}
              type="button"
              onClick={onRemove}
              aria-label={`Togli il filtro ${label}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-500/15 border border-orange-500/40 text-[11px] font-semibold text-orange-200 hover:bg-orange-500/25 cursor-pointer"
            >
              {label}
              <X className="w-3 h-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Azzera filtri
          </button>
        </div>
      )}
    </div>
  );
};
