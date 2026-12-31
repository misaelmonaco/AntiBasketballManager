import React from 'react';
import { Newspaper, Trophy } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { LEAGUES } from '../data/teams';
import { getNextUserMatch } from '../engine/nextUserMatch';
import { validateRoster6Plus6 } from '../engine/ratings';
import { computeLeagueStandings } from '../engine/seasonEngine';
import {
  OfficeOffseasonBanner,
  OfficeRegulationBanner,
  OfficeSeasonFinishedBanner,
} from './office/OfficeBanners';
import { OfficeCoachCard } from './office/OfficeCoachCard';
import { OfficeMatchdayHeroCard } from './office/OfficeMatchdayHeroCard';
import { OfficeTodoCard } from './office/OfficeTodoCard';

export const OfficeView: React.FC = () => {
  const {
    career,
    startUserMatch,
    requestStartNextSeason,
    startRegularSeasonFromOffseason,
    openRosterComplianceModal,
    openPreMatchModal,
    dismissRegulationAlert,
    setActiveTab,
    setToast,
  } = useGameStore();
  if (!career) return null;

  const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
  const nextMatch = getNextUserMatch(career);
  const validation = validateRoster6Plus6(
    userTeam.roster,
    nextMatch?.kind === 'euro' ? 'EUR_REST' : userTeam.leagueId,
    userTeam.lbaRosterFormat
  );
  const userLeagueId = userTeam.leagueId ?? 'ITA_LBA';
  const standings = computeLeagueStandings(career.teams, career.schedule, userLeagueId);
  // Le prime e la zona dell'utente: la classifica intera sta nella sua schermata
  const userIndex = standings.findIndex((s) => s.teamId === userTeam.id);
  const firstRow = Math.max(0, Math.min(userIndex - 3, standings.length - 7));

  const handlePlay = () => {
    const res = startUserMatch();
    if (!res.ok && res.error) {
      setToast(res.error);
    }
  };

  const leagueLabel =
    LEAGUES.find((l) => l.id === userTeam.leagueId)?.name ?? 'Serie A LBA';

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <h1 className="sr-only">Ufficio di {userTeam.name}</h1>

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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <OfficeMatchdayHeroCard
          nextMatch={nextMatch}
          userTeam={userTeam}
          schedule={career.schedule}
          validation={validation}
          onGoToRoster={() => setActiveTab('roster')}
          onGoToRotations={() => setActiveTab('rotations')}
          onPlayDirect={handlePlay}
          onOpenPreMatch={openPreMatchModal}
        />
        <OfficeTodoCard career={career} userTeam={userTeam} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <OfficeCoachCard career={career} userTeam={userTeam} />

        {/* Quick Standings */}
        <div className="fm-card rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              {leagueLabel}
            </h2>
            <button
              onClick={() => setActiveTab('standings')}
              className="text-xs font-bold text-orange-400 hover:text-orange-300 cursor-pointer"
            >
              Classifica →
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
                {standings.slice(firstRow, firstRow + 7).map((row, idx) => {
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
                        {firstRow + idx + 1}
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
            <div className="font-display flex items-center gap-2 text-sm font-bold text-white">
              <Newspaper className="w-4 h-4 text-orange-400" />
              Notizie
            </div>
          </div>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {career.news.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="fm-subcard p-3.5 rounded-xl hover:border-white/20 transition-colors"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-300">
                    {item.category}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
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
