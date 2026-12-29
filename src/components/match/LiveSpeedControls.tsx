import { CheckCircle2, FastForward, Pause, Play, SkipForward } from 'lucide-react';
import React from 'react';
import { MatchState } from '../../types';

interface LiveSpeedControlsProps {
  liveMatch: MatchState;
  setPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  playing: boolean;
  setSpeed: React.Dispatch<React.SetStateAction<2 | 1 | 5>>;
  speed: 2 | 1 | 5;
  simulateNextQuarter: () => void;
  simulateLiveMatchToEnd: () => void;
  completeLiveMatchAndAdvance: () => void;
}

/** Velocità e avanzamento della partita. */
export const LiveSpeedControls: React.FC<LiveSpeedControlsProps> = ({
  liveMatch,
  setPlaying,
  playing,
  setSpeed,
  speed,
  simulateNextQuarter,
  simulateLiveMatchToEnd,
  completeLiveMatchAndAdvance,
}) => {
  return (
    <div className="flex items-center gap-2">
      {!liveMatch.finished ? (
        <>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="fm-btn-primary flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pausa' : 'Riprendi'}
          </button>

          <div className="flex items-center bg-slate-950/90 border border-white/10 rounded-xl p-0.5">
            {([1, 2, 5] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer ${
                  speed === s ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40' : 'text-slate-400 hover:text-white'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              simulateNextQuarter();
            }}
            title="Simula fino alla sirena del quarto corrente e metti in pausa"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 text-sky-400" />
            {liveMatch.quarter <= 4
              ? `Simula ${liveMatch.quarter}° Q`
              : `Simula ${liveMatch.quarter - 4}° OT`}
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              simulateLiveMatchToEnd();
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5 text-amber-400" />
            Simula al 40&apos;
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={completeLiveMatchAndAdvance}
          className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/25 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          Conferma Referto e Avanza Giornata
        </button>
      )}
    </div>
  );
};
