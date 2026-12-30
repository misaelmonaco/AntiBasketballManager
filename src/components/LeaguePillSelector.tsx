import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  getSerieBNazionaleLetter,
  isSerieB2League,
  isSerieBNazionaleLeague,
  LEAGUES,
  SERIE_B2_CONFERENCES,
  type SerieB2LeagueId,
  type SerieBNazionaleLeagueId,
} from '../data/teams';
import { LeagueConfig, LeagueId } from '../types';
import { COUNTRY_NAMES, CountryFlag } from './CountryFlag';
import { useAvailableLeagues } from './league/useAvailableLeagues';

export interface LeaguePillSelectorProps {
  activeLeague: LeagueId;
  onSelectLeague: (leagueId: LeagueId) => void;
  leagues?: LeagueConfig[];
  teamCountByLeague?: Partial<Record<LeagueId, number>>;
  showAvgOverall?: boolean;
  compact?: boolean;
}

type OpenSubmenu = 'NONE' | 'B_NAZ' | 'B2';

function countLogicalLeagues(countryLeagues: LeagueConfig[]): number {
  let count = 0;
  let hasBNaz = false;
  let hasB2 = false;
  for (const lg of countryLeagues) {
    if (isSerieBNazionaleLeague(lg.id)) {
      if (!hasBNaz) {
        hasBNaz = true;
        count += 1;
      }
    } else if (isSerieB2League(lg.id)) {
      if (!hasB2) {
        hasB2 = true;
        count += 1;
      }
    } else {
      count += 1;
    }
  }
  return count;
}

export const LeaguePillSelector: React.FC<LeaguePillSelectorProps> = ({
  activeLeague,
  onSelectLeague,
  leagues: sourceLeagues = LEAGUES,
  teamCountByLeague,
  showAvgOverall = false,
  compact = false,
}) => {
  const leagues = useAvailableLeagues(sourceLeagues);
  const [lastBNazLeague, setLastBNazLeague] = useState<SerieBNazionaleLeagueId>(
    isSerieBNazionaleLeague(activeLeague) ? activeLeague : 'ITA_B'
  );
  const [lastB2League, setLastB2League] = useState<SerieB2LeagueId>(
    isSerieB2League(activeLeague) ? activeLeague : 'ITA_B2_A'
  );
  const [openSubmenu, setOpenSubmenu] = useState<OpenSubmenu>(() => {
    if (isSerieBNazionaleLeague(activeLeague)) return 'B_NAZ';
    if (isSerieB2League(activeLeague)) return 'B2';
    return 'NONE';
  });

  useEffect(() => {
    if (isSerieBNazionaleLeague(activeLeague)) {
      setLastBNazLeague(activeLeague);
    } else if (isSerieB2League(activeLeague)) {
      setLastB2League(activeLeague);
    }
  }, [activeLeague]);

  const leaguesByCountry = useMemo(() => {
    const groups: {
      country: string;
      label: string;
      leagues: LeagueConfig[];
      logicalCount: number;
    }[] = [];
    const map = new Map<string, LeagueConfig[]>();
    for (const lg of leagues) {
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
        logicalCount: countLogicalLeagues(list),
      });
    }
    return groups;
  }, [leagues]);

  const activeConfig = leagues.find((l) => l.id === activeLeague) ?? leagues[0];
  const activeCountry = activeConfig?.country ?? 'ITA';
  const visibleLeagues =
    leaguesByCountry.find((g) => g.country === activeCountry)?.leagues ?? leagues;

  const bNazLeagues = visibleLeagues.filter((lg) => isSerieBNazionaleLeague(lg.id));
  const b2Leagues = visibleLeagues.filter((lg) => isSerieB2League(lg.id));
  const isBNazActive = isSerieBNazionaleLeague(activeLeague);
  const isB2Active = isSerieB2League(activeLeague);

  const bNazAvgOverall = bNazLeagues[0]?.avgOverall ?? 56;
  const b2AvgOverall = b2Leagues[0]?.avgOverall ?? 52;

  const activeBNazLetter = isBNazActive ? getSerieBNazionaleLetter(activeLeague) : '';
  const activeB2Letter = isB2Active ? activeLeague.slice(-1) : '';

  const row2Items = useMemo(() => {
    const items: (
      | { kind: 'league'; league: LeagueConfig }
      | { kind: 'b_naz' }
      | { kind: 'b2' }
    )[] = [];
    let addedBNaz = false;
    let addedB2 = false;
    for (const lg of visibleLeagues) {
      if (isSerieBNazionaleLeague(lg.id)) {
        if (!addedBNaz) {
          addedBNaz = true;
          items.push({ kind: 'b_naz' });
        }
      } else if (isSerieB2League(lg.id)) {
        if (!addedB2) {
          addedB2 = true;
          items.push({ kind: 'b2' });
        }
      } else {
        items.push({ kind: 'league', league: lg });
      }
    }
    return items;
  }, [visibleLeagues]);

  const b2LeagueIdsSet = useMemo(
    () => new Set<string>(b2Leagues.map((l) => l.id)),
    [b2Leagues]
  );

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      {/* Row 1: Nazioni */}
      <div className={`flex flex-wrap ${compact ? 'gap-1.5' : 'gap-2'}`}>
        {leaguesByCountry.map((grp) => {
          const isCountryActive = grp.country === activeCountry;
          return (
            <button
              key={grp.country}
              type="button"
              onClick={() => {
                if (!isCountryActive && grp.leagues[0]) {
                  const targetLg = grp.leagues[0].id;
                  if (isSerieBNazionaleLeague(targetLg)) {
                    setOpenSubmenu('B_NAZ');
                  } else if (isSerieB2League(targetLg)) {
                    setOpenSubmenu('B2');
                  } else {
                    setOpenSubmenu('NONE');
                  }
                  onSelectLeague(targetLg);
                }
              }}
              className={`inline-flex items-center border transition-all cursor-pointer ${
                compact
                  ? 'gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold'
                  : 'gap-2 px-3 py-1.5 rounded-xl text-xs font-extrabold'
              } ${
                isCountryActive
                  ? 'bg-slate-800/95 text-white border-orange-500/70 shadow-sm shadow-orange-500/15'
                  : compact
                  ? 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                  : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              <CountryFlag nationality={grp.country} size={compact ? 'sm' : 'md'} />
              <span>{grp.label}</span>
              <span
                className={`font-mono opacity-65 ${
                  compact ? 'text-[11px]' : 'text-[11px]'
                }`}
              >
                {compact
                  ? `(${grp.logicalCount})`
                  : `(${grp.logicalCount} ${grp.logicalCount === 1 ? 'lega' : 'leghe'})`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Row 2: Campionati della nazione selezionata */}
      <div className={`flex flex-wrap ${compact ? 'gap-1' : 'gap-1.5'}`}>
        {row2Items.map((item) => {
          if (item.kind === 'league') {
            const lg = item.league;
            const isActive = lg.id === activeLeague;
            return (
              <button
                key={lg.id}
                type="button"
                onClick={() => {
                  setOpenSubmenu('NONE');
                  onSelectLeague(lg.id);
                }}
                className={`inline-flex items-center gap-1.5 border font-bold transition-all cursor-pointer ${
                  compact
                    ? 'px-2.5 py-1 rounded-lg text-[11px]'
                    : 'px-2.5 py-1.5 rounded-lg text-[11px]'
                } ${
                  isActive
                    ? 'bg-orange-500 text-slate-950 border-orange-400'
                    : compact
                    ? 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <span>{visibleLeagues.length === 1 ? lg.name : lg.shortName}</span>
                {showAvgOverall && <span className="opacity-70">({lg.avgOverall})</span>}
              </button>
            );
          }

          if (item.kind === 'b_naz') {
            const expanded = isBNazActive && openSubmenu === 'B_NAZ';
            return (
              <button
                key="__SERIE_B_NAZ__"
                type="button"
                onClick={() => {
                  if (!isBNazActive) {
                    setOpenSubmenu('B_NAZ');
                    onSelectLeague(lastBNazLeague);
                  } else {
                    setOpenSubmenu((prev) => (prev === 'B_NAZ' ? 'NONE' : 'B_NAZ'));
                  }
                }}
                aria-expanded={expanded}
                className={`inline-flex items-center gap-1.5 border font-bold transition-all cursor-pointer ${
                  compact
                    ? 'px-2.5 py-1 rounded-lg text-[11px]'
                    : 'px-2.5 py-1.5 rounded-lg text-[11px]'
                } ${
                  isBNazActive
                    ? 'bg-orange-500 text-slate-950 border-orange-400'
                    : compact
                    ? 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <span>
                  Serie B{isBNazActive ? ` • Gir. ${activeBNazLetter}` : ''}
                </span>
                {showAvgOverall && (
                  <span className="opacity-70">({bNazAvgOverall})</span>
                )}
                <ChevronDown
                  className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} transition-transform ${
                    expanded ? 'rotate-180' : ''
                  }`}
                />
              </button>
            );
          }

          const expanded = isB2Active && openSubmenu === 'B2';
          return (
            <button
              key="__SERIE_B2__"
              type="button"
              onClick={() => {
                if (!isB2Active) {
                  setOpenSubmenu('B2');
                  onSelectLeague(lastB2League);
                } else {
                  setOpenSubmenu((prev) => (prev === 'B2' ? 'NONE' : 'B2'));
                }
              }}
              aria-expanded={expanded}
              className={`inline-flex items-center gap-1.5 border font-bold transition-all cursor-pointer ${
                compact
                  ? 'px-2.5 py-1 rounded-lg text-[11px]'
                  : 'px-2.5 py-1.5 rounded-lg text-[11px]'
              } ${
                isB2Active
                  ? 'bg-orange-500 text-slate-950 border-orange-400'
                  : compact
                  ? 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              <span>
                Serie B2{isB2Active ? ` • Gir. ${activeB2Letter}` : ''}
              </span>
              {showAvgOverall && <span className="opacity-70">({b2AvgOverall})</span>}
              <ChevronDown
                className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} transition-transform ${
                  expanded ? 'rotate-180' : ''
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Row 3a: Sottomenu gironi Serie B Nazionale */}
      {bNazLeagues.length > 0 && isBNazActive && openSubmenu === 'B_NAZ' && (
        <div className="rounded-xl bg-slate-950/90 border border-orange-500/30 p-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Serie B Nazionale — Seleziona Girone
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {bNazLeagues.map((lg) => {
              const id = lg.id as SerieBNazionaleLeagueId;
              const isDivActive = activeLeague === id;
              const letter = getSerieBNazionaleLetter(id);
              const count = teamCountByLeague?.[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setLastBNazLeague(id);
                    onSelectLeague(id);
                  }}
                  className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold transition-all cursor-pointer ${
                    compact ? 'text-[11px]' : 'text-[11px]'
                  } ${
                    isDivActive
                      ? 'bg-orange-500 text-slate-950 border-orange-400'
                      : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <span>Girone {letter}</span>
                  {count !== undefined && (
                    <span className="text-[11px] font-mono opacity-70">({count})</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Row 3b: Sottomenu gironi Serie B2 */}
      {b2Leagues.length > 0 && isB2Active && openSubmenu === 'B2' && (
        <div className="rounded-xl bg-slate-950/90 border border-orange-500/30 p-2.5">
          <div
            className={`grid gap-2 ${
              compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {SERIE_B2_CONFERENCES.map((conf) => {
              const divisions = conf.divisions.filter((d) => b2LeagueIdsSet.has(d));
              if (divisions.length === 0) return null;
              return (
                <div
                  key={conf.id}
                  className={`rounded-lg bg-slate-900/60 border border-slate-800/80 ${
                    compact ? 'p-1.5 flex items-center justify-between gap-2' : 'p-2'
                  }`}
                >
                  <div
                    className={`text-[11px] font-bold uppercase tracking-wider text-slate-400 ${
                      compact ? 'shrink-0' : 'mb-1.5'
                    }`}
                  >
                    {compact ? conf.label.replace('Conference ', '') : conf.label}
                  </div>
                  <div className={`flex gap-1.5 ${compact ? 'flex-1' : ''}`}>
                    {divisions.map((divId) => {
                      const isDivActive = activeLeague === divId;
                      const letter = divId.slice(-1);
                      const count = teamCountByLeague?.[divId];
                      return (
                        <button
                          key={divId}
                          type="button"
                          onClick={() => {
                            setLastB2League(divId);
                            onSelectLeague(divId);
                          }}
                          className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md border font-bold transition-all cursor-pointer ${
                            compact ? 'text-[11px]' : 'text-[11px]'
                          } ${
                            isDivActive
                              ? 'bg-orange-500 text-slate-950 border-orange-400'
                              : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                          }`}
                        >
                          <span>{compact ? `Gir. ${letter}` : `Girone ${letter}`}</span>
                          {count !== undefined && (
                            <span className="text-[11px] font-mono opacity-70">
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
        </div>
      )}
    </div>
  );
};
