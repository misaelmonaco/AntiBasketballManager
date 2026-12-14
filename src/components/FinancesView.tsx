import React from 'react';
import {
  ArrowRight,
  Building2,
  Coins,
  Ticket,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  computeArenaMatchdayEconomics,
  getTeamCash,
  normalizeClubFacilities,
} from '../engine/facilitiesEngine';
import { BudgetAllocationCard } from './finances/BudgetAllocationCard';
import { BoardBudgetRequestCard } from './finances/BoardBudgetRequestCard';
import { LocalSponsorsCard } from './finances/LocalSponsorsCard';
import { generateLocalSponsorOffers } from '../engine/localSponsorsEngine';
import { getTeamBoardObjective } from '../engine/managerEngine';
import { calculateWageBill, formatEuro } from '../engine/ratings';
import { computeStandings } from '../engine/seasonEngine';
import { getPlayerBuyoutClause } from '../engine/transferEvaluationEngine';
import { useGameStore } from '../store/gameStore';
import { CountryFlag, FormationBadge } from './CountryFlag';
import { PageHeader } from './PageHeader';

export const FinancesView: React.FC = () => {
  const {
    career,
    openPlayerProfile,
    setActiveTab,
    adjustBudgetAllocation,
    signLocalSponsor,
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

  const standings = computeStandings(
    career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === leagueId),
    career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueId)
  );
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

  const sortedRoster = [...userTeam.roster].sort((a, b) => b.salary - a.salary);

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Area Economica"
        title="Finanze & Contratti"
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

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="fm-card rounded-2xl p-4 border border-amber-500/25">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Cassa Liquida Club</span>
            <Coins className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-black font-mono text-amber-300">
            {formatEuro(clubCash)}
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            Buyout, bonus alla firma e strutture
          </div>
        </div>

        <div className="fm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Saldo / Margine Disponibile</span>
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
            <span>Monte Ingaggi Totale</span>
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
            <span>Ricavi Arena &amp; Biglietteria</span>
            <Ticket className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-xl font-black font-mono text-sky-300">
            {formatEuro(matchdayEarnedTotal)}
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            {homePlayed} gare in casa • Media{' '}
            {arenaEcon.expectedAttendance.toLocaleString('it-IT')} sp. (
            {Math.round(arenaEcon.occupancyRate * 100)}%)
          </div>
          <div className="text-[11px] text-slate-400">
            Proiezione annua:{' '}
            <b className="text-slate-200">{formatEuro(matchdayProjectedTotal)}</b>
          </div>
        </div>

        <div className="fm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Bilancio Previsionale</span>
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
            Biglietto attuale: <b className="text-slate-200">€{arenaEcon.ticketPrice}</b>{' '}
            ({arenaEcon.atmosphereLabel})
          </div>
        </div>
      </div>

      {/* Slider FM Cassa <-> Budget Ingaggi */}
      <BudgetAllocationCard
        clubCash={clubCash}
        wageBudget={userTeam.budget}
        wageBill={wageBill}
        onApplyAllocation={adjustBudgetAllocation}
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
                Botteghino &amp; Store Maturati ({homePlayed} gare)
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

      {/* Tabella Contratti Giocatori */}
      <div className="fm-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Users className="w-4 h-4 text-orange-400" />
            Contratti Giocatori ({sortedRoster.length})
          </div>
          <span className="text-xs text-slate-400">
            Ordinati per stipendio annuale decrescente
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="fm-table-head">
              <tr>
                <th className="py-2.5 px-4">Giocatore</th>
                <th className="py-2.5 px-2 text-center">Ruolo</th>
                <th className="py-2.5 px-2 text-center">Età</th>
                <th className="py-2.5 px-2 text-center">OVR</th>
                <th className="py-2.5 px-3">Ruolo Contrattuale</th>
                <th className="py-2.5 px-3 text-right">Stipendio / Anno</th>
                <th className="py-2.5 px-2 text-center">Scadenza</th>
                <th className="py-2.5 px-3 text-right">Clausola Buyout</th>
                <th className="py-2.5 px-3 text-right">% Monte Ingaggi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sortedRoster.map((p) => {
                const share =
                  wageBill > 0 ? ((p.salary / wageBill) * 100).toFixed(1) : '0.0';
                const buyout = getPlayerBuyoutClause(p);
                return (
                  <tr key={p.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <CountryFlag nationality={p.nationality} size="sm" />
                        <button
                          onClick={() => openPlayerProfile(p.id)}
                          className="font-bold text-slate-100 hover:text-orange-400 hover:underline cursor-pointer text-left"
                        >
                          {p.firstName} {p.lastName}
                        </button>
                        <FormationBadge
                          isItalianFormation={p.isItalianFormation}
                          formationCountry={p.formationCountry}
                          nationality={p.nationality}
                          naturalizedNationality={p.naturalizedNationality}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-semibold text-slate-300">
                      {p.primaryPosition}
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-400">
                      {p.age}
                    </td>
                    <td className="py-2.5 px-2 text-center font-extrabold text-orange-400">
                      {p.overall}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {p.promisedRole ?? 'Giocatore di rotazione'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold font-mono text-emerald-300 tabular-nums">
                      {formatEuro(p.salary)}
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-300">
                      {career.seasonYear + p.contractYears} ({p.contractYears}a)
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-400 tabular-nums">
                      {formatEuro(buyout)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {share}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
