import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Banknote,
  HeartPulse,
  FileSignature,
  UserX,
  Binoculars,
  Handshake,
  Trophy,
  ClipboardList,
  MessageSquare,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { calculateWageBill, formatEuro } from '../engine/ratings';
import { computePlayerCareerSummary } from '../engine/careerStatsUtils';
import {
  getEffectivePotential,
  getPlayerCareerStage,
  getPotentialEstimate,
} from '../engine/playerProgressionEngine';
import {
  getAttributeEstimate,
  getPlayerBuyoutClause,
} from '../engine/scoutingEngine';
import {
  resolvePlayerShortTermGoal,
  SHORT_TERM_GOALS,
} from '../engine/contractNegotiationEngine';
import { Player, Team } from '../types';
import { ClubBadge } from './ClubBadge';
import { ContractNegotiationModal } from './ContractNegotiationModal';
import { COUNTRY_NAMES, CountryFlag, FormationBadge } from './CountryFlag';
import { PlayerTraitBadges, ScoutScorePill } from './PlayerTraitBadges';
import { PlayerBuyoutOffersModal } from './player/PlayerBuyoutOffersModal';
import { PlayerCareerStatsTable } from './player/PlayerCareerStatsTable';
import { PlayerCompareModal } from './player/PlayerCompareModal';
import { PlayerSkillsGrid, StarRating } from './player/PlayerSkillsGrid';
import { ShotChartCourt } from './ShotChartCourt';

export const PlayerProfileModal: React.FC = () => {
  const {
    career,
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
    <div className="fixed inset-0 top-9 z-40 tactical-grid-bg flex flex-col overflow-hidden animate-view-in">
      {/* Top Action Bar */}
      <div className="bg-[#070b15]/95 backdrop-blur-xl border-b border-white/10 px-5 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={closePlayerProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Chiudi Dossier
          </button>
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider hidden sm:inline">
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
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-400 text-slate-950 font-black text-[10px]">
                  {playerIncomingOffers.length}
                </span>
              )}
            </button>
          )}
          {isUserPlayer ? (
            <>
              <button
                type="button"
                onClick={() => openChatModal({ channel: 'player', playerId: player.id })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 font-bold text-xs cursor-pointer transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Colloquio Individuale
              </button>
              <button
                onClick={() => setShowNegModal(true)}
                className="fm-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs cursor-pointer"
              >
                <FileSignature className="w-3.5 h-3.5" />
                Offri Rinnovo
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
                onClick={() => {
                  const res = cutPlayer(player.id);
                  if (res.ok) closePlayerProfile();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-950/60 hover:bg-red-900 text-red-200 border border-red-800/60 font-semibold text-xs cursor-pointer transition-colors"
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
          {/* 1. Broadcast Player Identity Hero Banner */}
          <div
            className="relative overflow-hidden rounded-2xl border border-white/15 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-5 shadow-2xl"
            style={{
              background: `linear-gradient(125deg, ${bannerPrimary}66 0%, rgba(12, 18, 34, 0.96) 52%, rgba(7, 11, 21, 0.99) 100%)`,
            }}
          >
            <div
              className="pointer-events-none absolute right-0 top-0 bottom-0 w-72 opacity-15"
              style={{
                clipPath: 'polygon(35% 0, 100% 0, 100% 100%, 0% 100%)',
                backgroundColor: bannerSecondary,
              }}
            />

            <div className="relative z-10 flex items-center gap-4">
              {/* Jersey / Shield Emblem */}
              <div
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-white/25 flex flex-col items-center justify-center shadow-xl relative shrink-0 overflow-hidden"
                style={{
                  background: `linear-gradient(145deg, ${bannerPrimary}, #0f172a)`,
                }}
              >
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-white/70">
                  MAGLIA
                </span>
                <span className="font-broadcast text-3xl sm:text-4xl font-black text-white leading-none mt-0.5">
                  #{player.jerseyNumber}
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CountryFlag nationality={player.nationality} size="lg" />
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    {player.firstName} {player.lastName}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-lg bg-orange-500/20 border border-orange-500/40 font-mono text-orange-300 text-xs font-extrabold">
                    {player.primaryPosition}
                    {player.secondaryPosition ? ` / ${player.secondaryPosition}` : ''}
                  </span>
                  <FormationBadge
                    isItalianFormation={player.isItalianFormation}
                    formationCountry={player.formationCountry}
                    nationality={player.nationality}
                    naturalizedNationality={player.naturalizedNationality}
                  />
                </div>
                <div className="text-xs text-slate-300 mt-1.5 flex flex-wrap items-center gap-2">
                  {ownerTeam && (
                    <ClubBadge
                      shortName={ownerTeam.shortName}
                      primaryColor={ownerTeam.primaryColor}
                      secondaryColor={ownerTeam.secondaryColor}
                      size="xs"
                    />
                  )}
                  <span className="font-semibold text-white">
                    {ownerTeam ? ownerTeam.name : 'Svincolato (Free Agent)'}
                  </span>
                  <span className="text-slate-500">•</span>
                  <span>{COUNTRY_NAMES[player.nationality] ?? player.nationality}</span>
                  <span className="text-slate-500">•</span>
                  <span className="font-mono">
                    {player.heightCm} cm / {player.weightKg} kg
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <ScoutScorePill
                    player={player}
                    isScouted={isScouted}
                    scoutRating={scoutRating}
                    userTactics={userTeam?.tactics}
                  />
                  <PlayerTraitBadges
                    player={player}
                    isScouted={isScouted}
                    scoutRating={scoutRating}
                  />
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-3">
              <div className="bg-[#060913]/85 border border-white/12 rounded-2xl px-4 py-2.5 backdrop-blur-md">
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400 font-extrabold flex items-center gap-1.5">
                  <span>Valutazione OVR</span>
                  {isScouted && (player.lastOvrDelta ?? 0) !== 0 && (
                    <span
                      className={`font-mono text-[10px] font-black ${
                        (player.lastOvrDelta ?? 0) > 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {(player.lastOvrDelta ?? 0) > 0
                        ? `▲ +${player.lastOvrDelta}`
                        : `▼ ${player.lastOvrDelta}`}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 mt-0.5">
                  <span className="font-broadcast text-3xl font-black text-orange-400 leading-none">
                    {isScouted
                      ? player.overall
                      : (() => {
                          const est = getAttributeEstimate(
                            player.overall,
                            player.id,
                            'ovr',
                            scoutRating
                          );
                          return `${est.min}-${est.max}`;
                        })()}
                  </span>
                  <StarRating
                    value={
                      isScouted
                        ? player.overall
                        : (() => {
                            const est = getAttributeEstimate(
                              player.overall,
                              player.id,
                              'ovr',
                              scoutRating
                            );
                            return Math.round((est.min + est.max) / 2);
                          })()
                    }
                  />
                </div>
              </div>

              {(() => {
                const truePot = getEffectivePotential(player);
                const potEst = getPotentialEstimate(player, scoutRating);
                const stage = getPlayerCareerStage(player);
                const potDisplay = isScouted
                  ? String(truePot)
                  : potEst.min === potEst.max
                  ? String(potEst.min)
                  : `${potEst.min}-${potEst.max}`;
                return (
                  <div className="bg-[#060913]/85 border border-white/12 rounded-2xl px-4 py-2.5 backdrop-blur-md">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400 font-extrabold flex items-center gap-1.5">
                      <span>Potenziale</span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-extrabold ${stage.badgeClass}`}
                      >
                        {stage.label}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="font-broadcast text-3xl font-black text-sky-300 leading-none">
                        {potDisplay}
                      </span>
                      {isScouted && truePot > player.overall && (
                        <span className="text-[11px] font-mono font-bold text-emerald-400">
                          +{truePot - player.overall} margine
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="bg-[#060913]/85 border border-white/12 rounded-2xl px-4 py-2.5 backdrop-blur-md text-center">
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400 font-extrabold">
                  Forma / Morale
                </div>
                <div className="font-mono text-base font-extrabold text-white mt-1">
                  <span className={player.condition >= 80 ? 'text-emerald-400' : 'text-amber-400'}>
                    {player.condition}%
                  </span>{' '}
                  <span className="text-slate-600">/</span>{' '}
                  <span className="text-sky-300">
                    {isScouted ? `${player.morale}%` : '?'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Upper Split: Contract & Bio (Left) + Palmarès (Right) */}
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
                    {player.contractYears} {player.contractYears === 1 ? 'anno' : 'anni'} (Giu{' '}
                    {expiryYear})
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

            {/* Palmarès / Riepilogo Carriera */}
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
                  Target minuti: <b className="font-mono text-slate-200">{player.targetMinutes}m</b>
                </span>
                <span>
                  Priorità: <b className="text-slate-200">{player.minutePriority}</b>
                </span>
              </div>
            </div>
          </div>

          {/* 3. Middle Section: Season & Career Stats Table */}
          <PlayerCareerStatsTable
            player={player}
            seasonYear={career.seasonYear}
            ownerTeam={ownerTeam}
          />

          {/* 3b. Seasonal Shot Chart */}
          {isScouted && (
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

      {/* Quick Contract Negotiation Modal */}
      {showNegModal && userTeam && (
        <ContractNegotiationModal
          player={player}
          mode={isUserPlayer ? 'renewal' : isFreeAgent ? 'free_agent' : 'buyout'}
          freeCap={isUserPlayer ? freeCap + player.salary : freeCap}
          buyoutCost={!isUserPlayer && !isFreeAgent ? buyoutCost : 0}
          rivalTeamName={ownerTeam?.name}
          isScouted={isScouted}
          onClose={() => setShowNegModal(false)}
          onSubmit={(salary, years, role, signingBonus, sixMonthExitClause) => {
            if (isUserPlayer) {
              return renewPlayerContract(
                player.id,
                salary,
                years,
                role,
                signingBonus,
                sixMonthExitClause
              );
            }
            if (isFreeAgent) {
              return negotiateFreeAgent(
                player.id,
                salary,
                years,
                role,
                signingBonus,
                sixMonthExitClause
              );
            }
            return buyoutRivalPlayer(
              ownerTeam!.id,
              player.id,
              salary,
              years,
              role,
              signingBonus,
              sixMonthExitClause
            );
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
    </div>
  );
};
