import React from 'react';
import { Minus, Plus, Sparkles } from 'lucide-react';
import { COACH_ATTRIBUTES } from '../../engine/coachSkills';
import { ManagerAttributes } from '../../types';

interface CoachAttributesEditorProps {
  attributes: ManagerAttributes;
  totalPool: number;
  remainingPoints: number;
  /** Da dove arrivano i punti, es. "60 di base + 6 dal passato". */
  poolNote: string;
  onAdjustAttr: (key: keyof ManagerAttributes, delta: number) => void;
  onAutoAllocate: () => void;
}

const stepButton =
  'w-7 h-7 shrink-0 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer disabled:cursor-default';

/** Distribuzione dei punti tra gli attributi, con l'effetto reale di ogni valore. */
export const CoachAttributesEditor: React.FC<CoachAttributesEditorProps> = ({
  attributes,
  totalPool,
  remainingPoints,
  poolNote,
  onAdjustAttr,
  onAutoAllocate,
}) => (
  <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
    <div className="sticky -top-6 z-10 -mx-4 -mt-4 px-4 py-3 rounded-t-2xl bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="text-sm font-extrabold text-white">Attributi</h3>
        <p className="text-[11px] text-slate-400">
          {totalPool} punti: {poolNote}. 10 è il valore neutro.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span
          className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${
            remainingPoints > 0
              ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
              : 'bg-slate-900 border-white/10 text-slate-400'
          }`}
        >
          {remainingPoints > 0 ? `${remainingPoints} da assegnare` : 'Tutti assegnati'}
        </span>
        <button
          type="button"
          onClick={onAutoAllocate}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-orange-400" />
          Adatta alla filosofia
        </button>
      </div>
    </div>

    <div className="divide-y divide-slate-800/80">
      {COACH_ATTRIBUTES.map(({ key, label, summary, effect, next }) => {
        const value = attributes[key];
        const nextText = next?.(value);
        return (
          <div key={key} className="py-3 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2 items-center">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">{label}</div>
              <div className="text-[11px] text-slate-400">{summary}</div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label={`Togli un punto a ${label}`}
                  onClick={() => onAdjustAttr(key, -1)}
                  disabled={value <= 1}
                  className={stepButton}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={value}
                  aria-label={label}
                  onChange={(e) => onAdjustAttr(key, Number(e.target.value) - value)}
                  className="flex-1 min-w-0 accent-orange-500 cursor-pointer"
                />
                <button
                  type="button"
                  aria-label={`Aggiungi un punto a ${label}`}
                  onClick={() => onAdjustAttr(key, 1)}
                  disabled={value >= 20 || remainingPoints <= 0}
                  className={stepButton}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <span className="w-7 text-right text-base font-black text-white tabular-nums">
                  {value}
                </span>
              </div>
              <div className="mt-1 text-[11px] font-semibold">
                <span
                  className={
                    value > 10 ? 'text-emerald-300' : value < 10 ? 'text-amber-300' : 'text-slate-300'
                  }
                >
                  {effect(value)}
                </span>
                {nextText && <span className="font-normal text-slate-400"> — {nextText}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);
