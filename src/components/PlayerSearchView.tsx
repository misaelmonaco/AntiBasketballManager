import React, { useMemo, useState } from 'react';
import { getBuyoutPrice } from '../engine/buyoutMarketEngine';
import { computeCoachTreeBonuses } from '../engine/managerSkillTree';
import {
  DESC_SORT_KEYS,
  EMPTY_PLAYER_FILTERS,
  indexPlayers,
  matchesPlayerFilters,
  PlayerFilterContext,
  PlayerFilters,
  PlayerSortKey,
  sortIndexedPlayers,
} from '../engine/playerFilters';
import { getSearchPresets, SearchPreset } from '../engine/playerFilterLabels';
import { calculateWageBill, formatEuro } from '../engine/ratings';
import { getLeagueConfig } from '../data/teams';
import { useGameStore } from '../store/gameStore';
import { LeagueId, Player } from '../types';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { MarketLoanModal } from './market/MarketLoanModal';
import { MarketTradeModal } from './market/MarketTradeModal';
import { LeagueDropdown } from './LeagueDropdown';
import { PageHeader } from './PageHeader';
import { FilterToggle } from './players/FilterFields';
import { PlayerFiltersPanel } from './players/PlayerFiltersPanel';
import { PlayerSortSelect } from './players/PlayerSortSelect';
import { ActiveScoutingBar } from './search/ActiveScoutingBar';
import { PlayerSearchTable } from './search/PlayerSearchTable';
import { nextSortState, SortDir } from './SortableHeader';
type SearchSource = 'ALL' | 'FREE_AGENTS' | 'CONTRACTED' | LeagueId;

const PAGE_SIZE = 100;

export const PlayerSearchView: React.FC = () => {
  const {
    career,
    negotiateFreeAgent,
    buyoutRivalPlayer,
    requestPlayerLoan,
    proposePlayerTrade,
    toggleShortlistPlayer,
    startScoutingPlayer,
    advanceScoutingDays,
    openPlayerProfile,
  } = useGameStore();

  const [filters, setFilters] = useState<PlayerFilters>(EMPTY_PLAYER_FILTERS);
  const [source, setSource] = useState<SearchSource>('ALL');
  const [includeUserTeam, setIncludeUserTeam] = useState(false);
  const [sortKey, setSortKey] = useState<PlayerSortKey>('overall');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [negotiation, setNegotiation] = useState<{
    player: Player;
    mode: 'free_agent' | 'buyout';
    fromTeamId?: string;
    fromTeamName?: string;
    buyoutCost?: number;
  } | null>(null);
  const [loanModal, setLoanModal] = useState<{
    player: Player;
    fromTeamId: string;
    fromTeamName: string;
  } | null>(null);
  const [loanSharePct, setLoanSharePct] = useState<50 | 75 | 100>(75);
  const [loanFeedback, setLoanFeedback] = useState<string | null>(null);
  const [tradeTarget, setTradeTarget] = useState<{
    player: Player;
    fromTeamId: string;
    fromTeamName: string;
  } | null>(null);

  const changeFilters = (patch: Partial<PlayerFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setVisibleCount(PAGE_SIZE);
  };
  const changeSource = (next: SearchSource) => {
    setSource(next);
    setVisibleCount(PAGE_SIZE);
  };
  const changeSort = (key: PlayerSortKey, dir: SortDir) => {
    setSortKey(key);
    setSortDir(dir);
    setVisibleCount(PAGE_SIZE);
  };
  const resetFilters = () => {
    changeFilters(EMPTY_PLAYER_FILTERS);
    changeSource('ALL');
  };
  const applyPreset = (preset: SearchPreset) => {
    changeFilters({ ...EMPTY_PLAYER_FILTERS, ...preset.filters });
    changeSort(preset.sortKey, 'desc');
  };

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const isObserver = Boolean(career?.observerMode);
  const scoutRating = isObserver
    ? 99
    : userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;

  const allIndexed = useMemo(() => (career ? indexPlayers(career) : []), [career]);
  const context = useMemo<PlayerFilterContext>(
    () => ({
      scoutRating,
      scoutedIds: new Set(
        isObserver ? allIndexed.map((e) => e.player.id) : career?.scoutedPlayerIds
      ),
      shortlistIds: new Set(career?.shortlistPlayerIds),
      leagueId: userTeam?.leagueId,
      buyoutDiscountPct: career
        ? computeCoachTreeBonuses(career.managerProfile).buyoutDiscountPct
        : 0,
    }),
    [career, allIndexed, isObserver, scoutRating, userTeam?.leagueId]
  );
  const results = useMemo(() => {
    const found = allIndexed.filter((item) => {
      if (item.isUserClub && !includeUserTeam) return false;
      if (source === 'FREE_AGENTS' && item.clubId !== null) return false;
      if (source === 'CONTRACTED' && item.clubId === null) return false;
      if (!['ALL', 'FREE_AGENTS', 'CONTRACTED'].includes(source) && item.leagueId !== source) {
        return false;
      }
      return matchesPlayerFilters(item, filters, context);
    });
    return sortIndexedPlayers(found, sortKey, sortDir, context);
  }, [allIndexed, includeUserTeam, source, filters, context, sortKey, sortDir]);

  if (!career) return null;

  const freeCap = userTeam ? userTeam.budget - calculateWageBill(userTeam.roster) : 0;
  const activeScoutSet = new Set(career.activeScouting.map((s) => s.playerId));
  const presets = getSearchPresets(
    getLeagueConfig(userTeam?.leagueId ?? 'ITA_LBA').avgOverall,
    userTeam && userTeam.roster.length > 0
      ? calculateWageBill(userTeam.roster) / userTeam.roster.length
      : 100_000
  );
  const sourceLabel =
    source === 'FREE_AGENTS'
      ? 'Solo svincolati'
      : source === 'CONTRACTED'
      ? 'Solo sotto contratto'
      : source === 'ALL'
      ? ''
      : getLeagueConfig(source).name;

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Database & Osservatori"
        title={`Ricerca Avanzata & Scouting (${results.length.toLocaleString('it-IT')} trovati)`}
        subtitle={
          isObserver ? (
            <>Modalità Simulazione • Database globale: tutti i {career.teams.length} club + svincolati</>
          ) : (
            <>
              Resp. Scouting: <b className="text-amber-400">VAL {scoutRating}</b> • Spazio salariale:{' '}
              <span className={freeCap >= 0 ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                {formatEuro(freeCap)}
              </span>{' '}
              • Database globale: tutti i club + svincolati
            </>
          )
        }
      />

      {!isObserver && (
        <ActiveScoutingBar
          activeScouting={career.activeScouting}
          onAdvanceScouting={() => advanceScoutingDays(3)}
        />
      )}

      <PlayerFiltersPanel
        filters={filters}
        onChange={changeFilters}
        onReset={resetFilters}
        players={allIndexed}
        userLeagueId={userTeam?.leagueId}
        shortlistCount={context.shortlistIds.size}
        presets={presets}
        onApplyPreset={applyPreset}
        extraActive={
          sourceLabel
            ? [{ id: 'source', label: sourceLabel, onRemove: () => changeSource('ALL') }]
            : []
        }
        leading={
          <LeagueDropdown<SearchSource>
            value={source}
            onChange={changeSource}
            extraOptions={[
              { value: 'ALL', label: 'Tutti i giocatori' },
              { value: 'FREE_AGENTS', label: 'Solo svincolati' },
              { value: 'CONTRACTED', label: 'Solo sotto contratto' },
            ]}
            ariaLabel="Campionato o svincolati"
          />
        }
        toggles={
          !isObserver && (
            <FilterToggle
              active={includeUserTeam}
              onClick={() => setIncludeUserTeam((v) => !v)}
            >
              Includi la mia squadra
            </FilterToggle>
          )
        }
        trailing={<PlayerSortSelect sortKey={sortKey} onChange={changeSort} />}
      />

      <PlayerSearchTable
        rows={results.slice(0, visibleCount)}
        totalMatches={results.length}
        filters={filters}
        context={context}
        onShowMore={() => setVisibleCount((n) => n + PAGE_SIZE)}
        sortKey={sortKey}
        sortDir={sortDir}
        activeScoutSet={activeScoutSet}
        onSort={(clicked) => {
          const next = nextSortState(sortKey, sortDir, clicked, DESC_SORT_KEYS);
          changeSort(next.key, next.dir);
        }}
        onToggleShortlist={toggleShortlistPlayer}
        onOpenProfile={openPlayerProfile}
        onStartScouting={startScoutingPlayer}
        onOfferFreeAgent={(p) => setNegotiation({ player: p, mode: 'free_agent' })}
        onOfferBuyout={(p, fromTeamId, fromTeamName) =>
          setNegotiation({
            player: p,
            mode: 'buyout',
            fromTeamId,
            fromTeamName,
            buyoutCost: getBuyoutPrice(p, context.buyoutDiscountPct),
          })
        }
        onRequestLoan={(p, fromTeamId, fromTeamName) => {
          setLoanFeedback(null);
          setLoanSharePct(75);
          setLoanModal({ player: p, fromTeamId, fromTeamName });
        }}
        onProposeTrade={(p, fromTeamId, fromTeamName) =>
          setTradeTarget({ player: p, fromTeamId, fromTeamName })
        }
      />

      {negotiation && userTeam && (
        <ContractNegotiationModal
          player={negotiation.player}
          mode={negotiation.mode}
          freeCap={freeCap}
          buyoutCost={negotiation.buyoutCost}
          rivalTeamName={negotiation.fromTeamName}
          isScouted={context.scoutedIds.has(negotiation.player.id)}
          onClose={() => setNegotiation(null)}
          onSubmit={(salary, years, role, signingBonus, sixMonthExitClause, clauses) =>
            negotiation.mode === 'free_agent'
              ? negotiateFreeAgent(
                  negotiation.player.id,
                  salary,
                  years,
                  role,
                  signingBonus,
                  sixMonthExitClause,
                  clauses
                )
              : buyoutRivalPlayer(
                  negotiation.fromTeamId!,
                  negotiation.player.id,
                  salary,
                  years,
                  role,
                  signingBonus,
                  sixMonthExitClause,
                  clauses
                )
          }
        />
      )}

      {loanModal && userTeam && (
        <MarketLoanModal
          player={loanModal.player}
          fromTeamName={loanModal.fromTeamName}
          loanSharePct={loanSharePct}
          feedback={loanFeedback}
          onChangeSharePct={setLoanSharePct}
          onSubmit={() => {
            const res = requestPlayerLoan(
              loanModal.fromTeamId,
              loanModal.player.id,
              loanSharePct
            );
            if (res.accepted) setLoanModal(null);
            else setLoanFeedback(res.message);
          }}
          onClose={() => setLoanModal(null)}
        />
      )}

      {tradeTarget && userTeam && (
        <MarketTradeModal
          rivalTeamName={tradeTarget.fromTeamName}
          requestedPlayer={tradeTarget.player}
          userRoster={userTeam.roster}
          onSubmit={(offeredId, cash) =>
            proposePlayerTrade(
              tradeTarget.fromTeamId,
              offeredId,
              tradeTarget.player.id,
              cash
            )
          }
          onClose={() => setTradeTarget(null)}
        />
      )}
    </div>
  );
};
