import React from 'react';
import { formatEuro } from '../../engine/ratings';
import { TransferOffer } from '../../types';

export function roundToFiveK(amount: number, minAmount: number): number {
  const rounded = Math.round(amount / 5000) * 5000;
  return Math.max(minAmount, rounded);
}

interface IncomingOfferNegotiationProps {
  off: TransferOffer;
  roundsUsed: number;
  clause: number | null;
  setCounterAmount: React.Dispatch<React.SetStateAction<number>>;
  setErrorNotice: React.Dispatch<React.SetStateAction<string | null>>;
  counterAmount: number;
  liveDeltaPct: number;
  risk: { label: string; badgeClass: string; isHighRisk: boolean; };
  errorNotice: string | null;
  setNegotiatingOfferId: React.Dispatch<React.SetStateAction<string | null>>;
  handleSubmitCounter: (off: TransferOffer) => void;
}

/** Rilancio su un'offerta ricevuta. */
export const IncomingOfferNegotiation: React.FC<IncomingOfferNegotiationProps> = ({
  off,
  roundsUsed,
  clause,
  setCounterAmount,
  setErrorNotice,
  counterAmount,
  liveDeltaPct,
  risk,
  errorNotice,
  setNegotiatingOfferId,
  handleSubmitCounter,
}) => {
  return (
    <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/35 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-bold text-amber-300">
          Controproposta a {off.fromTeamName} (Round {roundsUsed + 1}/3)
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span>
            Attuale:{' '}
            <strong className="text-white">{formatEuro(off.buyoutAmount)}</strong>
          </span>
          {clause !== null && (
            <span>
              • Clausola:{' '}
              <strong className="text-slate-200">{formatEuro(clause)}</strong>
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-400 mr-1">
          Rilancia di
        </span>
        {[
          { label: '+10%', mult: 1.1 },
          { label: '+20%', mult: 1.2 },
          { label: '+30%', mult: 1.3 },
        ].map((preset) => {
          const targetVal = roundToFiveK(
            off.buyoutAmount * preset.mult,
            off.buyoutAmount + 5000
          );
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setCounterAmount(targetVal);
                setErrorNotice(null);
              }}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                counterAmount === targetVal
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-950 border-slate-700 hover:border-amber-500/50 text-slate-300'
              }`}
            >
              {preset.label} ({formatEuro(targetVal)})
            </button>
          );
        })}
        {clause !== null && clause > off.buyoutAmount && (
          <button
            type="button"
            onClick={() => {
              setCounterAmount(roundToFiveK(clause, off.buyoutAmount + 5000));
              setErrorNotice(null);
            }}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
              counterAmount === roundToFiveK(clause, off.buyoutAmount + 5000)
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-950 border-slate-700 hover:border-amber-500/50 text-slate-300'
            }`}
          >
            Clausola ({formatEuro(clause)})
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <input
            type="number"
            step={5000}
            min={off.buyoutAmount + 5000}
            value={counterAmount}
            onChange={(e) => {
              setCounterAmount(Number(e.target.value));
              setErrorNotice(null);
            }}
            className="w-full max-w-[190px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-extrabold text-white focus:outline-none focus:border-amber-500 tabular-nums"
          />
          <span className="text-xs font-bold text-amber-300 tabular-nums">
            {liveDeltaPct > 0 ? `+${liveDeltaPct}%` : `${liveDeltaPct}%`}
          </span>
        </div>

        <span
          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${risk.badgeClass}`}
        >
          {risk.label}
        </span>
      </div>

      {errorNotice && (
        <div className="text-xs text-red-400 font-semibold">{errorNotice}</div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={() => {
            setNegotiatingOfferId(null);
            setErrorNotice(null);
          }}
          className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
        >
          Annulla
        </button>
        <button
          type="button"
          disabled={counterAmount <= off.buyoutAmount}
          onClick={() => handleSubmitCounter(off)}
          className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-extrabold cursor-pointer"
        >
          Invia controproposta ({formatEuro(counterAmount)})
        </button>
      </div>
    </div>
  );
};
