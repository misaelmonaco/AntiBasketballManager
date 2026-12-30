import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Sparkles } from 'lucide-react';
import {
  importCareerFromFileDialog,
  isTauriRuntime,
  loadCareerFromSlot,
} from '../services/saveService';
import { McpBridgeSnapshot, subscribeMcpBridgeStatus } from '../services/mcpBridgeClient';
import { useGameStore } from '../store/gameStore';
import { CareerSave } from '../types';
import { DEFAULT_AVATAR, getCoachPreset } from '../engine/managerEngine';
import { computeStandings } from '../engine/seasonEngine';
import { LEAGUES } from '../data/teams';
import { ManagerAppearanceModal } from './ManagerAppearanceModal';
import { MainMenuLoadCareerView } from './menu/MainMenuLoadCareerView';
import { MainMenuSettingsModal } from './menu/MainMenuSettingsModal';
import { MenuHudOverlay } from './menu/MenuHudOverlay';
import { MenuMasthead } from './menu/MenuMasthead';
import { LatestCareerCard } from './menu/LatestCareerCard';
import { MenuModeCards } from './menu/MenuModeCards';
import { MenuTools } from './menu/MenuTools';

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

  const latestSlot = saveSlots.find((s) => !s.damaged) ?? null;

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
        <MenuHudOverlay />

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
            <MenuMasthead />

            {/* Middle: Floating Quick-Load Card + Main Menu Stack */}
            <div className="space-y-3 my-auto py-2">
              {/* Most Recent Career Quick-Load Card */}
              {latestSlot ? (
                <LatestCareerCard
                  loadCareer={loadCareer}
                  latestSlot={latestSlot}
                  recentContext={recentContext}
                />
              ) : (
                <div className="w-full p-3.5 rounded-2xl bg-[#070b15]/80 border border-white/12 backdrop-blur-md text-xs text-slate-300 flex items-center justify-between gap-3">
                  <span>Nessuna carriera recente in memoria. Scegli la tua panchina e inizia!</span>
                  <Sparkles className="w-4 h-4 text-orange-400 shrink-0" />
                </div>
              )}

              {/* Primary Menu Cards */}
              <MenuModeCards
                setMode={setMode}
                startObserverCareer={startObserverCareer}
                saveSlots={saveSlots}
              />

              {/* Strumenti compatti con icone */}
              <MenuTools
                setMode={setMode}
                latestCareer={latestCareer}
                setAppearanceModalOpen={setAppearanceModalOpen}
                setSettingsModalOpen={setSettingsModalOpen}
              />
            </div>

            {/* Bottom Info Pill */}
            <div className="p-3 rounded-xl bg-black/40 border border-white/10 backdrop-blur-md flex items-center justify-between gap-3 text-[11px]">
              <div className="text-slate-300">
                <strong className="text-orange-300">Quote FIP:</strong> 6+6 / 4+4+4 LBA • 8+2 A2 • 9+1 Serie B
              </div>
              <span className="px-2 py-0.5 rounded-md bg-orange-500/20 border border-orange-500/30 text-orange-300 font-mono font-extrabold text-[11px] shrink-0">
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
