import React from 'react';
import { ClipboardList, HeartPulse, Trophy } from 'lucide-react';
import {
  resolvePlayerShortTermGoal,
  SHORT_TERM_GOALS,
} from '../../engine/contractNegotiationEngine';
import { formatEuro } from '../../engine/ratings';
import { Player } from '../../types';

interface PlayerContractSummaryGridProps {
  player: Player;
  expiryYear: number;
  isFreeAgent: boolean;
  buyoutCost: number;
  isScouted: boolean;
  careerSummary: {
    seasonsPlayed: number;
    totalGp: number;
    totalPts: number;
  };
  estimatedPotential: number;
}

export const PlayerContractSummaryGrid: React.FC<
  PlayerContractSummaryGridProps
> = ({
  player,
  expiryYear,
  isFreeAgent,
  buyoutCost,
  isScouted,
  careerSummary,
  estimatedPotential,
}) => {
  const hasClauses =
    (player.contractOption && player.contractOption !== 'none') ||
    (player.promotionBonus && player.promotionBonus > 0) ||
    (player.titleBonus && player.titleBonus > 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-8 fm-card rounded-2xl p-5">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-400 mb-3.5">
          <ClipboardList className="w-4 h-4" />
          Contratto &amp; Profilo Atleta
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
          <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
            <span className="text-slate-400">Ingaggio Annuo:</span>
            <span className="font-mono font-bold text-orange-300">
              {formatEuro(player.salary)}
            </span>
          </div>
          <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
            <span className="text-slate-400">Durata Contratto:</span>
            <span className="font-mono font-bold text-white">
              {player.contractYears}{' '}
              {player.contractYears === 1 ? 'anno' : 'anni'} (Giu {expiryYear})
            </span>
          </div>
          <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
            <span className="text-slate-400">Età &amp; Data di Nascita:</span>
            <span className="font-mono font-semibold text-slate-100">
              {player.age} anni ({player.birthDate})
            </span>
          </div>
          <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
            <span className="text-slate-400">Taglia Fisica:</span>
            <span className="font-mono font-semibold text-slate-100">
              {player.heightCm} cm • {player.weightKg} kg
            </span>
          </div>
          <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
            <span className="text-slate-400">Status &amp; Personalità:</span>
            <span className="font-semibold text-slate-100">
              {player.promisedRole} • {player.personality}
            </span>
          </div>
          <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
            <span className="text-slate-400">Obiettivo a Breve Termine:</span>
            <span className="font-semibold text-sky-300">
              {SHORT_TERM_GOALS[resolvePlayerShortTermGoal(player)].label}
            </span>
          </div>
          <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
            <span className="text-slate-400">Clausola Buyout:</span>
            <span className="font-mono font-semibold text-slate-100">
              {isFreeAgent ? 'Svincolato (€0)' : formatEuro(buyoutCost)}
            </span>
          </div>
          {hasClauses && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {player.contractOption === 'player_option' && (
                <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[11px] font-bold">
                  Opzione Giocatore (PO)
                </span>
              )}
              {player.contractOption === 'team_option' && (
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-bold">
                  Opzione Squadra (TO)
                </span>
              )}
              {player.promotionBonus != null && player.promotionBonus > 0 && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold">
                  Bonus Promozione: {formatEuro(player.promotionBonus)}
                </span>
              )}
              {player.titleBonus != null && player.titleBonus > 0 && (
                <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/35 text-purple-300 text-[11px] font-bold">
                  Bonus Titolo: {formatEuro(player.titleBonus)}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <HeartPulse
              className={`w-4 h-4 ${
                player.injuryWeeks > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            />
            <span
              className={
                player.injuryWeeks > 0
                  ? 'font-bold text-red-400'
                  : 'font-semibold text-emerald-300'
              }
            >
              {player.injuryWeeks > 0
                ? `Infortunato (${player.injuryWeeks} settimane di stop)`
                : 'Idoneità medica completa — Pronto a scendere in campo'}
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-black/35 border border-white/10 text-[11px] font-semibold text-slate-300">
            {player.rosterSlot === 'starter'
              ? 'Quintetto Base'
              : player.rosterSlot === 'bench'
              ? 'Panchina (A Referto)'
              : 'Fuori Referto / Riserva'}
          </span>
        </div>
      </div>

      <div className="lg:col-span-4 fm-card rounded-2xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-400 mb-3">
            <Trophy className="w-4 h-4" />
            Riepilogo Carriera &amp; Upside
          </div>
          <div className="space-y-2 text-xs text-slate-300">
            <div className="fm-subcard rounded-xl px-3 py-2 flex justify-between items-center">
              <span className="text-slate-400">Stagioni registrate</span>
              <span className="font-mono font-bold text-white">
                {careerSummary.seasonsPlayed}
              </span>
            </div>
            <div className="fm-subcard rounded-xl px-3 py-2 flex justify-between items-center">
              <span className="text-slate-400">Presenze carriera</span>
              <span className="font-mono font-bold text-white">
                {careerSummary.totalGp}
              </span>
            </div>
            <div className="fm-subcard rounded-xl px-3 py-2 flex justify-between items-center">
              <span className="text-slate-400">Punti totali realizzati</span>
              <span className="font-mono font-bold text-orange-400">
                {careerSummary.totalPts}
              </span>
            </div>
            <div className="fm-subcard rounded-xl px-3 py-2 flex justify-between items-center">
              <span className="text-slate-400">Potenziale stimato</span>
              <span className="font-mono font-bold text-emerald-400">
                {isScouted ? estimatedPotential : 'Richiede scouting'}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-white/[0.06] text-[11px] text-slate-400 flex justify-between">
          <span>
            Target minuti:{' '}
            <b className="font-mono text-slate-200">{player.targetMinutes}m</b>
          </span>
          <span>
            Priorità: <b className="text-slate-200">{player.minutePriority}</b>
          </span>
        </div>
      </div>
    </div>
  );
};
