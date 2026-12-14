import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Handshake,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import {
  computeClubProjectAppeal,
  evaluateDynamicContractProposal,
  PERSONALITY_PROFILES,
  resolvePlayerShortTermGoal,
  SHORT_TERM_GOALS,
} from '../engine/contractNegotiationEngine';
import {
  computeFreeAgentOfferInterest,
  getFreeAgentDecisionDays,
} from '../engine/freeAgencyEngine';
import { computeCoachTreeBonuses } from '../engine/managerSkillTree';
import { formatEuro } from '../engine/ratings';
import { computeStandings } from '../engine/seasonEngine';
import { useGameStore } from '../store/gameStore';
import { ContractRole, Player } from '../types';
import { PlayerTraitBadges } from './PlayerTraitBadges';

const CONTRACT_ROLES: { value: ContractRole; desc: string }[] = [
  { value: 'Stella della squadra', desc: 'Minuti garantiti 26+, leader offensivo.' },
  { value: 'Titolare fisso', desc: 'Quintetto base, minuti 20+.' },
  { value: 'Sesto uomo', desc: 'Primo cambio dalla panchina (14+ min).' },
  { value: 'Giocatore di rotazione', desc: 'Minutaggio flessibile dalla panchina.' },
];

interface Props {
  player: Player;
  mode: 'free_agent' | 'renewal' | 'buyout';
  freeCap: number;
  buyoutCost?: number;
  rivalTeamName?: string;
  isScouted: boolean;
  onClose: () => void;
  onSubmit: (
    salary: number,
    years: 1 | 2 | 3,
    role: ContractRole,
    signingBonus?: number,
    sixMonthExitClause?: boolean
  ) => { accepted: boolean; message: string };
}

export const ContractNegotiationModal: React.FC<Props> = ({
  player,
  mode,
  freeCap,
  buyoutCost = 0,
  rivalTeamName,
  isScouted,
  onClose,
  onSubmit,
}) => {
  const career = useGameStore((s) => s.career);
  const withdrawFreeAgentOffer = useGameStore((s) => s.withdrawFreeAgentOffer);
  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const isOffseasonFreeAgent =
    mode === 'free_agent' && career?.phase === 'offseason';
  const existingPendingOffer = useMemo(
    () =>
      isOffseasonFreeAgent
        ? (career?.pendingFreeAgentOffers ?? []).find(
            (o) => o.playerId === player.id
          )
        : undefined,
    [isOffseasonFreeAgent, career?.pendingFreeAgentOffers, player.id]
  );

  const bonusPresets = useMemo(
    () =>
      player.salary < 25_000
        ? [0, 1_500, 3_000, 6_000]
        : [0, 10_000, 25_000, 45_000],
    [player.salary]
  );

  const [offerSalary, setOfferSalary] = useState<number>(
    existingPendingOffer?.offeredSalary ?? player.salary
  );
  const [offerYears, setOfferYears] = useState<1 | 2 | 3>(
    existingPendingOffer?.contractYears ??
      (player.contractYears === 3 ? 3 : player.contractYears === 2 ? 2 : 1)
  );
  const [sixMonthExitClause, setSixMonthExitClause] = useState<boolean>(
    Boolean(existingPendingOffer?.sixMonthExitClause)
  );
  const [promisedRole, setPromisedRole] = useState<ContractRole>(
    existingPendingOffer?.promisedRole ?? player.promisedRole ?? 'Titolare fisso'
  );
  const [signingBonus, setSigningBonus] = useState<number>(
    existingPendingOffer?.signingBonus ?? 0
  );
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [walkedAway, setWalkedAway] = useState<boolean>(false);
  const [counterOffer, setCounterOffer] = useState<{
    salary: number;
    years: 1 | 2 | 3;
    role: ContractRole;
    signingBonus: number;
  } | null>(null);
  const [agentMsg, setAgentMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const personalityMeta =
    PERSONALITY_PROFILES[player.personality] ?? PERSONALITY_PROFILES.Professionista;
  const goalKey = resolvePlayerShortTermGoal(player);
  const goalMeta = SHORT_TERM_GOALS[goalKey];

  const clubContext = useMemo(() => {
    if (!career || !userTeam) {
      return {
        clubRank: 6,
        totalTeams: 16,
        coachReputation: 60,
        coachYouthDev: 10,
      };
    }
    const leagueId = userTeam.leagueId ?? 'ITA_LBA';
    const leagueTeams = career.teams.filter(
      (t) => (t.leagueId ?? 'ITA_LBA') === leagueId
    );
    const standings = computeStandings(
      leagueTeams,
      career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === leagueId)
    );
    const idx = standings.findIndex((s) => s.teamId === userTeam.id);
    return {
      clubRank: idx >= 0 ? idx + 1 : Math.ceil(leagueTeams.length / 2),
      totalTeams: leagueTeams.length || 16,
      coachReputation: career.managerProfile?.reputation ?? 60,
      coachYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
    };
  }, [career, userTeam]);

  const projectAppeal = useMemo(() => {
    if (!userTeam) {
      return {
        score: 60,
        label: 'Progetto Solido',
        summary: 'Club competitivo con ambizioni equilibrate.',
      };
    }
    return computeClubProjectAppeal({
      player,
      team: userTeam,
      ...clubContext,
      isRenewal: mode === 'renewal',
    });
  }, [player, userTeam, clubContext, mode]);

  const liveInterest = useMemo(() => {
    if (!isOffseasonFreeAgent || !userTeam) return null;
    const bonuses = computeCoachTreeBonuses(career?.managerProfile);
    return computeFreeAgentOfferInterest({
      player,
      team: userTeam,
      offeredSalary: offerSalary,
      contractYears: offerYears,
      promisedRole,
      signingBonus,
      sixMonthExitClause,
      ...clubContext,
      salaryDiscountPct: bonuses.salaryDiscountPct,
      faPersuasionPct: bonuses.faPersuasionPct,
    });
  }, [
    isOffseasonFreeAgent,
    userTeam,
    career?.managerProfile,
    player,
    offerSalary,
    offerYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause,
    clubContext,
  ]);

  const maxRounds = personalityMeta.maxRounds;
  const patiencePct = walkedAway
    ? 0
    : Math.max(
        15,
        Math.round(((maxRounds - (roundNumber - 1)) / maxRounds) * 100)
      );

  const submitOffer = (
    sal: number,
    yrs: 1 | 2 | 3,
    role: ContractRole,
    bonus: number,
    exitClause = sixMonthExitClause
  ) => {
    if (walkedAway) return;

    // In Offseason Free Agency le offerte vengono valutate in 2-4 giorni contro le CPU
    if (!isOffseasonFreeAgent && userTeam) {
      const evalPreview = evaluateDynamicContractProposal({
        player,
        team: userTeam,
        offeredSalary: sal,
        contractYears: yrs,
        promisedRole: role,
        signingBonus: bonus,
        roundNumber,
        isRenewal: mode === 'renewal',
        sixMonthExitClause: exitClause,
        ...clubContext,
      });

      if (!evalPreview.accepted) {
        setAgentMsg({ ok: false, text: evalPreview.message });
        if (evalPreview.status === 'walkaway') {
          setWalkedAway(true);
          setCounterOffer(null);
        } else {
          setCounterOffer(evalPreview.counterOffer ?? null);
          setRoundNumber((r) => r + 1);
        }
        return;
      }
    }

    const res = onSubmit(sal, yrs, role, bonus, exitClause);
    setAgentMsg({ ok: res.accepted, text: res.message });
    if (res.accepted) {
      setCounterOffer(null);
      setTimeout(() => {
        onClose();
      }, 950);
    }
  };

  const handleAcceptCounter = () => {
    if (!counterOffer) return;
    setOfferSalary(counterOffer.salary);
    setOfferYears(counterOffer.years);
    setPromisedRole(counterOffer.role);
    setSigningBonus(counterOffer.signingBonus);
    submitOffer(
      counterOffer.salary,
      counterOffer.years,
      counterOffer.role,
      counterOffer.signingBonus
    );
  };

  const totalImmediateOutlay = offerSalary + signingBonus + (mode === 'buyout' ? buyoutCost : 0);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="fm-modal rounded-2xl max-w-2xl w-full p-6 shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Handshake className="w-5 h-5 text-orange-400" />
              {mode === 'renewal'
                ? `Rinnovo Contrattuale: ${player.firstName} ${player.lastName}`
                : mode === 'buyout'
                ? `Buyout & Trattativa: ${player.firstName} ${player.lastName}`
                : `Tavolo Trattativa: ${player.firstName} ${player.lastName}`}
            </h3>
            <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
              <span>
                {player.primaryPosition} • {player.age} anni • {player.nationality}
              </span>
              {isScouted ? (
                <span className="font-mono font-bold text-orange-300">
                  OVR {player.overall}
                </span>
              ) : (
                <span className="text-slate-500">Valori stimati</span>
              )}
              <PlayerTraitBadges
                player={player}
                isScouted={isScouted}
                compact
              />
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 mt-4">
          {/* Personality + Short-Term Ambition + Club Project Appeal */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="fm-subcard rounded-xl p-3 space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Award className="w-3 h-3 text-amber-400" />
                Personalità
              </div>
              <span
                className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${personalityMeta.badgeClass}`}
              >
                {player.personality}
              </span>
              <p className="text-[10.5px] text-slate-400 leading-snug">
                {personalityMeta.tagline}
              </p>
            </div>

            <div className="fm-subcard rounded-xl p-3 space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Compass className="w-3 h-3 text-sky-400" />
                Ambizione a Breve Termine
              </div>
              <div className="text-xs font-bold text-sky-200">{goalMeta.label}</div>
              <p className="text-[10.5px] text-slate-400 leading-snug">
                {goalMeta.description}
              </p>
            </div>

            <div className="fm-subcard rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <span className="flex items-center gap-1">
                  <TrendingUp className="w-3 h-3 text-emerald-400" />
                  Appeal Progetto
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
              <p className="text-[10.5px] text-slate-400 leading-snug">
                <b className="text-slate-200">{projectAppeal.label}:</b>{' '}
                {projectAppeal.summary}
              </p>
            </div>
          </div>

          {/* Offseason Multi-Day Interest Bar (NBA 2K style) OR Agent Patience Bar */}
          {isOffseasonFreeAgent && liveInterest ? (
            <div className="p-3.5 rounded-xl bg-slate-950/90 border border-orange-500/35 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                  <Sparkles className="w-4 h-4 text-orange-400" />
                  Interesse alla Firma
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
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
                    <Clock className="w-3.5 h-3.5" />
                    {existingPendingOffer
                      ? `Decide tra ${existingPendingOffer.daysRemaining}g`
                      : `Valutazione ${getFreeAgentDecisionDays(player)} giorni`}
                  </span>
                  <span className="font-mono text-sm font-black text-white">
                    {liveInterest.score}%
                  </span>
                </div>
              </div>

              {/* Barra Interesse 0..100 con soglia minima e miglior rivale */}
              <div className="space-y-1">
                <div className="relative h-3 rounded-full bg-slate-800 overflow-hidden">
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
                  {/* Soglia minima di accettazione */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white/80"
                    style={{ left: `${liveInterest.minRequiredScore}%` }}
                    title={`Soglia minima richiesta: ${liveInterest.minRequiredScore}%`}
                  />
                  {/* Marker miglior offerta rivale se presente */}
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
                  <span>Soglia minima: {liveInterest.minRequiredScore}%</span>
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
                    <span>Richiesta stimata: {formatEuro(liveInterest.minAcceptableSalary)}</span>
                  )}
                </div>
              </div>

              {/* Factor pills */}
              <div className="flex flex-wrap gap-1.5">
                {liveInterest.factors.map((f) => (
                  <span
                    key={f.label}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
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

              {/* Offerte rivali visibili se la trattativa è già aperta */}
              {existingPendingOffer && existingPendingOffer.rivalOffers.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Offerte Concorrenti Attive
                  </div>
                  {existingPendingOffer.rivalOffers.map((r) => (
                    <div
                      key={r.teamId}
                      className="flex items-center justify-between text-[11px] bg-slate-900/75 rounded-lg px-2.5 py-1"
                    >
                      <span className="text-slate-200 font-semibold">
                        {r.teamName}{' '}
                        <span className="text-slate-400 font-mono font-normal">
                          • {formatEuro(r.salary)} × {r.years}a ({r.promisedRole})
                        </span>
                      </span>
                      <span
                        className={`font-mono font-bold ${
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
            <div className="px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-4">
              <div className="text-[11px] font-semibold text-slate-300">
                Pazienza Agente (Round {Math.min(roundNumber, maxRounds)}/{maxRounds})
              </div>
              <div className="flex items-center gap-2.5 flex-1 max-w-[240px]">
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
                <span className="font-mono text-[11px] font-bold text-slate-300 w-9 text-right">
                  {patiencePct}%
                </span>
              </div>
            </div>
          )}

          {mode === 'buyout' && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center justify-between">
              <span>
                Clausola rescissoria da versare a <b>{rivalTeamName}</b>:
              </span>
              <span className="font-mono font-extrabold text-amber-300">
                {formatEuro(buyoutCost)}
              </span>
            </div>
          )}

          {/* Salary + Signing Bonus */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Stipendio Annuo (€) — Cap libero:{' '}
                <b className={freeCap >= totalImmediateOutlay ? 'text-emerald-400' : 'text-red-400'}>
                  {formatEuro(freeCap)}
                </b>
              </label>
              <input
                type="number"
                step={player.salary < 25_000 ? 1_000 : 5_000}
                min={player.salary < 25_000 ? 2_000 : 40_000}
                value={offerSalary}
                disabled={walkedAway}
                onChange={(e) => setOfferSalary(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white font-bold font-mono focus:outline-none focus:border-orange-500 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                Bonus alla Firma una tantum (sblocca trattative tese)
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {bonusPresets.map((b) => (
                  <button
                    key={b}
                    type="button"
                    disabled={walkedAway}
                    onClick={() => setSigningBonus(b)}
                    className={`py-2.5 rounded-xl border text-[11px] font-bold font-mono cursor-pointer transition-colors ${
                      signingBonus === b
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {b === 0 ? '€0' : `+${Math.round(b / 1000)}k`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Contract Years */}
          <div className="space-y-2.5">
            <label className="block text-xs text-slate-400">
              Durata Contratto{' '}
              {goalMeta.preferredYears && (
                <span className="text-sky-400 font-semibold">
                  • Preferenza giocatore:{' '}
                  {goalMeta.preferredYears === 3
                    ? 'Triennale'
                    : goalMeta.preferredYears === 2
                    ? 'Biennale'
                    : 'Annuale'}
                </span>
              )}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([1, 2, 3] as const).map((yr) => (
                <button
                  key={yr}
                  type="button"
                  disabled={walkedAway}
                  onClick={() => setOfferYears(yr)}
                  className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    offerYears === yr
                      ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  {yr === 1 ? '1 Anno' : `${yr} Anni`}
                </button>
              ))}
            </div>

            <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                disabled={walkedAway}
                checked={sixMonthExitClause}
                onChange={(e) => setSixMonthExitClause(e.target.checked)}
                className="mt-0.5 accent-emerald-400 cursor-pointer"
              />
              <span className="text-[11px] leading-snug text-slate-300">
                <strong className="text-emerald-300">
                  Clausola di uscita dopo 6 mesi
                </strong>{' '}
                — Libera il giocatore a costo zero da metà stagione in poi (riduce la pretesa
                salariale e facilita accordi biennali/triennali).
              </span>
            </label>
          </div>

          {/* Promised Role */}
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Ruolo Garantito nel Progetto Tecnico
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CONTRACT_ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  disabled={walkedAway}
                  onClick={() => setPromisedRole(r.value)}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    promisedRole === r.value
                      ? 'bg-amber-500/15 border-amber-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold">{r.value}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{r.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Agent Feedback + Interactive Counter-Offer */}
          {agentMsg && (
            <div
              className={`p-3.5 rounded-xl text-xs font-medium border space-y-2.5 ${
                agentMsg.ok
                  ? 'bg-emerald-950/50 border-emerald-700 text-emerald-200'
                  : walkedAway
                  ? 'bg-red-950/60 border-red-700 text-red-200'
                  : 'bg-amber-950/40 border-amber-600/50 text-amber-100'
              }`}
            >
              <div className="flex items-start gap-2">
                {agentMsg.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                <span>{agentMsg.text}</span>
              </div>

              {counterOffer && !walkedAway && !agentMsg.ok && (
                <div className="pt-2 border-t border-amber-500/25 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-amber-200">
                    <Sparkles className="w-3.5 h-3.5 inline mr-1 text-amber-400" />
                    Richiesta Agente:{' '}
                    <b className="font-mono">{formatEuro(counterOffer.salary)}/anno</b> •{' '}
                    <b>{counterOffer.years === 2 ? '2 anni' : '1 anno'}</b> •{' '}
                    <b>{counterOffer.role}</b>
                    {counterOffer.signingBonus > 0
                      ? ` (+${formatEuro(counterOffer.signingBonus)} bonus)`
                      : ''}
                  </div>
                  <button
                    type="button"
                    onClick={handleAcceptCounter}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                  >
                    Accetta Controproposta
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
            <div className="text-[11px] text-slate-400">
              Impatto 1° anno:{' '}
              <b className="font-mono text-white">{formatEuro(totalImmediateOutlay)}</b>
            </div>
            <div className="flex items-center gap-2">
              {existingPendingOffer && (
                <button
                  type="button"
                  onClick={() => {
                    withdrawFreeAgentOffer(player.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-xs font-bold text-rose-200 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Ritira
                </button>
              )}
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Chiudi
              </button>
              {!walkedAway && (
                <button
                  onClick={() =>
                    submitOffer(offerSalary, offerYears, promisedRole, signingBonus)
                  }
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  {isOffseasonFreeAgent
                    ? existingPendingOffer
                      ? 'Aggiorna Offerta (Rilancia)'
                      : `Invia Offerta (${getFreeAgentDecisionDays(player)} gg)`
                    : roundNumber > 1
                    ? 'Invia Rilancio'
                    : 'Invia Offerta'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
