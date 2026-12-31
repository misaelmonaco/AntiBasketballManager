import React from 'react';
import { Newspaper } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { getNextUserMatch } from '../engine/nextUserMatch';
import { validateRoster6Plus6 } from '../engine/ratings';
import { computeLeagueStandings } from '../engine/seasonEngine';
import {
  OfficeOffseasonBanner,
  OfficeRegulationBanner,
  OfficeSeasonFinishedBanner,
} from './office/OfficeBanners';
import { OfficeCoachCard } from './office/OfficeCoachCard';
import { OfficeFixturesCard } from './office/OfficeFixturesCard';
import { OfficeMatchdayHeroCard } from './office/OfficeMatchdayHeroCard';
import { OfficeStandingsCard } from './office/OfficeStandingsCard';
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

  const handlePlay = () => {
    const res = startUserMatch();
    if (!res.ok && res.error) {
      setToast(res.error);
    }
  };

  return (
    <div className="p-6 flex flex-col gap-5 overflow-y-auto h-full *:shrink-0">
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

      {/* Riempie la finestra: le liste scorrono dentro riquadri della stessa altezza */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1 lg:min-h-[400px]">
        <div className="flex flex-col gap-5 lg:h-0 lg:min-h-full">
          <OfficeCoachCard career={career} userTeam={userTeam} />
          <OfficeFixturesCard career={career} />
        </div>

        <OfficeStandingsCard
          userTeam={userTeam}
          standings={standings}
          className="lg:h-0 lg:min-h-full"
        />

        {/* Dynamic News */}
        <div className="fm-card rounded-2xl p-5 flex flex-col lg:h-0 lg:min-h-full">
          <div className="flex items-center justify-between mb-4">
            <div className="font-display flex items-center gap-2 text-sm font-bold text-white">
              <Newspaper className="w-4 h-4 text-orange-400" />
              Notizie
            </div>
          </div>
          <div className="space-y-2.5 flex-1 min-h-0 max-lg:max-h-72 overflow-y-auto pr-1">
            {career.news.slice(0, 15).map((item) => (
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
