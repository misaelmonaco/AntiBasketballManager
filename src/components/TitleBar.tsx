import React from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Minus, Square, X, Trophy, Radio } from 'lucide-react';
import { isTauriRuntime } from '../services/saveService';
import { useGameStore } from '../store/gameStore';
import { leaveGame } from '../store/leaveGame';
import { getLeagueConfig, getPlayoffName } from '../data/teams';

export const TitleBar: React.FC = () => {
  const career = useGameStore((s) => s.career);
  const screen = useGameStore((s) => s.screen);
  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const isDesktop = isTauriRuntime();
  const totalRounds = getLeagueConfig(userTeam?.leagueId ?? 'ITA_LBA').totalRounds;

  const handleMinimize = async () => {
    if (isDesktop) {
      await getCurrentWindow().minimize();
    }
  };

  const handleMaximize = async () => {
    if (isDesktop) {
      await getCurrentWindow().toggleMaximize();
    }
  };

  const handleClose = async () => {
    if (isDesktop) {
      await leaveGame('close');
    }
  };

  return (
    <header
      data-tauri-drag-region
      className="h-9 bg-[#04070f] border-b border-white/[0.07] flex items-center justify-between px-3.5 select-none shrink-0 relative z-40"
    >
      <div data-tauri-drag-region className="flex items-center gap-2.5 text-xs min-w-0">
        <div className="w-5 h-5 rounded-md bg-gradient-to-br from-orange-500 via-orange-500 to-amber-500 flex items-center justify-center shadow-sm shadow-orange-500/35 ring-1 ring-white/20 shrink-0">
          <Trophy className="w-3 h-3 text-slate-950 stroke-[2.5]" />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-display font-bold tracking-wider text-[11px] uppercase text-slate-100">
            ANTI<span className="text-orange-400">BM</span>
          </span>
          <span className="px-1.5 py-[1px] rounded bg-orange-500/15 border border-orange-500/30 text-[11px] font-mono font-extrabold text-orange-300 leading-tight">
            FM26 EDITION
          </span>
        </div>

        {userTeam && (
          <div className="hidden sm:flex items-center gap-2 ml-2 pl-3 border-l border-white/10 text-[11px] text-slate-400 truncate">
            <span
              className="w-2 h-2 rounded-full ring-2 ring-white/15 shrink-0"
              style={{ backgroundColor: userTeam.primaryColor }}
            />
            <span className="text-slate-200 font-semibold truncate">{userTeam.name}</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400 font-medium">
              {career?.phase === 'offseason'
                ? 'Offseason & Mercato Estivo'
                : career?.phase === 'regular'
                ? `Giornata ${career.currentRound}/${totalRounds}`
                : career?.phase === 'playoffs'
                ? getPlayoffName(userTeam.leagueId)
                : 'Stagione Conclusa'}
            </span>
          </div>
        )}
      </div>

      {isDesktop ? (
        <div className="flex items-center gap-1">
          <button
            onClick={handleMinimize}
            title="Riduci a icona"
            className="w-8 h-7 flex items-center justify-center rounded-md hover:bg-slate-800/80 text-slate-400 hover:text-slate-100 transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleMaximize}
            title="Ingrandisci / Ripristina"
            className="w-8 h-7 flex items-center justify-center rounded-md hover:bg-slate-800/80 text-slate-400 hover:text-slate-100 transition-colors"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            onClick={handleClose}
            title="Chiudi"
            className="w-8 h-7 flex items-center justify-center rounded-md hover:bg-red-600 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="hidden md:flex items-center gap-2 text-[11px] font-semibold text-slate-400">
          {screen === 'match' ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/35 text-red-300 font-bold uppercase tracking-wider">
              <Radio className="w-3 h-3 animate-pulse" />
              Diretta Campo
            </span>
          ) : (
            <span className="text-slate-500 font-mono">
              LBA • Serie A2 • Serie B • EuroLega
            </span>
          )}
        </div>
      )}
    </header>
  );
};
