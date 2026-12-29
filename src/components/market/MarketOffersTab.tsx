import React, { useMemo, useState } from 'react';
import { AlertTriangle, MessageSquare, X } from 'lucide-react';
import { IncomingTradeProposal, Player, TransferOffer } from '../../types';
import { getPlayerBuyoutClause } from '../../engine/scoutingEngine';
import { TradeProposalsPanel } from './TradeProposalsPanel';
import { IncomingOfferSummary } from './IncomingOfferSummary';
import { IncomingOfferNegotiation, roundToFiveK } from './IncomingOfferNegotiation';
import { TransferListTable } from './TransferListTable';

export interface BuyoutCounterFeedback {
  status: 'accepted' | 'countered' | 'final_offer' | 'withdrawn' | 'error';
  newOfferAmount?: number;
  message: string;
}

interface MarketOffersTabProps {
  incomingOffers: TransferOffer[];
  incomingTradeProposals?: IncomingTradeProposal[];
  roster: Player[];
  onRespondOffer: (offerId: string, accept: boolean) => void;
  onCounterOffer: (offerId: string, requestedAmount: number) => BuyoutCounterFeedback;
  onRespondTradeProposal?: (
    proposalId: string,
    accept: boolean
  ) => { ok: boolean; message: string };
  onToggleTransferList: (playerId: string) => void;
  onToggleLoanList: (playerId: string) => void;
  onExerciseLoanBuyout: (playerId: string) => void;
  onOpenProfile: (playerId: string) => void;
}

function getRiskAssessment(
  requestedAmount: number,
  initialAmount: number
): { label: string; badgeClass: string; isHighRisk: boolean } {
  const ratio = initialAmount > 0 ? (requestedAmount - initialAmount) / initialAmount : 0;
  if (ratio > 0.35) {
    return {
      label: 'Alto rischio rottura',
      badgeClass: 'bg-red-500/15 border-red-500/40 text-red-300',
      isHighRisk: true,
    };
  }
  if (ratio >= 0.2) {
    return {
      label: 'Ambiziosa',
      badgeClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
      isHighRisk: false,
    };
  }
  return {
    label: 'Moderata',
    badgeClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
    isHighRisk: false,
  };
}

/**
 * Scheda Offerte & Lista Trasferimenti: consente di accettare, rifiutare
 * o contrattare al rialzo le offerte di buyout ricevute per i propri giocatori.
 */
export const MarketOffersTab: React.FC<MarketOffersTabProps> = ({
  incomingOffers,
  incomingTradeProposals = [],
  roster,
  onRespondOffer,
  onCounterOffer,
  onRespondTradeProposal,
  onToggleTransferList,
  onToggleLoanList,
  onExerciseLoanBuyout,
  onOpenProfile,
}) => {
  const [negotiatingOfferId, setNegotiatingOfferId] = useState<string | null>(null);
  const [counterAmount, setCounterAmount] = useState<number>(0);
  const [withdrawnNotice, setWithdrawnNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const rosterById = useMemo(
    () => new Map(roster.map((p) => [p.id, p])),
    [roster]
  );

  const openNegotiation = (off: TransferOffer) => {
    if (off.isFinalOffer) return;
    if (negotiatingOfferId === off.id) {
      setNegotiatingOfferId(null);
      setErrorNotice(null);
      return;
    }
    const defaultTarget = roundToFiveK(off.buyoutAmount * 1.15, off.buyoutAmount + 5000);
    setNegotiatingOfferId(off.id);
    setCounterAmount(defaultTarget);
    setErrorNotice(null);
  };

  const handleSubmitCounter = (off: TransferOffer) => {
    const res = onCounterOffer(off.id, counterAmount);
    if (res.status === 'error') {
      setErrorNotice(res.message);
      return;
    }
    setErrorNotice(null);
    if (res.status === 'withdrawn') {
      setWithdrawnNotice(res.message);
      setNegotiatingOfferId(null);
      return;
    }
    if (res.status === 'accepted' || res.status === 'final_offer') {
      setNegotiatingOfferId(null);
      return;
    }
    const nextBase = res.newOfferAmount ?? off.buyoutAmount;
    setCounterAmount(roundToFiveK(nextBase * 1.1, nextBase + 5000));
  };

  // Ordine stabile: la riga non si sposta mentre si clicca
  const sortedRoster = [...roster].sort((a, b) => b.overall - a.overall);

  return (
    <div className="space-y-4">
      {incomingTradeProposals.length > 0 && onRespondTradeProposal && (
        <TradeProposalsPanel
          incomingTradeProposals={incomingTradeProposals}
          onRespondTradeProposal={onRespondTradeProposal}
        />
      )}

      <div className="fm-card rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-white">
            Offerte ricevute ({incomingOffers.length})
          </h2>
          {incomingOffers.length > 0 && (
            <p className="text-xs text-slate-400 mt-0.5">
              Sulle offerte di acquisto puoi rilanciare fino a 3 volte.
            </p>
          )}
        </div>

        {withdrawnNotice && (
          <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{withdrawnNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setWithdrawnNotice(null)}
              className="p-1 rounded-lg text-red-300 hover:text-white hover:bg-red-900/40 shrink-0 cursor-pointer"
              title="Chiudi avviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {incomingOffers.length === 0 ? (
          <div className="py-4 text-center text-slate-400 text-xs">
            Nessuna offerta. Metti in vendita un giocatore qui sotto per riceverne.
          </div>
        ) : (
          <div className="space-y-3">
            {incomingOffers.map((off) => {
              const player = rosterById.get(off.playerId);
              const clause = player ? getPlayerBuyoutClause(player) : null;
              const initialAmount = off.initialBuyoutAmount ?? off.buyoutAmount;
              const gainedDelta = off.buyoutAmount - initialAmount;
              const roundsUsed = off.negotiationRounds ?? 0;
              const isNegotiating = negotiatingOfferId === off.id;
              const risk = getRiskAssessment(counterAmount, initialAmount);
              const liveDeltaPct =
                off.buyoutAmount > 0
                  ? Math.round(((counterAmount - off.buyoutAmount) / off.buyoutAmount) * 100)
                  : 0;

              return (
                <div
                  key={off.id}
                  className={`p-4 rounded-xl bg-slate-950/60 border transition space-y-3 ${
                    isNegotiating
                      ? 'border-amber-500/55 ring-1 ring-amber-500/20'
                      : off.isFinalOffer
                      ? 'border-emerald-500/35'
                      : 'border-slate-800'
                  }`}
                >
                  <IncomingOfferSummary
                    off={off}
                    roundsUsed={roundsUsed}
                    gainedDelta={gainedDelta}
                    initialAmount={initialAmount}
                    player={player}
                    clause={clause}
                    onRespondOffer={onRespondOffer}
                    openNegotiation={openNegotiation}
                    isNegotiating={isNegotiating}
                    setNegotiatingOfferId={setNegotiatingOfferId}
                  />

                  {off.lastClubResponse && (
                    <div
                      className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                        off.isFinalOffer
                          ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                          : 'bg-slate-900/90 border-slate-700/80 text-slate-200'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-400" />
                      <span>{off.lastClubResponse}</span>
                    </div>
                  )}

                  {isNegotiating && (
                    <IncomingOfferNegotiation
                      off={off}
                      roundsUsed={roundsUsed}
                      clause={clause}
                      setCounterAmount={setCounterAmount}
                      setErrorNotice={setErrorNotice}
                      counterAmount={counterAmount}
                      liveDeltaPct={liveDeltaPct}
                      risk={risk}
                      errorNotice={errorNotice}
                      setNegotiatingOfferId={setNegotiatingOfferId}
                      handleSubmitCounter={handleSubmitCounter}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <TransferListTable
        roster={roster}
        sortedRoster={sortedRoster}
        onOpenProfile={onOpenProfile}
        onExerciseLoanBuyout={onExerciseLoanBuyout}
        onToggleTransferList={onToggleTransferList}
        onToggleLoanList={onToggleLoanList}
      />
    </div>
  );
};
