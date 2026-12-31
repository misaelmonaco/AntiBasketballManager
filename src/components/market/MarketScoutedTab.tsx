import React, { useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { buildBuyoutTargets, BuyoutTarget } from '../../engine/buyoutMarketEngine';
import { getEffectivePotential } from '../../engine/playerProgressionEngine';
import { formatEuro } from '../../engine/ratings';
import { Player, Position, Team } from '../../types';
import { RowActionsMenu } from '../RowActionsMenu';
import { nextSortState, SortableTh, SortDir } from '../SortableHeader';
import {
  MARKET_FIELD,
  MARKET_SECONDARY_BUTTON,
  MarketClause,
  MarketPlayerAction,
  MarketPlayerName,
  MarketPricingContext,
  MarketRowActions,
  ShortlistButton,
} from './MarketTableCells';

export interface ScoutedPlayerEntry {
  player: Player;
  team?: Team;
  originLabel: string;
}

interface MarketScoutedTabProps {
  entries: ScoutedPlayerEntry[];
  pricing: MarketPricingContext;
  activeScoutSet: Set<string>;
  shortlistIds: string[];
  onOpenProfile: (playerId: string) => void;
  onInspectPlayer: (player: Player, originLabel: string) => void;
  onStartScouting: (playerId: string, playerName: string, originLabel: string) => void;
  onToggleShortlist: (playerId: string) => void;
  onOpenBuyout: MarketPlayerAction;
  onOpenLoan: MarketPlayerAction;
  onOpenTrade: MarketPlayerAction;
  onOpenFreeAgents: () => void;
}

type SourceFilter = 'ALL' | 'RIVALS' | 'FA' | 'SHORTLIST';
type SortKey = 'name' | 'team' | 'position' | 'age' | 'overall' | 'potential' | 'salary' | 'price';
type Row = ScoutedPlayerEntry & { target?: BuyoutTarget };

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const DESC_KEYS: readonly SortKey[] = ['overall', 'potential', 'salary', 'price'];
const COMPARE: Record<SortKey, (a: Row, b: Row) => number> = {
  name: (a, b) => a.player.lastName.localeCompare(b.player.lastName),
  team: (a, b) => (a.team?.name ?? '').localeCompare(b.team?.name ?? ''),
  position: (a, b) =>
    POSITIONS.indexOf(a.player.primaryPosition) - POSITIONS.indexOf(b.player.primaryPosition),
  age: (a, b) => a.player.age - b.player.age,
  overall: (a, b) => a.player.overall - b.player.overall,
  potential: (a, b) => getEffectivePotential(a.player) - getEffectivePotential(b.player),
  salary: (a, b) => a.player.salary - b.player.salary,
  price: (a, b) => (a.target?.price ?? 0) - (b.target?.price ?? 0),
};

export const MarketScoutedTab: React.FC<MarketScoutedTabProps> = ({
  entries,
  pricing,
  activeScoutSet,
  shortlistIds,
  onOpenProfile,
  onInspectPlayer,
  onStartScouting,
  onToggleShortlist,
  onOpenBuyout,
  onOpenLoan,
  onOpenTrade,
  onOpenFreeAgents,
}) => {
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<'ALL' | Position>('ALL');
  const [source, setSource] = useState<SourceFilter>('ALL');
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({
    key: 'overall',
    dir: 'desc',
  });

  const rows = useMemo<Row[]>(() => {
    const teamIds = new Set(entries.flatMap((e) => (e.team ? [e.team.id] : [])));
    const targets = new Map(
      buildBuyoutTargets({
        ...pricing,
        teams: pricing.teams.filter((t) => teamIds.has(t.id)),
      }).map((t) => [t.player.id, t])
    );
    return entries.map((e) => ({ ...e, target: targets.get(e.player.id) }));
  }, [entries, pricing]);

  const text = query.trim().toLowerCase();
  const sign = sort.dir === 'asc' ? 1 : -1;
  const shown = rows
    .filter(({ player, team }) => {
      if (position !== 'ALL' && player.primaryPosition !== position) return false;
      if (source === 'RIVALS' && !team) return false;
      if (source === 'FA' && team) return false;
      if (source === 'SHORTLIST' && !shortlistIds.includes(player.id)) return false;
      return `${player.firstName} ${player.lastName} ${team?.name ?? 'svincolato'}`
        .toLowerCase()
        .includes(text);
    })
    .sort((a, b) => sign * COMPARE[sort.key](a, b) || COMPARE.name(a, b));

  const sortProps = {
    activeKey: sort.key,
    sortDir: sort.dir,
    onSort: (key: SortKey) => setSort(nextSortState(sort.key, sort.dir, key, DESC_KEYS)),
  };

  return (
    <div className="space-y-4">
      <div className="fm-card rounded-2xl p-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca giocatore o club"
            aria-label="Cerca giocatore o club"
            className={`${MARKET_FIELD} w-full pl-9`}
          />
        </div>
        <select
          value={position}
          onChange={(e) => setPosition(e.target.value as 'ALL' | Position)}
          aria-label="Ruolo"
          className={MARKET_FIELD}
        >
          <option value="ALL">Tutti i ruoli</option>
          {POSITIONS.map((pos) => (
            <option key={pos} value={pos}>
              {pos} ({entries.filter((e) => e.player.primaryPosition === pos).length})
            </option>
          ))}
        </select>
        <div className="fm-tabs" role="group" aria-label="Provenienza">
          {(
            [
              ['ALL', 'Tutti'],
              ['RIVALS', 'Nei club'],
              ['FA', 'Svincolati'],
              ['SHORTLIST', 'Seguiti'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={source === id}
              onClick={() => setSource(id)}
              className={`fm-tab ${source === id ? 'fm-tab-active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="fm-card rounded-2xl overflow-x-auto">
        {shown.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-400">
            {entries.length === 0
              ? 'Non hai ancora osservato nessuno. Scegli "Osserva" dal menu di un giocatore, oppure fai seguire un campionato dalla Rete Scouting.'
              : 'Nessun giocatore osservato corrisponde a questi filtri.'}
          </p>
        ) : (
          <table className="fm-sticky-actions w-full text-xs text-left">
            <thead className="fm-table-head whitespace-nowrap">
              <tr>
                <SortableTh label="Giocatore" sortKey="name" className="py-3 px-4" {...sortProps} />
                <SortableTh label="Club" sortKey="team" className="py-3 px-2" {...sortProps} />
                <SortableTh label="Ruolo" sortKey="position" className="py-3 px-2" {...sortProps} />
                <SortableTh label="Età" sortKey="age" className="py-3 px-2" {...sortProps} />
                <SortableTh label="OVR" sortKey="overall" align="center" className="py-3 px-2" {...sortProps} />
                <SortableTh label="POT" sortKey="potential" align="center" className="py-3 px-2" {...sortProps} />
                <SortableTh label="Stipendio" sortKey="salary" align="right" className="py-3 px-3" {...sortProps} />
                <SortableTh label="Clausola" sortKey="price" align="right" className="py-3 px-3" {...sortProps} />
                <th className="py-3 px-4 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {shown.map(({ player, team, originLabel, target }) => {
                const fullName = `${player.firstName} ${player.lastName}`;
                const isShortlisted = shortlistIds.includes(player.id);
                return (
                  <tr key={player.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-4">
                      <MarketPlayerName player={player} onOpenProfile={onOpenProfile} />
                    </td>
                    <td className="py-2.5 px-2 text-slate-300">
                      {team?.name ?? <span className="text-emerald-400">Svincolato</span>}
                    </td>
                    <td className="py-2.5 px-2 font-semibold text-slate-200">
                      {player.primaryPosition}
                    </td>
                    <td className="py-2.5 px-2 tabular-nums text-slate-300">{player.age}</td>
                    <td className="py-2.5 px-2 text-center font-extrabold tabular-nums text-orange-400">
                      {player.overall}
                    </td>
                    <td className="py-2.5 px-2 text-center font-bold tabular-nums text-sky-300">
                      {getEffectivePotential(player)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-slate-300">
                      {formatEuro(player.salary)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {target ? (
                        <MarketClause target={target} />
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      {target ? (
                        <MarketRowActions
                          target={target}
                          isScouting={activeScoutSet.has(player.id)}
                          isShortlisted={isShortlisted}
                          onToggleShortlist={onToggleShortlist}
                          onInspectPlayer={onInspectPlayer}
                          onStartScouting={onStartScouting}
                          onOpenBuyout={onOpenBuyout}
                          onOpenTrade={onOpenTrade}
                          onOpenLoan={onOpenLoan}
                        />
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          <ShortlistButton
                            playerName={fullName}
                            isShortlisted={isShortlisted}
                            onToggle={() => onToggleShortlist(player.id)}
                          />
                          <button
                            type="button"
                            onClick={onOpenFreeAgents}
                            title="Apri il mercato degli svincolati per fargli un’offerta"
                            className={MARKET_SECONDARY_BUTTON}
                          >
                            Svincolati
                          </button>
                          <RowActionsMenu
                            label={`Altre azioni per ${fullName}`}
                            actions={[
                              {
                                label: 'Valutazione rapida',
                                icon: <Eye className="w-3.5 h-3.5 text-slate-400" />,
                                onSelect: () => onInspectPlayer(player, originLabel),
                              },
                            ]}
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
