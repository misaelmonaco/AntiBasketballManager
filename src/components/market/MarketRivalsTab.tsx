import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Binoculars, Eye, Handshake, Star } from 'lucide-react';
import {
  BuyoutAffordability,
  BuyoutFilters,
  BuyoutSortKey,
  buildBuyoutTargets,
  filterBuyoutTargets,
  sortBuyoutTargets,
} from '../../engine/buyoutMarketEngine';
import {
  getEffectivePotential,
  getPotentialEstimate,
} from '../../engine/playerProgressionEngine';
import { formatEuro } from '../../engine/ratings';
import { LeagueId, Player, Team } from '../../types';
import { CountryFlag, FormationBadge } from '../CountryFlag';
import { PlayerTraitBadges, ScoutScorePill } from '../PlayerTraitBadges';
import { RowActionsMenu } from '../RowActionsMenu';
import { nextSortState, SortableTh, SortDir } from '../SortableHeader';
import { MarketRivalsFilters } from './MarketRivalsFilters';

export interface MarketRivalsState {
  filters: BuyoutFilters;
  sortKey: BuyoutSortKey;
  sortDir: SortDir;
}

export function createMarketRivalsState(leagueId: 'ALL' | LeagueId): MarketRivalsState {
  return {
    filters: {
      query: '',
      leagueId,
      teamId: 'ALL',
      position: 'ALL',
      minOverall: 0,
      maxPrice: 0,
      onlyAffordable: false,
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

const compactEuro = (value: number) =>
  value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2).replace('.', ',')} mln €`
    : `${Math.max(1, Math.round(value / 1000))}k €`;

function describeAffordability(
  affordability: BuyoutAffordability,
  isScouted: boolean
): { label: string; detail: string; className: string } {
  const basis = isScouted ? 'lo stipendio attuale' : 'lo stipendio stimato';
  switch (affordability.status) {
    case 'ok':
      return {
        label: 'Alla tua portata',
        detail: `Coperto considerando ${basis}. Il giocatore può chiedere di più in trattativa.`,
        className: 'text-emerald-400',
      };
    case 'wage':
      return {
        label: `Ingaggio: −${compactEuro(affordability.missing)}`,
        detail: `Con ${basis} superi lo spazio salariale di ${formatEuro(affordability.missing)}.`,
        className: 'text-rose-300',
      };
    case 'funds':
      return {
        label: `Mancano ${compactEuro(affordability.missing)}`,
        detail: `Cassa e margine ingaggi non coprono la clausola: mancano ${formatEuro(
          affordability.missing
        )} (con ${basis}).`,
        className: 'text-rose-300',
      };
    case 'locked':
      return {
        label: 'Non cedibile',
        detail: 'Il club ha il roster al minimo e non può liberare altri giocatori.',
        className: 'text-slate-400',
      };
  }
}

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
  const results = useMemo(
    () => sortBuyoutTargets(filterBuyoutTargets(targets, filters), sortKey, sortDir),
    [targets, filters, sortKey, sortDir]
  );
  const shown = results.slice(0, visibleCount);

  const changeState = (patch: Partial<MarketRivalsState>) => {
    setVisibleCount(PAGE_SIZE);
    onChangeState({ ...state, ...patch });
  };
  const resetFilters = () =>
    changeState({ filters: createMarketRivalsState(userLeagueId).filters });
  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.leagueId !== userLeagueId ||
    filters.teamId !== 'ALL' ||
    filters.position !== 'ALL' ||
    filters.minOverall > 0 ||
    filters.maxPrice > 0 ||
    filters.onlyAffordable;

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
        hasActiveFilters={hasActiveFilters}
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
            {shown.map(({ player: p, team, price, isScouted, overall, salary, affordability }) => {
              const fullName = `${p.firstName} ${p.lastName}`;
              const isScouting = activeScoutSet.has(p.id);
              const isShortlisted = shortlistIds.includes(p.id);
              const isOnLoan = Boolean(p.loanedFromTeamId);
              const isAffordable = affordability.status === 'ok';
              const verdict = describeAffordability(affordability, isScouted);
              const truePotential = getEffectivePotential(p);
              const potential = isScouted
                ? { min: truePotential, max: truePotential }
                : getPotentialEstimate(p, scoutRating);
              return (
                <tr key={p.id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <CountryFlag nationality={p.nationality} size="sm" />
                      <button
                        type="button"
                        onClick={() => onOpenProfile(p.id)}
                        className="font-bold text-slate-100 hover:text-orange-400 hover:underline text-left cursor-pointer"
                      >
                        {fullName}
                      </button>
                      <FormationBadge
                        isItalianFormation={p.isItalianFormation}
                        formationCountry={p.formationCountry}
                        nationality={p.nationality}
                        naturalizedNationality={p.naturalizedNationality}
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <PlayerTraitBadges
                        player={p}
                        isScouted={isScouted}
                        scoutRating={scoutRating}
                        compact
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-slate-300">{team.name}</td>
                  <td className="py-2.5 px-2 font-semibold text-slate-200">
                    {p.primaryPosition}
                  </td>
                  <td className="py-2.5 px-2 tabular-nums text-slate-300">{p.age}</td>
                  <td className="py-2.5 px-2 text-center whitespace-nowrap">
                    <div className="font-extrabold tabular-nums text-orange-400">
                      {isScouted ? overall.min : `${overall.min}-${overall.max}`}
                    </div>
                    {potential.max > p.overall && (
                      <div className="text-[11px] tabular-nums text-sky-300/90">
                        POT{' '}
                        {potential.min === potential.max
                          ? potential.max
                          : `${potential.min}-${potential.max}`}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-center whitespace-nowrap">
                    <ScoutScorePill player={p} isScouted={isScouted} scoutRating={scoutRating} />
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-slate-300">
                    {isScouted
                      ? formatEuro(salary.min)
                      : `${Math.round(salary.min / 1000)}-${Math.round(salary.max / 1000)}k €`}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div
                      className={`font-bold tabular-nums ${
                        isAffordable ? 'text-white' : 'text-slate-400'
                      }`}
                    >
                      {formatEuro(price)}
                    </div>
                    <div className={`text-[11px] ${verdict.className}`} title={verdict.detail}>
                      {verdict.label}
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleShortlist(p.id)}
                        aria-pressed={isShortlisted}
                        aria-label={`Segui ${fullName}`}
                        title={
                          isShortlisted
                            ? 'Rimuovi dalla lista di monitoraggio'
                            : 'Aggiungi alla lista di monitoraggio'
                        }
                        className={`p-2 rounded-lg border cursor-pointer ${
                          isShortlisted
                            ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                            : 'bg-slate-800 border-transparent hover:bg-slate-700 text-slate-400'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenBuyout(p, team.id, team.name)}
                        disabled={affordability.status === 'locked'}
                        title={verdict.detail}
                        className={`px-3 py-1.5 rounded-lg border font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                          isAffordable
                            ? 'bg-orange-500/15 border-orange-500/50 text-orange-300 hover:bg-orange-500 hover:text-slate-950'
                            : 'bg-slate-800 border-slate-700 text-slate-400 enabled:hover:text-white'
                        }`}
                      >
                        Buyout
                      </button>
                      <RowActionsMenu
                        label={`Altre azioni per ${fullName}`}
                        actions={[
                          {
                            label: 'Valutazione rapida',
                            icon: <Eye className="w-3.5 h-3.5 text-slate-400" />,
                            onSelect: () => onInspectPlayer(p, team.name),
                          },
                          {
                            label: isScouted
                              ? 'Già osservato'
                              : isScouting
                              ? 'Osservazione in corso'
                              : 'Osserva',
                            icon: <Binoculars className="w-3.5 h-3.5 text-sky-300" />,
                            disabled: isScouted || isScouting,
                            onSelect: () => onStartScouting(p.id, fullName, team.shortName),
                          },
                          {
                            label: 'Proponi scambio',
                            icon: <ArrowLeftRight className="w-3.5 h-3.5 text-orange-300" />,
                            disabled: isOnLoan,
                            hint: 'È in prestito da un altro club',
                            onSelect: () => onOpenTrade(p, team.id, team.name),
                          },
                          {
                            label: 'Chiedi in prestito',
                            icon: <Handshake className="w-3.5 h-3.5 text-emerald-300" />,
                            disabled: isOnLoan,
                            hint: 'È in prestito da un altro club',
                            onSelect: () => onOpenLoan(p, team.id, team.name),
                          },
                        ]}
                      />
                    </div>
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
