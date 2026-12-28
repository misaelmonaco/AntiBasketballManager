import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  ListOrdered,
  ArrowLeftRight,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import {
  calculateWageBill,
  getLocalNationalityCodeForLeague,
  isContractExpiring,
  isPlayerLocalForLeague,
  validateRoster6Plus6,
} from '../engine/ratings';
import { Player, Position } from '../types';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { PageHeader } from './PageHeader';
import { PlayerCompareModal } from './PlayerCompareModal';
import { nextSortState, SortDir } from './SortableHeader';
import { RosterSortKey, RosterYouthTable } from './roster/RosterYouthTable';
import { YouthLoanModal } from './roster/YouthLoanModal';
import { YouthLeaguePanel } from './roster/YouthLeaguePanel';
import { RosterStatsTable } from './roster/RosterStatsTable';
import { OutgoingLoanEntry, RosterLoansPanel } from './roster/RosterLoansPanel';
import { RosterConfirmCutModal, RosterPlayerQuickModal } from './roster/RosterModals';
import { RosterFirstTeamTable } from './roster/RosterFirstTeamTable';
import {
  ROSTER_POS_LABELS,
  ROSTER_POSITIONS,
  RosterRoleFilterBar,
} from './roster/RosterRoleFilterBar';

const POS_ORDER: Record<Position, number> = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };
const SLOT_ORDER = { starter: 0, bench: 1, reserve: 2 };
const ROSTER_DESC_KEYS: readonly RosterSortKey[] = [
  'overall',
  'condition',
  'morale',
  'salary',
];

export const RosterView: React.FC = () => {
  const {
    career,
    togglePlayerMatchdaySquad,
    cutPlayer,
    renewPlayerContract,
    openPlayerProfile,
    callUpYouthItalianPlayer,
    promoteYouthPlayer,
    demoteToYouthRoster,
    loanOutYouthPlayer,
    togglePlayerTransferList,
    exerciseLoanBuyout,
    setUserLbaRosterFormat,
    setActiveTab,
    setToast,
  } = useGameStore();

  const [squadView, setSquadView] = useState<'first' | 'youth' | 'loans' | 'stats'>('first');
  const [filter, setFilter] = useState<'all' | 'active' | 'ita' | 'foreign' | 'expiring'>('all');
  const [roleFilter, setRoleFilter] = useState<'ALL' | Position>('ALL');
  const [groupByRole, setGroupByRole] = useState<boolean>(false);
  const [sortKey, setSortKey] = useState<RosterSortKey>('slot');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [youthSortKey, setYouthSortKey] = useState<RosterSortKey>('overall');
  const [youthSortDir, setYouthSortDir] = useState<SortDir>('desc');
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [confirmCut, setConfirmCut] = useState<Player | null>(null);
  const [renewTarget, setRenewTarget] = useState<Player | null>(null);
  const [loanYouthTarget, setLoanYouthTarget] = useState<Player | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);

  const handleSort = (clicked: RosterSortKey) => {
    const next = nextSortState(sortKey, sortDir, clicked, ROSTER_DESC_KEYS);
    setSortKey(next.key);
    setSortDir(next.dir);
  };

  const handleYouthSort = (clicked: RosterSortKey) => {
    const next = nextSortState(youthSortKey, youthSortDir, clicked, ROSTER_DESC_KEYS);
    setYouthSortKey(next.key);
    setYouthSortDir(next.dir);
  };

  if (!career) return null;
  const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
  const youthRoster = userTeam.youthRoster ?? [];
  const incomingLoans = userTeam.roster.filter((p) => Boolean(p.loanedFromTeamId));
  const outgoingLoans: OutgoingLoanEntry[] = [];
  for (const t of career.teams) {
    if (t.id === userTeam.id) continue;
    for (const p of t.roster) {
      if (p.loanedFromTeamId === userTeam.id) {
        outgoingLoans.push({ player: p, hostTeam: t });
      }
    }
  }
  const totalLoansCount = incomingLoans.length + outgoingLoans.length;
  const lbaFormat = userTeam.lbaRosterFormat ?? '6+6';
  const validation = validateRoster6Plus6(userTeam.roster, userTeam.leagueId, lbaFormat);

  const expiringCount = userTeam.roster.filter(isContractExpiring).length;
  const localCode = getLocalNationalityCodeForLeague(userTeam.leagueId);
  const localLabel = localCode === 'ITA' ? 'Formazione ITA' : `Locali (${localCode})`;

  const comparePlayers = (
    a: Player,
    b: Player,
    key: RosterSortKey,
    dir: SortDir
  ): number => {
    const sign = dir === 'asc' ? 1 : -1;
    let cmp = 0;
    switch (key) {
      case 'slot':
        cmp = SLOT_ORDER[a.rosterSlot] - SLOT_ORDER[b.rosterSlot];
        break;
      case 'name':
        cmp = `${a.lastName} ${a.firstName}`.localeCompare(
          `${b.lastName} ${b.firstName}`
        );
        break;
      case 'nationality':
        cmp =
          Number(isPlayerLocalForLeague(b, userTeam.leagueId)) -
            Number(isPlayerLocalForLeague(a, userTeam.leagueId)) ||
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
      case 'condition':
        cmp = a.condition - b.condition;
        break;
      case 'morale':
        cmp = a.morale - b.morale;
        break;
      case 'salary':
        cmp = a.salary - b.salary;
        break;
      case 'contract':
        cmp = a.contractYears - b.contractYears;
        break;
    }
    if (cmp !== 0) return cmp * sign;
    return b.overall - a.overall;
  };

  const baseFirstTeam = userTeam.roster
    .filter((p) => {
      if (filter === 'active') return p.rosterSlot !== 'reserve';
      if (filter === 'expiring') return isContractExpiring(p);
      if (filter === 'ita') return isPlayerLocalForLeague(p, userTeam.leagueId);
      if (filter === 'foreign') return !isPlayerLocalForLeague(p, userTeam.leagueId);
      return true;
    })
    .sort((a, b) => comparePlayers(a, b, sortKey, sortDir));

  const filtered =
    roleFilter === 'ALL'
      ? baseFirstTeam
      : baseFirstTeam.filter((p) => p.primaryPosition === roleFilter);

  const sortedYouth = [...youthRoster].sort((a, b) =>
    comparePlayers(a, b, youthSortKey, youthSortDir)
  );
  const filteredYouth =
    roleFilter === 'ALL'
      ? sortedYouth
      : sortedYouth.filter((p) => p.primaryPosition === roleFilter);

  const roleCountsSource = squadView === 'youth' ? sortedYouth : baseFirstTeam;

  return (
    <div className="p-6 space-y-3 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Gestione Squadra"
        title="Roster & Convocazioni"
        right={
          <>
            <button
              onClick={() => setCompareOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-orange-400" />
              Confronta
            </button>
            <div className="fm-tabs" role="tablist" aria-label="Sezioni Roster">
              {(
                [
                  ['first', `Prima Squadra (${userTeam.roster.length})`],
                  ['youth', `Giovanili U19 (${youthRoster.length})`],
                  ['loans', `Prestiti (${totalLoansCount})`],
                  ['stats', 'Statistiche'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={squadView === id}
                  onClick={() => setSquadView(id)}
                  className={`fm-tab ${squadView === id ? 'fm-tab-active' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        }
      />

      {/* 6+6 Compliance Bar */}
      <div
        className={`px-4 py-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${
          validation.valid
            ? 'bg-emerald-950/25 border-emerald-800/50'
            : 'bg-red-950/30 border-red-800/60'
        }`}
      >
        <div className="flex items-center gap-3">
          {validation.valid ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          )}
          <div>
            <div className="text-sm font-bold text-white">
              {validation.valid
                ? validation.injuryExemption
                  ? `Referto Valido (Deroga Infortuni • ${validation.ruleLabel})`
                  : `Referto conforme (${validation.ruleLabel})`
                : validation.errors[0]}
            </div>
            {validation.warnings.length > 0 && (
              <div className="text-xs text-amber-300 mt-0.5">{validation.warnings[0]}</div>
            )}
            {!validation.valid && (
              <div className="text-xs text-slate-400 mt-0.5">
                Titolari: <b>{validation.startersCount}/5</b> • Panchina:{' '}
                <b>{validation.benchCount}/7</b>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          {validation.injuryExemption && (
            <button
              onClick={() => {
                if (youthRoster.length > 0) {
                  setSquadView('youth');
                } else {
                  callUpYouthItalianPlayer();
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold cursor-pointer transition-colors"
            >
              + Convoca Giovane U19 (ITA)
            </button>
          )}
          <span
            className={`px-2.5 py-1 rounded-lg border ${
              validation.activeCount === 12
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-red-500/15 border-red-500/30 text-red-300'
            }`}
          >
            Convocati: {validation.activeCount}/12
          </span>
          {validation.minIta > 0 && (
            <span
              className={`px-2.5 py-1 rounded-lg border ${
                validation.itaCount >= validation.minIta
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-red-500/15 border-red-500/30 text-red-300'
              }`}
            >
              Formazione ITA: {validation.itaCount}/{validation.minIta} min.
            </span>
          )}
          <span
            className={`px-2.5 py-1 rounded-lg border ${
              validation.foreignCount <= validation.maxForeign
                ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                : 'bg-red-500/15 border-red-500/30 text-red-300'
            }`}
          >
            Stranieri: {validation.foreignCount}/{validation.maxForeign} max.
          </span>
          {userTeam.leagueId === 'ITA_LBA' && squadView === 'first' && (
            <div className="fm-tabs" role="group" aria-label="Formato referto LBA">
              {(['6+6', '5+5'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  aria-pressed={lbaFormat === fmt}
                  title={`Formato ${fmt}: ${fmt === '5+5' ? '10' : '12'} giocatori`}
                  onClick={() => setUserLbaRosterFormat(fmt)}
                  className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                    lbaFormat === fmt
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          )}
          <button
            onClick={() => setActiveTab('rotations')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold cursor-pointer transition-colors"
          >
            <ListOrdered className="w-3.5 h-3.5" />
            Rotazioni
          </button>
        </div>
      </div>

      {(squadView === 'first' || squadView === 'youth') && (
        <RosterRoleFilterBar
          players={roleCountsSource}
          roleFilter={roleFilter}
          groupByRole={groupByRole}
          onChangeRoleFilter={setRoleFilter}
          onToggleGroupByRole={() => {
            setGroupByRole((v) => !v);
            if (roleFilter !== 'ALL') setRoleFilter('ALL');
          }}
        >
          {squadView === 'first' && (
            <div className="fm-tabs" role="group" aria-label="Filtra la rosa">
              {(
                [
                  ['all', 'Tutti'],
                  ['active', `A referto (${validation.activeCount})`],
                  ['ita', localLabel],
                  ['foreign', 'Stranieri'],
                  ['expiring', `In scadenza (${expiringCount})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    filter === key
                      ? 'bg-slate-700 text-white'
                      : key === 'expiring' && expiringCount > 0
                      ? 'text-amber-300 hover:text-amber-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </RosterRoleFilterBar>
      )}

      {squadView === 'youth' ? (
        <div className="space-y-4">
          <YouthLeaguePanel
            youthLeague={career.youthLeague}
            userTeamId={userTeam.id}
          />
          {groupByRole && roleFilter === 'ALL' ? (
            <div className="space-y-4">
              {ROSTER_POSITIONS.map((pos) => {
                const groupPlayers = filteredYouth.filter((p) => p.primaryPosition === pos);
                if (groupPlayers.length === 0) return null;
                return (
                  <div key={pos} className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-emerald-400">
                        {ROSTER_POS_LABELS[pos]} • {groupPlayers.length}
                      </span>
                    </div>
                    <RosterYouthTable
                      sortedYouth={groupPlayers}
                      youthSortKey={youthSortKey}
                      youthSortDir={youthSortDir}
                      onSort={handleYouthSort}
                      onCallUpYouth={callUpYouthItalianPlayer}
                      onPromoteYouth={promoteYouthPlayer}
                      onLoanYouth={setLoanYouthTarget}
                      onOpenProfile={openPlayerProfile}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <RosterYouthTable
              sortedYouth={filteredYouth}
              youthSortKey={youthSortKey}
              youthSortDir={youthSortDir}
              onSort={handleYouthSort}
              onCallUpYouth={callUpYouthItalianPlayer}
              onPromoteYouth={promoteYouthPlayer}
              onLoanYouth={setLoanYouthTarget}
              onOpenProfile={openPlayerProfile}
            />
          )}
        </div>
      ) : squadView === 'loans' ? (
        <RosterLoansPanel
          incomingLoans={incomingLoans}
          outgoingLoans={outgoingLoans}
          onOpenProfile={openPlayerProfile}
          onExerciseLoanBuyout={exerciseLoanBuyout}
        />
      ) : squadView === 'stats' ? (
        <RosterStatsTable roster={userTeam.roster} onOpenProfile={openPlayerProfile} />
      ) : groupByRole && roleFilter === 'ALL' ? (
        <div className="space-y-4">
          {ROSTER_POSITIONS.map((pos) => {
            const groupPlayers = filtered.filter((p) => p.primaryPosition === pos);
            if (groupPlayers.length === 0) return null;
            return (
              <div key={pos} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-orange-400">
                    {ROSTER_POS_LABELS[pos]} • {groupPlayers.length}
                  </span>
                </div>
                <RosterFirstTeamTable
                  players={groupPlayers}
                  seasonYear={career.seasonYear}
                  sortKey={sortKey}
                  sortDir={sortDir}
                  onSort={handleSort}
                  onToggleMatchdaySquad={(playerId) => {
                    const res = togglePlayerMatchdaySquad(playerId);
                    if (!res.ok && res.message) setToast(res.message);
                  }}
                  onOpenProfile={openPlayerProfile}
                  onDemoteToYouth={demoteToYouthRoster}
                  onToggleTransferList={togglePlayerTransferList}
                  onRenewPlayer={setRenewTarget}
                  onConfirmCut={setConfirmCut}
                />
              </div>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <div className="fm-card rounded-2xl p-8 text-center text-sm text-slate-400">
          Nessun giocatore corrisponde ai filtri scelti.
        </div>
      ) : (
        <RosterFirstTeamTable
          players={filtered}
          seasonYear={career.seasonYear}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          onToggleMatchdaySquad={(playerId) => {
            const res = togglePlayerMatchdaySquad(playerId);
            if (!res.ok && res.message) setToast(res.message);
          }}
          onOpenProfile={openPlayerProfile}
          onDemoteToYouth={demoteToYouthRoster}
          onToggleTransferList={togglePlayerTransferList}
          onRenewPlayer={setRenewTarget}
          onConfirmCut={setConfirmCut}
        />
      )}

      {selectedPlayer && (
        <RosterPlayerQuickModal
          player={selectedPlayer}
          onClose={() => setSelectedPlayer(null)}
        />
      )}

      {confirmCut && (
        <RosterConfirmCutModal
          player={confirmCut}
          onCancel={() => setConfirmCut(null)}
          onConfirm={() => {
            const res = cutPlayer(confirmCut.id);
            if (!res.ok) setToast(res.message);
            setConfirmCut(null);
          }}
        />
      )}

      {renewTarget && (
        <ContractNegotiationModal
          player={renewTarget}
          mode="renewal"
          freeCap={
            userTeam.budget - calculateWageBill(userTeam.roster) + renewTarget.salary
          }
          isScouted={true}
          onClose={() => setRenewTarget(null)}
          onSubmit={(salary, years, role, signingBonus, sixMonthExitClause, clauses) =>
            renewPlayerContract(
              renewTarget.id,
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

      {compareOpen && (
        <PlayerCompareModal
          players={userTeam.roster}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {loanYouthTarget && (
        <YouthLoanModal
          player={loanYouthTarget}
          userTeam={userTeam}
          allTeams={career.teams}
          onConfirmLoan={loanOutYouthPlayer}
          onClose={() => setLoanYouthTarget(null)}
        />
      )}
    </div>
  );
};
