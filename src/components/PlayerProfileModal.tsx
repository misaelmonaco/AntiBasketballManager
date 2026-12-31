import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Banknote,
  FileSignature,
  UserX,
  Binoculars,
  Handshake,
  MessageSquare,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { calculateWageBill } from '../engine/ratings';
import { computePlayerCareerSummary } from '../engine/careerStatsUtils';
import { getBuyoutPrice } from '../engine/buyoutMarketEngine';
import { computeCoachTreeBonuses } from '../engine/managerSkillTree';
import { getPlayerBuyoutClause } from '../engine/scoutingEngine';
import { Player, Team } from '../types';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { PlayerBuyoutOffersModal } from './player/PlayerBuyoutOffersModal';
import { PlayerCareerStatsTable } from './player/PlayerCareerStatsTable';
import { PlayerCompareModal } from './player/PlayerCompareModal';
import { PlayerContractSummaryGrid } from './player/PlayerContractSummaryGrid';
import { PlayerIdentityBanner } from './player/PlayerIdentityBanner';
import { PlayerSkillsGrid } from './player/PlayerSkillsGrid';
import { RosterConfirmCutModal } from './roster/RosterModals';
import { ShotChartCourt } from './ShotChartCourt';

export const PlayerProfileModal: React.FC = () => {
  const {
    career,
    screen,
    inspectedPlayerId,
    closePlayerProfile,
    startScoutingPlayer,
    cutPlayer,
    exerciseSixMonthExitClause,
    renewPlayerContract,
    negotiateFreeAgent,
    buyoutRivalPlayer,
    respondToIncomingOffer,
    counterIncomingOffer,
    togglePlayerTransferList,
    openChatModal,
    setToast,
  } = useGameStore();

  const [showNegModal, setShowNegModal] = useState<boolean>(false);
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);
  const [showBuyoutOffersModal, setShowBuyoutOffersModal] = useState<boolean>(false);

  // Per id: se si apre un altro dossier la conferma non passa al nuovo giocatore
  const [confirmCutId, setConfirmCutId] = useState<string | null>(null);

  if (!career || !inspectedPlayerId) return null;

  let foundPlayer: Player | undefined;
  let ownerTeam: Team | null = null;
  for (const t of career.teams) {
    const p =
      t.roster.find((x) => x.id === inspectedPlayerId) ??
      (t.youthRoster ?? []).find((x) => x.id === inspectedPlayerId);
    if (p) {
      foundPlayer = p;
      ownerTeam = t;
      break;
    }
  }
  if (!foundPlayer) {
    foundPlayer = career.freeAgents.find((x) => x.id === inspectedPlayerId);
  }
  if (!foundPlayer) return null;

  const player = foundPlayer;
  const inMatch = screen === 'match';
  const isObserver = Boolean(career.observerMode);
  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const isUserPlayer = Boolean(userTeam && ownerTeam?.id === userTeam.id);
  const isFreeAgent = ownerTeam === null;
  const isScouted = isObserver || isUserPlayer || career.scoutedPlayerIds.includes(player.id);
  const isScouting = career.activeScouting.some((s) => s.playerId === player.id);
  const scoutRating = isObserver
    ? 99
    : userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;
  const freeCap = userTeam ? userTeam.budget - calculateWageBill(userTeam.roster) : 0;

  const buyoutCost = getPlayerBuyoutClause(player);
  const playerIncomingOffers = isUserPlayer
    ? career.incomingOffers.filter((o) => o.playerId === player.id)
    : [];
  const expiryYear = career.seasonYear + player.contractYears;

  const attr = player.attributes;
  const consistency = Math.round((attr.basketballIQ + attr.stamina) / 2);
  const leadership = Math.round((attr.basketballIQ + player.morale) / 2);

  const allSkillValues = [
    attr.passing,
    attr.ballHandling,
    attr.finishing,
    attr.twoPoint,
    attr.threePoint,
    attr.freeThrow,
    attr.perimeterDef,
    attr.postDef,
    attr.steals,
    attr.rebounding,
    attr.blocks,
    attr.athleticism,
    attr.stamina,
    attr.basketballIQ,
  ];
  const skillsIndex = Math.round(
    allSkillValues.reduce((sum, v) => sum + v, 0) / allSkillValues.length
  );

  const careerSummary = computePlayerCareerSummary(player.seasonStats, player.careerHistory);
  const estimatedPotential = Math.min(99, player.overall + Math.max(0, 27 - player.age) * 2);
  const bannerPrimary = ownerTeam?.primaryColor ?? '#334155';
  const bannerSecondary = ownerTeam?.secondaryColor ?? '#94a3b8';

  return (
    <>
    {/* In carriera occupa l'area delle schermate: barra in alto e menu restano usabili */}
    <div
      className={`fixed inset-0 bg-[#050811] tactical-grid-bg flex flex-col overflow-hidden animate-view-in ${
        inMatch ? 'top-9 z-40' : 'top-14 left-64 z-30'
      }`}
    >
      {/* Top Action Bar */}
      <div className="bg-[#070b15]/95 backdrop-blur-xl border-b border-white/10 px-5 py-3 flex items-center justify-between gap-3 whitespace-nowrap shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={closePlayerProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Chiudi Dossier
          </button>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider hidden xl:inline">
            {ownerTeam ? ownerTeam.name : 'Mercato Svincolati'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isObserver && userTeam && userTeam.roster.length > (isUserPlayer ? 1 : 0) && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/35 text-amber-300 font-bold text-xs cursor-pointer transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Confronta
            </button>
          )}
          {!isObserver && isUserPlayer && (
            <button
              type="button"
              onClick={() => setShowBuyoutOffersModal(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs cursor-pointer transition-colors border ${
                playerIncomingOffers.length > 0
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/50 text-emerald-200'
                  : 'bg-slate-900 hover:bg-slate-800 border-emerald-500/30 text-emerald-300'
              }`}
            >
              <Banknote className="w-3.5 h-3.5" />
              Offerte Buyout
              {playerIncomingOffers.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-400 text-slate-950 font-black text-[11px]">
                  {playerIncomingOffers.length}
                </span>
              )}
            </button>
          )}
          {/* In simulazione non si allena nessuno: solo consultazione */}
          {isObserver ? null : isUserPlayer ? (
            <>
              <button
                type="button"
                onClick={() => openChatModal({ channel: 'player', playerId: player.id })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 font-bold text-xs cursor-pointer transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Colloquio
              </button>
              <button
                onClick={() => setShowNegModal(true)}
                className="fm-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs cursor-pointer"
              >
                <FileSignature className="w-3.5 h-3.5" />
                {career.phase === 'regular' &&
                player.contractYears <= 2 &&
                player.extendedSeasonYear !== career.seasonYear
                  ? 'Estendi contratto'
                  : 'Offri Rinnovo'}
              </button>
              {player.sixMonthExitClause && (
                <button
                  onClick={() => {
                    const res = exerciseSixMonthExitClause(player.id);
                    setToast(res.message);
                    if (res.ok) closePlayerProfile();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900 text-emerald-200 border border-emerald-700/60 font-semibold text-xs cursor-pointer transition-colors"
                >
                  <UserX className="w-3.5 h-3.5" />
                  Uscita 6 Mesi (Gratis)
                </button>
              )}
              <button
                onClick={() => setConfirmCutId(player.id)}
                disabled={Boolean(player.loanedFromTeamId)}
                title={
                  player.loanedFromTeamId
                    ? 'In prestito: non si può tagliare, rientra a fine stagione'
                    : undefined
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed bg-red-950/60 hover:bg-red-900 text-red-200 border border-red-800/60 font-semibold text-xs cursor-pointer transition-colors"
              >
                <UserX className="w-3.5 h-3.5" />
                Taglia
              </button>
            </>
          ) : (
            <>
              {!isScouted && (
                <button
                  onClick={() =>
                    startScoutingPlayer(
                      player.id,
                      `${player.firstName} ${player.lastName}`,
                      ownerTeam ? ownerTeam.shortName : 'Free Agent'
                    )
                  }
                  disabled={isScouting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/35 disabled:opacity-50 text-sky-300 font-bold text-xs cursor-pointer"
                >
                  <Binoculars className="w-3.5 h-3.5" />
                  {isScouting ? 'Scouting in corso...' : 'Invia Osservatore'}
                </button>
              )}
              <button
                onClick={() => setShowNegModal(true)}
                className="fm-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs cursor-pointer"
              >
                <Handshake className="w-3.5 h-3.5" />
                {isFreeAgent ? 'Presenta Offerta' : 'Tratta / Paga Buyout'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Sheet */}
      <div className="flex-1 overflow-y-auto p-4 lg:p-6">
        <div className="max-w-7xl mx-auto space-y-5">
          <PlayerIdentityBanner
            player={player}
            ownerTeam={ownerTeam}
            userTeam={userTeam}
            isScouted={isScouted}
            scoutRating={scoutRating}
          />

          <PlayerContractSummaryGrid
            player={player}
            expiryYear={expiryYear}
            isFreeAgent={isFreeAgent}
            buyoutCost={buyoutCost}
            isScouted={isScouted}
            careerSummary={careerSummary}
            estimatedPotential={estimatedPotential}
          />

          {/* 3. Middle Section: Season & Career Stats Table */}
          <PlayerCareerStatsTable
            player={player}
            seasonYear={career.seasonYear}
            ownerTeam={ownerTeam}
          />

          {/* 3b. Seasonal Shot Chart */}
          {isScouted && !player.seasonStats.shotChart?.length && player.seasonStats.fga > 0 && (
            <p className="fm-card rounded-2xl px-4 py-3 text-xs text-slate-400">
              La mappa dei tiri è disponibile per i giocatori del tuo campionato.
            </p>
          )}
          {isScouted && Boolean(player.seasonStats.shotChart?.length) && (
            <ShotChartCourt
              shots={player.seasonStats.shotChart ?? []}
              title={`Shot Chart Stagionale — ${player.firstName} ${player.lastName}`}
              subtitle="Mappa delle conclusioni dal campo registrate nelle gare ufficiali di questa stagione."
              primaryColor={bannerPrimary}
              secondaryColor={bannerSecondary}
            />
          )}

          {/* 4. Bottom Section: 4 Skill Columns + Skills Index */}
          <PlayerSkillsGrid
            player={player}
            isScouted={isScouted}
            scoutRating={scoutRating}
            estimatedPotential={estimatedPotential}
            leadership={leadership}
            consistency={consistency}
            skillsIndex={skillsIndex}
          />
        </div>
      </div>
    </div>

      {/* Quick Contract Negotiation Modal */}
      {showNegModal && userTeam && (
        <ContractNegotiationModal
          player={player}
          mode={isUserPlayer ? 'renewal' : isFreeAgent ? 'free_agent' : 'buyout'}
          freeCap={isUserPlayer ? freeCap + player.salary : freeCap}
          buyoutCost={
            !isUserPlayer && !isFreeAgent
              ? getBuyoutPrice(
                  player,
                  computeCoachTreeBonuses(career.managerProfile).buyoutDiscountPct
                )
              : 0
          }
          rivalTeamName={ownerTeam?.name}
          isScouted={isScouted}
          onClose={() => setShowNegModal(false)}
          onSubmit={(salary, years, role, signingBonus, sixMonthExitClause, clauses) => {
            if (isUserPlayer) {
              return renewPlayerContract(
                player.id,
                salary,
                years,
                role,
                signingBonus,
                sixMonthExitClause,
                clauses
              );
            }
            if (isFreeAgent) {
              return negotiateFreeAgent(
                player.id,
                salary,
                years,
                role,
                signingBonus,
                sixMonthExitClause,
                clauses
              );
            }
            return buyoutRivalPlayer(
              ownerTeam!.id,
              player.id,
              salary,
              years,
              role,
              signingBonus,
              sixMonthExitClause,
              clauses
            );
          }}
        />
      )}

      {confirmCutId === player.id && isUserPlayer && (
        <RosterConfirmCutModal
          player={player}
          onCancel={() => setConfirmCutId(null)}
          onConfirm={() => {
            const res = cutPlayer(player.id);
            setConfirmCutId(null);
            if (res.ok) closePlayerProfile();
          }}
        />
      )}

      {showCompareModal && userTeam && (
        <PlayerCompareModal
          targetPlayer={player}
          targetTeam={ownerTeam}
          targetIsScouted={isScouted}
          scoutRating={scoutRating}
          userTeam={userTeam}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      {showBuyoutOffersModal && isUserPlayer && (
        <PlayerBuyoutOffersModal
          player={player}
          offers={playerIncomingOffers}
          onRespondOffer={respondToIncomingOffer}
          onCounterOffer={counterIncomingOffer}
          onToggleTransferList={togglePlayerTransferList}
          onClose={() => setShowBuyoutOffersModal(false)}
          onPlayerSold={() => {
            setShowBuyoutOffersModal(false);
            closePlayerProfile();
          }}
        />
      )}
    </>
  );
};
