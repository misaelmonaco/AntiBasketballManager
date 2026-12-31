import React, { useState } from 'react';
import {
  Banknote,
  Check,
  Handshake,
  Tag,
  X,
} from 'lucide-react';
import { formatEuro } from '../../engine/ratings';
import { getPlayerBuyoutClause } from '../../engine/scoutingEngine';
import { Player, TransferOffer } from '../../types';

interface Props {
  player: Player;
  offers: TransferOffer[];
  onRespondOffer: (offerId: string, accept: boolean) => void;
  onCounterOffer: (
    offerId: string,
    requestedAmount: number
  ) => {
    status: 'accepted' | 'countered' | 'final_offer' | 'withdrawn' | 'error';
    newOfferAmount?: number;
    message: string;
  };
  onToggleTransferList: (playerId: string) => void;
  onClose: () => void;
  onPlayerSold: () => void;
}

export const PlayerBuyoutOffersModal: React.FC<Props> = ({
  player,
  offers,
  onRespondOffer,
  onCounterOffer,
  onToggleTransferList,
  onClose,
  onPlayerSold,
}) => {
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterAmount, setCounterAmount] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const buyoutClause = getPlayerBuyoutClause(player);
  const stepUnit = buyoutClause < 25_000 ? 1_000 : 5_000;

  const openCounter = (off: TransferOffer) => {
    if (off.isFinalOffer) return;
    if (counterOfferId === off.id) {
      setCounterOfferId(null);
      return;
    }
    const target = Math.max(
      off.buyoutAmount + stepUnit,
      Math.round((off.buyoutAmount * 1.15) / stepUnit) * stepUnit
    );
    setCounterOfferId(off.id);
    setCounterAmount(target);
    setFeedback(null);
  };

  const handleSubmitCounter = (off: TransferOffer) => {
    const res = onCounterOffer(off.id, counterAmount);
    setFeedback({
      ok: res.status === 'accepted' || res.status === 'countered',
      text: res.message,
    });
    if (res.status === 'accepted' || res.status === 'final_offer' || res.status === 'withdrawn') {
      setCounterOfferId(null);
    } else if (res.newOfferAmount) {
      setCounterAmount(
        Math.max(
          res.newOfferAmount + stepUnit,
          Math.round((res.newOfferAmount * 1.1) / stepUnit) * stepUnit
        )
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="fm-modal rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-emerald-500/35 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
              Mercato in Uscita • Buyout
            </div>
            <h3 className="text-lg font-extrabold text-white flex items-center gap-2 mt-0.5">
              <Banknote className="w-5 h-5 text-emerald-400" />
              Offerte per {player.firstName} {player.lastName}
            </h3>
            <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
              <span>
                {player.primaryPosition} • OVR <b className="text-orange-300">{player.overall}</b>
              </span>
              <span>•</span>
              <span>
                Clausola Buyout:{' '}
                <b className="font-mono text-emerald-300">{formatEuro(buyoutClause)}</b>
              </span>
              {player.onTransferList && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-[11px] font-bold text-amber-300">
                  In Lista Trasferimenti
                </span>
              )}
            </div>
          </div>
          <button
            aria-label="Chiudi"
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
              feedback.ok
                ? 'bg-emerald-950/45 border-emerald-500/40 text-emerald-200'
                : 'bg-amber-950/45 border-amber-500/40 text-amber-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Offers List or Empty State */}
        {offers.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-5 text-center space-y-3">
            <div className="text-sm font-bold text-slate-200">
              Nessuna offerta di buyout attiva al momento
            </div>
            <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
              {player.onTransferList
                ? 'Il giocatore è già in Lista Trasferimenti: i club interessati potrebbero presentare un’offerta nei prossimi giorni.'
                : 'Puoi inserirlo in Lista Trasferimenti per sondare il mercato e attirare offerte di buyout dai club interessati.'}
            </p>
            {!player.loanedFromTeamId && (
              <button
                type="button"
                onClick={() => onToggleTransferList(player.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  player.onTransferList
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                    : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/45'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                {player.onTransferList
                  ? 'Rimuovi da Lista Trasferimenti'
                  : 'Metti in Lista Trasferimenti'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
            {offers.map((off) => {
              const isLoan = off.offerType === 'loan';
              const isNegotiating = counterOfferId === off.id;
              return (
                <div
                  key={off.id}
                  className="rounded-xl border border-slate-700/80 bg-slate-950/80 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-white">
                          {off.fromTeamName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                            isLoan
                              ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                          }`}
                        >
                          {isLoan ? 'Prestito' : 'Buyout'}
                        </span>
                        {off.isFinalOffer && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/35">
                            Offerta Finale
                          </span>
                        )}
                      </div>
                      {off.reason && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {off.reason}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-black font-mono text-emerald-400">
                        {isLoan
                          ? `${off.loanSalarySharePct ?? 75}% ingaggio`
                          : formatEuro(off.buyoutAmount)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Giornata {off.round}
                      </div>
                    </div>
                  </div>

                  {isNegotiating && !isLoan && (
                    <div className="p-3 rounded-xl bg-slate-900/90 border border-amber-500/35 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span>Richiesta controproposta (€):</span>
                        <span className="font-mono font-bold text-amber-300">
                          {formatEuro(counterAmount)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step={stepUnit}
                          min={off.buyoutAmount + stepUnit}
                          value={counterAmount}
                          onChange={(e) => setCounterAmount(Number(e.target.value))}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono font-bold text-white focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitCounter(off)}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          Invia Rilancio
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => onRespondOffer(off.id, false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/70 hover:text-rose-200 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Rifiuta
                    </button>
                    {!isLoan && !off.isFinalOffer && (
                      <button
                        type="button"
                        onClick={() => openCounter(off)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold cursor-pointer"
                      >
                        <Handshake className="w-3.5 h-3.5" />
                        {isNegotiating ? 'Annulla Rilancio' : 'Tratta / Rilancia'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onRespondOffer(off.id, true);
                        onPlayerSold();
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accetta
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
          {offers.length > 0 && !player.loanedFromTeamId ? (
            <button
              type="button"
              onClick={() => onToggleTransferList(player.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" />
              {player.onTransferList ? 'Togli da Lista' : 'Lista Trasferimenti'}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
