import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  Binoculars,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Coins,
  Dumbbell,
  GitBranch,
  Globe2,
  LayoutDashboard,
  ListOrdered,
  Mail,
  MessageSquare,
  Search,
  Shield,
  Sliders,
  Star,
  Trophy,
  type LucideIcon,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { DashboardTab, useGameStore } from '../store/gameStore';
import { exportCareerToFileDialog } from '../services/saveService';
import { LEAGUES } from '../data/teams';
import { LeagueId } from '../types';
import { SidebarObserverCard } from './sidebar/SidebarObserverCard';
import { SidebarClubCard } from './sidebar/SidebarClubCard';
import { SidebarSaveDock } from './sidebar/SidebarSaveDock';
import { ResignDialog } from './sidebar/ResignDialog';
import { SaveCareerDialog } from './sidebar/SaveCareerDialog';
import { TakeoverDialog } from './sidebar/TakeoverDialog';

interface SidebarItem {
  key: string;
  tab: DashboardTab;
  label: string;
  icon: LucideIcon;
}

const TOP_ITEMS: SidebarItem[] = [
  { key: 'partite', tab: 'office', label: 'Ufficio & Matchday', icon: LayoutDashboard },
  { key: 'messaggi', tab: 'messages', label: 'Centro Mail', icon: Mail },
  { key: 'watchlist', tab: 'free_agents', label: 'Lista Svincolati', icon: Star },
];

const CLUB_ITEMS: SidebarItem[] = [
  { key: 'giocatori', tab: 'roster', label: 'Roster & Giovanili', icon: Users },
  { key: 'rotazioni', tab: 'rotations', label: 'Rotazioni & Minuti', icon: ListOrdered },
  { key: 'tattiche', tab: 'tactics', label: 'Tattiche & Schemi', icon: Sliders },
  { key: 'allenamento', tab: 'training', label: 'Allenamento', icon: Dumbbell },
  { key: 'staff', tab: 'staff', label: 'Staff Tecnico', icon: UserCog },
  { key: 'reclutamento', tab: 'market', label: 'Mercato & Offerte', icon: Binoculars },
  { key: 'calendario', tab: 'calendar', label: 'Calendario', icon: CalendarDays },
  { key: 'classifiche', tab: 'standings', label: 'Classifiche', icon: Trophy },
  { key: 'centro_stat', tab: 'stats_center', label: 'Centro Statistiche', icon: BarChart3 },
  { key: 'playoff_bracket', tab: 'playoffs_hub', label: 'Tabellone Playoff', icon: GitBranch },
  { key: 'coppe_europee', tab: 'euro_cups', label: 'Coppe Europee', icon: Globe2 },
  { key: 'albo', tab: 'awards', label: "Albo d'Oro", icon: Award },
  { key: 'strutture', tab: 'facilities', label: 'Club', icon: Building2 },
  { key: 'finanze', tab: 'finances', label: 'Finanze & Budget', icon: Coins },
];

const OBSERVER_LEAGUE_ITEMS: SidebarItem[] = [
  { key: 'calendario', tab: 'calendar', label: 'Calendario', icon: CalendarDays },
  { key: 'classifiche', tab: 'standings', label: 'Classifiche', icon: Trophy },
  { key: 'centro_stat', tab: 'stats_center', label: 'Centro Statistiche', icon: BarChart3 },
  { key: 'playoff_bracket', tab: 'playoffs_hub', label: 'Tabellone Playoff', icon: GitBranch },
  { key: 'coppe_europee', tab: 'euro_cups', label: 'Coppe Europee', icon: Globe2 },
  { key: 'albo', tab: 'awards', label: "Albo d'Oro", icon: Award },
];

const WORLD_ITEMS: SidebarItem[] = [
  { key: 'avversarie', tab: 'opponents', label: 'Squadre & Roster', icon: Shield },
  { key: 'free_agent', tab: 'free_agents', label: 'Mercato Free Agent', icon: UserPlus },
  { key: 'ricerca', tab: 'search', label: 'Ricerca & Scouting', icon: Search },
];

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    career,
    activeChatModal,
    openChatModal,
    takeOverTeamFromObserver,
    resignToObserver,
    saveCurrentCareer,
    exitToMenu,
    setToast,
  } = useGameStore();

  const [selectedKey, setSelectedKey] = useState<string>('partite');
  const [worldOpen, setWorldOpen] = useState<boolean>(true);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [confirmResignOpen, setConfirmResignOpen] = useState(false);
  const [takeoverModalOpen, setTakeoverModalOpen] = useState(false);
  const [takeoverLeagueId, setTakeoverLeagueId] = useState<LeagueId>('ITA_LBA');

  const isObserver = Boolean(career?.observerMode);
  const isUnemployedCoach = Boolean(career?.observerMode && career?.unemployedCoach);
  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const unreadMessages = (career?.messages ?? []).filter((m) => !m.read).length;
  const incomingOffersCount = career?.incomingOffers?.length ?? 0;
  const leagueLabel =
    LEAGUES.find((l) => l.id === userTeam?.leagueId)?.name ?? 'Serie A LBA';

  const handleSelect = (item: SidebarItem) => {
    setSelectedKey(item.key);
    setActiveTab(item.tab);
  };

  const isItemActive = (item: SidebarItem): boolean => {
    if (selectedKey === item.key && activeTab === item.tab) return true;
    const allItems = [...TOP_ITEMS, ...CLUB_ITEMS, ...WORLD_ITEMS];
    const selectedObj = allItems.find((i) => i.key === selectedKey);
    if (selectedObj && selectedObj.tab === activeTab) return false;
    const firstMatch = allItems.find((i) => i.tab === activeTab);
    return firstMatch?.key === item.key;
  };

  const handleConfirmSave = async () => {
    setConfirmSaveOpen(false);
    await saveCurrentCareer();
  };

  const handleExport = async () => {
    if (!career) return;
    const ok = await exportCareerToFileDialog(career);
    if (ok) {
      setToast('Salvataggio esportato su file .json.');
    }
  };

  const renderNavItem = (item: SidebarItem) => {
    const Icon = item.icon;
    const active = isItemActive(item);
    return (
      <button
        key={item.key}
        onClick={() => handleSelect(item)}
        className={`group relative w-full h-[34px] flex items-center gap-2.5 px-3 rounded-lg text-xs transition-colors cursor-pointer ${
          active
            ? 'bg-[#1d222e] text-[#eef0f5] font-medium border border-[rgba(238,240,245,0.1)]'
            : 'text-[#a3a9b8] hover:text-[#eef0f5] hover:bg-white/[0.04] font-normal border border-transparent'
        }`}
      >
        {active && (
          <span
            className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r"
            style={{ backgroundColor: userTeam?.primaryColor ?? '#f97316' }}
          />
        )}
        <Icon
          strokeWidth={1.5}
          className={`w-4 h-4 shrink-0 transition-colors ${
            active ? 'text-[#eef0f5]' : 'text-[#7a8296] group-hover:text-[#a3a9b8]'
          }`}
        />
        <span className="truncate flex-1 text-left">{item.label}</span>
        {item.key === 'messaggi' && unreadMessages > 0 && (
          <span className="text-[11px] font-mono text-orange-400 tabular-nums">
            {unreadMessages}
          </span>
        )}
        {item.key === 'reclutamento' && incomingOffersCount > 0 && (
          <span className="text-[11px] font-mono text-amber-400 tabular-nums">
            {incomingOffersCount}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="w-64 bg-[#0f1218] border-r border-[rgba(238,240,245,0.08)] flex flex-col justify-between shrink-0 select-none">
      <div className="overflow-y-auto flex-1 p-4">
        {/* Club Identity Card or Observer Card */}
        {isObserver ? (
          <SidebarObserverCard
            isUnemployedCoach={isUnemployedCoach}
            career={career}
            setActiveTab={setActiveTab}
            setTakeoverModalOpen={setTakeoverModalOpen}
          />
        ) : (
          userTeam && (
            <SidebarClubCard
              userTeam={userTeam}
              leagueLabel={leagueLabel}
              setConfirmResignOpen={setConfirmResignOpen}
            />
          )
        )}

        {isObserver ? (
          <div className="mt-6">
            <div className="px-3 pb-2 text-[11px] font-medium text-[#7a8296]">
              Campionati &amp; Competizioni
            </div>
            <div className="space-y-0.5">{OBSERVER_LEAGUE_ITEMS.map(renderNavItem)}</div>
          </div>
        ) : (
          <>
            {/* Scrivania Coach */}
            <div className="mt-6">
              <div className="px-3 pb-2 text-[11px] font-medium text-[#7a8296]">
                Scrivania Coach
              </div>
              <div className="space-y-0.5">
                {TOP_ITEMS.slice(0, 2).map(renderNavItem)}
                <button
                  type="button"
                  onClick={() => openChatModal({ channel: 'player' })}
                  className={`group relative w-full h-[34px] flex items-center gap-2.5 px-3 rounded-lg text-xs transition-colors cursor-pointer ${
                    activeChatModal !== null
                      ? 'bg-[#1d222e] text-[#eef0f5] font-medium border border-[rgba(238,240,245,0.1)]'
                      : 'text-[#a3a9b8] hover:text-[#eef0f5] hover:bg-white/[0.04] font-normal border border-transparent'
                  }`}
                >
                  <MessageSquare
                    strokeWidth={1.5}
                    className={`w-4 h-4 shrink-0 ${
                      activeChatModal !== null ? 'text-[#eef0f5]' : 'text-[#7a8296] group-hover:text-[#a3a9b8]'
                    }`}
                  />
                  <span className="truncate flex-1 text-left">Chat &amp; Colloqui</span>
                </button>
                {TOP_ITEMS.slice(2).map(renderNavItem)}
              </div>
            </div>

            {/* Gestione Squadra */}
            <div className="mt-6 pt-4 border-t border-[rgba(238,240,245,0.06)]">
              <div className="px-3 pb-2 text-[11px] font-medium text-[#7a8296]">
                Gestione Squadra
              </div>
              <div className="space-y-0.5">{CLUB_ITEMS.map(renderNavItem)}</div>
            </div>
          </>
        )}

        {/* Mondo & Scouting */}
        <div className="mt-6 pt-4 border-t border-[rgba(238,240,245,0.06)]">
          <button
            onClick={() => setWorldOpen((v) => !v)}
            className="w-full flex items-center justify-between px-3 pb-2 text-[11px] font-medium text-[#7a8296] hover:text-[#a3a9b8] transition-colors cursor-pointer"
          >
            <span>Mondo &amp; Scouting</span>
            {worldOpen ? (
              <ChevronDown strokeWidth={1.5} className="w-3.5 h-3.5 text-[#7a8296]" />
            ) : (
              <ChevronRight strokeWidth={1.5} className="w-3.5 h-3.5 text-[#7a8296]" />
            )}
          </button>
          {worldOpen && <div className="mt-1 space-y-1">{WORLD_ITEMS.map(renderNavItem)}</div>}
        </div>
      </div>

      {/* Bottom Save / Export / Exit Dock */}
      <SidebarSaveDock
        setConfirmSaveOpen={setConfirmSaveOpen}
        handleExport={handleExport}
        exitToMenu={exitToMenu}
      />

      {/* Modale conferma dimissioni */}
      {confirmResignOpen && userTeam && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmResignOpen(false)}
        >
          <ResignDialog
            setConfirmResignOpen={setConfirmResignOpen}
            userTeam={userTeam}
            resignToObserver={resignToObserver}
          />
        </div>
      )}

      {/* Modale conferma salvataggio */}
      {confirmSaveOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <SaveCareerDialog
            setConfirmSaveOpen={setConfirmSaveOpen}
            isObserver={isObserver}
            userTeam={userTeam}
            handleConfirmSave={handleConfirmSave}
          />
        </div>
      )}

      {takeoverModalOpen && career && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTakeoverModalOpen(false)}
        >
          <TakeoverDialog
            setTakeoverModalOpen={setTakeoverModalOpen}
            takeoverLeagueId={takeoverLeagueId}
            setTakeoverLeagueId={setTakeoverLeagueId}
            career={career}
            takeOverTeamFromObserver={takeOverTeamFromObserver}
          />
        </div>
      )}
    </aside>
  );
};
