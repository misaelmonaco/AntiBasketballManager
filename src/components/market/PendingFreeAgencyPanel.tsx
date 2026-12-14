import React from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Handshake,
  MinusCircle,
  ShieldAlert,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react';
import { formatEuro } from '../../engine/ratings';
import { FreeAgentDecisionOutcome, PendingFreeAgentOffer } from '../../types';

interface Props {
  pendingOffers: PendingFreeAgentOffer[];
  recentOutcomes?: FreeAgentDecisionOutcome[];
  heldSalary: number;
  heldCash: number;
  onEditOffer: (playerId: string) => void;
  onWithdrawOffer: (playerId: string) => void;
  onOpenProfile: (playerId: string) => void;
}

export const PendingFreeAgencyPanel: React.FC<Props> = ({
  pendingOffers,
  recentOutcomes = [],
  heldSalary,
  heldCash,
  onEditOffer,
  onWithdrawOffer,
  onOpenProfile,
}) => {
  const outcomesStrip =
    recentOutcomes.length > 0 ? (
      <div className="fm-card rounded-2xl p-3.5 space-y-2 border border-slate-800">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Ultimi Esiti Free Agency ({recentOutcomes.length})
        </div>
        <div className="flex flex-wrap gap-2">
          {recentOutcomes.slice(0, 6).map((o) => {
            const isWon = o.outcome === 'signed_user';
            const isLost = o.outcome === 'signed_rival';
            return (
              <div
                key={o.id}
                title={o.summary}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                  isWon
                    ? 'bg-emerald-950/45 border-emerald-500/40 text-emerald-200'
                    : isLost
                    ? 'bg-rose-950/45 border-rose-500/40 text-rose-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {isWon ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : isLost ? (
                  <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                ) : (
                  <MinusCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
                <span className="font-bold text-white">{o.playerName}</span>
                <span className="text-[10px] opacity-90">
                  {isWon
                    ? '→ Firmato con noi'
                    : isLost
                    ? `→ Scelto ${o.winnerTeamShort ?? 'altro club'}`
                    : '→ Rifiutato'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    ) : null;

  if (pendingOffers.length === 0) {
    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-sky-500/25 bg-sky-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-100">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              <strong className="text-white">Free Agency Estiva multi-giorno attiva:</strong>{' '}
              le offerte ai Free Agent vengono valutate in <b>2–4 giorni</b> contro le proposte
              dei club rivali. Puoi gestire fino a <b>5 trattative</b> contemporaneamente e
              rilanciare prima della decisione finale.
            </span>
          </div>
        </div>
        {outcomesStrip}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="fm-card rounded-2xl p-4 space-y-3 border border-orange-500/30">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-orange-400" />
          <h3 className="text-sm font-extrabold text-white tracking-tight">
            Trattative Free Agency in Corso ({pendingOffers.length}/5)
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
          <span>
            Cap impegnato:{' '}
            <b className="font-mono text-amber-300">{formatEuro(heldSalary)}</b>
          </span>
          {heldCash > 0 && (
            <span>
              Bonus firma prenotati:{' '}
              <b className="font-mono text-sky-300">{formatEuro(heldCash)}</b>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {pendingOffers.map((offer) => {
          const bestRival = offer.rivalOffers[0];
          const meetsMin = offer.userInterestScore >= offer.minRequiredScore;
          const isLeading =
            meetsMin &&
            (!bestRival || offer.userInterestScore >= bestRival.interestScore);
          const isOutbid =
            Boolean(bestRival) && bestRival.interestScore > offer.userInterestScore;

          const barColor = !meetsMin
            ? 'bg-rose-500'
            : isLeading
            ? 'bg-emerald-400'
            : 'bg-amber-400';

          return (
            <div
              key={offer.id}
              className={`rounded-xl border p-3.5 space-y-2.5 bg-slate-950/70 ${
                isOutbid
                  ? 'border-rose-500/45'
                  : isLeading
                  ? 'border-emerald-500/35'
                  : 'border-amber-500/35'
              }`}
            >
              {/* Top row */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(offer.playerId)}
                    className="text-sm font-extrabold text-white hover:text-orange-300 transition-colors cursor-pointer text-left"
                  >
                    {offer.playerName}
                  </button>
                  <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                    <span className="font-bold text-slate-200">
                      {offer.playerPosition}
                    </span>
                    <span>•</span>
                    <span>{offer.playerAge} anni</span>
                    <span>•</span>
                    <span className="font-mono font-bold text-orange-300">
                      OVR {offer.playerOverall}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                      offer.daysRemaining <= 1
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        : 'bg-slate-800 text-slate-200 border-slate-700'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    {offer.daysRemaining <= 1
                      ? 'Decide domani!'
                      : `Decide tra ${offer.daysRemaining}g`}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                      isLeading
                        ? 'text-emerald-400'
                        : isOutbid
                        ? 'text-rose-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {isLeading ? (
                      <>
                        <Trophy className="w-3 h-3" /> In vantaggio
                      </>
                    ) : isOutbid ? (
                      <>
                        <ShieldAlert className="w-3 h-3" /> Superato da {bestRival.teamShort}
                      </>
                    ) : (
                      <>
                        <TrendingUp className="w-3 h-3" /> Sotto soglia ({offer.minRequiredScore}%)
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* User Offer & Interest Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">
                    Tua offerta:{' '}
                    <b className="font-mono text-white">
                      {formatEuro(offer.offeredSalary)}
                    </b>{' '}
                    × {offer.contractYears}a •{' '}
                    <span className="text-amber-200">{offer.promisedRole}</span>
                    {offer.signingBonus > 0
                      ? ` (+${Math.round(offer.signingBonus / 1000)}k)`
                      : ''}
                  </span>
                  <span className="font-mono font-extrabold text-white">
                    {offer.userInterestScore}%
                  </span>
                </div>
                <div className="relative h-2.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${offer.userInterestScore}%` }}
                  />
                  {/* Soglia minima marker */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white/75"
                    style={{ left: `${offer.minRequiredScore}%` }}
                    title={`Soglia minima interesse: ${offer.minRequiredScore}%`}
                  />
                </div>
              </div>

              {/* Competing CPU Offers */}
              <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Offerte Concorrenti ({offer.rivalOffers.length})
                </div>
                {offer.rivalOffers.length === 0 ? (
                  <div className="text-[11px] text-slate-500 italic">
                    Nessun club rivale ha ancora presentato un’offerta ufficiale.
                  </div>
                ) : (
                  <div className="space-y-1">
                    {offer.rivalOffers.map((r) => (
                      <div
                        key={r.teamId}
                        className="flex items-center justify-between gap-2 text-[11px] bg-slate-900/70 rounded-lg px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-slate-200 truncate">
                            {r.teamName}
                          </span>
                          {r.euroCup && (
                            <span
                              className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
                                r.euroCup === 'EL'
                                  ? 'bg-orange-500/20 text-orange-300'
                                  : 'bg-sky-500/20 text-sky-300'
                              }`}
                            >
                              {r.euroCup}
                            </span>
                          )}
                          <span className="text-slate-400 font-mono shrink-0">
                            {formatEuro(r.salary)} × {r.years}a
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="w-14 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                r.interestScore > offer.userInterestScore
                                  ? 'bg-rose-400'
                                  : 'bg-slate-400'
                              }`}
                              style={{ width: `${r.interestScore}%` }}
                            />
                          </div>
                          <span
                            className={`font-mono font-bold text-[10px] w-7 text-right ${
                              r.interestScore > offer.userInterestScore
                                ? 'text-rose-300'
                                : 'text-slate-300'
                            }`}
                          >
                            {r.interestScore}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {offer.lastUpdateNote && (
                <div className="text-[10.5px] text-slate-400 italic">
                  {offer.lastUpdateNote}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onWithdrawOffer(offer.playerId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/70 hover:text-rose-300 text-slate-300 text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Ritira
                </button>
                <button
                  type="button"
                  onClick={() => onEditOffer(offer.playerId)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-[11px] font-extrabold cursor-pointer transition-colors"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  Rilancia / Modifica
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
    {outcomesStrip}
    </div>
  );
};
