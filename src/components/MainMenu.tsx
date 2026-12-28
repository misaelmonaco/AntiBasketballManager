import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  Play,
  FolderOpen,
  ChevronRight,
  Trophy,
  Database,
  UserCog,
  Sparkles,
  PlusCircle,
  Eye,
  Settings,
  Swords,
} from 'lucide-react';
import {
  importCareerFromFileDialog,
  isTauriRuntime,
  loadCareerFromSlot,
} from '../services/saveService';
import {
  McpBridgeSnapshot,
  subscribeMcpBridgeStatus,
} from '../services/mcpBridgeClient';
import { useGameStore } from '../store/gameStore';
import { CareerSave } from '../types';
import { DEFAULT_AVATAR, getCoachPreset } from '../engine/managerEngine';
import { computeStandings } from '../engine/seasonEngine';
import { LEAGUES } from '../data/teams';
import { ClubBadge } from './ClubBadge';
import { ManagerAppearanceModal } from './ManagerAppearanceModal';
import { MainMenuLoadCareerView } from './menu/MainMenuLoadCareerView';
import { MainMenuSettingsModal } from './menu/MainMenuSettingsModal';

const CareerWizard = lazy(() =>
  import('./CareerWizard').then((m) => ({ default: m.CareerWizard }))
);
const DatabaseEditor = lazy(() =>
  import('./DatabaseEditor').then((m) => ({ default: m.DatabaseEditor }))
);
const RoadToGloryWizard = lazy(() =>
  import('./RoadToGloryWizard').then((m) => ({ default: m.RoadToGloryWizard }))
);
const QuickMatchView = lazy(() =>
  import('./quickmatch/QuickMatchView').then((m) => ({ default: m.QuickMatchView }))
);

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffMins = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMins < 2) return 'ADESSO';
  if (diffMins < 60) return `${diffMins} MIN FA`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return diffHours === 1 ? '1 ORA FA' : `${diffHours} ORE FA`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'IERI';
  if (diffDays < 7) return `${diffDays} GIORNI FA`;
  const diffWeeks = Math.floor(diffDays / 7);
  return diffWeeks === 1 ? '1 SETTIMANA FA' : `${diffWeeks} SETTIMANE FA`;
}

export const MainMenu: React.FC = () => {
  const {
    saveSlots,
    refreshSaveSlots,
    startNewCareer,
    startObserverCareer,
    loadCareer,
    loadCareerObject,
    deleteSlot,
    setToast,
  } = useGameStore();

  const [mode, setMode] = useState<'home' | 'new' | 'rtg' | 'quick_match' | 'load' | 'editor'>('home');
  const [latestCareer, setLatestCareer] = useState<CareerSave | null>(null);
  const [appearanceModalOpen, setAppearanceModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [mcpSnap, setMcpSnap] = useState<McpBridgeSnapshot | null>(null);

  useEffect(() => {
    refreshSaveSlots();
  }, [refreshSaveSlots]);

  useEffect(() => subscribeMcpBridgeStatus(setMcpSnap), []);

  const latestSlot = saveSlots[0] ?? null;

  useEffect(() => {
    let active = true;
    if (!latestSlot) {
      setLatestCareer(null);
      return;
    }
    loadCareerFromSlot(latestSlot.slotId)
      .then((loaded) => {
        if (active) setLatestCareer(loaded);
      })
      .catch(() => {
        if (active) setLatestCareer(null);
      });
    return () => {
      active = false;
    };
  }, [latestSlot?.slotId, latestSlot?.savedAt]);

  const handleExit = async () => {
    if (isTauriRuntime()) {
      await getCurrentWindow().close();
    } else {
      setToast('In versione browser puoi chiudere direttamente la scheda.');
    }
  };

  const handleImportJson = async () => {
    try {
      const imported = await importCareerFromFileDialog();
      if (imported) {
        loadCareerObject(imported);
      }
    } catch {
      setToast('File di salvataggio non valido.');
    }
  };

  const recentContext = useMemo(() => {
    if (!latestCareer || !latestSlot) {
      return {
        teamName: 'Basket Manager Italia',
        shortName: 'BMI',
        primaryColor: '#ea580c',
        secondaryColor: '#fbbf24',
        managerName: 'Coach Italia',
        avatar: DEFAULT_AVATAR,
        rankLabel: null as string | null,
        leagueName: '5 Leghe Italiane',
      };
    }

    const userTeam = latestCareer.teams.find((t) => t.id === latestCareer.userTeamId);
    const primaryColor = userTeam?.primaryColor ?? '#ea580c';
    const secondaryColor = userTeam?.secondaryColor ?? '#fbbf24';
    const shortName = userTeam?.shortName ?? 'BMI';
    const teamName = userTeam?.name ?? latestSlot.teamName;
    const leagueId = userTeam?.leagueId ?? 'ITA_LBA';
    const leagueName = LEAGUES.find((l) => l.id === leagueId)?.name ?? 'Serie A LBA';

    let rankLabel: string | null = null;
    if (userTeam) {
      const leagueTeams = latestCareer.teams.filter((t) => t.leagueId === leagueId);
      const standings = computeStandings(leagueTeams, latestCareer.schedule);
      const idx = standings.findIndex((r) => r.teamId === userTeam.id);
      if (idx !== -1) rankLabel = `${idx + 1}°`;
    }

    return {
      teamName,
      shortName,
      primaryColor,
      secondaryColor,
      managerName: latestCareer.managerName,
      avatar: latestCareer.managerProfile?.avatar ?? DEFAULT_AVATAR,
      rankLabel,
      leagueName,
    };
  }, [latestCareer, latestSlot]);

  if (mode === 'home') {
    return (
      <div className="flex-1 relative overflow-hidden bg-[#050811] flex">
        {/* Custom Locker Room Background Image */}
        <img
          src="/images/main-menu-bg.jpg"
          alt="Spogliatoio Basket Manager Italia"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-left scale-[1.01]"
        />
        {/* Ambient Club Rim Light */}
        <div
          className="pointer-events-none absolute inset-0 opacity-30 mix-blend-screen"
          style={{
            background: `radial-gradient(circle at 26% 35%, ${recentContext.primaryColor}66 0%, transparent 55%)`,
          }}
        />
        {/* Selected Coach Full-Body Cutout aligned on locker room floor */}
        <img
          src={getCoachPreset(recentContext.avatar.coachPresetId).imagePath}
          alt={recentContext.managerName}
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-left drop-shadow-[0_18px_28px_rgba(0,0,0,0.75)] transition-all duration-300"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050811]/85 via-[#050811]/15 to-[#050811]/40" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#050811]/80" />

        {/* Left Broadcast HUD Overlay */}
        <div className="relative z-10 p-7 hidden md:flex flex-col justify-between pointer-events-none">
          <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#070b15]/80 border border-white/15 backdrop-blur-xl shadow-2xl w-fit">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-md shadow-orange-500/30">
              <Trophy className="w-4 h-4 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm font-extrabold tracking-wider uppercase text-white">
                  ANTIBM
                </span>
                <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/35">
                  27
                </span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Italian Pro Basketball Sim
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                'Serie A LBA',
                'Serie A2 & B',
                'Liga Endesa ACB',
                'BSL Turchia',
                'Betclic Élite',
                'GBL Grecia',
              ].map((lg) => (
                <span
                  key={lg}
                  className="px-2.5 py-1 rounded-lg bg-[#070b15]/80 border border-white/10 backdrop-blur-md text-[10px] font-bold uppercase tracking-wider text-slate-200"
                >
                  {lg}
                </span>
              ))}
            </div>
            <div className="text-[11px] text-slate-400/90 font-mono">
              331 Club Reali • 20 Leghe/Gironi • Regolamenti Nazionali &amp; Lavagna 2D Live
            </div>
          </div>
        </div>

        {/* Right Diagonal FM26 Broadcast Panel */}
        <div className="ml-auto relative z-20 w-full sm:w-[490px] lg:w-[565px] h-full flex flex-col justify-center">
          {/* Translucent Diagonal Club-Colored Backdrop */}
          <div
            className="hidden sm:block absolute inset-0 shadow-[-30px_0_60px_rgba(0,0,0,0.85)] backdrop-blur-xl"
            style={{
              clipPath: 'polygon(16% 0, 100% 0, 100% 100%, 0% 100%)',
              // Velo scuro sul colore del club: il testo chiaro resta leggibile anche con maglie bianche
              background: `linear-gradient(rgba(8, 11, 17, 0.58), rgba(8, 11, 17, 0.58)), linear-gradient(155deg, ${recentContext.primaryColor}cc 0%, rgba(14, 18, 26, 0.96) 48%, rgba(8, 11, 17, 0.99) 100%)`,
            }}
          />
          {/* Crisp Diagonal Specular Sash */}
          <div
            className="hidden sm:block absolute inset-y-0 left-0 w-full pointer-events-none opacity-55"
            style={{
              clipPath: 'polygon(16% 0, 16.9% 0, 0.9% 100%, 0% 100%)',
              background: `linear-gradient(180deg, #ffffff, ${recentContext.secondaryColor}, transparent)`,
            }}
          />
          {/* Mobile solid fallback */}
          <div
            className="sm:hidden absolute inset-0 backdrop-blur-xl"
            style={{
              background: `linear-gradient(rgba(8, 11, 17, 0.58), rgba(8, 11, 17, 0.58)), linear-gradient(165deg, ${recentContext.primaryColor}cc 0%, rgba(8, 11, 17, 0.97) 55%)`,
            }}
          />

          {/* Sidebar Inner Content */}
          <div className="relative z-10 px-7 sm:pl-24 sm:pr-10 py-5 flex flex-col justify-between h-full max-h-[820px] overflow-y-auto">
            {/* Top Masthead */}
            <div className="text-right max-w-full">
              <div className="inline-block max-w-full text-right">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-extrabold uppercase tracking-[0.2em] text-orange-200 mb-1.5">
                  <Sparkles className="w-3 h-3 text-orange-400" />
                  Edizione Italiana
                </div>
                <h1 className="font-broadcast text-[1.85rem] sm:text-[2.1rem] lg:text-[2.55rem] font-black tracking-tight uppercase leading-[0.88] select-none">
                  <span className="block whitespace-nowrap">
                    <span className="text-orange-400">ANTI</span>
                    <span className="text-white">
                      BASKETBALL
                    </span>
                  </span>
                  <span className="inline-flex items-center justify-end gap-2 mt-0.5 whitespace-nowrap">
                    <span className="text-white">
                      MANAGER
                    </span>
                    <svg
                      viewBox="0 0 32 32"
                      className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 text-orange-500 shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="16" cy="16" r="12" />
                      <path d="M7.5 7.5c5 4 5 13 0 17" />
                      <path d="M24.5 7.5c-5 4-5 13 0 17" />
                      <path d="M4 16h24" />
                      <path d="M5 27L27 5" strokeWidth="2.7" />
                    </svg>
                  </span>
                </h1>
              </div>
            </div>

            {/* Middle: Floating Quick-Load Card + Main Menu Stack */}
            <div className="space-y-3 my-auto py-2">
              {/* Most Recent Career Quick-Load Card */}
              {latestSlot ? (
                <button
                  onClick={() => loadCareer(latestSlot.slotId)}
                  className="group w-full text-left p-3.5 rounded-2xl bg-[#070b15]/90 hover:bg-[#0c1324]/95 border border-white/15 hover:border-orange-400/70 backdrop-blur-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex items-center gap-3.5"
                >
                  <ClubBadge
                    shortName={recentContext.shortName}
                    primaryColor={recentContext.primaryColor}
                    secondaryColor={recentContext.secondaryColor}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-orange-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Continua • {formatRelativeTime(latestSlot.savedAt)}</span>
                    </div>
                    <div className="font-display text-base font-bold text-white truncate mt-0.5 group-hover:text-orange-200 transition-colors">
                      {latestSlot.teamName}
                    </div>
                    <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="text-slate-400">{latestSlot.managerName}</span>
                      <span className="text-slate-600">•</span>
                      {recentContext.rankLabel && (
                        <span className="px-1.5 py-0.2 rounded bg-orange-500/20 text-orange-300 font-mono font-bold text-[10px]">
                          {recentContext.rankLabel}
                        </span>
                      )}
                      <span>{recentContext.leagueName}</span>
                      <span className="text-slate-600">•</span>
                      <span className="font-mono text-[10.5px] text-slate-300">
                        {latestSlot.phase === 'offseason'
                          ? 'Offseason'
                          : latestSlot.phase === 'regular'
                          ? `G.${latestSlot.currentRound}`
                          : latestSlot.phase === 'playoffs'
                          ? 'Playoff'
                          : 'Fine Stag.'}
                      </span>
                    </div>
                  </div>
                  <div className="w-9 h-9 rounded-xl fm-btn-primary flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                    <Play className="w-4 h-4 fill-current" />
                  </div>
                </button>
              ) : (
                <div className="w-full p-3.5 rounded-2xl bg-[#070b15]/80 border border-white/12 backdrop-blur-md text-xs text-slate-300 flex items-center justify-between gap-3">
                  <span>Nessuna carriera recente in memoria. Scegli la tua panchina e inizia!</span>
                  <Sparkles className="w-4 h-4 text-orange-400 shrink-0" />
                </div>
              )}

              {/* Primary Menu Cards */}
              <div className="space-y-2 pt-0.5">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400 px-1">
                  Modalità di Gioco
                </div>

                {/* Blocco 1: Nuova Carriera & Crea Club affiancati */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setMode('new')}
                    className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/50 transition-all duration-150 cursor-pointer flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 group-hover:bg-orange-500 group-hover:text-slate-950 transition-colors shrink-0">
                      <PlusCircle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-orange-200 transition-colors leading-tight">
                        Nuova Carriera
                      </div>
                      <div className="text-[11px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
                        331 club • 20 gironi
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => setMode('rtg')}
                    className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/50 transition-all duration-150 cursor-pointer flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:bg-amber-400 group-hover:text-slate-950 transition-colors shrink-0">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-amber-200 transition-colors leading-tight">
                        Crea Club
                      </div>
                      <div className="text-[11px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
                        Road to Glory • B2
                      </div>
                    </div>
                  </button>
                </div>

                {/* Blocco 2: Partita Rapida & Modalità Simulazione affiancati */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setMode('quick_match')}
                    className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/50 transition-all duration-150 cursor-pointer flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 group-hover:bg-rose-500 group-hover:text-slate-950 transition-colors shrink-0">
                      <Swords className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-rose-200 transition-colors leading-tight">
                        Partita Rapida
                      </div>
                      <div className="text-[11px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
                        Esibizione singola
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => startObserverCareer()}
                    className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-purple-500/15 border border-white/10 hover:border-purple-400/50 transition-all duration-150 cursor-pointer flex items-center gap-2.5"
                  >
                    <div className="w-8 h-8 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-300 group-hover:bg-purple-400 group-hover:text-slate-950 transition-colors shrink-0">
                      <Eye className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold tracking-tight text-white group-hover:text-purple-200 transition-colors leading-tight">
                        Simulazione
                      </div>
                      <div className="text-[11px] text-slate-400 group-hover:text-slate-300 truncate mt-0.5">
                        Modalità osservatore
                      </div>
                    </div>
                  </button>
                </div>

                {/* Blocco 3: Carica Partita */}
                <button
                  onClick={() => setMode('load')}
                  className="group w-full text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-sky-500/12 border border-white/10 hover:border-sky-400/45 transition-all duration-150 cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 group-hover:bg-sky-400 group-hover:text-slate-950 transition-colors shrink-0">
                      <FolderOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-display text-base font-bold tracking-tight text-white group-hover:text-sky-200 transition-colors leading-tight">
                        Carica Partita
                      </div>
                      <div className="text-[11.5px] text-slate-400 group-hover:text-slate-300 mt-0.5">
                        {saveSlots.length > 0
                          ? `${saveSlots.length} salvataggi locali pronti da caricare`
                          : 'Gestisci gli slot salvati o importa file .json'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-sky-300 group-hover:translate-x-1 transition-all shrink-0" />
                </button>
              </div>

              {/* Strumenti compatti con icone */}
              <div className="pt-2.5 border-t border-white/10 space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400 px-1">
                  Strumenti
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setMode('editor')}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white/[0.04] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-400/45 transition-all cursor-pointer text-[11px] font-bold text-slate-200 hover:text-white"
                  >
                    <Database className="w-4 h-4 text-emerald-400" />
                    <span>Editor DB</span>
                  </button>

                  <button
                    onClick={() =>
                      latestCareer ? setAppearanceModalOpen(true) : setMode('new')
                    }
                    className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/45 transition-all cursor-pointer text-[11px] font-bold text-slate-200 hover:text-white"
                  >
                    <UserCog className="w-4 h-4 text-orange-400" />
                    <span>Tesserino Coach</span>
                  </button>

                  <button
                    onClick={() => setSettingsModalOpen(true)}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-white/[0.04] hover:bg-sky-500/15 border border-white/10 hover:border-sky-400/45 transition-all cursor-pointer text-[11px] font-bold text-slate-200 hover:text-white"
                  >
                    <Settings className="w-4 h-4 text-sky-400" />
                    <span>Impostazioni</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Info Pill */}
            <div className="p-3 rounded-xl bg-black/40 border border-white/10 backdrop-blur-md flex items-center justify-between gap-3 text-[11px]">
              <div className="text-slate-300">
                <strong className="text-orange-300">Quote FIP:</strong> 6+6 / 4+4+4 LBA • 8+2 A2 • 9+1 Serie B
              </div>
              <span className="px-2 py-0.5 rounded-md bg-orange-500/20 border border-orange-500/30 text-orange-300 font-mono font-extrabold text-[10px] shrink-0">
                STAGIONE 26/27
              </span>
            </div>
          </div>
        </div>

        {appearanceModalOpen && latestCareer && (
          <ManagerAppearanceModal
            career={latestCareer}
            primaryColor={recentContext.primaryColor}
            secondaryColor={recentContext.secondaryColor}
            onClose={() => setAppearanceModalOpen(false)}
            onSaved={(updated) => {
              setLatestCareer(updated);
              refreshSaveSlots();
              setAppearanceModalOpen(false);
            }}
            onToast={setToast}
          />
        )}

        {settingsModalOpen && (
          <MainMenuSettingsModal
            mcpSnap={mcpSnap}
            saveSlotsCount={saveSlots.length}
            onClose={() => setSettingsModalOpen(false)}
            onOpenLoadArchive={() => setMode('load')}
            onImportJson={() => void handleImportJson()}
            onExitDesktop={handleExit}
            onToast={setToast}
          />
        )}
      </div>
    );
  }

  if (mode === 'quick_match') {
    return (
      <div className="flex-1 bg-[#050811] flex items-center justify-center p-2 sm:p-4 overflow-hidden relative">
        <img
          src="/images/scenes/menu-hero.jpg"
          alt="Partita Rapida Arena"
          className="pointer-events-none select-none fixed inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#050811]/80 via-[#050811]/65 to-[#050811]/92" />
        <div className="relative z-10 w-full h-full flex items-center justify-center overflow-hidden">
          <Suspense
            fallback={
              <div className="p-8 text-xs font-semibold text-slate-400">
                Caricamento Partita Rapida...
              </div>
            }
          >
            <QuickMatchView onBack={() => setMode('home')} />
          </Suspense>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#050811] flex items-center justify-center p-4 sm:p-6 overflow-y-auto relative">
      <img
        src="/images/scenes/menu-hero.jpg"
        alt="Basket Manager Italia Arena"
        className="pointer-events-none select-none fixed inset-0 w-full h-full object-cover opacity-35"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#050811]/75 via-[#050811]/55 to-[#050811]/90" />
      <div className="relative z-10 w-full flex items-center justify-center">
      <Suspense
        fallback={
          <div className="p-8 text-xs font-semibold text-slate-400">
            Caricamento modulo...
          </div>
        }
      >
        {mode === 'new' && (
          <CareerWizard
            onCancel={() => setMode('home')}
            onComplete={async (teamId, profile, slot) => {
              await startNewCareer(teamId, profile, slot);
            }}
          />
        )}

        {mode === 'rtg' && (
          <RoadToGloryWizard onBack={() => setMode('home')} />
        )}

        {mode === 'editor' && (
          <DatabaseEditor onClose={() => setMode('home')} onToast={setToast} />
        )}
      </Suspense>

      {mode === 'load' && (
        <MainMenuLoadCareerView
          saveSlots={saveSlots}
          onBack={() => setMode('home')}
          onLoadCareer={loadCareer}
          onDeleteSlot={deleteSlot}
          onImportJson={() => void handleImportJson()}
        />
      )}
      </div>
    </div>
  );
};
