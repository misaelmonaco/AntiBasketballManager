import React from 'react';
import { formatItalianDate } from '../../engine/calendarUtils';
import { IncomingTradeProposal } from '../../types';

interface TradeDeadlineBannerProps {
  tradeWindowOpen: boolean;
  daysToDeadline: number | null;
  deadlineIso: string;
  incomingTradeProposals: IncomingTradeProposal[];
  marketTab: "rivals" | "rumors" | "transfers" | "scouting" | "scouted" | "offers";
  setMarketTab: React.Dispatch<React.SetStateAction<"rivals" | "rumors" | "transfers" | "scouting" | "scouted" | "offers">>;
}

/** Scadenza degli scambi, dove prevista. */
export const TradeDeadlineBanner: React.FC<TradeDeadlineBannerProps> = ({
  tradeWindowOpen,
  daysToDeadline,
  deadlineIso,
  incomingTradeProposals,
  marketTab,
  setMarketTab,
}) => {
  return (
    <div
      className={`rounded-2xl px-4 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2 ${
        !tradeWindowOpen
          ? 'bg-rose-950/35 border-rose-500/35 text-rose-200'
          : daysToDeadline !== null && daysToDeadline <= 7
          ? 'bg-amber-950/40 border-amber-500/45 text-amber-200'
          : 'bg-slate-950/70 border-slate-800 text-slate-300'
      }`}
    >
      <span>
        {tradeWindowOpen ? (
          <>
            <b className="text-white">Finestra Scambi, Prestiti &amp; Buyout aperta</b> •
            Trade Deadline: <b className="font-mono">{formatItalianDate(deadlineIso)}</b>
            {daysToDeadline !== null && daysToDeadline >= 0 && (
              <span className="ml-1.5 font-mono text-amber-300">
                ({daysToDeadline === 0 ? 'OGGI DEADLINE!' : `-${daysToDeadline}g`})
              </span>
            )}
          </>
        ) : (
          <>
            <b className="text-rose-300">Mercato tra club chiuso</b> (Trade Deadline del{' '}
            {formatItalianDate(deadlineIso)} superata) — Riaprirà in Offseason. Puoi comunque ingaggiare Free Agent.
          </>
        )}
      </span>
      {incomingTradeProposals.length > 0 && marketTab !== 'offers' && (
        <button
          type="button"
          onClick={() => setMarketTab('offers')}
          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
        >
          Vedi {incomingTradeProposals.length} Scambi Ricevuti →
        </button>
      )}
    </div>
  );
};
