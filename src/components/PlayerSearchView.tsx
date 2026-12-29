import React, { useMemo, useState } from 'react';
import { getBuyoutPrice } from '../engine/buyoutMarketEngine';
import { computeCoachTreeBonuses } from '../engine/managerSkillTree';
import {
  calculateWageBill,
  formatEuro,
  getLocalFilterLabelForLeague,
} from '../engine/ratings';
import { useGameStore } from '../store/gameStore';
import { Player, Position } from '../types';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { MarketLoanModal } from './market/MarketLoanModal';
import { MarketTradeModal } from './market/MarketTradeModal';
import { PageHeader } from './PageHeader';
import { nextSortState, SortDir } from './SortableHeader';
import {
  PlayerSearchFilters,
  SearchAgeFilter,
  SearchContractFilter,
  SearchSourceFilter,
} from './search/PlayerSearchFilters';
import {
  IndexedPlayer,
  PlayerSearchTable,
  SearchSortKey,
} from './search/PlayerSearchTable';
import { indexPlayers, searchPlayers } from './search/playerSearch';

const DESC_KEYS: readonly SearchSortKey[] = [
  'overall',
  'threePoint',
  'defense',
  'rebounding',
  'salary',
];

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

  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<SearchSourceFilter>('ALL');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [natFilter, setNatFilter] = useState<'ALL' | 'ITA' | 'FOREIGN'>('ALL');
  const [ageFilter, setAgeFilter] = useState<SearchAgeFilter>('ALL');
  const [contractFilter, setContractFilter] = useState<SearchContractFilter>('ALL');
  const [minOvr, setMinOvr] = useState<number>(0);
  const [min3pt, setMin3pt] = useState<number>(0);
  const [minDef, setMinDef] = useState<number>(0);
  const [minPlay, setMinPlay] = useState<number>(0);
  const [minReb, setMinReb] = useState<number>(0);
  const [maxSalary, setMaxSalary] = useState<number>(0);
  const [onlyScouted, setOnlyScouted] = useState(false);
  const [onlyShortlist, setOnlyShortlist] = useState(false);
  const [excludeUserTeam, setExcludeUserTeam] = useState(true);

  const [sortKey, setSortKey] = useState<SearchSortKey>('overall');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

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

  const handleSort = (clicked: SearchSortKey) => {
    const next = nextSortState(sortKey, sortDir, clicked, DESC_KEYS);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSourceFilter('ALL');
    setPosFilter('ALL');
    setNatFilter('ALL');
    setAgeFilter('ALL');
    setContractFilter('ALL');
    setMinOvr(0);
    setMin3pt(0);
    setMinDef(0);
    setMinPlay(0);
    setMinReb(0);
    setMaxSalary(0);
    setOnlyScouted(false);
    setOnlyShortlist(false);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    sourceFilter !== 'ALL' ||
    posFilter !== 'ALL' ||
    natFilter !== 'ALL' ||
    ageFilter !== 'ALL' ||
    contractFilter !== 'ALL' ||
    minOvr !== 0 ||
    min3pt !== 0 ||
    minDef !== 0 ||
    minPlay !== 0 ||
    minReb !== 0 ||
    maxSalary !== 0 ||
    onlyScouted ||
    onlyShortlist;

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const scoutedList = career?.scoutedPlayerIds ?? [];
  const shortlistList = career?.shortlistPlayerIds ?? [];

  const allIndexed = useMemo<IndexedPlayer[]>(() => {
    if (!career) return [];
    return indexPlayers(career);
  }, [career]);

  const filteredSorted = useMemo(() => {
    return searchPlayers(
      allIndexed,
      {
        excludeUserTeam,
        sourceFilter,
        posFilter,
        natFilter,
        ageFilter,
        contractFilter,
        minOvr,
        min3pt,
        minDef,
        minPlay,
        minReb,
        maxSalary,
        onlyScouted,
        onlyShortlist,
        searchQuery,
      },
      { sortKey, sortDir },
      { scoutedIds: scoutedList, shortlistIds: shortlistList, leagueId: userTeam?.leagueId }
    );
  }, [
    allIndexed,
    excludeUserTeam,
    sourceFilter,
    posFilter,
    natFilter,
    ageFilter,
    contractFilter,
    minOvr,
    min3pt,
    minDef,
    minPlay,
    minReb,
    maxSalary,
    onlyScouted,
    onlyShortlist,
    searchQuery,
    scoutedList,
    shortlistList,
    userTeam?.leagueId,
    sortKey,
    sortDir,
  ]);

  if (!career) return null;

  const isObserver = Boolean(career.observerMode);
  const freeCap = userTeam ? userTeam.budget - calculateWageBill(userTeam.roster) : 0;
  const scoutRating = isObserver
    ? 99
    : userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;
  const scoutedSet = isObserver
    ? new Set(allIndexed.map((e) => e.player.id))
    : new Set(career.scoutedPlayerIds);
  const activeScoutSet = new Set(career.activeScouting.map((s) => s.playerId));
  const shortlistSet = new Set(career.shortlistPlayerIds ?? []);

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Database & Osservatori"
        title={`Ricerca Avanzata & Scouting (${filteredSorted.length} trovati)`}
        subtitle={
          isObserver ? (
            <>Modalità Simulazione • Database globale: tutti i 237 club + svincolati e regen</>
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

      <PlayerSearchFilters
        searchQuery={searchQuery}
        sourceFilter={sourceFilter}
        posFilter={posFilter}
        natFilter={natFilter}
        localFilterLabel={getLocalFilterLabelForLeague(userTeam?.leagueId)}
        ageFilter={ageFilter}
        contractFilter={contractFilter}
        minOvr={minOvr}
        min3pt={min3pt}
        minDef={minDef}
        minPlay={minPlay}
        minReb={minReb}
        maxSalary={maxSalary}
        onlyScouted={onlyScouted}
        onlyShortlist={onlyShortlist}
        excludeUserTeam={excludeUserTeam}
        shortlistCount={shortlistList.length}
        activeScouting={career.activeScouting}
        hasActiveFilters={hasActiveFilters}
        onSearchQueryChange={setSearchQuery}
        onSourceFilterChange={setSourceFilter}
        onPosFilterChange={setPosFilter}
        onNatFilterChange={setNatFilter}
        onAgeFilterChange={setAgeFilter}
        onContractFilterChange={setContractFilter}
        onMinOvrChange={setMinOvr}
        onMin3ptChange={setMin3pt}
        onMinDefChange={setMinDef}
        onMinPlayChange={setMinPlay}
        onMinRebChange={setMinReb}
        onMaxSalaryChange={setMaxSalary}
        onToggleOnlyScouted={() => setOnlyScouted((v) => !v)}
        onToggleOnlyShortlist={() => setOnlyShortlist((v) => !v)}
        onToggleExcludeUserTeam={() => setExcludeUserTeam((v) => !v)}
        onAdvanceScouting={() => advanceScoutingDays(3)}
        onResetFilters={resetFilters}
      />

      <PlayerSearchTable
        visibleRows={filteredSorted.slice(0, 120)}
        totalMatches={filteredSorted.length}
        sortKey={sortKey}
        sortDir={sortDir}
        scoutRating={scoutRating}
        scoutedSet={scoutedSet}
        activeScoutSet={activeScoutSet}
        shortlistSet={shortlistSet}
        onSort={handleSort}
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
            buyoutCost: getBuyoutPrice(
              p,
              computeCoachTreeBonuses(career.managerProfile).buyoutDiscountPct
            ),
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
          isScouted={scoutedSet.has(negotiation.player.id)}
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
