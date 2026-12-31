import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { addDays, formatItalianDate } from '../engine/calendarUtils';
import { getCareerDate, getNextUserMatch } from '../engine/nextUserMatch';
import { initMcpBridgeIfEnabled } from '../services/mcpBridgeClient';
import { useGameStore } from '../store/gameStore';
import { GAME_NAME, GameLogo } from './GameLogo';
import { AdvanceControls } from './topbar/AdvanceControls';
import { GameSettingsPopover } from './topbar/GameSettingsPopover';
import { SeasonStatusStrip } from './topbar/SeasonStatusStrip';
import { SimulateToDateDialog } from './topbar/SimulateToDateDialog';
import { WindowControls } from './WindowControls';

/** Unica barra in alto durante la carriera: fa anche da barra della finestra nell'app desktop. */
export const DashboardTopBar: React.FC = () => {
  const {
    career,
    advanceOneDay,
    requestFastSim,
    requestStartNextSeason,
    setIgnoreFastSimAlerts,
    setActiveTab,
    setToast,
  } = useGameStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [pickedDate, setPickedDate] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => initMcpBridgeIfEnabled(), []);
  useEffect(() => {
    const closeOutside = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, []);

  if (!career) return null;

  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const currentDate = getCareerDate(career);
  const nextMatch = getNextUserMatch(career);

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

  return (
    <>
      <header
        data-tauri-drag-region
        className="h-14 bg-[#070b15] border-b border-white/[0.08] px-4 flex items-center justify-between gap-4 shrink-0 relative z-40 select-none"
      >
        <div
          className="pointer-events-none absolute left-0 bottom-0 h-[2px] w-64 opacity-70"
          style={{
            background: `linear-gradient(90deg, ${userTeam?.primaryColor ?? '#ea580c'}, ${
              userTeam?.secondaryColor ?? '#fbbf24'
            }, transparent)`,
          }}
        />
        <div data-tauri-drag-region className="flex items-center gap-2 min-w-0">
          <span title={GAME_NAME} className="shrink-0">
            <GameLogo className="w-6 h-6" />
          </span>
          <SeasonStatusStrip
            career={career}
            currentDate={currentDate}
            nextMatch={nextMatch}
            userTeam={userTeam}
            setActiveTab={setActiveTab}
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
          <AdvanceControls
            handleAdvanceOne={handleAdvanceOne}
            career={career}
            isMatchday={nextMatch?.days === 0}
            menuRef={menuRef}
            setMenuOpen={setMenuOpen}
            menuOpen={menuOpen}
            requestFastSim={requestFastSim}
            handleOpenDatePicker={handleOpenDatePicker}
            setActiveTab={setActiveTab}
            setToast={setToast}
            vacationOn={Boolean(career.ignoreFastSimAlerts)}
            setIgnoreFastSimAlerts={setIgnoreFastSimAlerts}
          />
          <GameSettingsPopover />
          <WindowControls />
        </div>
      </header>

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
