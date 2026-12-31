import React, { useMemo } from 'react';
import { ArrowUpRight, Clock, Send, Sparkles, X } from 'lucide-react';
import { findYouthLoanDestinations } from '../../engine/youthLoanEngine';
import { getEffectivePotential } from '../../engine/playerProgressionEngine';
import { Player, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';

interface YouthLoanModalProps {
  player: Player;
  userTeam: Team;
  allTeams: Team[];
  onConfirmLoan: (
    playerId: string,
    destinationTeamId: string,
    guaranteedMinutes: number,
    salarySharePct: 50 | 75 | 100
  ) => { ok: boolean; message: string };
  onClose: () => void;
}

export const YouthLoanModal: React.FC<YouthLoanModalProps> = ({
  player,
  userTeam,
  allTeams,
  onConfirmLoan,
  onClose,
}) => {
  const destinations = useMemo(
    () => findYouthLoanDestinations(player, userTeam, allTeams),
    [player, userTeam, allTeams]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl fm-modal rounded-3xl overflow-hidden shadow-2xl border border-white/15">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 bg-emerald-950/25">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-300">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                Sviluppo Giovani • Prestito Formativo
              </div>
              <h3 className="font-display text-base font-bold text-white">
                Invia {player.firstName} {player.lastName} in Prestito ({player.primaryPosition}, OVR {player.overall} / POT {getEffectivePotential(player)})
              </h3>
            </div>
          </div>

          <button
            aria-label="Chiudi"
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
          <p className="text-xs text-slate-300 leading-relaxed">
            Scegli una destinazione dove il talento avrà spazio reale nelle rotazioni. Al termine della stagione rientrerà automaticamente al club con statistiche accumulate e bonus di crescita.
          </p>

          {destinations.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 fm-subcard rounded-2xl">
              Nessun club disponibile trovato per il prestito in questo momento.
            </div>
          ) : (
            <div className="space-y-2.5">
              {destinations.map((dest) => (
                <div
                  key={dest.team.id}
                  className="fm-subcard rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 border border-white/10 hover:border-emerald-500/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ClubBadge
                      shortName={dest.team.shortName}
                      primaryColor={dest.team.primaryColor}
                      secondaryColor={dest.team.secondaryColor}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-white truncate">
                        {dest.team.name}
                      </div>
                      <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="text-sky-300 font-semibold">{dest.leagueName}</span>
                        <span>•</span>
                        <span>{dest.roleLabel}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right space-y-0.5">
                      <div className="inline-flex items-center gap-1 text-xs font-mono font-bold text-amber-300">
                        <Clock className="w-3.5 h-3.5" />
                        {dest.guaranteedMinutes} min/g garantiti
                      </div>
                      <div className="text-[11px] text-emerald-300 flex items-center justify-end gap-1">
                        <Sparkles className="w-3 h-3" />
                        Crescita {dest.growthRating} • Ingaggio {dest.salarySharePct}% a carico ospite
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const res = onConfirmLoan(
                          player.id,
                          dest.team.id,
                          dest.guaranteedMinutes,
                          dest.salarySharePct
                        );
                        if (res.ok) onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      Invia in Prestito
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
