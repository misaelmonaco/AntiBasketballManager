import React, { useEffect, useMemo, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  Play,
  FolderOpen,
  Power,
  Trash2,
  FileUp,
  ArrowLeft,
  ChevronRight,
  Trophy,
  Database,
  UserCog,
  Sparkles,
  PlusCircle,
  Eye,
  Settings,
  X,
  Cpu,
  Copy,
  Check,
  Info,
} from 'lucide-react';
import {
  importCareerFromFileDialog,
  isTauriRuntime,
  loadCareerFromSlot,
} from '../services/saveService';
import {
  McpBridgeSnapshot,
  startMcpBridge,
  stopMcpBridge,
  subscribeMcpBridgeStatus,
} from '../services/mcpBridgeClient';
import { useGameStore } from '../store/gameStore';
import { CareerSave } from '../types';
import { DEFAULT_AVATAR, getCoachPreset } from '../engine/managerEngine';
import { computeStandings } from '../engine/seasonEngine';
import { LEAGUES } from '../data/teams';
import { CareerWizard } from './CareerWizard';
import { DatabaseEditor } from './DatabaseEditor';
import { RoadToGloryWizard } from './RoadToGloryWizard';
import { ClubBadge } from './ClubBadge';
import { ManagerAppearanceModal } from './ManagerAppearanceModal';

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

  const [mode, setMode] = useState<'home' | 'new' | 'rtg' | 'load' | 'editor'>('home');
  const [latestCareer, setLatestCareer] = useState<CareerSave | null>(null);
  const [appearanceModalOpen, setAppearanceModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [mcpSnap, setMcpSnap] = useState<McpBridgeSnapshot | null>(null);
  const [copiedMcpCfg, setCopiedMcpCfg] = useState(false);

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
              148 Club Reali • 9 Campionati • Regolamenti Nazionali &amp; Lavagna 2D Live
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
              background: `linear-gradient(155deg, ${recentContext.primaryColor}cc 0%, rgba(12, 18, 34, 0.96) 48%, rgba(5, 8, 17, 0.99) 100%)`,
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
              background: `linear-gradient(165deg, ${recentContext.primaryColor}cc 0%, rgba(7, 11, 21, 0.97) 55%)`,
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
                    <span className="text-white">ANTI</span>
                    <span className="text-slate-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.18)]">
                      BASKETBALL
                    </span>
                  </span>
                  <span className="inline-flex items-center justify-end gap-2 mt-0.5 whitespace-nowrap">
                    <span className="text-slate-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.18)]">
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
                        237 club • 14 leghe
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

                {/* Blocco 2: Modalità Simulazione */}
                <button
                  onClick={() => startObserverCareer()}
                  className="group w-full text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-purple-500/12 border border-white/10 hover:border-purple-400/45 transition-all duration-150 cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-300 group-hover:bg-purple-400 group-hover:text-slate-950 transition-colors shrink-0">
                      <Eye className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-display text-base font-bold tracking-tight text-white group-hover:text-purple-200 transition-colors leading-tight">
                        Modalità Simulazione
                      </div>
                      <div className="text-[11.5px] text-slate-400 group-hover:text-slate-300 mt-0.5">
                        Osserva le 14 leghe e subentra quando vuoi
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-purple-300 group-hover:translate-x-1 transition-all shrink-0" />
                </button>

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
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="fm-modal rounded-3xl max-w-lg w-full max-h-[88vh] overflow-y-auto p-5 border border-white/15 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                    <Settings className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sky-400">
                      Preferenze &amp; Sistema
                    </div>
                    <h2 className="font-display text-base font-bold text-white leading-tight">
                      Impostazioni &amp; Info Versione
                    </h2>
                  </div>
                </div>
                <button
                  onClick={() => setSettingsModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3.5">
                {/* 1. MCP Live Bridge + Copia Config */}
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">
                          MCP Live Bridge (AI)
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              mcpSnap?.status === 'connected'
                                ? 'bg-emerald-400'
                                : mcpSnap?.status === 'waiting'
                                ? 'bg-amber-400 animate-pulse'
                                : 'bg-slate-500'
                            }`}
                          />
                          <span>
                            {mcpSnap?.status === 'connected'
                              ? `Live (${mcpSnap.port})`
                              : mcpSnap?.status === 'waiting'
                              ? `In attesa server (${mcpSnap.port})`
                              : 'Spento'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        mcpSnap?.enabled ? stopMcpBridge() : startMcpBridge()
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 ${
                        mcpSnap?.enabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                          : 'bg-slate-800 text-slate-300 border border-white/10 hover:bg-slate-700'
                      }`}
                    >
                      {mcpSnap?.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-[11px] text-slate-400">
                    <span>30 tool esposti per Antigravity / Claude</span>
                    <button
                      onClick={() => {
                        const snippet = JSON.stringify(
                          {
                            mcpServers: {
                              'basket-manager-italia': {
                                command: 'node',
                                args: [
                                  'C:\\Users\\PC\\Desktop\\ProveSpring\\AntiNewBasketballManager\\mcp-server\\index.mjs',
                                ],
                              },
                            },
                          },
                          null,
                          2
                        );
                        void navigator.clipboard?.writeText(snippet);
                        setCopiedMcpCfg(true);
                        setToast('Configurazione MCP copiata negli appunti.');
                        setTimeout(() => setCopiedMcpCfg(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] font-bold text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      {copiedMcpCfg ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Copiata!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-sky-400" />
                          <span>Copia Config</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* 2. Sistema & Salvataggi */}
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">Sistema &amp; Salvataggi</span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {isTauriRuntime() ? 'App Desktop' : 'Browser Web'} •{' '}
                      {saveSlots.length} slot locali
                    </span>
                  </div>

                  <div
                    className={`grid gap-2 ${
                      isTauriRuntime() ? 'grid-cols-3' : 'grid-cols-1'
                    }`}
                  >
                    <button
                      onClick={() => {
                        setSettingsModalOpen(false);
                        setMode('load');
                      }}
                      className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white/[0.04] hover:bg-sky-500/15 border border-white/10 hover:border-sky-400/45 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>Archivio Salvataggi</span>
                    </button>

                    {isTauriRuntime() && (
                      <>
                        <button
                          onClick={() => {
                            setSettingsModalOpen(false);
                            void handleImportJson();
                          }}
                          className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/45 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
                        >
                          <FileUp className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                          <span>Importa .json</span>
                        </button>
                        <button
                          onClick={handleExit}
                          className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white/[0.04] hover:bg-red-500/15 border border-white/10 hover:border-red-400/45 text-xs font-bold text-slate-300 hover:text-red-200 transition-colors cursor-pointer"
                        >
                          <Power className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          <span>Chiudi Desktop</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* 3. Informazioni Versione — v1.0.0 */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500/10 via-slate-900/70 to-black/60 border border-orange-500/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Info className="w-4 h-4 text-orange-400 shrink-0" />
                      <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                        Basket Manager Italia
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-orange-500/20 border border-orange-500/35 text-orange-300 font-mono font-extrabold text-[10px]">
                        v1.0.0
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-[10px]">
                        Release Ufficiale
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400">
                    Stagione 2026/27 • Novità della <strong className="text-slate-200">Versione 1.0</strong>:
                  </div>

                  <ul className="space-y-1.5 text-[11.5px] text-slate-300 leading-snug">
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-400 mt-1.5 shrink-0" />
                      <span>
                        <strong className="text-white">14 Campionati &amp; Coppe Europee:</strong>{' '}
                        piramide italiana (LBA → Serie B2), leghe europee, EuroLega (20) ed EuroCup (32) con gare live.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                      <span>
                        <strong className="text-white">Road to Glory &amp; Club:</strong>{' '}
                        crea la tua società da zero in Serie B2 e personalizza identità, colori e palazzetto.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 shrink-0" />
                      <span>
                        <strong className="text-white">Finanze &amp; Mercato:</strong>{' '}
                        cassa e budget ingaggi separati, Free Agency estiva multi-giorno, sponsor locali e rinnovi di fine stagione.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                      <span>
                        <strong className="text-white">MCP Live Bridge (30 tool):</strong>{' '}
                        controllo carriera in tempo reale con assistenti AI (Antigravity / Claude), coaching live e tabellini.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="p-3 rounded-xl bg-black/35 border border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                  <span>Quote FIP: 6+6 / 5+5 LBA • 8+2 A2 • 9+1 Serie B</span>
                  <span className="font-mono font-bold text-orange-300">
                    v1.0.0
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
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

      {mode === 'load' && (
        <div className="w-full max-w-2xl fm-modal rounded-3xl p-6 relative z-10">
          <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMode('home')}
                className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-orange-400">
                  Archivio Carriere
                </div>
                <h2 className="font-display text-lg font-bold text-white">
                  Carica Salvataggio Locale
                </h2>
              </div>
            </div>

            {isTauriRuntime() && (
              <button
                onClick={handleImportJson}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-bold text-orange-400 border border-white/10 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                Sfoglia .json
              </button>
            )}
          </div>

          {saveSlots.length === 0 ? (
            <div className="py-14 text-center text-slate-400 text-sm bg-black/25 rounded-2xl border border-white/[0.06]">
              Nessun salvataggio trovato. Avvia una Nuova Carriera per creare il primo slot.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {saveSlots.map((slot) => (
                <div
                  key={slot.slotId}
                  className="fm-card-interactive flex items-center justify-between p-4 rounded-2xl"
                >
                  <div className="min-w-0 pr-3">
                    <div className="font-display font-bold text-white text-sm truncate">
                      {slot.slotName}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-orange-300 font-bold">{slot.teamName}</span>
                      <span>•</span>
                      <span>{slot.managerName}</span>
                      <span>•</span>
                      <span className="font-mono text-[11px] text-slate-300">
                        {slot.phase === 'offseason'
                          ? 'Offseason / Mercato'
                          : slot.phase === 'regular'
                          ? `Giornata ${slot.currentRound}`
                          : slot.phase === 'playoffs'
                          ? 'Playoff'
                          : 'Fine Stagione'}
                      </span>
                    </div>
                    <div className="font-mono text-[10.5px] text-slate-500 mt-1">
                      Salvato il {new Date(slot.savedAt).toLocaleString('it-IT')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => loadCareer(slot.slotId)}
                      className="fm-btn-primary px-4 py-2 rounded-xl text-xs cursor-pointer"
                    >
                      Carica
                    </button>
                    <button
                      onClick={() => deleteSlot(slot.slotId)}
                      title="Elimina salvataggio"
                      className="p-2 rounded-xl bg-slate-900 hover:bg-red-950/70 border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
