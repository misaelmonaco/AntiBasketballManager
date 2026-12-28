import React, { useState } from 'react';
import {
  LayoutDashboard,
  Mail,
  MessageSquare,
  Star,
  Users,
  ListOrdered,
  Dumbbell,
  CalendarDays,
  Trophy,
  BarChart3,
  GitBranch,
  Award,
  Building2,
  Coins,
  Sliders,
  UserCog,
  Binoculars,
  UserPlus,
  Search,
  Shield,
  ChevronDown,
  ChevronRight,
  Save,
  LogOut,
  Download,
  X,
  Eye,
  Briefcase,
  Globe2,
  type LucideIcon,
} from 'lucide-react';
import { DashboardTab, useGameStore } from '../store/gameStore';
import { exportCareerToFileDialog, isTauriRuntime } from '../services/saveService';
import { ClubBadge } from './ClubBadge';
import { LeaguePillSelector } from './LeaguePillSelector';
import { LEAGUES } from '../data/teams';
import { LeagueId } from '../types';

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
          <div className="relative overflow-hidden rounded-xl p-3 bg-[#151922] border border-purple-500/30 space-y-2.5">
            <div className="pointer-events-none absolute inset-y-0 left-0 w-0.5 bg-purple-400" />
            <div className="flex items-center gap-2.5 pl-1">
              <div className="w-8 h-8 rounded-lg bg-purple-500/15 border border-purple-500/35 flex items-center justify-center text-purple-300 shrink-0">
                <Eye className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-xs font-semibold text-[#eef0f5] truncate">
                  {isUnemployedCoach ? 'Coach Svincolato' : 'Modalità Simulazione'}
                </div>
                <div className="text-[11px] text-[#7a8296] truncate mt-0.5">
                  {isUnemployedCoach
                    ? `Rep. ${career?.managerProfile?.reputation ?? 58} • Lv. ${career?.managerProfile?.level ?? 1}`
                    : `${LEAGUES.length} Leghe • ${career?.teams.length ?? 0} Club`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isUnemployedCoach) {
                  setActiveTab('opponents');
                } else {
                  setTakeoverModalOpen(true);
                }
              }}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-orange-300 text-[11px] font-bold transition-colors cursor-pointer"
            >
              <Briefcase className="w-3.5 h-3.5" />
              {isUnemployedCoach ? 'Cerca Panchina' : 'Prendi una panchina'}
            </button>
          </div>
        ) : (
          userTeam && (
            <div className="relative overflow-hidden rounded-xl p-3 bg-[#151922] border border-[rgba(238,240,245,0.08)] space-y-2.5">
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-0.5"
                style={{ backgroundColor: userTeam.primaryColor }}
              />
              <div className="flex items-center gap-3 pl-1">
                <ClubBadge
                  shortName={userTeam.shortName}
                  primaryColor={userTeam.primaryColor}
                  secondaryColor={userTeam.secondaryColor}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-xs font-semibold text-[#eef0f5] truncate">
                    {userTeam.name}
                  </div>
                  <div className="text-[11px] text-[#7a8296] truncate mt-0.5">
                    {leagueLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmResignOpen(true)}
                className="w-full flex items-center justify-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/70 hover:bg-rose-950/50 border border-white/[0.06] hover:border-rose-500/30 text-[10.5px] font-semibold text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                title="Dimettiti e passa in Modalità Osservatore per candidarti ad altre panchine"
              >
                <Eye className="w-3 h-3" />
                Dimettiti (Osservatore)
              </button>
            </div>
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
      <div className="p-2.5 border-t border-white/[0.08] bg-[#050811]/95 space-y-1.5 relative z-10">
        <button
          onClick={() => setConfirmSaveOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 text-xs font-bold transition-all cursor-pointer"
        >
          <Save className="w-3.5 h-3.5 text-emerald-400" />
          Salva Carriera
        </button>

        <div className="flex items-center gap-1.5">
          {isTauriRuntime() && (
            <button
              onClick={handleExport}
              title="Esporta salvataggio su file .JSON"
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/[0.08] text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              <span>.JSON</span>
            </button>
          )}

          <button
            onClick={exitToMenu}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/60 hover:bg-red-950/60 border border-white/[0.06] hover:border-red-500/30 text-slate-400 hover:text-red-300 text-[11px] font-semibold transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Menu Principale</span>
          </button>
        </div>
      </div>

      {/* Modale conferma dimissioni */}
      {confirmResignOpen && userTeam && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmResignOpen(false)}
        >
          <div
            className="fm-modal rounded-2xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                Conferma Dimissioni
              </h3>
              <button
                type="button"
                onClick={() => setConfirmResignOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Vuoi rassegnare le dimissioni dalla panchina di{' '}
              <span className="font-bold text-orange-400">{userTeam.name}</span>?
            </p>
            <ul className="text-[11px] text-slate-400 space-y-1.5 list-disc pl-4">
              <li>Il club tornerà subito sotto controllo della CPU mantenendo roster e classifica.</li>
              <li>Conserverai livello, reputazione, abilità e storico carriera del tuo coach.</li>
              <li>
                Passerai in <strong className="text-slate-200">Modalità Osservatore</strong> e potrai
                candidarti ad altre panchine dalla sezione <strong className="text-slate-200">Squadre &amp; Roster</strong>.
              </li>
            </ul>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResignOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmResignOpen(false);
                  resignToObserver();
                }}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black shadow-lg shadow-rose-500/20 cursor-pointer"
              >
                Dimettiti Ora
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale conferma salvataggio */}
      {confirmSaveOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="fm-modal rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Conferma Salvataggio</h3>
              <button
                onClick={() => setConfirmSaveOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Vuoi salvare i progressi attuali della carriera nello slot di{' '}
              <span className="font-bold text-orange-400">
                {isObserver ? 'Modalità Simulazione' : userTeam?.name}
              </span>
              ?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmSaveOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Annulla
              </button>
              <button
                onClick={handleConfirmSave}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                Salva Ora
              </button>
            </div>
          </div>
        </div>
      )}

      {takeoverModalOpen && career && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTakeoverModalOpen(false)}
        >
          <div
            className="fm-modal rounded-2xl max-w-2xl w-full max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Prendi una panchina
                </h3>
                <p className="text-xs text-slate-400">
                  Scegli un club per passare dalla Modalità Simulazione alla guida diretta.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTakeoverModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 py-3 border-b border-white/10">
              <LeaguePillSelector
                activeLeague={takeoverLeagueId}
                onSelectLeague={setTakeoverLeagueId}
                compact
              />
            </div>
            <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {career.teams
                .filter((t) => (t.leagueId ?? 'ITA_LBA') === takeoverLeagueId)
                .map((team) => (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => {
                      setTakeoverModalOpen(false);
                      takeOverTeamFromObserver(team.id);
                    }}
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/90 hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/50 text-left transition-colors cursor-pointer"
                  >
                    <ClubBadge
                      shortName={team.shortName}
                      primaryColor={team.primaryColor}
                      secondaryColor={team.secondaryColor}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{team.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {team.city} • Prestigio {team.prestige}
                      </div>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
