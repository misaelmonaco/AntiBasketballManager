import React, { useState } from 'react';
import { Building, CheckCircle2, ShieldAlert, TrendingUp } from 'lucide-react';
import { BoardObjective } from '../../types';

interface Props {
  boardConfidence: number;
  currentObjective: BoardObjective;
  alreadyRequestedThisSeason: boolean;
  onRequestExtraBudget: () => { ok: boolean; message: string };
}

export const BoardBudgetRequestCard: React.FC<Props> = ({
  boardConfidence,
  currentObjective,
  alreadyRequestedThisSeason,
  onRequestExtraBudget,
}) => {
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleRequest = () => {
    const res = onRequestExtraBudget();
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <div className="fm-card rounded-2xl p-5 border border-sky-500/25 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5" />
            Richiesta Extra-Budget alla Proprietà
          </div>
          <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
            Una volta a stagione puoi chiedere un aumento di capitale alla proprietà. Con fiducia alta o ottima classifica potresti ottenere fino a <b className="text-slate-200">+14% Budget Ingaggi e +5% Cassa</b> (in cambio di un obiettivo stagionale più ambizioso).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right text-[11px]">
            <div className="text-slate-400">
              Fiducia Dirigenza:{' '}
              <b
                className={
                  boardConfidence >= 72
                    ? 'text-emerald-400'
                    : boardConfidence >= 56
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }
              >
                {boardConfidence}/100
              </b>
            </div>
            <div className="text-slate-400">
              Obiettivo attuale: <b className="text-white">{currentObjective}</b>
            </div>
          </div>

          <button
            type="button"
            disabled={alreadyRequestedThisSeason}
            onClick={handleRequest}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-xs cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0"
          >
            <TrendingUp className="w-4 h-4" />
            {alreadyRequestedThisSeason ? 'Già richiesta quest’anno' : 'Chiedi Extra-Budget'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
            feedback.ok
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
};
