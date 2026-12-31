import React, { useMemo, useState } from 'react';
import { evaluateBuyoutAffordability, getBuyoutPrice } from '../engine/buyoutMarketEngine';
import { computeCoachTreeBonuses } from '../engine/managerSkillTree';
import {
  DESC_SORT_KEYS,
  EMPTY_PLAYER_FILTERS,
  EMPTY_SEARCH_SCOPE,
  getVisibleSalary,
  indexPlayers,
  matchesPlayerFilters,
  matchesSearchScope,
  midpoint,
  PlayerFilterContext,
  PlayerFilters,
  PlayerSearchScope,
  PlayerSortKey,
  sortIndexedPlayers,
  IndexedPlayer,
} from '../engine/playerFilters';
import { getSearchPresets, SearchPreset } from '../engine/playerFilterLabels';
import { getTeamCash } from '../engine/facilitiesEngine';
import { calculateWageBill } from '../engine/ratings';
import { getLeagueConfig } from '../data/teams';
import { useGameStore } from '../store/gameStore';
import { usePlayerSearch } from '../store/playerSearch';
import { LeagueId, Player } from '../types';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { MarketLoanModal } from './market/MarketLoanModal';
import { MarketTradeModal } from './market/MarketTradeModal';
import { LeagueDropdown } from './LeagueDropdown';
import { PageHeader } from './PageHeader';
import { ClubSelect } from './players/ClubSelect';
import { FilterSelect, FilterToggle } from './players/FilterFields';
import { ExtraActiveFilter, PlayerFiltersPanel } from './players/PlayerFiltersPanel';
import { PlayerSortSelect } from './players/PlayerSortSelect';
import { ActiveScoutingBar } from './search/ActiveScoutingBar';
import { PlayerSearchTable } from './search/PlayerSearchTable';
import { nextSortState, SortDir } from './SortableHeader';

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

  const [{ filters, scope, onlyAffordable, sortKey, sortDir }, setSearch] = usePlayerSearch();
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
    setSearch({ filters: { ...filters, ...patch } });
    setVisibleCount(PAGE_SIZE);
  };
  const changeScope = (patch: Partial<PlayerSearchScope>) => {
    setSearch({ scope: { ...scope, ...patch } });
    setVisibleCount(PAGE_SIZE);
  };
  const changeSort = (key: PlayerSortKey, dir: SortDir) => {
    setSearch({ sortKey: key, sortDir: dir });
    setVisibleCount(PAGE_SIZE);
  };
  const resetFilters = () => {
    setSearch({ filters: EMPTY_PLAYER_FILTERS, scope: EMPTY_SEARCH_SCOPE, onlyAffordable: false });
    setVisibleCount(PAGE_SIZE);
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

  const freeCap = userTeam ? userTeam.budget - calculateWageBill(userTeam.roster) : 0;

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
    const rosterSizes = new Map(career?.teams.map((t) => [t.id, t.roster.length]));
    const isAffordable = (item: IndexedPlayer) => {
      if (item.isUserClub || !userTeam) return false;
      const salary = midpoint(getVisibleSalary(item, context));
      if (item.clubId === null) return salary <= freeCap;
      return (
        evaluateBuyoutAffordability({
          price: getBuyoutPrice(item.player, context.buyoutDiscountPct),
          salary,
          freeCap,
          cash: getTeamCash(userTeam),
          sellerRosterSize: item.isYouth ? undefined : rosterSizes.get(item.clubId),
        }).status === 'ok'
      );
    };
    const found = allIndexed.filter(
      (item) =>
        matchesSearchScope(item, scope) &&
        matchesPlayerFilters(item, filters, context) &&
        (!onlyAffordable || isAffordable(item))
    );
    return sortIndexedPlayers(found, sortKey, sortDir, context);
  }, [career, allIndexed, userTeam, freeCap, scope, filters, onlyAffordable, context, sortKey, sortDir]);

  if (!career) return null;

  const activeScoutSet = new Set(career.activeScouting.map((s) => s.playerId));
  const presets = getSearchPresets(
    getLeagueConfig(userTeam?.leagueId ?? 'ITA_LBA').avgOverall,
    userTeam && userTeam.roster.length > 0
      ? calculateWageBill(userTeam.roster) / userTeam.roster.length
      : 100_000
  );
  // Campionato e club non contano per la propria squadra e per gli svincolati
  const canPickClub = scope.who === 'ALL' || scope.who === 'OTHERS';
  const clubTeams =
    scope.who === 'OTHERS' ? career.teams.filter((t) => t.id !== career.userTeamId) : career.teams;
  const scopeChips: ExtraActiveFilter[] = [];
  if (canPickClub && scope.leagueId !== 'ALL') {
    scopeChips.push({
      id: 'league',
      label: getLeagueConfig(scope.leagueId).name,
      onRemove: () => changeScope({ leagueId: 'ALL', clubId: 'ALL' }),
    });
  }
  if (canPickClub && scope.clubId !== 'ALL') {
    scopeChips.push({
      id: 'club',
      label: career.teams.find((t) => t.id === scope.clubId)?.name ?? 'Club',
      onRemove: () => changeScope({ clubId: 'ALL' }),
    });
  }
  if (scope.squad !== 'ALL') {
    scopeChips.push({
      id: 'squad',
      label: scope.squad === 'YOUTH' ? 'Solo giovanili U19' : 'Solo prima squadra',
      onRemove: () => changeScope({ squad: 'ALL' }),
    });
  }
  if (onlyAffordable) {
    scopeChips.push({
      id: 'affordable',
      label: 'Alla mia portata',
      onRemove: () => setSearch({ onlyAffordable: false }),
    });
  }
  const whoOptions: [PlayerSearchScope['who'], string][] = isObserver
    ? [
        ['ALL', 'Tutti'],
        ['OTHERS', 'Sotto contratto'],
        ['FREE_AGENTS', 'Senza club'],
      ]
    : [
        ['ALL', 'Tutti'],
        ['MINE', 'La mia squadra'],
        ['OTHERS', 'Altri club'],
        ['FREE_AGENTS', 'Senza club'],
      ];

  const count = `${results.length.toLocaleString('it-IT')} ${results.length === 1 ? 'giocatore trovato' : 'giocatori trovati'}`;

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        tab="search"
        subtitle={
          isObserver ? (
            count
          ) : (
            <>
              {count} • Resp. Scouting: <b className="text-amber-400">VAL {scoutRating}</b>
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

      <div className="fm-tabs" role="group" aria-label="Dove cercare">
        {whoOptions.map(([who, label]) => (
          <button
            key={who}
            type="button"
            aria-pressed={scope.who === who}
            onClick={() => {
              setSearch({
                scope: { ...EMPTY_SEARCH_SCOPE, who },
                onlyAffordable: onlyAffordable && who !== 'MINE',
              });
              setVisibleCount(PAGE_SIZE);
            }}
            className={`fm-tab ${scope.who === who ? 'fm-tab-active' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      <PlayerFiltersPanel
        filters={filters}
        onChange={changeFilters}
        onReset={resetFilters}
        players={allIndexed}
        userLeagueId={userTeam?.leagueId}
        shortlistCount={context.shortlistIds.size}
        presets={presets}
        onApplyPreset={applyPreset}
        extraActive={scopeChips}
        leading={
          canPickClub && (
            <>
              <LeagueDropdown<'ALL' | LeagueId>
                value={scope.leagueId}
                onChange={(leagueId) => changeScope({ leagueId, clubId: 'ALL' })}
                extraOptions={[{ value: 'ALL', label: 'Tutti i campionati' }]}
                ariaLabel="Campionato"
              />
              <ClubSelect
                teams={clubTeams}
                leagueId={scope.leagueId}
                value={scope.clubId}
                onChange={(clubId) => changeScope({ clubId })}
              />
            </>
          )
        }
        toggles={
          <>
            {scope.who !== 'FREE_AGENTS' && (
              <FilterSelect
                label="Prima squadra o giovanili"
                value={scope.squad}
                onChange={(squad) => changeScope({ squad })}
                options={[
                  { value: 'ALL', label: 'Prima squadra e U19' },
                  { value: 'FIRST', label: 'Solo prima squadra' },
                  { value: 'YOUTH', label: 'Solo giovanili U19' },
                ]}
              />
            )}
            {!isObserver && scope.who !== 'MINE' && (
              <FilterToggle
                active={onlyAffordable}
                title="Clausola e ingaggio che puoi permetterti adesso"
                onClick={() => {
                  setSearch({ onlyAffordable: !onlyAffordable });
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                Alla mia portata
              </FilterToggle>
            )}
          </>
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
        isObserver={isObserver}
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
