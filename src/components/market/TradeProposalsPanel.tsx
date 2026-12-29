import { Check } from 'lucide-react';
import React from 'react';
import { formatEuro } from '../../engine/ratings';
import { MARKET_SECONDARY_BUTTON } from './MarketTableCells';
import { IncomingTradeProposal } from '../../types';

interface TradeProposalsPanelProps {
  incomingTradeProposals: IncomingTradeProposal[];
  onRespondTradeProposal: (proposalId: string, accept: boolean) => { ok: boolean; message: string; };
}

/** Proposte di scambio ricevute. */
export const TradeProposalsPanel: React.FC<TradeProposalsPanelProps> = ({
  incomingTradeProposals,
  onRespondTradeProposal,
}) => {
  return (
    <div className="fm-card rounded-2xl p-5 space-y-3">
      <h2 className="text-base font-bold text-white">
        Scambi proposti ({incomingTradeProposals.length})
      </h2>
      <div className="space-y-2.5">
        {incomingTradeProposals.map((tp) => (
          <div
            key={tp.id}
            className="fm-subcard rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              <div className="text-sm font-bold text-white">
                {tp.fromTeamName}
                {tp.isDeadlineOffer && (
                  <span className="ml-2 text-xs font-semibold text-rose-300">
                    Ultimo giorno di mercato
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-200">
                Offre <b className="text-emerald-300">{tp.offeredPlayerName}</b> ({tp.offeredPlayerPosition}, OVR {tp.offeredPlayerOverall}, {tp.offeredPlayerAge}a, {formatEuro(tp.offeredPlayerSalary)}) per{' '}
                <b className="text-orange-300">{tp.requestedPlayerName}</b> (OVR {tp.requestedPlayerOverall})
                {tp.cashAdjustment !== 0 && (
                  <span className="ml-1.5 font-mono font-bold text-amber-300">
                    {tp.cashAdjustment > 0
                      ? `• +${formatEuro(tp.cashAdjustment)} a tuo favore`
                      : `• conguaglio -${formatEuro(Math.abs(tp.cashAdjustment))}`}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400">{tp.reason}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onRespondTradeProposal(tp.id, false)}
                className={MARKET_SECONDARY_BUTTON}
              >
                Rifiuta
              </button>
              <button
                type="button"
                onClick={() => onRespondTradeProposal(tp.id, true)}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Accetta scambio
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
