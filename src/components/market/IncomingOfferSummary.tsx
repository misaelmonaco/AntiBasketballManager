import { Check, Handshake } from 'lucide-react';
import React from 'react';
import { formatEuro } from '../../engine/ratings';
import { Player, TransferOffer } from '../../types';

interface IncomingOfferSummaryProps {
  off: TransferOffer;
  roundsUsed: number;
  gainedDelta: number;
  initialAmount: number;
  player: Player | undefined;
  clause: number | null;
  onRespondOffer: (offerId: string, accept: boolean) => void;
  openNegotiation: (off: TransferOffer) => void;
  isNegotiating: boolean;
  setNegotiatingOfferId: React.Dispatch<React.SetStateAction<string | null>>;
}

/** Giocatore richiesto e cifre dell'offerta. */
export const IncomingOfferSummary: React.FC<IncomingOfferSummaryProps> = ({
  off,
  roundsUsed,
  gainedDelta,
  initialAmount,
  player,
  clause,
  onRespondOffer,
  openNegotiation,
  isNegotiating,
  setNegotiatingOfferId,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <div className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
          <span>
            {off.fromTeamName} vuole{' '}
            <span className="text-orange-400">{off.playerName}</span>
          </span>
          <span
            className={`text-xs font-semibold ${
              off.offerType === 'loan' ? 'text-sky-300' : 'text-emerald-300'
            }`}
          >
            {off.offerType === 'loan'
              ? 'Prestito'
              : off.isFinalOffer
              ? 'Acquisto, offerta definitiva'
              : roundsUsed > 0
              ? `Acquisto, trattativa ${roundsUsed}/3`
              : 'Acquisto'}
          </span>
        </div>

        <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
          {off.offerType === 'loan' ? (
            <span>
              Prestito stagionale • paga{' '}
              <span className="text-sky-300 font-extrabold">
                {off.loanSalarySharePct ?? 75}%
              </span>{' '}
              dello stipendio
            </span>
          ) : (
            <span>
              Offre{' '}
              <span className="text-emerald-400 font-extrabold">
                {formatEuro(off.buyoutAmount)}
              </span>
            </span>
          )}
          {off.offerType !== 'loan' && gainedDelta > 0 && (
            <span className="text-emerald-300">
              +{formatEuro(gainedDelta)} da {formatEuro(initialAmount)}
            </span>
          )}
          {player && clause !== null && off.offerType !== 'loan' && (
            <span>
              • {player.primaryPosition}, OVR {player.overall} • Clausola{' '}
              <span className="text-slate-200 font-semibold">
                {formatEuro(clause)}
              </span>
            </span>
          )}
          {player && off.offerType === 'loan' && (
            <span>
              • {player.primaryPosition}, OVR {player.overall} • {player.age} anni
            </span>
          )}
          <span>• Giornata {off.round}</span>
        </div>
        {off.reason && (
          <div className="text-xs text-slate-400">{off.reason}</div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onRespondOffer(off.id, true)}
          className="flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          {off.offerType === 'loan' ? 'Accetta prestito' : 'Accetta e incassa'}
        </button>

        {off.offerType !== 'loan' && (
          <button
            type="button"
            disabled={Boolean(off.isFinalOffer)}
            onClick={() => openNegotiation(off)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-bold text-xs transition ${
              off.isFinalOffer
                ? 'bg-slate-900 border-slate-800 text-slate-500 cursor-not-allowed'
                : isNegotiating
                ? 'bg-amber-500 text-slate-950 border-amber-400 cursor-pointer'
                : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/50 text-amber-300 cursor-pointer'
            }`}
          >
            <Handshake className="w-3.5 h-3.5" />
            {off.isFinalOffer ? 'Definitiva' : 'Contratta'}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (isNegotiating) setNegotiatingOfferId(null);
            onRespondOffer(off.id, false);
          }}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-red-900/50 text-slate-300 font-semibold text-xs cursor-pointer"
        >
          Rifiuta
        </button>
      </div>
    </div>
  );
};
