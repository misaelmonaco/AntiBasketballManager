import React from 'react';
import {
  Newspaper,
  Wallet,
  Trophy,
  ArrowRight,
  MapPin,
  MessageSquare,
  Building2,
  Mic,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { ClubBadge } from './ClubBadge';
import { LEAGUES } from '../data/teams';
import {
  calculateWageBill,
  formatEuro,
  validateRoster6Plus6,
} from '../engine/ratings';
import { formatItalianDate } from '../engine/calendarUtils';
import { getNextUserEuroMatch } from '../engine/competitionsEngine';
import { getNextUserNationalCupMatch } from '../engine/nationalCupEngine';
import { computeStandings, getNextPlayoffGameTeams } from '../engine/seasonEngine';
import {
  OfficeManagerConfidenceBar,
  OfficeOffseasonBanner,
  OfficePendingDilemmaBanner,
  OfficeRegulationBanner,
  OfficeSeasonFinishedBanner,
} from './office/OfficeBanners';
import { OfficeMatchdayHeroCard } from './office/OfficeMatchdayHeroCard';

export const OfficeView: React.FC = () => {
  const {
    career,
    startUserMatch,
    requestStartNextSeason,
    startRegularSeasonFromOffseason,
    openRosterComplianceModal,
    openPreMatchModal,
    openChatModal,
    resolveMessageChoice,
    dismissRegulationAlert,
    setActiveTab,
    setToast,
  } = useGameStore();
  if (!career) return null;

  const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
  const nextCup = getNextUserNationalCupMatch(career);
  const nextEuro = getNextUserEuroMatch(career);
  const playCupFirst =
    Boolean(nextCup) &&
    (!nextEuro || (nextCup!.match.date ?? '') <= (nextEuro.match.date ?? ''));
  const validation = validateRoster6Plus6(
    userTeam.roster,
    !playCupFirst && nextEuro ? 'EUR_REST' : userTeam.leagueId,
    userTeam.lbaRosterFormat
  );
  const wageBill = calculateWageBill(userTeam.roster);
  const freeCap = userTeam.budget - wageBill;
  const userLeagueId = userTeam.leagueId ?? 'ITA_LBA';
  const standings = computeStandings(
    career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === userLeagueId),
    career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === userLeagueId)
  );
  const userRank = standings.findIndex((s) => s.teamId === userTeam.id) + 1;

  let nextOpponent = null as typeof userTeam | null;
  let isHome = true;
  let matchLabel = `Giornata ${career.currentRound} • Regular Season`;

  if (playCupFirst && nextCup) {
    isHome = nextCup.match.homeTeamId === userTeam.id;
    const oppId = isHome ? nextCup.match.awayTeamId : nextCup.match.homeTeamId;
    nextOpponent = career.teams.find((t) => t.id === oppId) ?? null;
    const dateLabel = nextCup.match.date
      ? ` • ${formatItalianDate(nextCup.match.date)}`
      : '';
    matchLabel = `${nextCup.cupName} • ${nextCup.match.stage}${dateLabel}`;
  } else if (nextEuro) {
    isHome = nextEuro.match.homeTeamId === userTeam.id;
    const oppId = isHome ? nextEuro.match.awayTeamId : nextEuro.match.homeTeamId;
    nextOpponent = career.teams.find((t) => t.id === oppId) ?? null;
    const grpLabel = nextEuro.match.group ? ` • Gir. ${nextEuro.match.group}` : '';
    const dateLabel = nextEuro.match.date ? ` • ${formatItalianDate(nextEuro.match.date)}` : '';
    matchLabel = `${nextEuro.compName}${grpLabel} • Giornata ${nextEuro.match.round}${dateLabel}`;
  } else if (career.phase === 'regular') {
    const g = career.schedule.find(
      (x) =>
        x.round === career.currentRound &&
        !x.played &&
        (x.homeTeamId === userTeam.id || x.awayTeamId === userTeam.id)
    );
    if (g) {
      isHome = g.homeTeamId === userTeam.id;
      const oppId = isHome ? g.awayTeamId : g.homeTeamId;
      nextOpponent = career.teams.find((t) => t.id === oppId) ?? null;
    } else {
      matchLabel = `Giornata ${career.currentRound} • Turno di Riposo (BYE)`;
    }
  } else if (career.phase === 'playoffs') {
    const series = career.playoffs.find(
      (s) => !s.winnerId && (s.higherSeedId === userTeam.id || s.lowerSeedId === userTeam.id)
    );
    if (series) {
      const { homeTeamId, awayTeamId } = getNextPlayoffGameTeams(series);
      isHome = homeTeamId === userTeam.id;
      const oppId = isHome ? awayTeamId : homeTeamId;
      nextOpponent = career.teams.find((t) => t.id === oppId) ?? null;
      matchLabel = `Playoff ${series.stage} • Gara ${series.games.length + 1}`;
    }
  }

  const handlePlay = () => {
    const res = startUserMatch();
    if (!res.ok && res.error) {
      setToast(res.error);
    }
  };

  const leagueLabel =
    LEAGUES.find((l) => l.id === userTeam.leagueId)?.name ?? 'Serie A LBA';
  const capPct = Math.min(100, Math.round((wageBill / Math.max(1, userTeam.budget)) * 100));

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      {/* Club Command Banner */}
      <div className="fm-panel rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
        <img
          src="/images/scenes/office-hero.jpg"
          alt="Ufficio Tecnico Coach"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070b15]/92 via-[#070b15]/70 to-[#070b15]/88" />
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-1.5 z-10"
          style={{
            background: `linear-gradient(180deg, ${userTeam.primaryColor}, ${userTeam.secondaryColor})`,
          }}
        />
        <div className="flex items-center gap-4 pl-1 relative z-10">
          <ClubBadge
            shortName={userTeam.shortName}
            primaryColor={userTeam.primaryColor}
            secondaryColor={userTeam.secondaryColor}
            size="lg"
          />
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange-400">
              {leagueLabel} • Stagione {career.seasonYear}/{String(career.seasonYear + 1).slice(-2)}
            </div>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">
              Ufficio Tecnico — {userTeam.name}
            </h1>
            <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
              <MapPin className="w-3 h-3 text-slate-500" />
              <span>
                {userTeam.arena} ({userTeam.arenaCapacity.toLocaleString('it-IT')} posti)
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative z-10">
          <button
            type="button"
            onClick={() => openChatModal({ channel: 'player' })}
            className="px-3 h-8 rounded-lg bg-[#1d222e] hover:bg-[#252b3a] border border-[rgba(238,240,245,0.08)] text-xs font-medium text-[#eef0f5] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <MessageSquare strokeWidth={1.5} className="w-3.5 h-3.5 text-[#a3a9b8]" />
            Spogliatoio
          </button>
          <button
            type="button"
            onClick={() => openChatModal({ channel: 'board' })}
            className="px-3 h-8 rounded-lg bg-[#1d222e] hover:bg-[#252b3a] border border-[rgba(238,240,245,0.08)] text-xs font-medium text-[#eef0f5] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Building2 strokeWidth={1.5} className="w-3.5 h-3.5 text-[#a3a9b8]" />
            Dirigenza
          </button>
          <button
            type="button"
            onClick={() => openChatModal({ channel: 'media' })}
            className="px-3 h-8 rounded-lg bg-[#1d222e] hover:bg-[#252b3a] border border-[rgba(238,240,245,0.08)] text-xs font-medium text-[#eef0f5] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Mic strokeWidth={1.5} className="w-3.5 h-3.5 text-[#a3a9b8]" />
            Sala Stampa
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('standings')}
            className="px-3 h-8 rounded-lg bg-[#0f1218] hover:bg-[#1d222e] border border-[rgba(238,240,245,0.08)] text-xs flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span className="text-[#7a8296]">Posizione:</span>
            <span className="font-broadcast text-lg font-semibold text-orange-400 leading-none tabular-nums">
              {userRank}°
            </span>
          </button>

          {career.phase === 'finished' && career.championTeamId && (
            <div className="px-3 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-medium flex items-center gap-2">
              <Trophy strokeWidth={1.5} className="w-3.5 h-3.5" />
              Campione: {career.teams.find((t) => t.id === career.championTeamId)?.name}
            </div>
          )}
        </div>
      </div>

      {career.regulationAlert && (
        <OfficeRegulationBanner
          regulationAlert={career.regulationAlert}
          onOpenCompliance={openRosterComplianceModal}
          onDismiss={dismissRegulationAlert}
        />
      )}

      {career.phase === 'offseason' && (
        <OfficeOffseasonBanner
          seasonYear={career.seasonYear}
          validation={validation}
          incomingOffersCount={career.incomingOffers.length}
          onOpenCompliance={openRosterComplianceModal}
          onOpenMarket={() => setActiveTab('market')}
          onStartRegularSeason={() => {
            const res = startRegularSeasonFromOffseason();
            if (!res.ok && res.error) setToast(res.error);
          }}
        />
      )}

      {career.phase === 'finished' && (
        <OfficeSeasonFinishedBanner
          career={career}
          userLeagueId={userLeagueId}
          onStartNextSeason={() => void requestStartNextSeason()}
        />
      )}

      <OfficeManagerConfidenceBar career={career} userTeam={userTeam} />

      <OfficePendingDilemmaBanner
        career={career}
        onOpenMessages={() => setActiveTab('messages')}
        onResolveChoice={resolveMessageChoice}
      />

      {/* Top Row: Matchday Hero + Finances */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <OfficeMatchdayHeroCard
          matchLabel={matchLabel}
          userTeam={userTeam}
          nextOpponent={nextOpponent}
          isHome={isHome}
          schedule={career.schedule}
          validation={validation}
          onGoToRoster={() => setActiveTab('roster')}
          onGoToRotations={() => setActiveTab('rotations')}
          onPlayDirect={handlePlay}
          onOpenPreMatch={openPreMatchModal}
        />

        {/* Finances Card */}
        <div className="fm-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white uppercase tracking-wider">
                <Wallet className="w-4 h-4 text-orange-400" />
                Bilancio &amp; Salary Cap
              </div>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-slate-300">
                {capPct}% usato
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="fm-subcard rounded-xl px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-slate-400">Budget Societario</span>
                <span className="font-mono font-bold text-sm text-white">
                  {formatEuro(userTeam.budget)}
                </span>
              </div>
              <div className="fm-subcard rounded-xl px-3.5 py-2.5 flex justify-between items-center">
                <span className="text-slate-400">Monte Ingaggi Attuale</span>
                <span className="font-mono font-bold text-sm text-amber-400">
                  {formatEuro(wageBill)}
                </span>
              </div>
              <div className="fm-subcard rounded-xl px-3.5 py-2.5 flex justify-between items-center border-white/15">
                <span className="text-slate-200 font-semibold">Spazio Salariale Libero</span>
                <span
                  className={`font-mono font-extrabold text-sm ${
                    freeCap >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {formatEuro(freeCap)}
                </span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-4">
              <div className="h-2.5 rounded-full bg-slate-950 border border-white/10 overflow-hidden p-0.5">
                <div
                  className={`h-full rounded-full transition-all ${
                    wageBill / userTeam.budget > 0.95
                      ? 'bg-gradient-to-r from-red-600 to-rose-400'
                      : 'bg-gradient-to-r from-orange-500 to-amber-400'
                  }`}
                  style={{ width: `${capPct}%` }}
                />
              </div>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('free_agents')}
            className="mt-4 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/40 text-xs font-bold text-orange-300 cursor-pointer transition-all"
          >
            Esplora Mercato Free Agent
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Quick Standings + News */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Quick Standings */}
        <div className="fm-card rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wider">
              <Trophy className="w-4 h-4 text-amber-400" />
              Classifica {leagueLabel} (Top 8)
            </h2>
            <button
              onClick={() => setActiveTab('standings')}
              className="text-xs font-bold text-orange-400 hover:text-orange-300 cursor-pointer"
            >
              Tabellone completo →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="fm-table-head">
                <tr>
                  <th className="py-2.5 pl-5 pr-2 text-left">#</th>
                  <th className="py-2.5 px-2 text-left">Club</th>
                  <th className="py-2.5 px-2 text-center">G</th>
                  <th className="py-2.5 px-2 text-center">V-P</th>
                  <th className="py-2.5 pl-2 pr-5 text-right">PT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {standings.slice(0, 8).map((row, idx) => {
                  const isUser = row.teamId === userTeam.id;
                  return (
                    <tr
                      key={row.teamId}
                      className={
                        isUser
                          ? 'bg-orange-500/15 text-orange-200 font-bold'
                          : 'text-slate-300 hover:bg-white/[0.03]'
                      }
                    >
                      <td className="py-2.5 pl-5 pr-2 font-mono font-bold text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/20"
                            style={{ backgroundColor: row.primaryColor }}
                          />
                          <span className="truncate font-semibold">{row.teamName}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono text-slate-400">
                        {row.played}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono">
                        {row.wins}-{row.losses}
                      </td>
                      <td className="py-2.5 pl-2 pr-5 text-right font-mono font-extrabold text-white">
                        {row.leaguePoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Dynamic News */}
        <div className="fm-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="font-display flex items-center gap-2 text-sm font-bold text-white uppercase tracking-wider">
              <Newspaper className="w-4 h-4 text-orange-400" />
              Notiziario Lega &amp; Mercato
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              {career.news.length} aggiornamenti
            </span>
          </div>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {career.news.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="fm-subcard p-3.5 rounded-xl hover:border-white/20 transition-colors"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-300">
                    {item.category}
                  </span>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    Giornata {item.round}
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-100">{item.title}</div>
                <div className="text-xs text-slate-400 mt-1 leading-relaxed">{item.body}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
