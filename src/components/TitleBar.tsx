import React from 'react';
import { Radio } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { GAME_NAME, GameLogo } from './GameLogo';
import { WindowControls } from './WindowControls';

/** Barra della schermata iniziale e della partita. In carriera c'è solo `DashboardTopBar`. */
export const TitleBar: React.FC = () => {
  const isMatch = useGameStore((s) => s.screen === 'match');
  return (
    <header
      data-tauri-drag-region
      className="h-9 bg-[#04070f] border-b border-white/[0.07] flex items-center justify-between px-3.5 select-none shrink-0 relative z-40"
    >
      <div data-tauri-drag-region className="flex items-center gap-2.5 min-w-0">
        <GameLogo />
        {/* Nella schermata iniziale il nome è già il titolo della pagina */}
        {isMatch && (
          <>
            <span className="font-display font-bold text-xs text-slate-100 shrink-0">
              {GAME_NAME}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-red-300 font-bold">
              <Radio className="w-3 h-3 animate-pulse" />
              Diretta
            </span>
          </>
        )}
      </div>
      <WindowControls />
    </header>
  );
};
