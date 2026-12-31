import React from 'react';
import { ArrowLeftRight, Binoculars, Eye, Handshake } from 'lucide-react';
import { formatSalaryEstimate, getFilterHighlights } from '../../engine/playerFilterLabels';
import {
  getVisibleAttribute,
  getVisibleOverall,
  getVisibleSalary,
  IndexedPlayer,
  isPlayerKnown,
  PlayerFilterContext,
  PlayerFilters,
  PlayerSortKey,
  ValueRange,
} from '../../engine/playerFilters';
import { formatEuro } from '../../engine/ratings';
import { getPlayerBuyoutClause } from '../../engine/scoutingEngine';
import { Player } from '../../types';
import { CountryFlag, FormationBadge } from '../CountryFlag';
import { ShortlistButton } from '../market/MarketTableCells';
import { PlayerHighlights } from '../players/PlayerHighlights';
import { RowAction, RowActionsMenu } from '../RowActionsMenu';
import { PlayerTraitBadges, ScoutScorePill } from '../PlayerTraitBadges';
import { SortableTh, SortDir } from '../SortableHeader';

const ATTRIBUTE_COLUMNS = ['threePoint', 'defense', 'rebounding'] as const;

const formatRange = ({ min, max }: ValueRange) => (min === max ? String(min) : `${min}-${max}`);

interface PlayerSearchTableProps {
  rows: IndexedPlayer[];
  totalMatches: number;
  filters: PlayerFilters;
  context: PlayerFilterContext;
  onShowMore: () => void;
  sortKey: PlayerSortKey;
  sortDir: SortDir;
  activeScoutSet: Set<string>;
  /** In simulazione si consulta soltanto: niente offerte */
  isObserver: boolean;
  onSort: (key: PlayerSortKey) => void;
  onToggleShortlist: (playerId: string) => void;
  onOpenProfile: (playerId: string) => void;
  onStartScouting: (playerId: string, fullName: string, clubName: string) => void;
  onOfferFreeAgent: (player: Player) => void;
  onOfferBuyout: (player: Player, clubId: string, clubName: string, buyoutCost: number) => void;
  onRequestLoan: (player: Player, clubId: string, clubName: string) => void;
  onProposeTrade: (player: Player, clubId: string, clubName: string) => void;
}

export const PlayerSearchTable: React.FC<PlayerSearchTableProps> = ({
  rows,
  totalMatches,
  filters,
  context,
  onShowMore,
  sortKey,
  sortDir,
  activeScoutSet,
  isObserver,
  onSort,
  onToggleShortlist,
  onOpenProfile,
  onStartScouting,
  onOfferFreeAgent,
  onOfferBuyout,
  onRequestLoan,
  onProposeTrade,
}) => {
  const { scoutRating } = context;

  return (
    <div className="fm-card rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="fm-sticky-actions w-full text-xs text-left">
          <thead className="fm-table-head">
            <tr>
              <SortableTh label="Giocatore" sortKey="name" activeKey={sortKey} sortDir={sortDir} onSort={onSort} className="py-3 px-2" />
              <SortableTh label="Club" sortKey="team" activeKey={sortKey} sortDir={sortDir} onSort={onSort} className="py-3 px-2" />
              <SortableTh label="Naz" sortKey="nationality" activeKey={sortKey} sortDir={sortDir} onSort={onSort} className="py-3 px-2" />
              <SortableTh label="Ruolo" sortKey="position" activeKey={sortKey} sortDir={sortDir} onSort={onSort} className="py-3 px-2" />
              <SortableTh label="Età" sortKey="age" activeKey={sortKey} sortDir={sortDir} onSort={onSort} align="center" className="py-3 px-2" />
              <SortableTh label="OVR" sortKey="overall" activeKey={sortKey} sortDir={sortDir} onSort={onSort} align="center" className="py-3 px-2" />
              <th className="py-3 px-2 text-center">Scout</th>
              <SortableTh label="3PT" sortKey="threePoint" activeKey={sortKey} sortDir={sortDir} onSort={onSort} align="center" className="py-3 px-2" />
              <SortableTh label="DIF" sortKey="defense" activeKey={sortKey} sortDir={sortDir} onSort={onSort} align="center" className="py-3 px-2" />
              <SortableTh label="REB" sortKey="rebounding" activeKey={sortKey} sortDir={sortDir} onSort={onSort} align="center" className="py-3 px-2" />
              <SortableTh label="Ingaggio" sortKey="salary" activeKey={sortKey} sortDir={sortDir} onSort={onSort} className="py-3 px-2" />
              <SortableTh label="Contratto" sortKey="contract" activeKey={sortKey} sortDir={sortDir} onSort={onSort} className="py-3 px-2" />
              <th className="py-3 px-2 text-right">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={13} className="py-10 text-center text-slate-400">
                  Nessun giocatore corrisponde ai filtri di ricerca impostati.
                </td>
              </tr>
            ) : (
              rows.map((item) => {
                const { player: p, clubId, clubName, isUserClub, isYouth } = item;
                const isScouted = isPlayerKnown(item, context);
                const isScouting = activeScoutSet.has(p.id);
                const fullName = `${p.firstName} ${p.lastName}`;
                const actions: RowAction[] = [
                  {
                    label: 'Apri profilo',
                    icon: <Eye className="w-3.5 h-3.5 text-slate-400" />,
                    onSelect: () => onOpenProfile(p.id),
                  },
                ];
                if (!isScouted) {
                  actions.push({
                    label: isScouting ? 'Osservazione in corso' : 'Osserva',
                    icon: <Binoculars className="w-3.5 h-3.5 text-sky-300" />,
                    disabled: isScouting,
                    onSelect: () => onStartScouting(p.id, fullName, clubName),
                  });
                }
                // Scambi e prestiti riguardano solo la prima squadra
                if (!isObserver && clubId !== null && !isUserClub && !isYouth) {
                  actions.push(
                    {
                      label: 'Proponi scambio',
                      icon: <ArrowLeftRight className="w-3.5 h-3.5 text-orange-300" />,
                      onSelect: () => onProposeTrade(p, clubId, clubName),
                    },
                    {
                      label: 'Chiedi in prestito',
                      icon: <Handshake className="w-3.5 h-3.5 text-emerald-300" />,
                      onSelect: () => onRequestLoan(p, clubId, clubName),
                    }
                  );
                }
                return (
                  <tr key={`${clubId ?? 'fa'}_${p.id}`} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-1.5 whitespace-nowrap font-bold text-slate-100">
                        <button
                          onClick={() => onOpenProfile(p.id)}
                          className="hover:text-orange-400 hover:underline text-left cursor-pointer"
                        >
                          {p.firstName} {p.lastName}
                        </button>
                        {isYouth && (
                          <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 text-[11px] font-bold">
                            U19
                          </span>
                        )}
                        {isScouted && !isUserClub && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[11px] font-bold">
                            Osservato
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] whitespace-nowrap text-slate-500">{p.personality}</span>
                        <PlayerTraitBadges
                          player={p}
                          isScouted={isScouted}
                          scoutRating={scoutRating}
                          compact
                        />
                      </div>
                      <PlayerHighlights
                        items={getFilterHighlights(item, filters, sortKey, context, ATTRIBUTE_COLUMNS)}
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <span
                        className={`text-[11px] font-semibold ${
                          clubId === null
                            ? 'text-emerald-400'
                            : isUserClub
                            ? 'text-orange-400'
                            : 'text-slate-300'
                        }`}
                      >
                        {clubName}
                      </span>
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-1.5">
                        <CountryFlag nationality={p.nationality} size="sm" />
                        <FormationBadge
                          isItalianFormation={p.isItalianFormation}
                          formationCountry={p.formationCountry}
                          nationality={p.nationality}
                          naturalizedNationality={p.naturalizedNationality}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-2 font-semibold text-slate-200">
                      {p.primaryPosition}
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-300 tabular-nums">{p.age}</td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={`inline-block whitespace-nowrap px-2 py-0.5 rounded font-extrabold tabular-nums ${
                          isScouted
                            ? 'bg-slate-800 text-orange-400'
                            : 'bg-slate-950 text-slate-300 border border-slate-800'
                        }`}
                      >
                        {formatRange(getVisibleOverall(item, context))}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <ScoutScorePill
                        player={p}
                        isScouted={isScouted}
                        scoutRating={scoutRating}
                      />
                    </td>
                    {ATTRIBUTE_COLUMNS.map((key) => (
                      <td
                        key={key}
                        className="py-2.5 px-2 text-center whitespace-nowrap text-slate-300 tabular-nums"
                      >
                        {formatRange(getVisibleAttribute(item, key, context))}
                      </td>
                    ))}
                    <td className="py-2.5 px-2 whitespace-nowrap font-semibold text-emerald-400 tabular-nums">
                      {isScouted
                        ? formatEuro(p.salary)
                        : formatSalaryEstimate(getVisibleSalary(item, context))}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap text-slate-300 text-[11px]">
                      {clubId === null
                        ? 'Svincolato'
                        : `${p.contractYears} ${p.contractYears === 1 ? 'anno' : 'anni'}`}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <ShortlistButton
                          playerName={fullName}
                          isShortlisted={context.shortlistIds.has(p.id)}
                          onToggle={() => onToggleShortlist(p.id)}
                        />
                        {!isObserver && clubId === null ? (
                          <button
                            onClick={() => onOfferFreeAgent(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold cursor-pointer"
                          >
                            <Handshake className="w-3 h-3" />
                            Offri
                          </button>
                        ) : !isObserver && clubId !== null && !isUserClub ? (
                          <button
                            onClick={() =>
                              onOfferBuyout(p, clubId, clubName, getPlayerBuyoutClause(p))
                            }
                            className="px-3 py-1.5 rounded-lg bg-orange-500/15 hover:bg-orange-500 hover:text-slate-950 border border-orange-500/50 text-orange-300 font-bold cursor-pointer"
                          >
                            Buyout
                          </button>
                        ) : (
                          <button
                            onClick={() => onOpenProfile(p.id)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                          >
                            Dossier
                          </button>
                        )}
                        <RowActionsMenu label={`Altre azioni per ${fullName}`} actions={actions} />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {totalMatches > rows.length && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-800/60 text-xs text-slate-400">
          <span>
            {rows.length} di {totalMatches.toLocaleString('it-IT')} giocatori
          </span>
          <button
            type="button"
            onClick={onShowMore}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold text-slate-200 cursor-pointer"
          >
            Mostra altri
          </button>
        </div>
      )}
    </div>
  );
};
