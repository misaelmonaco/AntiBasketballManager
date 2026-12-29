import { FlipVertical2, Redo2, Shield, Undo2 } from 'lucide-react';
import React from 'react';
import { CustomPlayAnalysis, mirrorCustomPlay } from '../../engine/customPlayEngine';
import { CustomPlayCanvas } from './CustomPlayCanvas';
import { CustomPlayActionsPanel } from './CustomPlayActionsPanel';
import { CustomPlay, PlayPoint, Position } from '../../types';
import { BoardTheme } from './halfCourtRenderer';

export const TOOL_BUTTON =
  'inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-900 border border-white/10 text-[11px] font-bold text-slate-300 hover:text-white hover:border-white/25 disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors';

export const PREVIEW_SPEEDS = [0.5, 1, 1.5];

interface PlayDrawingAreaProps {
  undo: () => void;
  canUndo: boolean;
  redo: () => void;
  canRedo: boolean;
  updatePlay: (updated: CustomPlay, mergeKey?: string) => void;
  activePlay: CustomPlay;
  showDefenders: boolean;
  setShowDefenders: React.Dispatch<React.SetStateAction<boolean>>;
  setPreviewSpeed: React.Dispatch<React.SetStateAction<number>>;
  previewSpeed: number;
  setTheme: React.Dispatch<React.SetStateAction<BoardTheme>>;
  theme: BoardTheme;
  safeStepIdx: number;
  previewing: boolean;
  handlePositionChange: (targetStepIdx: number, role: Position, pt: PlayPoint) => void;
  analysis: CustomPlayAnalysis;
}

/** Lavagna e controlli della fase. */
export const PlayDrawingArea: React.FC<PlayDrawingAreaProps> = ({
  undo,
  canUndo,
  redo,
  canRedo,
  updatePlay,
  activePlay,
  showDefenders,
  setShowDefenders,
  setPreviewSpeed,
  previewSpeed,
  setTheme,
  theme,
  safeStepIdx,
  previewing,
  handlePositionChange,
  analysis,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-2">
        <div className="w-full max-w-[620px] flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className={TOOL_BUTTON}
            onClick={undo}
            disabled={!canUndo}
            title="Annulla (Ctrl+Z)"
            aria-label="Annulla"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className={TOOL_BUTTON}
            onClick={redo}
            disabled={!canRedo}
            title="Ripeti (Ctrl+Y)"
            aria-label="Ripeti"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className={TOOL_BUTTON}
            onClick={() => updatePlay(mirrorCustomPlay(activePlay))}
            title="Specchia lo schema sull'altro lato del campo"
            aria-label="Specchia lo schema"
          >
            <FlipVertical2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className={`${TOOL_BUTTON} ${
              showDefenders ? '!border-rose-400/60 !text-rose-300 !bg-rose-500/15' : ''
            }`}
            onClick={() => setShowDefenders((v) => !v)}
            aria-pressed={showDefenders}
            title="Mostra una difesa a uomo indicativa"
          >
            <Shield className="w-3.5 h-3.5" />
            Difesa
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <div
              className="flex items-center h-8 bg-slate-900 p-0.5 rounded-lg border border-white/10"
              role="group"
              aria-label="Velocità anteprima"
            >
              {PREVIEW_SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setPreviewSpeed(sp)}
                  aria-pressed={previewSpeed === sp}
                  className={`h-full px-2 rounded-md text-[11px] font-bold cursor-pointer ${
                    previewSpeed === sp
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {String(sp).replace('.', ',')}×
                </button>
              ))}
            </div>
            <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setTheme('parquet')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  theme === 'parquet' ? 'bg-orange-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                Parquet
              </button>
              <button
                type="button"
                onClick={() => setTheme('tactical')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  theme === 'tactical' ? 'bg-orange-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                Lavagna
              </button>
            </div>
          </div>
        </div>
        <CustomPlayCanvas
          play={activePlay}
          stepIndex={safeStepIdx}
          theme={theme}
          previewing={previewing}
          previewSpeed={previewSpeed}
          showDefenders={showDefenders}
          onChangePosition={handlePositionChange}
        />
        <div className="flex flex-wrap items-center justify-center gap-3 text-[10px] text-slate-400">
          <span>Trascina i ruoli (1–5)</span>
          <span className="text-sky-300 font-bold">→ Taglio</span>
          <span className="text-sky-300 font-bold">⌇ Palleggio</span>
          <span className="text-yellow-300 font-bold">⇢ Passaggio</span>
          <span className="text-amber-300 font-bold">⊤ Blocco</span>
          <span className="text-emerald-400 font-bold">◯ Tiro finale</span>
        </div>
      </div>

      <div className="lg:col-span-5">
        <CustomPlayActionsPanel
          play={activePlay}
          analysis={analysis}
          stepIndex={safeStepIdx}
          onUpdatePlay={updatePlay}
        />
      </div>
    </div>
  );
};
