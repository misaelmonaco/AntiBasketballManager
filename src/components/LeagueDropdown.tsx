import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Globe } from 'lucide-react';
import { isSerieB2League, isSerieBNazionaleLeague, LEAGUES } from '../data/teams';
import { LeagueConfig, LeagueId } from '../types';
import { COUNTRY_NAMES, CountryFlag } from './CountryFlag';
import { LeagueDropdownExtraOption, LeagueDropdownTrigger } from './league/LeagueDropdownTrigger';
import { SerieBNazionaleGroup } from './league/SerieBNazionaleGroup';
import { SerieB2Group } from './league/SerieB2Group';
import { useAvailableLeagues } from './league/useAvailableLeagues';

export interface LeagueDropdownProps<T extends string = LeagueId> {
  value: T;
  onChange: (value: T) => void;
  leagues?: LeagueConfig[];
  extraOptions?: LeagueDropdownExtraOption<T>[];
  leagueCounts?: Partial<Record<LeagueId, number>>;
  hideEmptyLeagues?: boolean;
  leagueLabelPrefix?: string;
  showMeta?: boolean;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
  ariaLabel?: string;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

export function LeagueDropdown<T extends string = LeagueId>({
  value,
  onChange,
  leagues: sourceLeagues = LEAGUES,
  extraOptions,
  leagueCounts,
  hideEmptyLeagues = false,
  leagueLabelPrefix = '',
  showMeta = true,
  size = 'md',
  fullWidth = false,
  className = '',
  ariaLabel,
}: LeagueDropdownProps<T>) {
  const leagues = useAvailableLeagues(sourceLeagues);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const visibleSourceLeagues = useMemo(() => {
    if (!hideEmptyLeagues || !leagueCounts) return leagues;
    return leagues.filter((lg) => (leagueCounts[lg.id] ?? 0) > 0);
  }, [hideEmptyLeagues, leagueCounts, leagues]);

  const leaguesByCountry = useMemo(() => {
    const groups: { country: string; label: string; leagues: LeagueConfig[] }[] = [];
    const map = new Map<string, LeagueConfig[]>();
    for (const lg of visibleSourceLeagues) {
      const code = lg.country ?? 'ITA';
      const arr = map.get(code) ?? [];
      arr.push(lg);
      map.set(code, arr);
    }
    for (const [country, list] of map.entries()) {
      groups.push({
        country,
        label: COUNTRY_NAMES[country] ?? country,
        leagues: list,
      });
    }
    return groups;
  }, [visibleSourceLeagues]);

  const activeExtra = extraOptions?.find((opt) => opt.value === value);
  const activeLeague = activeExtra
    ? undefined
    : leagues.find((lg) => lg.id === (value as string));

  const [browseCountry, setBrowseCountry] = useState<string>(
    activeLeague?.country ?? leaguesByCountry[0]?.country ?? 'ITA'
  );
  const [bNazOpen, setBNazOpen] = useState<boolean>(isSerieBNazionaleLeague(value));
  const [b2Open, setB2Open] = useState<boolean>(isSerieB2League(value));

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuWidth = Math.min(
      Math.max(rect.width, 336),
      Math.min(380, window.innerWidth - 16)
    );
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;

    if (spaceBelow >= 280 || spaceBelow >= spaceAbove) {
      setCoords({
        top: rect.bottom + 6,
        left,
        width: menuWidth,
        maxHeight: Math.max(180, Math.min(440, spaceBelow)),
      });
    } else {
      setCoords({
        bottom: window.innerHeight - rect.top + 6,
        left,
        width: menuWidth,
        maxHeight: Math.max(180, Math.min(440, spaceAbove)),
      });
    }
  }, []);

  const handleToggle = () => {
    if (!open) {
      const nextCountry =
        activeLeague?.country ?? leaguesByCountry[0]?.country ?? 'ITA';
      setBrowseCountry(nextCountry);
      setBNazOpen(isSerieBNazionaleLeague(value));
      setB2Open(isSerieB2League(value));
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onResize = () => updatePosition();
    const onScroll = (event: Event) => {
      if (menuRef.current && event.target instanceof Node) {
        if (menuRef.current.contains(event.target)) return;
      }
      updatePosition();
    };

    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);

    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, updatePosition]);

  const topExtras = useMemo(
    () => (extraOptions ?? []).filter((opt) => opt.position !== 'bottom'),
    [extraOptions]
  );
  const bottomExtras = useMemo(
    () => (extraOptions ?? []).filter((opt) => opt.position === 'bottom'),
    [extraOptions]
  );

  const browsedGroup =
    leaguesByCountry.find((g) => g.country === browseCountry) ?? leaguesByCountry[0];
  const browsedLeagues = browsedGroup?.leagues ?? [];

  const countryItems = useMemo(() => {
    const items: (
      | { kind: 'league'; league: LeagueConfig }
      | { kind: 'b_naz'; leagues: LeagueConfig[] }
      | { kind: 'b2'; leagues: LeagueConfig[] }
    )[] = [];
    const bNazList = browsedLeagues.filter((lg) => isSerieBNazionaleLeague(lg.id));
    const b2List = browsedLeagues.filter((lg) => isSerieB2League(lg.id));
    let addedBNaz = false;
    let addedB2 = false;

    for (const lg of browsedLeagues) {
      if (isSerieBNazionaleLeague(lg.id)) {
        if (!addedBNaz) {
          addedBNaz = true;
          items.push({ kind: 'b_naz', leagues: bNazList });
        }
      } else if (isSerieB2League(lg.id)) {
        if (!addedB2) {
          addedB2 = true;
          items.push({ kind: 'b2', leagues: b2List });
        }
      } else {
        items.push({ kind: 'league', league: lg });
      }
    }
    return items;
  }, [browsedLeagues]);

  const selectValue = (nextVal: T) => {
    onChange(nextVal);
    setOpen(false);
  };

  const sizeClasses =
    size === 'sm'
      ? 'px-2.5 py-1.5 rounded-xl text-xs'
      : 'px-3 py-2 rounded-xl text-xs';

  return (
    <>
      <LeagueDropdownTrigger
        triggerRef={triggerRef}
        ariaLabel={ariaLabel}
        open={open}
        handleToggle={handleToggle}
        sizeClasses={sizeClasses}
        fullWidth={fullWidth}
        className={className}
        activeExtra={activeExtra}
        activeLeague={activeLeague}
        leagueLabelPrefix={leagueLabelPrefix}
        value={value}
      />

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
              zIndex: 9999,
            }}
            className="flex flex-col rounded-2xl bg-slate-950/98 border border-slate-700/90 shadow-2xl shadow-black/70 backdrop-blur-md overflow-hidden"
          >
            {/* Extra Options Top */}
            {topExtras.length > 0 && (
              <div className="p-2 border-b border-white/10 space-y-1 shrink-0">
                {topExtras.map((opt) => {
                  const selected = value === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => selectValue(opt.value)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                          : 'text-slate-200 hover:bg-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[11px] font-mono text-slate-300">
                            {opt.badge}
                          </span>
                        )}
                        {selected && <Check className="w-3.5 h-3.5 text-orange-400" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Barra Nazioni */}
            {leaguesByCountry.length > 1 && (
              <div className="px-2.5 py-2 border-b border-white/10 bg-slate-900/50 shrink-0">
                <div className="flex flex-wrap gap-1">
                  {leaguesByCountry.map((grp) => {
                    const isActive = grp.country === browsedGroup?.country;
                    return (
                      <button
                        key={grp.country}
                        type="button"
                        onClick={() => setBrowseCountry(grp.country)}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-orange-500/20 text-white border-orange-500/60'
                            : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <CountryFlag nationality={grp.country} size="sm" />
                        <span>{grp.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Lista Campionati della nazione selezionata */}
            <div className="p-2 overflow-y-auto space-y-1 flex-1 min-h-0">
              {countryItems.map((item) => {
                if (item.kind === 'league') {
                  const lg = item.league;
                  const selected = value === (lg.id as unknown as T);
                  const count = leagueCounts?.[lg.id];
                  return (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => selectValue(lg.id as unknown as T)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-orange-500 text-slate-950'
                          : 'text-slate-200 hover:bg-slate-900'
                      }`}
                    >
                      <span className="truncate">{lg.name}</span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        {count !== undefined ? (
                          <span
                            className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                              selected
                                ? 'bg-slate-950/20 text-slate-950'
                                : 'bg-slate-900 text-slate-400 border border-slate-800'
                            }`}
                          >
                            {count}
                          </span>
                        ) : showMeta ? (
                          <span
                            className={`text-[11px] font-mono ${
                              selected ? 'text-slate-950/80' : 'text-slate-400'
                            }`}
                          >
                            OVR {lg.avgOverall}
                          </span>
                        ) : null}
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </span>
                    </button>
                  );
                }

                if (item.kind === 'b_naz') {
                  const bNazGroupActive = isSerieBNazionaleLeague(value);
                  const avg = item.leagues[0]?.avgOverall ?? 56;
                  return (
                    <SerieBNazionaleGroup
                      key="__GROUP_B_NAZ__"
                      bNazGroupActive={bNazGroupActive}
                      setBNazOpen={setBNazOpen}
                      leagues={item.leagues}
                      showMeta={showMeta}
                      avg={avg}
                      bNazOpen={bNazOpen}
                      value={value}
                      leagueCounts={leagueCounts}
                      selectValue={selectValue}
                    />
                  );
                }

                const b2GroupActive = isSerieB2League(value);
                const b2Set = new Set<string>(item.leagues.map((l) => l.id));
                const avg = item.leagues[0]?.avgOverall ?? 52;
                return (
                  <SerieB2Group
                    key="__GROUP_B2__"
                    b2GroupActive={b2GroupActive}
                    setB2Open={setB2Open}
                    leagues={item.leagues}
                    showMeta={showMeta}
                    avg={avg}
                    b2Open={b2Open}
                    b2Set={b2Set}
                    value={value}
                    leagueCounts={leagueCounts}
                    selectValue={selectValue}
                  />
                );
              })}
            </div>

            {/* Extra Options Bottom */}
            {bottomExtras.length > 0 && (
              <div className="p-2 border-t border-white/10 space-y-1 shrink-0">
                {bottomExtras.map((opt) => {
                  const selected = value === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => selectValue(opt.value)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                          : 'text-slate-200 hover:bg-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[11px] font-mono text-slate-300">
                            {opt.badge}
                          </span>
                        )}
                        {selected && <Check className="w-3.5 h-3.5 text-orange-400" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
