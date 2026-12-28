import React, { useState } from 'react';
import { ArrowLeftRight, Check, Coins, Wallet } from 'lucide-react';
import { formatEuro } from '../../engine/ratings';

interface BudgetAllocationCardProps {
  clubCash: number;
  wageBudget: number;
  wageBill: number;
  onApplyAllocation: (deltaToWageBudget: number) => void;
}

export const BudgetAllocationCard: React.FC<BudgetAllocationCardProps> = ({
  clubCash,
  wageBudget,
  wageBill,
  onApplyAllocation,
}) => {
  const maxToCash = Math.max(0, wageBudget - wageBill);
  const maxToWages = Math.max(0, clubCash);
  const step = Math.max(5_000, Math.round((maxToCash + maxToWages) / 60 / 5_000) * 5_000);

  const [delta, setDelta] = useState<number>(0);
  const clampedDelta = Math.max(-maxToCash, Math.min(maxToWages, delta));

  const previewCash = clubCash - clampedDelta;
  const previewBudget = wageBudget + clampedDelta;
  const previewFreeCap = previewBudget - wageBill;

  const canAdjust = maxToCash + maxToWages >= 5_000;

  return (
    <div className="fm-card rounded-2xl p-5 space-y-4 border border-orange-500/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-orange-400" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-white">
            Ripartizione Fondi Club (Cassa Liquida ↔ Budget Ingaggi)
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          La <b>Cassa</b> copre buyout, bonus alla firma e strutture • Il <b>Budget Ingaggi</b> copre gli stipendi annuali
        </span>
      </div>

      {/* I saldi attuali sono già in cima alla pagina: qui compare solo l'anteprima della modifica */}
      {clampedDelta !== 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="fm-subcard rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Coins className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Cassa Club (Trasferimenti &amp; Strutture)
                </div>
                <div className="font-mono text-base font-black text-amber-300">
                  {formatEuro(previewCash)}
                </div>
              </div>
            </div>
            {clampedDelta !== 0 && (
              <span
                className={`font-mono text-xs font-extrabold ${
                  -clampedDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {-clampedDelta > 0 ? `+${formatEuro(-clampedDelta)}` : formatEuro(-clampedDelta)}
              </span>
            )}
          </div>

          <div className="fm-subcard rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Budget Ingaggi (Margine libero: {formatEuro(previewFreeCap)})
                </div>
                <div className="font-mono text-base font-black text-emerald-300">
                  {formatEuro(previewBudget)}
                </div>
              </div>
            </div>
            {clampedDelta !== 0 && (
              <span
                className={`font-mono text-xs font-extrabold ${
                  clampedDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {clampedDelta > 0 ? `+${formatEuro(clampedDelta)}` : formatEuro(clampedDelta)}
              </span>
            )}
          </div>
        </div>
      )}

      {canAdjust ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-bold uppercase text-amber-300 whitespace-nowrap">
              + Cassa
            </span>
            <input
              type="range"
              min={-maxToCash}
              max={maxToWages}
              step={step}
              value={clampedDelta}
              onChange={(e) => setDelta(Number(e.target.value))}
              className="flex-1 accent-orange-500 cursor-pointer"
            />
            <span className="text-[10px] font-bold uppercase text-emerald-300 whitespace-nowrap">
              + Ingaggi
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={clampedDelta <= -maxToCash}
                onClick={() => setDelta(Math.max(-maxToCash, clampedDelta - 100_000))}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-amber-300 disabled:opacity-40 cursor-pointer"
              >
                +100k Cassa
              </button>
              <button
                type="button"
                disabled={clampedDelta === 0}
                onClick={() => setDelta(0)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-300 disabled:opacity-40 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                disabled={clampedDelta >= maxToWages}
                onClick={() => setDelta(Math.min(maxToWages, clampedDelta + 100_000))}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-emerald-300 disabled:opacity-40 cursor-pointer"
              >
                +100k Ingaggi
              </button>
            </div>

            <button
              type="button"
              disabled={clampedDelta === 0}
              onClick={() => {
                onApplyAllocation(clampedDelta);
                setDelta(0);
              }}
              className="fm-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs disabled:opacity-40 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Applica Ripartizione
            </button>
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-slate-400">
          Nessun margine disponibile da spostare al momento.
        </div>
      )}
    </div>
  );
};
