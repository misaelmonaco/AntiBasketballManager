import React, { useMemo, useState } from 'react';
import { Handshake, X, XCircle } from 'lucide-react';
import { evaluateBuyoutAffordability } from '../engine/buyoutMarketEngine';
import {
  computeClubProjectAppeal,
  evaluateDynamicContractProposal,
  PERSONALITY_PROFILES,
  resolvePlayerShortTermGoal,
  SHORT_TERM_GOALS,
} from '../engine/contractNegotiationEngine';
import { getTeamCash } from '../engine/facilitiesEngine';
import {
  computeFreeAgentOfferInterest,
  getFreeAgentDecisionDays,
} from '../engine/freeAgencyEngine';
import { computeCoachTreeBonuses } from '../engine/managerSkillTree';
import { formatEuro } from '../engine/ratings';
import { computeStandings } from '../engine/seasonEngine';
import { useGameStore } from '../store/gameStore';
import {
  ContractClausesInput,
  ContractOptionType,
  ContractRole,
  Player,
} from '../types';
import { PlayerTraitBadges } from './PlayerTraitBadges';
import { NegotiationProfileSidebar } from './negotiation/NegotiationProfileSidebar';
import { NegotiationTermsForm } from './negotiation/NegotiationTermsForm';

interface ContractNegotiationModalProps {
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
    sixMonthExitClause?: boolean,
    clauses?: ContractClausesInput
  ) => { accepted: boolean; message: string };
}

export const ContractNegotiationModal: React.FC<ContractNegotiationModalProps> = ({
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
  const [contractOption, setContractOption] = useState<ContractOptionType>(
    existingPendingOffer?.contractOption ?? 'none'
  );
  const [promotionBonus, setPromotionBonus] = useState<number>(
    existingPendingOffer?.promotionBonus ?? 0
  );
  const [titleBonus, setTitleBonus] = useState<number>(
    existingPendingOffer?.titleBonus ?? 0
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

  const effectiveOption: ContractOptionType =
    offerYears >= 2 ? contractOption : 'none';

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
      contractOption: effectiveOption,
      promotionBonus,
      titleBonus,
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
    effectiveOption,
    promotionBonus,
    titleBonus,
    clubContext,
  ]);

  const maxRounds = personalityMeta.maxRounds;
  const patiencePct = walkedAway
    ? 0
    : Math.max(10, Math.round(((maxRounds - (roundNumber - 1)) / maxRounds) * 100));

  const submitOffer = (
    sal: number,
    yrs: 1 | 2 | 3,
    role: ContractRole,
    bonus: number,
    exitClause = sixMonthExitClause
  ) => {
    if (walkedAway) return;

    const clauses: ContractClausesInput = {
      contractOption: yrs >= 2 ? contractOption : 'none',
      promotionBonus,
      titleBonus,
    };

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
        isMidSeasonExtension: mode === 'renewal' && career?.phase === 'regular',
        sixMonthExitClause: exitClause,
        contractOption: clauses.contractOption,
        promotionBonus: clauses.promotionBonus,
        titleBonus: clauses.titleBonus,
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

    const res = onSubmit(sal, yrs, role, bonus, exitClause, clauses);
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

  const totalImmediateOutlay =
    offerSalary + signingBonus + (mode === 'buyout' ? buyoutCost : 0);
  const cash = userTeam ? getTeamCash(userTeam) : 0;
  // Il buyout si paga prima dalla cassa: stessa regola della conferma e della tabella Mercato
  const buyoutCheck =
    mode === 'buyout'
      ? evaluateBuyoutAffordability({
          price: buyoutCost + signingBonus,
          salary: offerSalary,
          freeCap,
          cash,
        })
      : null;
  const isAffordable = buyoutCheck
    ? buyoutCheck.status === 'ok'
    : freeCap >= totalImmediateOutlay;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 z-50">
      <div className="fm-modal rounded-2xl max-w-5xl w-full p-4 sm:p-5 shadow-2xl max-h-[94vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-slate-800">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2 truncate">
              <Handshake className="w-4 h-4 sm:w-5 sm:h-5 text-orange-400 shrink-0" />
              <span className="truncate">
                {mode === 'renewal'
                  ? `Rinnovo Contrattuale: ${player.firstName} ${player.lastName}`
                  : mode === 'buyout'
                  ? `Buyout & Trattativa: ${player.firstName} ${player.lastName}`
                  : `Tavolo Trattativa: ${player.firstName} ${player.lastName}`}
              </span>
            </h3>
            <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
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
              {mode === 'buyout' && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-200 font-semibold">
                  Buyout {formatEuro(buyoutCost)} → {rivalTeamName}
                </span>
              )}
              <PlayerTraitBadges player={player} isScouted={isScouted} compact />
            </div>
          </div>
          <button
            aria-label="Chiudi"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 mt-3">
          <NegotiationProfileSidebar
            player={player}
            personalityMeta={personalityMeta}
            goalMeta={goalMeta}
            projectAppeal={projectAppeal}
            isOffseasonFreeAgent={isOffseasonFreeAgent}
            liveInterest={liveInterest}
            existingPendingOffer={existingPendingOffer}
            roundNumber={roundNumber}
            maxRounds={maxRounds}
            patiencePct={patiencePct}
            walkedAway={walkedAway}
            agentMsg={agentMsg}
            counterOffer={counterOffer}
            onAcceptCounter={handleAcceptCounter}
          />

          <NegotiationTermsForm
            player={player}
            freeCap={freeCap}
            isAffordable={isAffordable}
            walkedAway={walkedAway}
            offerSalary={offerSalary}
            onChangeSalary={setOfferSalary}
            signingBonus={signingBonus}
            bonusPresets={bonusPresets}
            onChangeSigningBonus={setSigningBonus}
            offerYears={offerYears}
            preferredYears={goalMeta.preferredYears ?? undefined}
            onChangeYears={(yr) => {
              setOfferYears(yr);
              if (yr < 2) setContractOption('none');
            }}
            effectiveOption={effectiveOption}
            onChangeContractOption={setContractOption}
            promotionBonus={promotionBonus}
            onChangePromotionBonus={setPromotionBonus}
            titleBonus={titleBonus}
            onChangeTitleBonus={setTitleBonus}
            sixMonthExitClause={sixMonthExitClause}
            onChangeSixMonthExitClause={setSixMonthExitClause}
            promisedRole={promisedRole}
            onChangePromisedRole={setPromisedRole}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-slate-800/80">
          <div className="text-[11px] text-slate-400">
            Impatto 1° anno:{' '}
            <b className="font-mono text-white">{formatEuro(totalImmediateOutlay)}</b>
            {buyoutCheck && (
              <>
                {' '}
                • Cassa: <b className="font-mono text-white">{formatEuro(cash)}</b>
                {'missing' in buyoutCheck && (
                  <b className="ml-2 text-rose-300">
                    {buyoutCheck.status === 'wage'
                      ? `Stipendio oltre lo spazio salariale di ${formatEuro(buyoutCheck.missing)}`
                      : `Mancano ${formatEuro(buyoutCheck.missing)}`}
                  </b>
                )}
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {existingPendingOffer && (
              <button
                type="button"
                onClick={() => {
                  withdrawFreeAgentOffer(player.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-xs font-bold text-rose-200 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Ritira
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Chiudi
            </button>
            {!walkedAway && (
              <button
                onClick={() =>
                  submitOffer(offerSalary, offerYears, promisedRole, signingBonus)
                }
                className="px-5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-xs font-bold text-slate-950 cursor-pointer"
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
  );
};
