import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { leaveGame } from '../store/leaveGame';
import { exportCareerToFileDialog } from '../services/saveService';
import { LEAGUES } from '../data/teams';
import { LeagueId } from '../types';
import { getNavGroups, getNavSection, NavSection } from './navigation/sections';
import { SidebarObserverCard } from './sidebar/SidebarObserverCard';
import { SidebarClubCard } from './sidebar/SidebarClubCard';
import { SidebarSaveDock } from './sidebar/SidebarSaveDock';
import { SaveCareerDialog } from './sidebar/SaveCareerDialog';
import { TakeoverDialog } from './sidebar/TakeoverDialog';

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    career,
    takeOverTeamFromObserver,
    saveCurrentCareer,
    setToast,
  } = useGameStore();

  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [takeoverModalOpen, setTakeoverModalOpen] = useState(false);
  const [takeoverLeagueId, setTakeoverLeagueId] = useState<LeagueId>('ITA_LBA');

  const isObserver = Boolean(career?.observerMode);
  const isUnemployedCoach = Boolean(career?.observerMode && career?.unemployedCoach);
  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const unreadMessages = (career?.messages ?? []).filter((m) => !m.read).length;
  const incomingOffersCount = career?.incomingOffers?.length ?? 0;
  const leagueLabel =
    LEAGUES.find((l) => l.id === userTeam?.leagueId)?.name ?? 'Serie A LBA';

  const activeSection = getNavSection(activeTab, isObserver);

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

  const renderNavItem = (item: NavSection) => {
    const Icon = item.icon;
    const active = activeSection?.key === item.key;
    return (
      <button
        key={item.key}
        onClick={() => setActiveTab(item.tabs[0].tab)}
        aria-current={active ? 'page' : undefined}
        className={`group relative w-full h-[30px] flex items-center gap-2.5 px-3 rounded-lg text-xs transition-colors cursor-pointer ${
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
        {item.key === 'messages' && unreadMessages > 0 && (
          <span className="text-[11px] font-mono text-orange-400 tabular-nums">
            {unreadMessages}
          </span>
        )}
        {item.key === 'market' && incomingOffersCount > 0 && (
          <span className="text-[11px] font-mono text-amber-400 tabular-nums">
            {incomingOffersCount}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="w-64 bg-[#0f1218] border-r border-[rgba(238,240,245,0.08)] flex flex-col justify-between shrink-0 select-none">
      <div className="overflow-y-auto flex-1 p-3">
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
            <SidebarClubCard userTeam={userTeam} leagueLabel={leagueLabel} />
          )
        )}

        {getNavGroups(isObserver).map((group, idx) => (
          <div
            key={group.label}
            className={idx === 0 ? 'mt-3' : 'mt-2 pt-2 border-t border-[rgba(238,240,245,0.06)]'}
          >
            <div className="px-3 pb-1 text-[11px] font-medium text-[#7a8296]">
              {group.label}
            </div>
            <div className="space-y-px">{group.sections.map(renderNavItem)}</div>
          </div>
        ))}
      </div>

      {/* Bottom Save / Export / Exit Dock */}
      <SidebarSaveDock
        setConfirmSaveOpen={setConfirmSaveOpen}
        handleExport={handleExport}
        exitToMenu={() => void leaveGame('menu')}
      />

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
