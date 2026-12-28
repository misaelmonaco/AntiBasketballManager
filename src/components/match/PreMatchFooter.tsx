import React from 'react';
import { AlertTriangle, CheckCircle2, Play } from 'lucide-react';

interface RosterValidationSummary {
  valid: boolean;
  itaCount: number;
  foreignCount: number;
  errors: string[];
}

interface PreMatchFooterProps {
  validation: RosterValidationSummary;
  onFixRoster: () => void;
  onClose: () => void;
  onTipOff: () => void;
}

/** Barra fissa del briefing: la palla a due resta raggiungibile senza scorrere. */
export const PreMatchFooter: React.FC<PreMatchFooterProps> = ({
  validation,
  onFixRoster,
  onClose,
  onTipOff,
}) => (
  <div className="shrink-0 px-5 py-3 border-t border-white/12 bg-[#060913] flex flex-wrap items-center justify-between gap-3">
    {validation.valid ? (
      <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>
          Referto convalidato ({validation.itaCount} ITA / {validation.foreignCount} STR) — Squadra pronta per la palla a due.
        </span>
      </div>
    ) : (
      <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          {validation.errors[0]}
        </span>
        <button
          type="button"
          onClick={onFixRoster}
          className="px-2.5 py-1 rounded bg-red-600 text-white font-bold shrink-0 cursor-pointer"
        >
          Correggi
        </button>
      </div>
    )}

    <div className="flex items-center gap-2.5 w-full sm:w-auto sm:ml-auto">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-300 cursor-pointer"
      >
        Indietro
      </button>
      <button
        type="button"
        onClick={onTipOff}
        disabled={!validation.valid}
        className="fm-btn-primary flex-1 flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl disabled:opacity-40 text-sm cursor-pointer"
      >
        <Play className="w-4 h-4 fill-current" />
        <span className="font-display">Scendi in Campo — Palla a Due</span>
      </button>
    </div>
  </div>
);
