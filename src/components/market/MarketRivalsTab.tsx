import React, { useMemo, useState } from 'react';
import {
  BuyoutFilters,
  BuyoutSortKey,
  buildBuyoutTargets,
  filterBuyoutTargets,
  sortBuyoutTargets,
  toIndexedPlayer,
} from '../../engine/buyoutMarketEngine';
import { formatSalaryEstimate, getFilterHighlights } from '../../engine/playerFilterLabels';
import { EMPTY_PLAYER_FILTERS, PlayerFilterContext } from '../../engine/playerFilters';
import { formatEuro } from '../../engine/ratings';
import { LeagueId, Player, Team } from '../../types';
import { PlayerTraitBadges, ScoutScorePill } from '../PlayerTraitBadges';
import { PlayerHighlights } from '../players/PlayerHighlights';
import { nextSortState, SortableTh, SortDir } from '../SortableHeader';
import { MarketRivalsFilters } from './MarketRivalsFilters';
import {
  MarketClause,
  MarketOverall,
  MarketPlayerName,
  MarketRowActions,
} from './MarketTableCells';

export interface MarketRivalsState {
  filters: BuyoutFilters;
  sortKey: BuyoutSortKey;
  sortDir: SortDir;
}

export function createMarketRivalsState(leagueId: 'ALL' | LeagueId): MarketRivalsState {
  return {
    filters: {
      leagueId,
      teamId: 'ALL',
      onlyAffordable: false,
      player: EMPTY_PLAYER_FILTERS,
    },
    sortKey: 'overall',
    sortDir: 'desc',
  };
}

interface MarketRivalsTabProps {
  teams: Team[];
  userTeamId: string;
  userLeagueId: LeagueId;
  state: MarketRivalsState;
  scoutRating: number;
  scoutedIds: string[];
  activeScoutSet: Set<string>;
  shortlistIds: string[];
  cash: number;
  freeCap: number;
  buyoutDiscountPct: number;
  onChangeState: (next: MarketRivalsState) => void;
  onOpenProfile: (playerId: string) => void;
  onInspectPlayer: (player: Player, originLabel: string) => void;
  onStartScouting: (playerId: string, playerName: string, originLabel: string) => void;
  onToggleShortlist: (playerId: string) => void;
  onOpenTrade: (player: Player, fromTeamId: string, fromTeamName: string) => void;
  onOpenLoan: (player: Player, fromTeamId: string, fromTeamName: string) => void;
  onOpenBuyout: (player: Player, fromTeamId: string, fromTeamName: string) => void;
}

const PAGE_SIZE = 40;
const DESC_KEYS: readonly BuyoutSortKey[] = ['overall', 'salary', 'price'];

export const MarketRivalsTab: React.FC<MarketRivalsTabProps> = ({
  teams,
  userTeamId,
  userLeagueId,
  state,
  scoutRating,
  scoutedIds,
  activeScoutSet,
  shortlistIds,
  cash,
  freeCap,
  buyoutDiscountPct,
  onChangeState,
  onOpenProfile,
  onInspectPlayer,
  onStartScouting,
  onToggleShortlist,
  onOpenTrade,
  onOpenLoan,
  onOpenBuyout,
}) => {
  const { filters, sortKey, sortDir } = state;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const rivalTeams = useMemo(
    () => teams.filter((t) => t.id !== userTeamId),
    [teams, userTeamId]
  );
  const targets = useMemo(
    () =>
      buildBuyoutTargets({
        teams,
        userTeamId,
        scoutedIds,
        scoutRating,
        discountPct: buyoutDiscountPct,
        freeCap,
        cash,
      }),
    [teams, userTeamId, scoutedIds, scoutRating, buyoutDiscountPct, freeCap, cash]
  );
  const indexed = useMemo(() => targets.map(toIndexedPlayer), [targets]);
  const context = useMemo<PlayerFilterContext>(
    () => ({
      scoutRating,
      scoutedIds: new Set(scoutedIds),
      shortlistIds: new Set(shortlistIds),
      leagueId: userLeagueId,
      buyoutDiscountPct,
    }),
    [scoutRating, scoutedIds, shortlistIds, userLeagueId, buyoutDiscountPct]
  );
  const results = useMemo(
    () => sortBuyoutTargets(filterBuyoutTargets(targets, filters, context), sortKey, sortDir),
    [targets, filters, context, sortKey, sortDir]
  );
  const shown = results.slice(0, visibleCount);

  const changeState = (patch: Partial<MarketRivalsState>) => {
    setVisibleCount(PAGE_SIZE);
    onChangeState({ ...state, ...patch });
  };
  const resetFilters = () =>
    changeState({ filters: createMarketRivalsState(userLeagueId).filters });
  const sortProps = {
    activeKey: sortKey,
    sortDir,
    onSort: (clicked: BuyoutSortKey) => {
      const next = nextSortState(sortKey, sortDir, clicked, DESC_KEYS);
      changeState({ sortKey: next.key, sortDir: next.dir });
    },
  };

  return (
    <div className="space-y-4">
      <MarketRivalsFilters
        rivalTeams={rivalTeams}
        filters={filters}
        players={indexed}
        userLeagueId={userLeagueId}
        shortlistCount={indexed.filter((e) => context.shortlistIds.has(e.player.id)).length}
        cash={cash}
        freeCap={freeCap}
        onChange={(patch) => changeState({ filters: { ...filters, ...patch } })}
        onReset={resetFilters}
      />

      <div className="fm-card rounded-2xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head whitespace-nowrap">
            <tr>
              <SortableTh label="Giocatore" sortKey="name" className="py-3 px-4" {...sortProps} />
              <SortableTh label="Club" sortKey="team" className="py-3 px-2" {...sortProps} />
              <SortableTh label="Ruolo" sortKey="position" className="py-3 px-2" {...sortProps} />
              <SortableTh label="Età" sortKey="age" className="py-3 px-2" {...sortProps} />
              <SortableTh
                label="OVR"
                sortKey="overall"
                align="center"
                className="py-3 px-2"
                {...sortProps}
              />
              <th className="py-3 px-2 text-center">Scout</th>
              <SortableTh
                label="Stipendio"
                sortKey="salary"
                align="right"
                className="py-3 px-3"
                {...sortProps}
              />
              <SortableTh
                label="Clausola"
                sortKey="price"
                align="right"
                className="py-3 px-3"
                {...sortProps}
              />
              <th className="py-3 px-4 text-right">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {shown.map((target) => {
              const { player: p, team, isScouted, salary } = target;
              return (
                <tr key={p.id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-4">
                    <MarketPlayerName player={p} onOpenProfile={onOpenProfile} />
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <PlayerTraitBadges
                        player={p}
                        isScouted={isScouted}
                        scoutRating={scoutRating}
                        compact
                      />
                    </div>
                    <PlayerHighlights
                      items={getFilterHighlights(
                        toIndexedPlayer(target),
                        filters.player,
                        'overall',
                        context,
                        ['potential']
                      )}
                    />
                  </td>
                  <td className="py-2.5 px-2 text-slate-300">{team.name}</td>
                  <td className="py-2.5 px-2 font-semibold text-slate-200">
                    {p.primaryPosition}
                  </td>
                  <td className="py-2.5 px-2 tabular-nums text-slate-300">{p.age}</td>
                  <td className="py-2.5 px-2 text-center whitespace-nowrap">
                    <MarketOverall target={target} scoutRating={scoutRating} />
                  </td>
                  <td className="py-2.5 px-2 text-center whitespace-nowrap">
                    <ScoutScorePill player={p} isScouted={isScouted} scoutRating={scoutRating} />
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-slate-300">
                    {isScouted
                      ? formatEuro(salary.min)
                      : formatSalaryEstimate(salary)}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <MarketClause target={target} />
                  </td>
                  <td className="py-2.5 px-4">
                    <MarketRowActions
                      target={target}
                      isScouting={activeScoutSet.has(p.id)}
                      isShortlisted={shortlistIds.includes(p.id)}
                      onToggleShortlist={onToggleShortlist}
                      onInspectPlayer={onInspectPlayer}
                      onStartScouting={onStartScouting}
                      onOpenBuyout={onOpenBuyout}
                      onOpenTrade={onOpenTrade}
                      onOpenLoan={onOpenLoan}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {results.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 space-y-3">
            <p>Nessun giocatore corrisponde a questi filtri.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold text-slate-200 cursor-pointer"
            >
              Azzera filtri
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-800/60 text-xs text-slate-400">
            <span>
              {shown.length} di {results.length.toLocaleString('it-IT')} giocatori
            </span>
            {results.length > shown.length && (
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold text-slate-200 cursor-pointer"
              >
                Mostra altri {Math.min(PAGE_SIZE, results.length - shown.length)}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
