import React, { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { TitleBar } from './components/TitleBar';
import { MainMenu } from './components/MainMenu';
import { Sidebar } from './components/Sidebar';
import { OfficeView } from './components/OfficeView';
import { MessagesView } from './components/MessagesView';
import { RosterView } from './components/RosterView';
import { RotationsView } from './components/RotationsView';
import { TacticsView } from './components/TacticsView';
import { StaffView } from './components/StaffView';
import { TrainingView } from './components/TrainingView';
import { MarketView } from './components/MarketView';
import { FreeAgentsView } from './components/FreeAgentsView';
import { PlayerSearchView } from './components/PlayerSearchView';
import { OpponentsView } from './components/OpponentsView';
import { CalendarView } from './components/CalendarView';
import { LeagueStatsView } from './components/LeagueStatsView';
import { PlayoffsHubView } from './components/PlayoffsHubView';
import { EuroCupsView } from './components/EuroCupsView';
import { AwardsView } from './components/AwardsView';
import { FacilitiesView } from './components/FacilitiesView';
import { FinancesView } from './components/FinancesView';
import { MatchLiveView } from './components/MatchLiveView';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { CoachProfileModal } from './components/CoachProfileModal';
import { PreMatchBriefingModal } from './components/PreMatchBriefingModal';
import { DashboardTopBar } from './components/DashboardTopBar';
import { FastSimModal } from './components/FastSimModal';
import { SeasonRecapModal } from './components/SeasonRecapModal';
import { EndOfSeasonContractsModal } from './components/EndOfSeasonContractsModal';
import { OffseasonRosterModal } from './components/OffseasonRosterModal';
import { CoachFiredModal } from './components/CoachFiredModal';
import { FreeAgencyOutcomeModal } from './components/market/FreeAgencyOutcomeModal';
import { InteractionChatModal } from './components/InteractionChatModal';
import { isTauriRuntime } from './services/saveService';
import { useGameStore } from './store/gameStore';

export const App: React.FC = () => {
  const { screen, activeTab, career, toast, clearToast } = useGameStore();

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const clubPrimary = userTeam?.primaryColor ?? '#f97316';
  const clubSecondary = userTeam?.secondaryColor ?? '#fbbf24';

  useEffect(() => {
    document.documentElement.style.setProperty('--club-primary', clubPrimary);
    document.documentElement.style.setProperty('--club-secondary', clubSecondary);
  }, [clubPrimary, clubSecondary]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => clearToast(), 3800);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  const isDesktopApp = isTauriRuntime();

  return (
    <div
      className={`h-screen w-screen bg-[#050811] text-slate-100 flex flex-col overflow-hidden ${
        isDesktopApp ? 'border border-slate-800/80' : ''
      }`}
    >
      <TitleBar />

      {screen === 'menu' && <MainMenu />}

      {screen === 'dashboard' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <DashboardTopBar />
          <div className="flex-1 flex overflow-hidden">
            <Sidebar />
            <main
              key={activeTab}
              className="flex-1 tactical-grid-bg overflow-hidden animate-view-in"
            >
              {activeTab === 'office' && <OfficeView />}
              {activeTab === 'messages' && <MessagesView />}
              {activeTab === 'roster' && <RosterView />}
              {activeTab === 'rotations' && <RotationsView />}
              {activeTab === 'tactics' && <TacticsView />}
              {activeTab === 'training' && <TrainingView />}
              {activeTab === 'staff' && <StaffView />}
              {activeTab === 'market' && <MarketView />}
              {activeTab === 'free_agents' && <FreeAgentsView />}
              {activeTab === 'search' && <PlayerSearchView />}
              {activeTab === 'opponents' && <OpponentsView />}
              {activeTab === 'calendar' && <CalendarView defaultTab="monthly" />}
              {activeTab === 'standings' && <CalendarView defaultTab="standings" />}
              {activeTab === 'stats_center' && <LeagueStatsView />}
              {activeTab === 'playoffs_hub' && <PlayoffsHubView />}
              {activeTab === 'euro_cups' && <EuroCupsView />}
              {activeTab === 'awards' && <AwardsView />}
              {activeTab === 'facilities' && <FacilitiesView />}
              {activeTab === 'finances' && <FinancesView />}
            </main>
          </div>
        </div>
      )}

      {screen === 'match' && <MatchLiveView />}

      <PlayerProfileModal />
      <CoachProfileModal />
      <PreMatchBriefingModal />
      <InteractionChatModal />
      <FastSimModal />
      <SeasonRecapModal />
      <EndOfSeasonContractsModal />
      <OffseasonRosterModal />
      <CoachFiredModal />
      <FreeAgencyOutcomeModal />

      {toast && (
        <div
          onClick={clearToast}
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl fm-modal border-orange-500/45 text-xs sm:text-sm font-semibold text-slate-100 shadow-2xl flex items-center gap-3 cursor-pointer animate-toast-in"
        >
          <span
            className="w-1.5 self-stretch rounded-full shrink-0"
            style={{ backgroundColor: clubPrimary }}
          />
          <Sparkles className="w-4 h-4 text-orange-400 shrink-0" />
          <span className="leading-snug">{toast}</span>
        </div>
      )}
    </div>
  );
};

export default App;
