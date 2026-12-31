import React from 'react';
import { CheckCircle2, Handshake, MinusCircle, X, XCircle } from 'lucide-react';
import { formatItalianDate } from '../../engine/calendarUtils';
import { formatEuro } from '../../engine/ratings';
import { useGameStore } from '../../store/gameStore';

export const FreeAgencyOutcomeModal: React.FC = () => {
  const outcomes = useGameStore((s) => s.freeAgencyOutcomeModal);
  const closeModal = useGameStore((s) => s.closeFreeAgencyOutcomeModal);
  const setActiveTab = useGameStore((s) => s.setActiveTab);

  if (!outcomes || outcomes.length === 0) return null;

  const signedCount = outcomes.filter((o) => o.outcome === 'signed_user').length;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="fm-modal rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-orange-500/40 space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400">
              Decision Day • Free Agency
            </div>
            <h3 className="text-lg font-extrabold text-white flex items-center gap-2 mt-0.5">
              <Handshake className="w-5 h-5 text-orange-400" />
              {outcomes.length === 1
                ? 'Esito Trattativa Free Agency'
                : `Esiti Free Agency (${outcomes.length} decisioni)`}
            </h3>
          </div>
          <button
            aria-label="Chiudi"
            type="button"
            onClick={closeModal}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
          {outcomes.map((o) => {
            const isWon = o.outcome === 'signed_user';
            const isLost = o.outcome === 'signed_rival';
            return (
              <div
                key={o.id}
                className={`rounded-xl border p-3.5 space-y-1.5 ${
                  isWon
                    ? 'bg-emerald-950/35 border-emerald-500/45'
                    : isLost
                    ? 'bg-rose-950/35 border-rose-500/45'
                    : 'bg-slate-900/75 border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isWon ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : isLost ? (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    ) : (
                      <MinusCircle className="w-5 h-5 text-slate-400 shrink-0" />
                    )}
                    <div>
                      <div className="text-sm font-extrabold text-white">
                        {o.playerName}{' '}
                        <span className="text-xs font-mono text-orange-300">
                          ({o.playerPosition} • OVR {o.playerOverall})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatItalianDate(o.date)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border ${
                      isWon
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : isLost
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        : 'bg-slate-800 text-slate-300 border-slate-600'
                    }`}
                  >
                    {isWon
                      ? 'FIRMATO CON NOI'
                      : isLost
                      ? `FIRMA CON ${o.winnerTeamShort ?? 'RIVALE'}`
                      : 'RIFIUTATO'}
                  </span>
                </div>

                <p className="text-xs text-slate-200 leading-snug">{o.summary}</p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-1">
                  <span>
                    Tua offerta:{' '}
                    <b className="font-mono text-slate-200">
                      {formatEuro(o.userOfferedSalary)}
                    </b>{' '}
                    ({o.userInterestScore}%)
                  </span>
                  {isLost && o.winningSalary && (
                    <span>
                      Offerta vincente ({o.winnerTeamShort}):{' '}
                      <b className="font-mono text-rose-300">
                        {formatEuro(o.winningSalary)}
                      </b>{' '}
                      ({o.winningInterestScore}%)
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
          {signedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                closeModal();
                setActiveTab('roster');
              }}
              className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-xs font-bold text-emerald-200 cursor-pointer"
            >
              Vai al Roster
            </button>
          )}
          <button
            type="button"
            onClick={closeModal}
            className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-xs font-extrabold text-slate-950 cursor-pointer"
          >
            Ho capito
          </button>
        </div>
      </div>
    </div>
  );
};
