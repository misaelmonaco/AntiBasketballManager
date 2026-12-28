import React, { useMemo, useState } from 'react';
import {
  Handshake,
  Binoculars,
  Eye,
  Star,
} from 'lucide-react';
import { getLeagueConfig, LEAGUES } from '../data/teams';
import { getPlayerLastLeague, getPlayerPreviousLeagues } from '../engine/careerStatsUtils';
import { useGameStore } from '../store/gameStore';
import { formatItalianDate, getMarketOpenDate } from '../engine/calendarUtils';
import {
  getEffectivePotential,
  getPotentialEstimate,
} from '../engine/playerProgressionEngine';
import {
  calculateWageBill,
  formatEuro,
  isPlayerLocalForLeague,
} from '../engine/ratings';
import { getAttributeEstimate, getSalaryEstimate } from '../engine/scoutingEngine';
import { LeagueId, Player, Position } from '../types';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { CountryFlag, FormationBadge } from './CountryFlag';
import {
  AgeFilter,
  FreeAgentsFiltersBar,
  LeagueOriginFilter,
} from './market/FreeAgentsFiltersBar';
import { PendingFreeAgencyPanel } from './market/PendingFreeAgencyPanel';
import { computePendingCapHold } from '../engine/freeAgencyEngine';
import { PageHeader } from './PageHeader';
import { PlayerTraitBadges, ScoutScorePill } from './PlayerTraitBadges';
import { nextSortState, SortableTh, SortDir } from './SortableHeader';

type FASortKey =
  | 'name'
  | 'nationality'
  | 'position'
  | 'age'
  | 'overall'
  | 'threePoint'
  | 'defense'
  | 'salary';

const POS_ORDER: Record<Position, number> = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };
const DEFAULT_DESC_KEYS: readonly FASortKey[] = ['overall', 'threePoint', 'defense', 'salary'];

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

  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [natFilter, setNatFilter] = useState<'ALL' | 'ITA' | 'FOREIGN'>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<LeagueOriginFilter>('ALL');
  const [ageFilter, setAgeFilter] = useState<AgeFilter>('ALL');
  const [minOvr, setMinOvr] = useState<number>(0);
  const [maxSalary, setMaxSalary] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyShortlist, setOnlyShortlist] = useState(false);
  const [onlyAffordable, setOnlyAffordable] = useState(false);

  const [sortKey, setSortKey] = useState<FASortKey>('overall');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [negotiationPlayer, setNegotiationPlayer] = useState<Player | null>(null);

  const handleSort = (clicked: FASortKey) => {
    const next = nextSortState(sortKey, sortDir, clicked, DEFAULT_DESC_KEYS);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const hasActiveFilters =
    posFilter !== 'ALL' ||
    natFilter !== 'ALL' ||
    leagueFilter !== 'ALL' ||
    ageFilter !== 'ALL' ||
    minOvr !== 0 ||
    maxSalary !== 0 ||
    searchQuery.trim() !== '' ||
    onlyShortlist ||
    onlyAffordable;

  const resetFilters = () => {
    setPosFilter('ALL');
    setNatFilter('ALL');
    setLeagueFilter('ALL');
    setAgeFilter('ALL');
    setMinOvr(0);
    setMaxSalary(0);
    setSearchQuery('');
    setOnlyShortlist(false);
    setOnlyAffordable(false);
  };

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const userLeagueId: LeagueId = userTeam?.leagueId ?? 'ITA_LBA';
  const userLeagueCfg = getLeagueConfig(userLeagueId);
  const freeAgents = career?.freeAgents ?? [];
  const shortlistIds = career?.shortlistPlayerIds ?? [];

  const filteredAndSortedFA = useMemo(() => {
    const teamFreeCap = userTeam
      ? Math.max(0, userTeam.budget - calculateWageBill(userTeam.roster))
      : 1500000;
    const leagueAvg = getLeagueConfig(userLeagueId).avgOverall;
    const maxRealisticOvr = leagueAvg >= 70 ? 99 : Math.min(99, leagueAvg + 8);

    const filtered = freeAgents.filter((p) => {
      if (onlyShortlist && !shortlistIds.includes(p.id)) return false;
      if (onlyAffordable) {
        if (p.overall > maxRealisticOvr) return false;
        if (p.salary > Math.max(teamFreeCap * 1.15, 35000)) return false;
      }
      if (leagueFilter !== 'ALL') {
        const targetLeague = leagueFilter === 'MY_LEAGUE' ? userLeagueId : leagueFilter;
        if (!getPlayerPreviousLeagues(p).includes(targetLeague)) return false;
      }
      if (
        posFilter !== 'ALL' &&
        p.primaryPosition !== posFilter &&
        p.secondaryPosition !== posFilter
      ) {
        return false;
      }
      const isLocal = isPlayerLocalForLeague(p, userTeam?.leagueId);
      if (natFilter === 'ITA' && !isLocal) return false;
      if (natFilter === 'FOREIGN' && isLocal) return false;
      if (ageFilter === 'U22' && p.age > 22) return false;
      if (ageFilter === '23_27' && (p.age < 23 || p.age > 27)) return false;
      if (ageFilter === '28_32' && (p.age < 28 || p.age > 32)) return false;
      if (ageFilter === '33_PLUS' && p.age < 33) return false;
      if (minOvr > 0 && p.overall < minOvr) return false;
      if (maxSalary > 0 && p.salary > maxSalary) return false;
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        if (!`${p.firstName} ${p.lastName}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':
          cmp = `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`);
          break;
        case 'nationality':
          cmp =
            Number(isPlayerLocalForLeague(b, userTeam?.leagueId)) -
              Number(isPlayerLocalForLeague(a, userTeam?.leagueId)) ||
            a.nationality.localeCompare(b.nationality);
          break;
        case 'position':
          cmp = POS_ORDER[a.primaryPosition] - POS_ORDER[b.primaryPosition];
          break;
        case 'age':
          cmp = a.age - b.age;
          break;
        case 'overall':
          cmp = a.overall - b.overall;
          break;
        case 'threePoint':
          cmp = a.attributes.threePoint - b.attributes.threePoint;
          break;
        case 'defense': {
          const defA = (a.attributes.perimeterDef + a.attributes.postDef) / 2;
          const defB = (b.attributes.perimeterDef + b.attributes.postDef) / 2;
          cmp = defA - defB;
          break;
        }
        case 'salary':
          cmp = a.salary - b.salary;
          break;
      }
      if (cmp !== 0) return cmp * dir;
      return b.overall - a.overall;
    });
  }, [
    freeAgents,
    onlyShortlist,
    shortlistIds,
    onlyAffordable,
    leagueFilter,
    userLeagueId,
    userTeam,
    posFilter,
    natFilter,
    ageFilter,
    minOvr,
    maxSalary,
    searchQuery,
    sortKey,
    sortDir,
  ]);

  if (!career) return null;

  const isObserver = Boolean(career.observerMode);
  const pendingOffers = career.pendingFreeAgentOffers ?? [];
  const pendingByPlayerId = new Map(pendingOffers.map((o) => [o.playerId, o]));
  const { heldSalary, heldCash } = computePendingCapHold(pendingOffers);
  const freeCap = userTeam
    ? userTeam.budget - calculateWageBill(userTeam.roster) - heldSalary
    : 0;
  const scoutRating = isObserver
    ? 99
    : userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;
  const scoutedSet = isObserver
    ? new Set(career.freeAgents.map((p) => p.id))
    : new Set(career.scoutedPlayerIds);
  const activeScoutSet = new Set(career.activeScouting.map((s) => s.playerId));

  const formatEst = (val: number, pid: string, key: string, isScouted: boolean) => {
    if (isScouted) return String(val);
    const est = getAttributeEstimate(val, pid, key, scoutRating);
    return `${est.min}-${est.max}`;
  };

  const formatSalaryCell = (p: Player, isScouted: boolean) => {
    if (isScouted) return formatEuro(p.salary);
    const est = getSalaryEstimate(p.salary, p.id, scoutRating);
    return `${Math.round(est.min / 1000)}k - ${Math.round(est.max / 1000)}k €`;
  };

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Svincolati"
        title={`Free Agent (${filteredAndSortedFA.length}/${career.freeAgents.length})`}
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
      <FreeAgentsFiltersBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        posFilter={posFilter}
        onPosChange={setPosFilter}
        natFilter={natFilter}
        onNatChange={setNatFilter}
        leagueFilter={leagueFilter}
        onLeagueChange={setLeagueFilter}
        ageFilter={ageFilter}
        onAgeChange={setAgeFilter}
        minOvr={minOvr}
        onMinOvrChange={setMinOvr}
        maxSalary={maxSalary}
        onMaxSalaryChange={setMaxSalary}
        onlyAffordable={onlyAffordable}
        onToggleAffordable={() => setOnlyAffordable((v) => !v)}
        onlyShortlist={onlyShortlist}
        onToggleShortlist={() => setOnlyShortlist((v) => !v)}
        shortlistCount={freeAgents.filter((p) => shortlistIds.includes(p.id)).length}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
        userLeagueId={userTeam?.leagueId}
        userLeagueShortName={userLeagueCfg.shortName}
        userTeamShortName={userTeam?.shortName}
      />

      {/* TABLE */}
      <div className="fm-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="fm-table-head">
              <tr>
                <SortableTh
                  label="Giocatore"
                  sortKey="name"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  className="py-3 px-4"
                />
                <SortableTh
                  label="Naz"
                  sortKey="nationality"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  className="py-3 px-2"
                />
                <SortableTh
                  label="Ruolo"
                  sortKey="position"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  className="py-3 px-2"
                />
                <SortableTh
                  label="Età"
                  sortKey="age"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  align="center"
                  className="py-3 px-2"
                />
                <SortableTh
                  label="OVR"
                  sortKey="overall"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  align="center"
                  className="py-3 px-2"
                />
                <th className="py-3 px-2 text-center">Val. Scout</th>
                <SortableTh
                  label="3PT"
                  sortKey="threePoint"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  align="center"
                  className="py-3 px-2"
                />
                <SortableTh
                  label="DIF"
                  sortKey="defense"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  align="center"
                  className="py-3 px-2"
                />
                <SortableTh
                  label="Richiesta (Stima)"
                  sortKey="salary"
                  activeKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  className="py-3 px-3"
                />
                <th className="py-3 px-4 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredAndSortedFA.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Nessun Free Agent corrisponde ai filtri selezionati.
                  </td>
                </tr>
              ) : (
                filteredAndSortedFA.map((p) => {
                  const isScouted = scoutedSet.has(p.id);
                  const isScouting = activeScoutSet.has(p.id);
                  const avgDef = Math.round(
                    (p.attributes.perimeterDef + p.attributes.postDef) / 2
                  );
                  return (
                    <tr key={p.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-100 flex items-center gap-2">
                          <button
                            onClick={() => openPlayerProfile(p.id)}
                            className="hover:text-orange-400 hover:underline text-left cursor-pointer"
                          >
                            {p.firstName} {p.lastName}
                          </button>
                          {isScouted && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                              Osservato
                            </span>
                          )}
                          {(() => {
                            const lastLg = getPlayerLastLeague(p);
                            if (!lastLg) return null;
                            const label =
                              lastLg === 'NCAA'
                                ? 'NCAA'
                                : `Ex ${
                                    LEAGUES.find((l) => l.id === lastLg)?.shortName ?? lastLg
                                  }`;
                            return (
                              <span className="px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-700/70 text-slate-300 text-[10px] font-medium">
                                {label}
                              </span>
                            );
                          })()}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">{p.personality}</span>
                          <PlayerTraitBadges
                            player={p}
                            isScouted={isScouted}
                            scoutRating={scoutRating}
                            compact
                          />
                        </div>
                      </td>
                      <td className="py-3 px-2">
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
                      <td className="py-3 px-2 font-semibold text-slate-200">
                        {p.primaryPosition}
                      </td>
                      <td className="py-3 px-2 text-center text-slate-300 font-semibold">
                        {p.age}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-extrabold ${
                              isScouted
                                ? 'bg-slate-800 text-orange-400'
                                : 'bg-slate-950 text-slate-300 border border-slate-800'
                            }`}
                          >
                            {formatEst(p.overall, p.id, 'ovr', isScouted)}
                          </span>
                          {(() => {
                            const truePot = getEffectivePotential(p);
                            if (isScouted) {
                              return truePot > p.overall ? (
                                <span className="font-mono text-[9.5px] font-bold text-sky-300">
                                  POT {truePot}
                                </span>
                              ) : null;
                            }
                            const est = getPotentialEstimate(p, scoutRating);
                            return est.max > p.overall ? (
                              <span className="font-mono text-[9.5px] text-sky-300/80">
                                POT {est.min}-{est.max}
                              </span>
                            ) : null;
                          })()}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-center">
                        <ScoutScorePill
                          player={p}
                          isScouted={isScouted}
                          scoutRating={scoutRating}
                          userTactics={userTeam?.tactics}
                        />
                      </td>
                      <td className="py-3 px-2 text-center text-slate-300">
                        {formatEst(p.attributes.threePoint, p.id, '3pt', isScouted)}
                      </td>
                      <td className="py-3 px-2 text-center text-slate-300">
                        {formatEst(avgDef, p.id, 'def', isScouted)}
                      </td>
                      <td className="py-3 px-3 font-semibold text-emerald-400">
                        {formatSalaryCell(p, isScouted)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => toggleShortlistPlayer(p.id)}
                            title="Aggiungi/Rimuovi dalla Lista di Monitoraggio"
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              shortlistIds.includes(p.id)
                                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openPlayerProfile(p.id)}
                            title="Report Scout"
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {!isScouted && (
                            <button
                              onClick={() =>
                                startScoutingPlayer(
                                  p.id,
                                  `${p.firstName} ${p.lastName}`,
                                  'Free Agent'
                                )
                              }
                              disabled={isScouting}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-sky-300 font-semibold cursor-pointer"
                            >
                              <Binoculars className="w-3.5 h-3.5" />
                              {isScouting ? 'In corso' : 'Osserva'}
                            </button>
                          )}
                          {!isObserver && (() => {
                            const activeBid = pendingByPlayerId.get(p.id);
                            return (
                              <button
                                onClick={() => setNegotiationPlayer(p)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                                  activeBid
                                    ? 'bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200'
                                    : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                                }`}
                              >
                                <Handshake className="w-3.5 h-3.5" />
                                {activeBid
                                  ? `Rilancia (${activeBid.daysRemaining}g)`
                                  : 'Offri'}
                              </button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {negotiationPlayer && userTeam && (
        <ContractNegotiationModal
          player={negotiationPlayer}
          mode="free_agent"
          freeCap={
            freeCap +
            (pendingByPlayerId.get(negotiationPlayer.id)?.offeredSalary ?? 0)
          }
          isScouted={scoutedSet.has(negotiationPlayer.id)}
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
