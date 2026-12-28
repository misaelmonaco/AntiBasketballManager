import React, { useState, useRef, useEffect } from 'react';
import {
  Calendar,
  ChevronDown,
  FastForward,
  Play,
  Settings,
  Palmtree,
  Flag,
  CalendarClock,
  MessageSquare,
  Wallet,
  Eye,
  ArrowRight,
  Cpu,
  Copy,
  Check,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getSoundSettings,
  subscribeSoundSettings,
  toggleSoundEnabled,
} from '../services/soundEffectsService';
import { useGameStore } from '../store/gameStore';
import {
  getMcpBridgeSnapshot,
  initMcpBridgeIfEnabled,
  McpBridgeSnapshot,
  startMcpBridge,
  stopMcpBridge,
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
import { calculateWageBill, formatEuro } from '../engine/ratings';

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
        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            title="Apri Calendario"
            className="flex items-center gap-2 px-3 h-8 rounded-lg bg-[#151922] hover:bg-[#1d222e] border border-[rgba(238,240,245,0.08)] text-xs font-medium text-[#eef0f5] transition-colors cursor-pointer"
          >
            <Calendar strokeWidth={1.5} className="w-3.5 h-3.5 text-[#a3a9b8] shrink-0" />
            <span className="font-mono text-xs tabular-nums">
              {formatItalianDate(currentDate)}
            </span>
            <span className="text-[#7a8296]">|</span>
            <span className="text-xs text-[#a3a9b8] tabular-nums">
              {career.seasonYear}/{String(career.seasonYear + 1).slice(-2)}
            </span>
          </button>

          <div className="hidden md:flex items-center gap-2 text-xs text-[#a3a9b8] truncate">
            {career.phase === 'finished' ? (
              <span className="px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300 font-medium text-xs">
                Stagione conclusa
              </span>
            ) : career.phase === 'offseason' ? (
              <span className="px-2.5 py-1 rounded-md bg-[#151922] border border-[rgba(238,240,245,0.08)] text-[#a3a9b8] font-medium text-xs">
                Offseason • Mercato estivo
              </span>
            ) : daysToNextMatch === 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-300 font-medium text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                Matchday • {career.phase === 'regular' ? `Giornata ${career.currentRound}` : 'Playoff'}
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-md bg-[#151922] border border-[rgba(238,240,245,0.08)] text-xs text-[#a3a9b8]">
                Prossima gara tra{' '}
                <span className="font-mono font-medium text-[#eef0f5] tabular-nums">{daysToNextMatch}</span>{' '}
                {daysToNextMatch === 1 ? 'giorno' : 'giorni'}
              </span>
            )}
          </div>

          {userTeam && (
            <button
              type="button"
              onClick={() => setActiveTab('finances')}
              title="Spazio Salariale residuo"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#151922] hover:bg-[#1d222e] border border-[rgba(238,240,245,0.08)] text-xs transition-colors cursor-pointer"
            >
              <Wallet strokeWidth={1.5} className="w-3.5 h-3.5 text-[#7a8296]" />
              <span className="text-[#7a8296]">Cap:</span>
              <span
                className={`font-mono font-medium tabular-nums ${
                  freeCap >= 0 ? 'text-[#4cc38a]' : 'text-[#e5484d]'
                }`}
              >
                {formatEuro(freeCap)}
              </span>
            </button>
          )}

          {career.observerMode ? (
            <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-500/15 border border-purple-500/35 text-purple-300 text-xs font-medium">
              <Eye strokeWidth={1.5} className="w-3.5 h-3.5" />
              Osservatore
            </span>
          ) : (
            vacationOn && (
              <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#151922] border border-[rgba(238,240,245,0.08)] text-[#4cc38a] text-xs font-medium">
                <Palmtree strokeWidth={1.5} className="w-3.5 h-3.5" />
                Vacanza
              </span>
            )
          )}
        </div>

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
          <div className="relative" ref={mcpRef}>
            <button
              type="button"
              onClick={() => setMcpOpen((v) => !v)}
              title="Controllo Live via MCP Server (Antigravity / Claude)"
              className={`flex items-center gap-1.5 px-2.5 h-8 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                mcpSnap.status === 'connected'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : mcpSnap.status === 'waiting'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-[#151922] hover:bg-[#1d222e] border-[rgba(238,240,245,0.08)] text-[#a3a9b8] hover:text-[#eef0f5]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  mcpSnap.status === 'connected'
                    ? 'bg-emerald-400'
                    : mcpSnap.status === 'waiting'
                    ? 'bg-amber-400'
                    : 'bg-slate-500'
                }`}
              />
              <Cpu strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span className="hidden md:inline font-mono text-[11px] font-bold">MCP</span>
            </button>

            {mcpOpen && (
              <div className="absolute right-0 mt-2 w-80 fm-modal rounded-2xl shadow-2xl z-40 p-4 space-y-3 border border-white/15">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-white flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-orange-400" />
                    MCP Live Bridge
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      mcpSnap.status === 'connected'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : mcpSnap.status === 'waiting'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {mcpSnap.status === 'connected'
                      ? 'Connesso Live'
                      : mcpSnap.status === 'waiting'
                      ? 'In attesa server'
                      : 'Disattivato'}
                  </span>
                </div>

                <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 cursor-pointer">
                  <span className="text-xs text-slate-200 font-semibold">
                    Abilita Live Bridge (<code className="text-orange-300">127.0.0.1:{mcpSnap.port}</code>)
                  </span>
                  <input
                    type="checkbox"
                    checked={mcpSnap.enabled}
                    onChange={(e) => {
                      if (e.target.checked) startMcpBridge();
                      else stopMcpBridge();
                    }}
                    className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                  />
                </label>

                {mcpSnap.lastCommandLabel && (
                  <div className="text-[11px] text-slate-400 bg-slate-950/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                    <span>Ultimo comando:</span>
                    <span className="font-mono text-emerald-300 font-bold">
                      {mcpSnap.lastCommandLabel} ({mcpSnap.lastCommandAt})
                    </span>
                  </div>
                )}

                <div className="space-y-1.5 pt-1 border-t border-white/10">
                  <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-400">
                    <span>Config Antigravity / Claude Desktop</span>
                    <button
                      type="button"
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
                        setMcpCopied(true);
                        setToast('Configurazione MCP copiata negli appunti!');
                        setTimeout(() => setMcpCopied(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-orange-300 text-[10px] font-bold cursor-pointer"
                    >
                      {mcpCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          Copiato
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copia Config MCP
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="text-[10px] leading-snug font-mono text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-2 overflow-x-auto">
{`{
  "mcpServers": {
    "basket-manager-italia": {
      "command": "node",
      "args": ["...\\\\mcp-server\\\\index.mjs"]
    }
  }
}`}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Primary Continue CTA + Split Fast Sim */}
          <div className="flex items-center rounded-lg">
            <button
              onClick={handleAdvanceOne}
              disabled={career.phase === 'finished'}
              className="fm-btn-primary flex items-center gap-1.5 pl-3.5 pr-3 h-8 rounded-l-lg disabled:opacity-40 text-xs cursor-pointer"
            >
              <Play strokeWidth={1.5} className="w-3.5 h-3.5 fill-current" />
              <span>
                {daysToNextMatch === 0 ? 'Gioca / Avanza' : 'Continua'}
              </span>
            </button>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                disabled={career.phase === 'finished'}
                title="Opzioni Simulazione Rapida"
                className="h-8 flex items-center gap-1 px-2.5 rounded-r-lg bg-[#151922] hover:bg-[#1d222e] disabled:opacity-40 border-y border-r border-[rgba(238,240,245,0.12)] text-[#eef0f5] text-xs font-medium transition-colors cursor-pointer"
              >
                <FastForward strokeWidth={1.5} className="w-3.5 h-3.5 text-[#a3a9b8]" />
                <ChevronDown strokeWidth={1.5} className="w-3.5 h-3.5 text-[#7a8296]" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-72 fm-modal rounded-2xl shadow-2xl z-40 overflow-hidden py-1.5">
                  <div className="px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Simulazione Rapida Calendario
                  </div>

                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      handleAdvanceOne();
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-white/[0.06] flex items-center justify-between cursor-pointer"
                  >
                    <span>Avanza 1 Giorno</span>
                    <span className="font-mono text-[11px] text-slate-400">+1g</span>
                  </button>

                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      requestFastSim({
                        type: 'days',
                        days: 7,
                        label: 'Simula 1 Settimana (7 giorni)',
                      });
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-white/[0.06] flex items-center justify-between cursor-pointer"
                  >
                    <span>Simula 1 Settimana</span>
                    <span className="font-mono text-[11px] text-slate-400">+7g</span>
                  </button>

                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      requestFastSim({
                        type: 'days',
                        days: 30,
                        label: 'Simula 1 Mese (30 giorni)',
                      });
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-white/[0.06] flex items-center justify-between cursor-pointer"
                  >
                    <span>Simula 1 Mese</span>
                    <span className="font-mono text-[11px] text-slate-400">+30g</span>
                  </button>

                  {career.phase === 'regular' && (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        requestFastSim({
                          type: 'end_regular',
                          label: 'Simula fino a Fine Regular Season',
                        });
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-orange-300 hover:bg-white/[0.06] flex items-center gap-2 font-semibold cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5 text-orange-400" />
                      <span>Fino a Fine Regular Season</span>
                    </button>
                  )}

                  <button
                    onClick={handleOpenDatePicker}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
                    <span>Simula fino a Data Specifica...</span>
                  </button>

                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setActiveTab('calendar');
                      setToast(
                        'Clicca su una data nel Calendario Mensile per simulare fino a quel giorno.'
                      );
                    }}
                    className="w-full text-left px-3.5 py-1.5 text-[11px] text-sky-400 hover:bg-white/[0.05] cursor-pointer"
                  >
                    Scegli data dal Calendario Mensile →
                  </button>

                  <div className="my-1.5 border-t border-white/10" />

                  <label className="px-3.5 py-2 flex items-start gap-2.5 text-xs text-slate-300 hover:bg-white/[0.04] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={vacationOn}
                      onChange={(e) => setIgnoreFastSimAlerts(e.target.checked)}
                      className="mt-0.5 rounded border-slate-700 bg-slate-950 text-orange-500 focus:ring-orange-500"
                    />
                    <span>
                      Ignora avvisi in simulazione{' '}
                      <span className="text-emerald-400 font-semibold">(Vacanza)</span>
                    </span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Simulation Settings Popover */}
          <div className="relative" ref={settingsRef}>
            <button
              onClick={() => setSettingsOpen((v) => !v)}
              title="Impostazioni Simulazione"
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                vacationOn
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-900/90 hover:bg-slate-800 border-white/10 text-slate-300'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            {settingsOpen && (
              <div className="absolute right-0 mt-2 w-80 fm-modal rounded-2xl shadow-2xl z-40 p-4 space-y-3">
                <div className="text-xs font-extrabold text-white flex items-center gap-2">
                  <Settings className="w-3.5 h-3.5 text-orange-400" />
                  Impostazioni Simulazione Rapida
                </div>
                <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={vacationOn}
                    onChange={(e) => setIgnoreFastSimAlerts(e.target.checked)}
                    className="mt-0.5 rounded border-slate-700 bg-slate-950 text-orange-500 focus:ring-orange-500"
                  />
                  <span>Ignora avvisi durante la simulazione rapida (Modalità Vacanza)</span>
                </label>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Quando attiva, il Vice Allenatore gestirà automaticamente eventuali infortuni,
                  sostituzioni per le quote federali e offerte di mercato senza interrompere la
                  simulazione.
                </p>

                <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-200 font-semibold flex items-center gap-1.5">
                    {soundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    Audio Partita Live (Sirene &amp; Palazzetto)
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSoundEnabled()}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                      soundEnabled
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-800 border-white/10 text-slate-400'
                    }`}
                  >
                    {soundEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Specific Date Picker Modal */}
      {dateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm fm-modal rounded-2xl p-5 space-y-4 shadow-2xl">
            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-sky-400" />
              Simula fino a Data Specifica
            </h3>
            <p className="text-xs text-slate-400">
              Data attuale:{' '}
              <strong className="font-mono text-slate-200">{formatItalianDate(currentDate)}</strong>
            </p>
            <input
              type="date"
              value={pickedDate}
              min={addDays(currentDate, 1)}
              onChange={(e) => setPickedDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-orange-500"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDateModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Annulla
              </button>
              <button
                onClick={handleConfirmDateSim}
                className="fm-btn-primary px-4 py-2 rounded-xl text-xs cursor-pointer"
              >
                Avvia Simulazione
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
