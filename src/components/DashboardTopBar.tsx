import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { getSoundSettings, subscribeSoundSettings } from '../services/soundEffectsService';
import { useGameStore } from '../store/gameStore';
import {
  getMcpBridgeSnapshot,
  initMcpBridgeIfEnabled,
  McpBridgeSnapshot,
  subscribeMcpBridgeStatus,
} from '../services/mcpBridgeClient';
import {
  addDays,
  daysBetween,
  formatItalianDate,
  getNextWeekendDate,
  getRoundDate,
} from '../engine/calendarUtils';
import { getLeagueConfig } from '../data/teams';
import { calculateWageBill } from '../engine/ratings';
import { SeasonStatusStrip } from './topbar/SeasonStatusStrip';
import { McpBridgePopover } from './topbar/McpBridgePopover';
import { AdvanceControls } from './topbar/AdvanceControls';
import { SimulationSettingsPopover } from './topbar/SimulationSettingsPopover';
import { SimulateToDateDialog } from './topbar/SimulateToDateDialog';

export const DashboardTopBar: React.FC = () => {
  const {
    career,
    activeChatModal,
    openChatModal,
    advanceOneDay,
    requestFastSim,
    requestStartNextSeason,
    setIgnoreFastSimAlerts,
    setActiveTab,
    setToast,
  } = useGameStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [mcpCopied, setMcpCopied] = useState(false);
  const [mcpSnap, setMcpSnap] = useState<McpBridgeSnapshot>(() => getMcpBridgeSnapshot());
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [pickedDate, setPickedDate] = useState('');
  const [soundEnabled, setSoundEnabledState] = useState(
    () => getSoundSettings().enabled
  );

  const menuRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const mcpRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    initMcpBridgeIfEnabled();
    return subscribeMcpBridgeStatus(setMcpSnap);
  }, []);

  useEffect(
    () => subscribeSoundSettings((snap) => setSoundEnabledState(snap.enabled)),
    []
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
      if (mcpRef.current && !mcpRef.current.contains(e.target as Node)) {
        setMcpOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!career) return null;

  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const totalRounds = getLeagueConfig(userTeam?.leagueId ?? 'ITA_LBA').totalRounds;
  const currentDate =
    career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound, totalRounds);
  const rawRoundDate = getRoundDate(career.seasonYear, career.currentRound, totalRounds);
  const nextRoundDate =
    currentDate > rawRoundDate ? getNextWeekendDate(currentDate) : rawRoundDate;
  const daysToNextMatch =
    career.phase === 'offseason'
      ? 1
      : Math.max(0, daysBetween(currentDate, nextRoundDate));
  const vacationOn = Boolean(career.ignoreFastSimAlerts);

  const freeCap = userTeam ? userTeam.budget - calculateWageBill(userTeam.roster) : 0;

  const handleAdvanceOne = () => {
    const res = advanceOneDay(false);
    if (!res.advanced && res.alert) {
      setToast(`${res.alert.title}: ${res.alert.message}`);
      return;
    }
    if (res.userMatchPlayed) {
      const m = res.userMatchPlayed;
      setToast(`${m.roundLabel}: ${m.homeName} ${m.homeScore} - ${m.awayScore} ${m.awayName}`);
    } else if (res.phaseChangedTo === 'regular') {
      setToast(`Regular Season avviata! (${formatItalianDate(res.newDate)})`);
    } else if (res.advanced) {
      setToast(`Avanzato al ${formatItalianDate(res.newDate)}.`);
    }
  };

  const handleOpenDatePicker = () => {
    setMenuOpen(false);
    setPickedDate(addDays(currentDate, 14));
    setDateModalOpen(true);
  };

  const handleConfirmDateSim = () => {
    if (!pickedDate || pickedDate <= currentDate) {
      setToast('Seleziona una data futura rispetto alla data corrente.');
      return;
    }
    setDateModalOpen(false);
    requestFastSim({
      type: 'until_date',
      targetDate: pickedDate,
      label: `Simula fino al ${formatItalianDate(pickedDate)}`,
    });
  };

  const clubPrimary = userTeam?.primaryColor ?? '#ea580c';
  const clubSecondary = userTeam?.secondaryColor ?? '#fbbf24';

  return (
    <>
      <div className="h-14 bg-[#070b15]/95 backdrop-blur-xl border-b border-white/[0.08] px-4 sm:px-5 flex items-center justify-between gap-4 shrink-0 relative z-30 shadow-[0_6px_20px_-8px_rgba(0,0,0,0.65)]">
        {/* Club Broadcast Diagonal Ribbon */}
        <div
          className="pointer-events-none absolute left-0 top-0 bottom-0 w-56 opacity-25"
          style={{
            clipPath: 'polygon(0 0, 100% 0, 74% 100%, 0% 100%)',
            background: `linear-gradient(90deg, ${clubPrimary} 0%, transparent 100%)`,
          }}
        />
        <div
          className="pointer-events-none absolute left-0 bottom-0 h-[2px] w-64 opacity-70"
          style={{
            background: `linear-gradient(90deg, ${clubPrimary}, ${clubSecondary}, transparent)`,
          }}
        />

        {/* Left: Current Date, Match Countdown & Cap Pill */}
        <SeasonStatusStrip
          setActiveTab={setActiveTab}
          currentDate={currentDate}
          career={career}
          daysToNextMatch={daysToNextMatch}
          userTeam={userTeam}
          freeCap={freeCap}
          vacationOn={vacationOn}
        />

        {/* Right: Chat + Continue CTA + Fast Sim + Settings */}
        <div className="flex items-center gap-2">
          {career.observerMode && career.phase === 'finished' && (
            <button
              type="button"
              onClick={() => void requestStartNextSeason()}
              className="flex items-center gap-1.5 px-3 h-8 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
            >
              <span>Nuova Stagione</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {!career.observerMode && (
            <button
              type="button"
              onClick={() => openChatModal({ channel: 'player' })}
              title="Apri Centro Colloqui & Chat"
              className={`flex items-center gap-1.5 px-3 h-8 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                activeChatModal !== null
                  ? 'bg-[#1d222e] border-[rgba(238,240,245,0.16)] text-[#eef0f5]'
                  : 'bg-[#151922] hover:bg-[#1d222e] border-[rgba(238,240,245,0.08)] text-[#a3a9b8] hover:text-[#eef0f5]'
              }`}
            >
              <MessageSquare strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Colloqui</span>
            </button>
          )}

          {/* MCP Live Bridge Popover */}
          <McpBridgePopover
            mcpRef={mcpRef}
            setMcpOpen={setMcpOpen}
            mcpSnap={mcpSnap}
            mcpOpen={mcpOpen}
            setMcpCopied={setMcpCopied}
            setToast={setToast}
            mcpCopied={mcpCopied}
          />

          {/* Primary Continue CTA + Split Fast Sim */}
          <AdvanceControls
            handleAdvanceOne={handleAdvanceOne}
            career={career}
            daysToNextMatch={daysToNextMatch}
            menuRef={menuRef}
            setMenuOpen={setMenuOpen}
            menuOpen={menuOpen}
            requestFastSim={requestFastSim}
            handleOpenDatePicker={handleOpenDatePicker}
            setActiveTab={setActiveTab}
            setToast={setToast}
            vacationOn={vacationOn}
            setIgnoreFastSimAlerts={setIgnoreFastSimAlerts}
          />

          {/* Simulation Settings Popover */}
          <SimulationSettingsPopover
            settingsRef={settingsRef}
            setSettingsOpen={setSettingsOpen}
            vacationOn={vacationOn}
            settingsOpen={settingsOpen}
            setIgnoreFastSimAlerts={setIgnoreFastSimAlerts}
            soundEnabled={soundEnabled}
          />
        </div>
      </div>

      {/* Specific Date Picker Modal */}
      {dateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <SimulateToDateDialog
            currentDate={currentDate}
            pickedDate={pickedDate}
            setPickedDate={setPickedDate}
            setDateModalOpen={setDateModalOpen}
            handleConfirmDateSim={handleConfirmDateSim}
          />
        </div>
      )}
    </>
  );
};
