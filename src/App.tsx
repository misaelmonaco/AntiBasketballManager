import React, { lazy, Suspense, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { TitleBar } from './components/TitleBar';
import { MainMenu } from './components/MainMenu';
import { Sidebar } from './components/Sidebar';
import { OfficeView } from './components/OfficeView';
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
import { ErrorRecovery } from './components/ErrorRecovery';
import { LeaveGameDialog } from './components/LeaveGameDialog';
import { startAutosave } from './store/autosave';
import { guardWindowClose } from './store/leaveGame';
import { isTauriRuntime } from './services/saveService';
import { useGameStore } from './store/gameStore';

const MessagesView = lazy(() => import('./components/MessagesView').then((m) => ({ default: m.MessagesView })));
const RosterView = lazy(() => import('./components/RosterView').then((m) => ({ default: m.RosterView })));
const RotationsView = lazy(() => import('./components/RotationsView').then((m) => ({ default: m.RotationsView })));
const TacticsView = lazy(() => import('./components/TacticsView').then((m) => ({ default: m.TacticsView })));
const StaffView = lazy(() => import('./components/StaffView').then((m) => ({ default: m.StaffView })));
const TrainingView = lazy(() => import('./components/TrainingView').then((m) => ({ default: m.TrainingView })));
const MarketView = lazy(() => import('./components/MarketView').then((m) => ({ default: m.MarketView })));
const FreeAgentsView = lazy(() => import('./components/FreeAgentsView').then((m) => ({ default: m.FreeAgentsView })));
const TransfersView = lazy(() => import('./components/TransfersView').then((m) => ({ default: m.TransfersView })));
const PlayerSearchView = lazy(() => import('./components/PlayerSearchView').then((m) => ({ default: m.PlayerSearchView })));
const OpponentsView = lazy(() => import('./components/OpponentsView').then((m) => ({ default: m.OpponentsView })));
const CalendarView = lazy(() => import('./components/CalendarView').then((m) => ({ default: m.CalendarView })));
const LeagueStatsView = lazy(() => import('./components/LeagueStatsView').then((m) => ({ default: m.LeagueStatsView })));
const PlayoffsHubView = lazy(() => import('./components/PlayoffsHubView').then((m) => ({ default: m.PlayoffsHubView })));
const EuroCupsView = lazy(() => import('./components/EuroCupsView').then((m) => ({ default: m.EuroCupsView })));
const AwardsView = lazy(() => import('./components/AwardsView').then((m) => ({ default: m.AwardsView })));
const FacilitiesView = lazy(() => import('./components/FacilitiesView').then((m) => ({ default: m.FacilitiesView })));
const FinancesView = lazy(() => import('./components/FinancesView').then((m) => ({ default: m.FinancesView })));
const MatchLiveView = lazy(() => import('./components/MatchLiveView').then((m) => ({ default: m.MatchLiveView })));

const RouteFallback: React.FC = () => (
  <div className="flex-1 flex items-center justify-center p-8 text-xs font-semibold text-slate-400">
    Caricamento sezione...
  </div>
);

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

  useEffect(() => startAutosave(), []);
  useEffect(() => guardWindowClose(), []);

  const isDesktopApp = isTauriRuntime();

  return (
    <div
      className={`h-screen w-screen bg-[#050811] text-slate-100 flex flex-col overflow-hidden ${
        isDesktopApp ? 'border border-slate-800/80' : ''
      }`}
    >
      {screen !== 'dashboard' && <TitleBar />}

      {screen === 'menu' && <MainMenu />}

      {screen === 'dashboard' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <DashboardTopBar />
          <div className="flex-1 flex overflow-hidden">
            <Sidebar />
            <main
              key={activeTab}
              className="flex-1 tactical-grid-bg overflow-hidden animate-view-in flex flex-col"
            >
              <ErrorRecovery scope="view">
                <Suspense fallback={<RouteFallback />}>
                  {activeTab === 'office' && <OfficeView />}
                  {activeTab === 'messages' && <MessagesView />}
                  {activeTab === 'roster' && <RosterView />}
                  {activeTab === 'rotations' && <RotationsView />}
                  {activeTab === 'tactics' && <TacticsView />}
                  {activeTab === 'training' && <TrainingView />}
                  {activeTab === 'staff' && <StaffView />}
                  {activeTab === 'market' && <MarketView />}
                  {activeTab === 'free_agents' && <FreeAgentsView />}
                  {activeTab === 'transfers' && <TransfersView />}
                  {activeTab === 'search' && <PlayerSearchView />}
                  {activeTab === 'opponents' && <OpponentsView />}
                  {activeTab === 'calendar' && <CalendarView section="calendar" />}
                  {activeTab === 'standings' && <CalendarView section="standings" />}
                  {activeTab === 'stats_center' && <LeagueStatsView />}
                  {activeTab === 'playoffs_hub' && <PlayoffsHubView />}
                  {activeTab === 'euro_cups' && <EuroCupsView />}
                  {activeTab === 'awards' && <AwardsView />}
                  {activeTab === 'facilities' && <FacilitiesView />}
                  {activeTab === 'finances' && <FinancesView />}
                </Suspense>
              </ErrorRecovery>
            </main>
          </div>
        </div>
      )}

      {screen === 'match' && (
        <ErrorRecovery scope="view">
          <Suspense fallback={<RouteFallback />}>
            <MatchLiveView />
          </Suspense>
        </ErrorRecovery>
      )}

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
      <LeaveGameDialog />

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
