import { ArrowLeft, FastForward, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import React from 'react';
import { MatchState } from '../../types';

interface QuickMatchFlowControlsProps {
  onBackToSetup: () => void;
  match: MatchState;
  setPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  playing: boolean;
  setSpeed: React.Dispatch<React.SetStateAction<2 | 1 | 5>>;
  speed: 2 | 1 | 5;
  handleSimQuarter: () => void;
  handleSimToEnd: () => void;
  onRematch: () => void;
  onExitToMenu: () => void;
}

/** Avanzamento della partita rapida. */
export const QuickMatchFlowControls: React.FC<QuickMatchFlowControlsProps> = ({
  onBackToSetup,
  match,
  setPlaying,
  playing,
  setSpeed,
  speed,
  handleSimQuarter,
  handleSimToEnd,
  onRematch,
  onExitToMenu,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onBackToSetup}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Setup
      </button>

      <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
        Esibizione • Fuori Carriera
      </span>

      {!match.finished && (
        <>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg fm-btn-primary text-[11px] font-extrabold cursor-pointer"
          >
            {playing ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pausa
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Play
              </>
            )}
          </button>

          <div className="inline-flex rounded-lg overflow-hidden border border-white/10 bg-slate-900">
            {([1, 2, 5] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`px-2 py-1 text-[10.5px] font-mono font-bold cursor-pointer ${
                  speed === s
                    ? 'bg-orange-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSimQuarter}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
            Quarto
          </button>

          <button
            type="button"
            onClick={handleSimToEnd}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-bold text-amber-300 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            Simula Finale
          </button>
        </>
      )}

      {match.finished && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRematch}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg fm-btn-primary text-[11px] font-extrabold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Rivincita
          </button>
          <button
            type="button"
            onClick={onBackToSetup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-bold text-white cursor-pointer"
          >
            Cambia Squadre / Rotazioni
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            Torna al Menu
          </button>
        </div>
      )}
    </div>
  );
};
