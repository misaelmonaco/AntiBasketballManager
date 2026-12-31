import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Coins,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { getLeagueConfig } from '../data/teams';
import { getRoundDate } from '../engine/calendarUtils';
import {
  computeArenaMatchdayEconomics,
  getHomeGameCashCredit,
  getTeamCash,
  normalizeClubFacilities,
} from '../engine/facilitiesEngine';
import { BudgetAllocationCard } from './finances/BudgetAllocationCard';
import { BoardBudgetRequestCard } from './finances/BoardBudgetRequestCard';
import { CashMovementsCard } from './finances/CashMovementsCard';
import { CashProjectionChart } from './finances/CashProjectionChart';
import { LocalSponsorsCard } from './finances/LocalSponsorsCard';
import { MainSponsorCard } from './finances/MainSponsorCard';
import { PlayerContractsTable } from './finances/PlayerContractsTable';
import { projectSeasonCash } from '../engine/financialLedgerEngine';
import {
  generateLocalSponsorOffers,
  getMainSponsorOffers,
  MAX_LOCAL_SPONSORS,
} from '../engine/localSponsorsEngine';
import { getTeamBoardObjective } from '../engine/managerEngine';
import { calculateWageBill, formatEuro } from '../engine/ratings';
import { computeLeagueStandings } from '../engine/seasonEngine';
import { useGameStore } from '../store/gameStore';
import { PageHeader } from './PageHeader';

type FinanceTab = 'overview' | 'sponsors' | 'movements' | 'contracts';

export const FinancesView: React.FC = () => {
  const [tab, setTab] = useState<FinanceTab>('overview');
  const {
    career,
    openPlayerProfile,
    setActiveTab,
    adjustBudgetAllocation,
    signLocalSponsor,
    selectSeasonSponsor,
    requestBoardExtraBudget,
  } = useGameStore();
  if (!career) return null;

  const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
  const clubCash = getTeamCash(userTeam);
  const leagueId = userTeam.leagueId ?? 'ITA_LBA';
  const facilities = normalizeClubFacilities(
    userTeam.facilities,
    leagueId,
    userTeam.prestige
  );

  const standings = computeLeagueStandings(career.teams, career.schedule, leagueId);
  const arenaEcon = computeArenaMatchdayEconomics({
    team: userTeam,
    standings,
  });

  const wageBill = calculateWageBill(userTeam.roster);
  const staffBill = Object.values(userTeam.staff ?? {}).reduce(
    (sum, s) => sum + (s?.salary ?? 0),
    0
  );
  const totalPayroll = wageBill + staffBill;
  const freeCap = userTeam.budget - wageBill;
  const capUsagePct =
    userTeam.budget > 0
      ? Math.min(100, Math.round((wageBill / userTeam.budget) * 100))
      : 0;

  const userHomeGames = career.schedule.filter(
    (g) => g.homeTeamId === userTeam.id
  );
  const homePlayed = userHomeGames.filter((g) => g.played).length;
  const homeRemaining = userHomeGames.filter((g) => !g.played).length;

  const earnedGate =
    facilities.matchdayRevenueEarned > 0
      ? facilities.matchdayRevenueEarned
      : arenaEcon.gateRevenuePerGame * homePlayed;
  const earnedHosp =
    facilities.hospitalityRevenueEarned > 0
      ? facilities.hospitalityRevenueEarned
      : arenaEcon.hospitalityRevenuePerGame * homePlayed;
  const matchdayEarnedTotal = earnedGate + earnedHosp;

  const perGameGross =
    arenaEcon.gateRevenuePerGame + arenaEcon.hospitalityRevenuePerGame;
  const matchdayRemainingProjected = perGameGross * homeRemaining;
  const matchdayProjectedTotal = matchdayEarnedTotal + matchdayRemainingProjected;

  const activeLocalSponsors = userTeam.localSponsors ?? [];
  const localSponsorsUpfrontTotal = activeLocalSponsors.reduce(
    (sum, s) => sum + s.upfrontCash,
    0
  );
  const availableLocalSponsorOffers = generateLocalSponsorOffers({
    team: userTeam,
    standings,
    seasonYear: career.seasonYear,
  });
  const currentBoardObjective =
    career.boardObjective ?? getTeamBoardObjective(userTeam.prestige);

  const sponsorAndTv =
    Math.round(userTeam.budget * 0.62) +
    (facilities.sponsorAnnualBonus ?? 0) +
    localSponsorsUpfrontTotal +
    (userTeam.euroCup === 'EL'
      ? 650_000
      : userTeam.euroCup === 'EC'
      ? 220_000
      : 0);
  const projectedTotalIncome = matchdayProjectedTotal + sponsorAndTv;
  const netBalance = projectedTotalIncome - totalPayroll;

  const cashPerHomeGame = getHomeGameCashCredit(arenaEcon);
  const { totalRounds } = getLeagueConfig(leagueId);
  const projection = projectSeasonCash({
    ledger: userTeam.financialLedger,
    currentCash: clubCash,
    currentDate:
      career.currentDate ??
      getRoundDate(career.seasonYear, career.currentRound, totalRounds),
    seasonYear: career.seasonYear,
    remainingHomeGameDates: userHomeGames
      .filter((g) => !g.played)
      .map((g) => getRoundDate(career.seasonYear, g.round, totalRounds)),
    cashPerHomeGame,
  });
  const possibleSponsorBonus = activeLocalSponsors.reduce(
    (sum, s) => sum + s.objectiveBonus,
    0
  );
  const sponsorOffersCount =
    (facilities.sponsorName ? 0 : getMainSponsorOffers(userTeam).length) +
    (activeLocalSponsors.length < MAX_LOCAL_SPONSORS ? availableLocalSponsorOffers.length : 0);

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        tab="finances"
        subtitle={`Bilancio di ${userTeam.name} • Stagione ${career.seasonYear}/${career.seasonYear + 1}`}
        right={
          <button
            type="button"
            onClick={() => setActiveTab('facilities')}
            className="fm-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            Gestisci Club &amp; Strutture
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      />

      <div className="fm-tabs" role="tablist" aria-label="Sezioni Finanze">
        {(
          [
            ['overview', 'Panoramica'],
            [
              'sponsors',
              sponsorOffersCount > 0
                ? `Sponsor & Proprietà (${sponsorOffersCount})`
                : 'Sponsor & Proprietà',
            ],
            ['movements', 'Movimenti'],
            ['contracts', `Contratti (${userTeam.roster.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`fm-tab ${tab === id ? 'fm-tab-active' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="fm-card rounded-2xl p-4 border border-amber-500/25">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>Cassa</span>
                <Coins className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-xl font-black font-mono text-amber-300">
                {formatEuro(clubCash)}
              </div>
              <div className="text-[11px] text-slate-400 mt-2">
                Stima a giugno:{' '}
                <b className="text-slate-200">{formatEuro(projection.finalCash)}</b>
              </div>
            </div>

            <div className="fm-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>Spazio salariale</span>
                <Wallet
                  className={`w-4 h-4 ${
                    freeCap >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                />
              </div>
              <div
                className={`text-xl font-black font-mono ${
                  freeCap >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatEuro(freeCap)}
              </div>
              <div className="mt-2 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full ${
                    capUsagePct > 95 ? 'bg-red-500' : 'bg-orange-500'
                  }`}
                  style={{ width: `${capUsagePct}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Budget Roster: {formatEuro(userTeam.budget)} ({capUsagePct}% usato)
              </div>
            </div>

            <div className="fm-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>Monte ingaggi</span>
                <TrendingDown className="w-4 h-4 text-orange-400" />
              </div>
              <div className="text-xl font-black font-mono text-white">
                {formatEuro(totalPayroll)}
              </div>
              <div className="text-[11px] text-slate-400 mt-2">
                Giocatori: <b className="text-slate-200">{formatEuro(wageBill)}</b>
              </div>
              <div className="text-[11px] text-slate-400">
                Staff Tecnico:{' '}
                <b className="text-slate-200">{formatEuro(staffBill)}</b>
              </div>
            </div>

            <div className="fm-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>Bilancio previsionale</span>
                <TrendingUp
                  className={`w-4 h-4 ${
                    netBalance >= 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                />
              </div>
              <div
                className={`text-xl font-black font-mono ${
                  netBalance >= 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {netBalance >= 0 ? '+' : ''}
                {formatEuro(netBalance)}
              </div>
              <div className="text-[11px] text-slate-400 mt-2">
                Sponsor &amp; Diritti TV:{' '}
                <b className="text-slate-200">{formatEuro(sponsorAndTv)}</b>
              </div>
              <div className="text-[11px] text-slate-400">
                Entrate stimate meno stipendi: non è la cassa
              </div>
            </div>
          </div>

          <CashProjectionChart
            projection={projection}
            cashPerHomeGame={cashPerHomeGame}
            possibleSponsorBonus={possibleSponsorBonus}
          />

          {/* Slider FM Cassa <-> Budget Ingaggi */}
          <BudgetAllocationCard
            clubCash={clubCash}
            wageBudget={userTeam.budget}
            wageBill={wageBill}
            onApplyAllocation={adjustBudgetAllocation}
          />

          {/* Breakdown Ricavi & Costi */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="fm-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <Coins className="w-4 h-4" />
                Riepilogo Entrate Stimate
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-300">
                    Botteghino &amp; Store Maturati ({homePlayed} gare • biglietto €{arenaEcon.ticketPrice} •
                    media {arenaEcon.expectedAttendance.toLocaleString('it-IT')} sp.)
                  </span>
                  <span className="font-bold font-mono text-emerald-400">
                    {formatEuro(matchdayEarnedTotal)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-300">
                    Proiezione Gare Casalinghe Residue ({homeRemaining} gare)
                  </span>
                  <span className="font-semibold font-mono text-slate-200">
                    {formatEuro(matchdayRemainingProjected)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-300">
                    Sponsorizzazioni, Main Sponsor &amp; Diritti TV
                  </span>
                  <span className="font-semibold font-mono text-slate-200">
                    {formatEuro(sponsorAndTv)}
                  </span>
                </div>
                <div className="flex justify-between pt-1 font-bold text-white">
                  <span>Totale Entrate Previste</span>
                  <span className="font-mono text-emerald-400">
                    {formatEuro(projectedTotalIncome)}
                  </span>
                </div>
              </div>
            </div>

            <div className="fm-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-400">
                <Building2 className="w-4 h-4" />
                Riepilogo Uscite &amp; Impianti
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-300">
                    Ingaggi Prima Squadra ({userTeam.roster.length} giocatori)
                  </span>
                  <span className="font-bold font-mono text-orange-300">
                    {formatEuro(wageBill)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-300">Ingaggi Staff Tecnico &amp; Medico</span>
                  <span className="font-semibold font-mono text-slate-200">
                    {formatEuro(staffBill)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-300">
                    Livello Impianti (Arena {facilities.arenaLevel} • Campi{' '}
                    {facilities.trainingLevel} • Med {facilities.medicalLevel})
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('facilities')}
                    className="font-bold text-sky-400 hover:text-sky-300 underline cursor-pointer"
                  >
                    Apri Strutture →
                  </button>
                </div>
                <div className="flex justify-between pt-1 font-bold text-white">
                  <span>Totale Costi Annui Stipendi</span>
                  <span className="font-mono text-orange-400">
                    {formatEuro(totalPayroll)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === 'sponsors' && (
        <>
          <MainSponsorCard
            sponsorName={facilities.sponsorName}
            sponsorBonus={facilities.sponsorAnnualBonus}
            offers={getMainSponsorOffers(userTeam)}
            onSelect={selectSeasonSponsor}
          />

          {/* Consorzio & Imprenditori Locali (3 slot annuali) */}
          <LocalSponsorsCard
            activeSponsors={activeLocalSponsors}
            availableOffers={availableLocalSponsorOffers}
            onSignSponsor={signLocalSponsor}
          />

          {/* Richiesta Extra-Budget alla Proprietà (1x a stagione) */}
          <BoardBudgetRequestCard
            boardConfidence={career.boardConfidence ?? 72}
            currentObjective={currentBoardObjective}
            alreadyRequestedThisSeason={
              userTeam.lastBudgetRequestSeasonYear === career.seasonYear
            }
            onRequestExtraBudget={requestBoardExtraBudget}
          />
        </>
      )}

      {tab === 'movements' && (
        <CashMovementsCard
          ledger={userTeam.financialLedger}
          currentCash={clubCash}
          seasonYear={career.seasonYear}
        />
      )}

      {tab === 'contracts' && (
        <PlayerContractsTable
          roster={userTeam.roster}
          wageBill={wageBill}
          seasonYear={career.seasonYear}
          onOpenProfile={openPlayerProfile}
        />
      )}
    </div>
  );
};
