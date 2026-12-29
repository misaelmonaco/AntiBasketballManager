import React, { useMemo, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import {
  formatItalianDate,
  getDaysUntilTradeDeadline,
  getMarketOpenDate,
  getTradeDeadlineDate,
  isTradeWindowOpen,
  leagueUsesTradeDeadline,
} from '../engine/calendarUtils';
import { getBuyoutPrice } from '../engine/buyoutMarketEngine';
import { getTeamCash } from '../engine/facilitiesEngine';
import { computeCoachTreeBonuses } from '../engine/managerSkillTree';
import { generateMarketRumors } from '../engine/marketRumorsEngine';
import { calculateWageBill, formatEuro } from '../engine/ratings';
import { getAttributeEstimate } from '../engine/scoutingEngine';
import { Player } from '../types';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { PageHeader } from './PageHeader';
import { MarketOffersTab } from './market/MarketOffersTab';
import { MarketLoanModal } from './market/MarketLoanModal';
import { MarketTradeModal } from './market/MarketTradeModal';
import { createMarketRivalsState, MarketRivalsTab } from './market/MarketRivalsTab';
import { MarketRumorsTab } from './market/MarketRumorsTab';
import { MarketScoutedTab, ScoutedPlayerEntry } from './market/MarketScoutedTab';
import { MarketScoutingTab } from './market/MarketScoutingTab';
import { MarketInspectPlayerModal } from './market/MarketInspectPlayerModal';
import { MarketPricingContext } from './market/MarketTableCells';

export const MarketView: React.FC = () => {
  const {
    career,
    buyoutRivalPlayer,
    requestPlayerLoan,
    exerciseLoanBuyout,
    proposePlayerTrade,
    toggleShortlistPlayer,
    startScoutingPlayer,
    assignCompetitionScout,
    removeCompetitionScout,
    advanceScoutingDays,
    respondToIncomingOffer,
    counterIncomingOffer,
    respondToIncomingTradeProposal,
    togglePlayerTransferList,
    togglePlayerLoanList,
    openPlayerProfile,
    setActiveTab,
  } = useGameStore();

  const [marketTab, setMarketTab] = useState<'rivals' | 'rumors' | 'scouting' | 'scouted' | 'offers'>(
    'rivals'
  );
  const userLeagueId =
    career?.teams.find((t) => t.id === career.userTeamId)?.leagueId ?? 'ITA_LBA';
  // Resta qui e non nella scheda: i filtri sopravvivono al cambio di scheda
  const [rivalsState, setRivalsState] = useState(() => createMarketRivalsState(userLeagueId));

  const [inspectPlayer, setInspectPlayer] = useState<{
    player: Player;
    originLabel: string;
  } | null>(null);

  const [negotiation, setNegotiation] = useState<{
    player: Player;
    mode: 'free_agent' | 'buyout';
    fromTeamId?: string;
    fromTeamName?: string;
    buyoutCost?: number;
  } | null>(null);
  const [loanModal, setLoanModal] = useState<{
    player: Player;
    fromTeamId: string;
    fromTeamName: string;
  } | null>(null);
  const [loanSharePct, setLoanSharePct] = useState<50 | 75 | 100>(75);
  const [loanFeedback, setLoanFeedback] = useState<string | null>(null);
  const [tradeTarget, setTradeTarget] = useState<{
    player: Player;
    fromTeamId: string;
    fromTeamName: string;
  } | null>(null);

  if (!career) return null;
  const userTeam = career.teams.find((t) => t.id === career.userTeamId)!;
  const rumors = useMemo(
    () =>
      generateMarketRumors({
        teams: career.teams,
        userTeam,
        seasonYear: career.seasonYear,
        currentRound: career.currentRound,
        phase: career.phase,
      }),
    [career.teams, userTeam, career.seasonYear, career.currentRound, career.phase]
  );
  const allRivalTeams = career.teams.filter((t) => t.id !== userTeam.id);
  const freeCap = userTeam.budget - calculateWageBill(userTeam.roster);
  const cash = getTeamCash(userTeam);
  const { buyoutDiscountPct } = computeCoachTreeBonuses(career.managerProfile);
  const openBuyout = (player: Player, fromTeamId: string, fromTeamName: string) =>
    setNegotiation({
      player,
      mode: 'buyout',
      fromTeamId,
      fromTeamName,
      buyoutCost: getBuyoutPrice(player, buyoutDiscountPct),
    });
  const scoutRating =
    userTeam.staff?.scout?.rating ?? userTeam.staff?.scout_director?.rating ?? 60;
  const scoutedSet = new Set(career.scoutedPlayerIds);
  const activeScoutSet = new Set(career.activeScouting.map((s) => s.playerId));
  const incomingTradeProposals = career.incomingTradeProposals ?? [];
  const hasTradeDeadline = leagueUsesTradeDeadline(userTeam.leagueId);
  const tradeWindowOpen = isTradeWindowOpen(
    career.phase,
    career.currentDate,
    career.seasonYear,
    userTeam.leagueId
  );
  const daysToDeadline = getDaysUntilTradeDeadline(
    career.currentDate,
    career.seasonYear
  );
  const deadlineIso = getTradeDeadlineDate(career.seasonYear);

  const pricing: MarketPricingContext = {
    teams: career.teams,
    userTeamId: userTeam.id,
    scoutedIds: career.scoutedPlayerIds,
    scoutRating,
    discountPct: buyoutDiscountPct,
    freeCap,
    cash,
  };
  const openLoan = (player: Player, fromTeamId: string, fromTeamName: string) => {
    setLoanFeedback(null);
    setLoanSharePct(75);
    setLoanModal({ player, fromTeamId, fromTeamName });
  };
  const openTrade = (player: Player, fromTeamId: string, fromTeamName: string) =>
    setTradeTarget({ player, fromTeamId, fromTeamName });

  const scoutedEntries: ScoutedPlayerEntry[] = [];
  const seenScoutedIds = new Set<string>();
  for (const team of allRivalTeams) {
    for (const p of team.roster) {
      if (scoutedSet.has(p.id) && !seenScoutedIds.has(p.id)) {
        seenScoutedIds.add(p.id);
        scoutedEntries.push({ player: p, team, originLabel: team.name });
      }
    }
  }
  for (const fa of career.freeAgents) {
    if (scoutedSet.has(fa.id) && !seenScoutedIds.has(fa.id)) {
      seenScoutedIds.add(fa.id);
      scoutedEntries.push({ player: fa, originLabel: 'Free Agent' });
    }
  }

  const formatEst = (val: number, pid: string, key: string, isScouted: boolean) => {
    if (isScouted) return String(val);
    const est = getAttributeEstimate(val, pid, key, scoutRating);
    return `${est.min}-${est.max}`;
  };

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <div className="fm-panel rounded-2xl p-5 relative overflow-hidden">
        <img
          src="/images/facilities/arena.jpg"
          alt="Area Mercato e Scouting"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070b15]/95 via-[#070b15]/75 to-[#070b15]/90" />
        <div className="relative z-10">
          <PageHeader
            eyebrow="Area Mercato"
            title="Mercato & Scouting"
            subtitle={
              <>
                Resp. Scouting: <b className="text-amber-400">VAL {scoutRating}</b> • Spazio salariale:{' '}
                <span
                  className={
                    freeCap >= 0 ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'
                  }
                >
                  {formatEuro(freeCap)}
                </span>{' '}
                • Cassa: <b className="text-white">{formatEuro(cash)}</b> • Mercato estivo:{' '}
                <span className="text-sky-400 font-semibold">
                  apertura {formatItalianDate(getMarketOpenDate(career.seasonYear))}
                </span>
              </>
            }
            right={
              <div className="fm-tabs">
                {(
                  [
                    ['rivals', 'Altre Squadre (Buyout)'],
                    ['rumors', `Voci (${rumors.length})`],
                    [
                      'scouting',
                      `Rete Scouting (${career.activeScouting.length + (career.competitionScouting?.length ?? 0)})`,
                    ],
                    ['scouted', `Osservati (${scoutedEntries.length})`],
                    [
                      'offers',
                      `Offerte (${career.incomingOffers.length + incomingTradeProposals.length})`,
                    ],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setMarketTab(id)}
                    className={`fm-tab ${marketTab === id ? 'fm-tab-active' : ''}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
          />
        </div>
      </div>

      {/* Trade Deadline Banner (solo per leghe con Trade Deadline, es. futura NBA) */}
      {hasTradeDeadline && career.phase !== 'offseason' && (
        <div
          className={`rounded-2xl px-4 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2 ${
            !tradeWindowOpen
              ? 'bg-rose-950/35 border-rose-500/35 text-rose-200'
              : daysToDeadline !== null && daysToDeadline <= 7
              ? 'bg-amber-950/40 border-amber-500/45 text-amber-200'
              : 'bg-slate-950/70 border-slate-800 text-slate-300'
          }`}
        >
          <span>
            {tradeWindowOpen ? (
              <>
                <b className="text-white">Finestra Scambi, Prestiti &amp; Buyout aperta</b> •
                Trade Deadline: <b className="font-mono">{formatItalianDate(deadlineIso)}</b>
                {daysToDeadline !== null && daysToDeadline >= 0 && (
                  <span className="ml-1.5 font-mono text-amber-300">
                    ({daysToDeadline === 0 ? 'OGGI DEADLINE!' : `-${daysToDeadline}g`})
                  </span>
                )}
              </>
            ) : (
              <>
                <b className="text-rose-300">Mercato tra club chiuso</b> (Trade Deadline del{' '}
                {formatItalianDate(deadlineIso)} superata) — Riaprirà in Offseason. Puoi comunque ingaggiare Free Agent.
              </>
            )}
          </span>
          {incomingTradeProposals.length > 0 && marketTab !== 'offers' && (
            <button
              type="button"
              onClick={() => setMarketTab('offers')}
              className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
            >
              Vedi {incomingTradeProposals.length} Scambi Ricevuti →
            </button>
          )}
        </div>
      )}

      {marketTab === 'rivals' && (
        <MarketRivalsTab
          teams={career.teams}
          userTeamId={userTeam.id}
          userLeagueId={userLeagueId}
          state={rivalsState}
          scoutRating={scoutRating}
          scoutedIds={career.scoutedPlayerIds}
          activeScoutSet={activeScoutSet}
          shortlistIds={career.shortlistPlayerIds ?? []}
          cash={cash}
          freeCap={freeCap}
          buyoutDiscountPct={buyoutDiscountPct}
          onChangeState={setRivalsState}
          onOpenProfile={openPlayerProfile}
          onInspectPlayer={(player, originLabel) =>
            setInspectPlayer({ player, originLabel })
          }
          onStartScouting={startScoutingPlayer}
          onToggleShortlist={toggleShortlistPlayer}
          onOpenTrade={openTrade}
          onOpenLoan={openLoan}
          onOpenBuyout={openBuyout}
        />
      )}

      {marketTab === 'rumors' && (
        <MarketRumorsTab
          rumors={rumors}
          pricing={pricing}
          activeScoutSet={activeScoutSet}
          shortlistIds={career.shortlistPlayerIds ?? []}
          onOpenProfile={openPlayerProfile}
          onInspectPlayer={(player, originLabel) =>
            setInspectPlayer({ player, originLabel })
          }
          onStartScouting={startScoutingPlayer}
          onToggleShortlist={toggleShortlistPlayer}
          onOpenBuyout={openBuyout}
          onOpenTrade={openTrade}
          onOpenLoan={openLoan}
        />
      )}

      {marketTab === 'scouting' && (
        <MarketScoutingTab
          activeScouting={career.activeScouting}
          competitionScouting={career.competitionScouting ?? []}
          onAssignCompetition={assignCompetitionScout}
          onRemoveCompetition={removeCompetitionScout}
          onAdvanceDays={advanceScoutingDays}
        />
      )}

      {marketTab === 'scouted' && (
        <MarketScoutedTab
          entries={scoutedEntries}
          pricing={pricing}
          activeScoutSet={activeScoutSet}
          onStartScouting={startScoutingPlayer}
          onOpenFreeAgents={() => setActiveTab('free_agents')}
          shortlistIds={career.shortlistPlayerIds ?? []}
          onOpenProfile={openPlayerProfile}
          onInspectPlayer={(player, originLabel) =>
            setInspectPlayer({ player, originLabel })
          }
          onToggleShortlist={toggleShortlistPlayer}
          onOpenBuyout={openBuyout}
          onOpenLoan={openLoan}
          onOpenTrade={openTrade}
        />
      )}

      {marketTab === 'offers' && (
        <MarketOffersTab
          incomingOffers={career.incomingOffers}
          incomingTradeProposals={incomingTradeProposals}
          roster={userTeam.roster}
          onOpenProfile={openPlayerProfile}
          onRespondOffer={respondToIncomingOffer}
          onCounterOffer={counterIncomingOffer}
          onRespondTradeProposal={respondToIncomingTradeProposal}
          onToggleTransferList={togglePlayerTransferList}
          onToggleLoanList={togglePlayerLoanList}
          onExerciseLoanBuyout={exerciseLoanBuyout}
        />
      )}

      {inspectPlayer && (
        <MarketInspectPlayerModal
          player={inspectPlayer.player}
          originLabel={inspectPlayer.originLabel}
          isScouted={scoutedSet.has(inspectPlayer.player.id)}
          formatEst={formatEst}
          onClose={() => setInspectPlayer(null)}
        />
      )}

      {negotiation && (
        <ContractNegotiationModal
          player={negotiation.player}
          mode={negotiation.mode}
          freeCap={freeCap}
          buyoutCost={negotiation.buyoutCost}
          rivalTeamName={negotiation.fromTeamName}
          isScouted={scoutedSet.has(negotiation.player.id)}
          onClose={() => setNegotiation(null)}
          onSubmit={(salary, years, role, signingBonus, sixMonthExitClause, clauses) =>
            buyoutRivalPlayer(
              negotiation.fromTeamId!,
              negotiation.player.id,
              salary,
              years,
              role,
              signingBonus,
              sixMonthExitClause,
              clauses
            )
          }
        />
      )}

      {loanModal && (
        <MarketLoanModal
          player={loanModal.player}
          fromTeamName={loanModal.fromTeamName}
          loanSharePct={loanSharePct}
          feedback={loanFeedback}
          onChangeSharePct={setLoanSharePct}
          onSubmit={(buyoutOption) => {
            const res = requestPlayerLoan(
              loanModal.fromTeamId,
              loanModal.player.id,
              loanSharePct,
              buyoutOption
            );
            if (res.accepted) {
              setLoanModal(null);
            } else {
              setLoanFeedback(res.message);
            }
          }}
          onClose={() => setLoanModal(null)}
        />
      )}

      {tradeTarget && (
        <MarketTradeModal
          rivalTeamName={tradeTarget.fromTeamName}
          requestedPlayer={tradeTarget.player}
          userRoster={userTeam.roster}
          onSubmit={(offeredId, cash) =>
            proposePlayerTrade(
              tradeTarget.fromTeamId,
              offeredId,
              tradeTarget.player.id,
              cash
            )
          }
          onClose={() => setTradeTarget(null)}
        />
      )}
    </div>
  );
};
