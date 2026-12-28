import React from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Compass,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  PersonalityMeta,
  ShortTermGoalMeta,
} from '../../engine/contractNegotiationEngine';
import {
  FreeAgentInterestBreakdown,
  getFreeAgentDecisionDays,
} from '../../engine/freeAgencyEngine';
import { formatEuro } from '../../engine/ratings';
import { ContractRole, PendingFreeAgentOffer, Player } from '../../types';

interface CounterOfferData {
  salary: number;
  years: 1 | 2 | 3;
  role: ContractRole;
  signingBonus: number;
}

interface NegotiationProfileSidebarProps {
  player: Player;
  personalityMeta: PersonalityMeta;
  goalMeta: ShortTermGoalMeta;
  projectAppeal: { score: number; label: string; summary: string };
  isOffseasonFreeAgent: boolean;
  liveInterest: FreeAgentInterestBreakdown | null;
  existingPendingOffer?: PendingFreeAgentOffer;
  roundNumber: number;
  maxRounds: number;
  patiencePct: number;
  walkedAway: boolean;
  agentMsg: { ok: boolean; text: string } | null;
  counterOffer: CounterOfferData | null;
  onAcceptCounter: () => void;
}

export const NegotiationProfileSidebar: React.FC<
  NegotiationProfileSidebarProps
> = ({
  player,
  personalityMeta,
  goalMeta,
  projectAppeal,
  isOffseasonFreeAgent,
  liveInterest,
  existingPendingOffer,
  roundNumber,
  maxRounds,
  patiencePct,
  walkedAway,
  agentMsg,
  counterOffer,
  onAcceptCounter,
}) => {
  return (
    <div className="lg:col-span-5 space-y-2.5">
      {/* Compact Profile Card */}
      <div className="fm-subcard rounded-xl p-2.5 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Award className="w-3 h-3 text-amber-400 shrink-0" />
              Personalità
            </div>
            <span
              title={personalityMeta.tagline}
              className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${personalityMeta.badgeClass}`}
            >
              {player.personality}
            </span>
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Compass className="w-3 h-3 text-sky-400 shrink-0" />
              Ambizione
            </div>
            <div
              title={goalMeta.description}
              className="text-[11px] font-bold text-sky-200 truncate"
            >
              {goalMeta.label}
            </div>
          </div>
        </div>

        <div className="pt-1.5 border-t border-slate-800/70 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-400" />
              Appeal Progetto:{' '}
              <b className="text-slate-200 normal-case">{projectAppeal.label}</b>
            </span>
            <span className="font-mono text-emerald-300">
              {projectAppeal.score}/99
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all ${
                projectAppeal.score >= 70
                  ? 'bg-emerald-400'
                  : projectAppeal.score >= 50
                  ? 'bg-amber-400'
                  : 'bg-rose-400'
              }`}
              style={{ width: `${projectAppeal.score}%` }}
            />
          </div>
          <p
            title={projectAppeal.summary}
            className="text-[10.5px] text-slate-400 line-clamp-1"
          >
            {projectAppeal.summary}
          </p>
        </div>
      </div>

      {/* Offseason Multi-Day Interest Bar (NBA 2K style) OR Agent Patience Bar */}
      {isOffseasonFreeAgent && liveInterest ? (
        <div className="p-2.5 rounded-xl bg-slate-950/90 border border-orange-500/35 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-white">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              Interesse
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${
                  !liveInterest.meetsMinimum
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                    : liveInterest.score >= 80
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                }`}
              >
                {liveInterest.label}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-sky-300 font-semibold">
                <Clock className="w-3 h-3" />
                {existingPendingOffer
                  ? `${existingPendingOffer.daysRemaining}g`
                  : `${getFreeAgentDecisionDays(player)}g`}
              </span>
              <span className="font-mono text-xs font-black text-white">
                {liveInterest.score}%
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="relative h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  !liveInterest.meetsMinimum
                    ? 'bg-rose-500'
                    : liveInterest.score >= 80
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
                }`}
                style={{ width: `${liveInterest.score}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/80"
                style={{ left: `${liveInterest.minRequiredScore}%` }}
                title={`Soglia minima richiesta: ${liveInterest.minRequiredScore}%`}
              />
              {existingPendingOffer?.rivalOffers[0] && (
                <div
                  className="absolute top-0 bottom-0 w-1 bg-rose-400"
                  style={{
                    left: `${existingPendingOffer.rivalOffers[0].interestScore}%`,
                  }}
                  title={`Miglior rivale (${existingPendingOffer.rivalOffers[0].teamShort}): ${existingPendingOffer.rivalOffers[0].interestScore}%`}
                />
              )}
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>Min: {liveInterest.minRequiredScore}%</span>
              {existingPendingOffer?.rivalOffers[0] ? (
                <span
                  className={
                    liveInterest.score >=
                    existingPendingOffer.rivalOffers[0].interestScore
                      ? 'text-emerald-400 font-bold'
                      : 'text-rose-400 font-bold'
                  }
                >
                  {liveInterest.score >=
                  existingPendingOffer.rivalOffers[0].interestScore
                    ? `Davanti a ${existingPendingOffer.rivalOffers[0].teamShort} (${existingPendingOffer.rivalOffers[0].interestScore}%)`
                    : `Dietro a ${existingPendingOffer.rivalOffers[0].teamShort} (${existingPendingOffer.rivalOffers[0].interestScore}%)`}
                </span>
              ) : (
                <span>
                  Richiesta: {formatEuro(liveInterest.minAcceptableSalary)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            {liveInterest.factors.map((f) => (
              <span
                key={f.label}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                  f.delta > 0
                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                    : f.delta < 0
                    ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                {f.delta > 0 ? `+${f.delta}` : f.delta} {f.label}
              </span>
            ))}
          </div>

          {existingPendingOffer &&
            existingPendingOffer.rivalOffers.length > 0 && (
              <div className="pt-1.5 border-t border-slate-800 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Offerte Concorrenti
                </div>
                {existingPendingOffer.rivalOffers.map((r) => (
                  <div
                    key={r.teamId}
                    className="flex items-center justify-between text-[10.5px] bg-slate-900/75 rounded-lg px-2 py-1"
                  >
                    <span className="text-slate-200 font-semibold truncate pr-2">
                      {r.teamShort}{' '}
                      <span className="text-slate-400 font-mono font-normal">
                        • {formatEuro(r.salary)} × {r.years}a
                      </span>
                    </span>
                    <span
                      className={`font-mono font-bold shrink-0 ${
                        r.interestScore > liveInterest.score
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {r.interestScore}%
                    </span>
                  </div>
                ))}
              </div>
            )}
        </div>
      ) : (
        <div className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3">
          <div className="text-[11px] font-semibold text-slate-300 shrink-0">
            Pazienza Agente ({Math.min(roundNumber, maxRounds)}/{maxRounds})
          </div>
          <div className="flex items-center gap-2 flex-1 max-w-[180px]">
            <div className="h-2 flex-1 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  patiencePct >= 60
                    ? 'bg-emerald-400'
                    : patiencePct >= 30
                    ? 'bg-amber-400'
                    : 'bg-red-500'
                }`}
                style={{ width: `${patiencePct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-bold text-slate-300 w-8 text-right">
              {patiencePct}%
            </span>
          </div>
        </div>
      )}

      {/* Agent Feedback + Interactive Counter-Offer */}
      {agentMsg && (
        <div
          className={`p-2.5 rounded-xl text-[11px] font-medium border space-y-2 ${
            agentMsg.ok
              ? 'bg-emerald-950/50 border-emerald-700 text-emerald-200'
              : walkedAway
              ? 'bg-red-950/60 border-red-700 text-red-200'
              : 'bg-amber-950/40 border-amber-600/50 text-amber-100'
          }`}
        >
          <div className="flex items-start gap-2">
            {agentMsg.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            )}
            <span className="leading-snug">{agentMsg.text}</span>
          </div>

          {counterOffer && !walkedAway && !agentMsg.ok && (
            <div className="pt-1.5 border-t border-amber-500/25 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10.5px] text-amber-200">
                <Sparkles className="w-3 h-3 inline mr-1 text-amber-400" />
                Richiesta:{' '}
                <b className="font-mono">
                  {formatEuro(counterOffer.salary)}/a
                </b>{' '}
                • <b>{counterOffer.years === 2 ? '2a' : '1a'}</b> •{' '}
                <b>{counterOffer.role}</b>
                {counterOffer.signingBonus > 0
                  ? ` (+${formatEuro(counterOffer.signingBonus)})`
                  : ''}
              </div>
              <button
                type="button"
                onClick={onAcceptCounter}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[10.5px] cursor-pointer"
              >
                Accetta Controproposta
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
