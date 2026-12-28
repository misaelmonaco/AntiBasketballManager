import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Globe } from 'lucide-react';
import {
  getSerieBNazionaleLetter,
  isSerieB2League,
  isSerieBNazionaleLeague,
  LEAGUES,
  SERIE_B2_CONFERENCES,
  type SerieBNazionaleLeagueId,
} from '../data/teams';
import { LeagueConfig, LeagueId } from '../types';
import { COUNTRY_NAMES, CountryFlag } from './CountryFlag';

export interface LeagueDropdownExtraOption<T extends string> {
  value: T;
  label: string;
  badge?: string;
  position?: 'top' | 'bottom';
}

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

function getCompactLeagueLabel(lg: LeagueConfig): string {
  if (isSerieBNazionaleLeague(lg.id)) {
    return `Serie B • Gir. ${getSerieBNazionaleLetter(lg.id)}`;
  }
  if (isSerieB2League(lg.id)) {
    return `Serie B2 • Gir. ${lg.id.slice(-1)}`;
  }
  return lg.name;
}

export function LeagueDropdown<T extends string = LeagueId>({
  value,
  onChange,
  leagues = LEAGUES,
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
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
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
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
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
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                              selected
                                ? 'bg-slate-950/20 text-slate-950'
                                : 'bg-slate-900 text-slate-400 border border-slate-800'
                            }`}
                          >
                            {count}
                          </span>
                        ) : showMeta ? (
                          <span
                            className={`text-[10px] font-mono ${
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
                    <div
                      key="__GROUP_B_NAZ__"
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
                            {item.leagues.length}{' '}
                            {item.leagues.length === 1 ? 'girone' : 'gironi'}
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
                          {item.leagues.map((lg) => {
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

                const b2GroupActive = isSerieB2League(value);
                const b2Set = new Set<string>(item.leagues.map((l) => l.id));
                const avg = item.leagues[0]?.avgOverall ?? 52;
                return (
                  <div
                    key="__GROUP_B2__"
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
                          {item.leagues.length}{' '}
                          {item.leagues.length === 1 ? 'girone' : 'gironi'}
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
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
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
