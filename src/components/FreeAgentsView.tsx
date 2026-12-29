import React, { useMemo, useState } from 'react';
import { getLeagueConfig } from '../data/teams';
import { getPlayerPreviousLeagues } from '../engine/careerStatsUtils';
import { useGameStore } from '../store/gameStore';
import { formatItalianDate, getMarketOpenDate } from '../engine/calendarUtils';
import {
  DESC_SORT_KEYS,
  EMPTY_PLAYER_FILTERS,
  getVisibleOverall,
  getVisibleSalary,
  indexFreeAgent,
  matchesPlayerFilters,
  midpoint,
  PlayerFilterContext,
  PlayerFilters,
  PlayerSortKey,
  sortIndexedPlayers,
} from '../engine/playerFilters';
import { getSearchPresets, SearchPreset } from '../engine/playerFilterLabels';
import { calculateWageBill, formatEuro } from '../engine/ratings';
import { LeagueId, Player } from '../types';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { LeagueDropdown } from './LeagueDropdown';
import { PendingFreeAgencyPanel } from './market/PendingFreeAgencyPanel';
import { computePendingCapHold } from '../engine/freeAgencyEngine';
import { PageHeader } from './PageHeader';
import { FilterToggle } from './players/FilterFields';
import { PlayerFiltersPanel } from './players/PlayerFiltersPanel';
import { PlayerSortSelect } from './players/PlayerSortSelect';
import { nextSortState, SortDir } from './SortableHeader';
import { FreeAgentsTableHead } from './market/FreeAgentsTableHead';
import { FreeAgentRow } from './market/FreeAgentRow';

type LeagueOrigin = 'ALL' | 'MY_LEAGUE' | 'NCAA' | LeagueId;

const PAGE_SIZE = 60;

export const FreeAgentsView: React.FC = () => {
  const {
    career,
    negotiateFreeAgent,
    withdrawFreeAgentOffer,
    toggleShortlistPlayer,
    startScoutingPlayer,
    openPlayerProfile,
    setActiveTab,
  } = useGameStore();

  const [filters, setFilters] = useState<PlayerFilters>(EMPTY_PLAYER_FILTERS);
  const [leagueOrigin, setLeagueOrigin] = useState<LeagueOrigin>('ALL');
  const [onlyAffordable, setOnlyAffordable] = useState(false);
  const [sortKey, setSortKey] = useState<PlayerSortKey>('overall');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [negotiationPlayer, setNegotiationPlayer] = useState<Player | null>(null);

  const changeFilters = (patch: Partial<PlayerFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setVisibleCount(PAGE_SIZE);
  };
  const changeSort = (key: PlayerSortKey, dir: SortDir) => {
    setSortKey(key);
    setSortDir(dir);
    setVisibleCount(PAGE_SIZE);
  };
  const resetFilters = () => {
    changeFilters(EMPTY_PLAYER_FILTERS);
    setLeagueOrigin('ALL');
    setOnlyAffordable(false);
  };
  const applyPreset = (preset: SearchPreset) => {
    changeFilters({ ...EMPTY_PLAYER_FILTERS, ...preset.filters });
    changeSort(preset.sortKey, 'desc');
  };

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const userLeagueId: LeagueId = userTeam?.leagueId ?? 'ITA_LBA';
  const userLeagueCfg = getLeagueConfig(userLeagueId);
  const isObserver = Boolean(career?.observerMode);
  const scoutRating = isObserver
    ? 99
    : userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;

  const indexed = useMemo(() => (career?.freeAgents ?? []).map(indexFreeAgent), [career?.freeAgents]);
  const context = useMemo<PlayerFilterContext>(
    () => ({
      scoutRating,
      scoutedIds: new Set(isObserver ? indexed.map((e) => e.player.id) : career?.scoutedPlayerIds),
      shortlistIds: new Set(career?.shortlistPlayerIds),
      leagueId: userTeam?.leagueId,
    }),
    [
      scoutRating,
      isObserver,
      indexed,
      career?.scoutedPlayerIds,
      career?.shortlistPlayerIds,
      userTeam?.leagueId,
    ]
  );
  const results = useMemo(() => {
    const teamFreeCap = userTeam
      ? Math.max(0, userTeam.budget - calculateWageBill(userTeam.roster))
      : 1500000;
    const leagueAvg = userLeagueCfg.avgOverall;
    const maxRealisticOvr = leagueAvg >= 70 ? 99 : Math.min(99, leagueAvg + 8);
    const maxRealisticSalary = Math.max(teamFreeCap * 1.15, 35000);
    const originLeague = leagueOrigin === 'MY_LEAGUE' ? userLeagueId : leagueOrigin;

    const found = indexed.filter((item) => {
      if (onlyAffordable) {
        if (midpoint(getVisibleOverall(item, context)) > maxRealisticOvr) return false;
        if (midpoint(getVisibleSalary(item, context)) > maxRealisticSalary) return false;
      }
      if (originLeague !== 'ALL' && !getPlayerPreviousLeagues(item.player).includes(originLeague)) {
        return false;
      }
      return matchesPlayerFilters(item, filters, context);
    });
    return sortIndexedPlayers(found, sortKey, sortDir, context);
  }, [
    indexed,
    context,
    filters,
    leagueOrigin,
    onlyAffordable,
    userTeam,
    userLeagueId,
    userLeagueCfg.avgOverall,
    sortKey,
    sortDir,
  ]);

  if (!career) return null;

  const pendingOffers = career.pendingFreeAgentOffers ?? [];
  const pendingByPlayerId = new Map(pendingOffers.map((o) => [o.playerId, o]));
  const { heldSalary, heldCash } = computePendingCapHold(pendingOffers);
  const freeCap = userTeam
    ? userTeam.budget - calculateWageBill(userTeam.roster) - heldSalary
    : 0;
  const activeScoutSet = new Set(career.activeScouting.map((s) => s.playerId));

  const presets = getSearchPresets(
    userLeagueCfg.avgOverall,
    userTeam && userTeam.roster.length > 0
      ? calculateWageBill(userTeam.roster) / userTeam.roster.length
      : 100_000
  );
  const extraActive = [
    ...(leagueOrigin === 'ALL'
      ? []
      : [
          {
            id: 'origin_league',
            label: `Ex ${
              leagueOrigin === 'NCAA'
                ? 'NCAA'
                : getLeagueConfig(leagueOrigin === 'MY_LEAGUE' ? userLeagueId : leagueOrigin).shortName
            }`,
            onRemove: () => setLeagueOrigin('ALL'),
          },
        ]),
    ...(onlyAffordable
      ? [{ id: 'affordable', label: 'Alla mia portata', onRemove: () => setOnlyAffordable(false) }]
      : []),
  ];

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Svincolati"
        title={`Free Agent (${results.length}/${career.freeAgents.length})`}
        subtitle={
          isObserver ? (
            <>
              Modalità Simulazione • Visualizzazione globale di tutti gli svincolati e regen
            </>
          ) : (
            <>
              Resp. Scouting: <b className="text-amber-400">VAL {scoutRating}</b> • Spazio salariale:{' '}
              <span className={freeCap >= 0 ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                {formatEuro(freeCap)}
              </span>{' '}
              • Mercato estivo:{' '}
              <span className="text-sky-400 font-semibold">
                apertura {formatItalianDate(getMarketOpenDate(career.seasonYear))}
              </span>
            </>
          )
        }
        right={
          !isObserver ? (
            <button
              onClick={() => setActiveTab('market')}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Vai a Mercato & Offerte →
            </button>
          ) : undefined
        }
      />

      {/* PENDING OFFSEASON FREE AGENCY NEGOTIATIONS (NBA 2K STYLE) */}
      {!isObserver && career.phase === 'offseason' && (
        <PendingFreeAgencyPanel
          pendingOffers={pendingOffers}
          recentOutcomes={career.recentFreeAgentOutcomes ?? []}
          heldSalary={heldSalary}
          heldCash={heldCash}
          onEditOffer={(pid) => {
            const target = career.freeAgents.find((p) => p.id === pid);
            if (target) setNegotiationPlayer(target);
          }}
          onWithdrawOffer={withdrawFreeAgentOffer}
          onOpenProfile={openPlayerProfile}
        />
      )}

      {/* FILTERS */}
      <PlayerFiltersPanel
        filters={filters}
        onChange={changeFilters}
        onReset={resetFilters}
        players={indexed}
        userLeagueId={userTeam?.leagueId}
        shortlistCount={indexed.filter((e) => context.shortlistIds.has(e.player.id)).length}
        presets={presets}
        onApplyPreset={applyPreset}
        extraActive={extraActive}
        searchPlaceholder="Cerca giocatore"
        showContract={false}
        leading={
          <LeagueDropdown<LeagueOrigin>
            value={leagueOrigin}
            onChange={(next) => {
              setLeagueOrigin(next);
              setVisibleCount(PAGE_SIZE);
            }}
            leagueLabelPrefix="Ex "
            extraOptions={[
              { value: 'ALL', label: 'Ogni provenienza' },
              { value: 'MY_LEAGUE', label: `Ex ${userLeagueCfg.shortName}` },
              { value: 'NCAA', label: 'NCAA / Esordienti', position: 'bottom' },
            ]}
            ariaLabel="Provenienza campionato"
          />
        }
        toggles={
          !isObserver && (
            <FilterToggle
              active={onlyAffordable}
              title="Ingaggio e livello adatti al tuo club"
              onClick={() => {
                setOnlyAffordable((v) => !v);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              Alla mia portata
            </FilterToggle>
          )
        }
        trailing={
          <PlayerSortSelect sortKey={sortKey} exclude={['team', 'contract']} onChange={changeSort} />
        }
      />

      {/* TABLE */}
      <div className="fm-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <FreeAgentsTableHead sortKey={sortKey} sortDir={sortDir} handleSort={(clicked) => {
                const next = nextSortState(sortKey, sortDir, clicked, DESC_SORT_KEYS);
                changeSort(next.key, next.dir);
              }} />
            <tbody className="divide-y divide-slate-800/60">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Nessun Free Agent corrisponde ai filtri selezionati.
                  </td>
                </tr>
              ) : (
                results.slice(0, visibleCount).map((item) => (
                  <FreeAgentRow
                    key={item.player.id}
                    item={item}
                    context={context}
                    filters={filters}
                    sortKey={sortKey}
                    openPlayerProfile={openPlayerProfile}
                    userTeam={userTeam}
                    toggleShortlistPlayer={toggleShortlistPlayer}
                    startScoutingPlayer={startScoutingPlayer}
                    isScouting={activeScoutSet.has(item.player.id)}
                    isObserver={isObserver}
                    pendingByPlayerId={pendingByPlayerId}
                    setNegotiationPlayer={setNegotiationPlayer}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
        {results.length > visibleCount && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-800/60 text-xs text-slate-400">
            <span>
              {visibleCount} di {results.length} svincolati
            </span>
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold text-slate-200 cursor-pointer"
            >
              Mostra altri
            </button>
          </div>
        )}
      </div>

      {negotiationPlayer && userTeam && (
        <ContractNegotiationModal
          player={negotiationPlayer}
          mode="free_agent"
          freeCap={
            freeCap +
            (pendingByPlayerId.get(negotiationPlayer.id)?.offeredSalary ?? 0)
          }
          isScouted={context.scoutedIds.has(negotiationPlayer.id)}
          onClose={() => setNegotiationPlayer(null)}
          onSubmit={(salary, years, role, signingBonus, sixMonthExitClause, clauses) =>
            negotiateFreeAgent(
              negotiationPlayer.id,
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
    </div>
  );
};
