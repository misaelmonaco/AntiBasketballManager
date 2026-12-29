import React, { useMemo, useState } from 'react';
import { UserCog } from 'lucide-react';
import { BUILT_IN_PRESETS } from '../data/tacticsCatalog';
import {
  DefenseType,
  DefensiveIntensity,
  MatchTeamState,
  OffensiveAggression,
  OffensiveFocus,
  OpponentDefensiveFocus,
  OpponentPlayerRule,
  PaceType,
  PickAndRollCoverage,
  ReboundPolicy,
  TacticsPreset,
} from '../types';
import { TimeoutTacticalPlan } from '../engine/matchSimulator';
import { computeAssistantTimeoutPlan } from '../engine/assistantCoachTactics';
import { TimeoutTacticsColumn } from './match/TimeoutTacticsColumn';
import { TimeoutSubstitutionsCard } from './match/TimeoutSubstitutionsCard';
import { TimeoutMatchupsPanel, TimeoutOffensiveHierarchyCard } from './match/TimeoutMatchupsPanel';
import { TimeoutHeader } from './match/TimeoutHeader';
import { TimeoutPresetBar } from './match/TimeoutPresetBar';
import { TimeoutTabBar, TimeoutTacticsTab } from './match/TimeoutTabBar';
import { TimeoutFooter } from './match/TimeoutFooter';

interface TimeoutModalProps {
  userTeam: MatchTeamState;
  opponentTeam: MatchTeamState;
  quarter?: number;
  clockRemaining?: number;
  assistantName?: string;
  assistantRating?: number;
  quarterLabel: string;
  clockFormatted: string;
  onSubstitute: (outPlayerId: string, inPlayerId: string) => void;
  onApply: (plan: TimeoutTacticalPlan, resumePlay: boolean) => void;
  onClose: () => void;
}

/**
 * Modale tattica del Timeout organizzata su 3 livelli gerarchici:
 * header contestuale, strip preset/stato, corpo bilanciato con lavagnetta cambi e deck tattico a tab.
 */
export const TimeoutModal: React.FC<TimeoutModalProps> = ({
  userTeam,
  opponentTeam,
  quarter = 1,
  clockRemaining = 300,
  assistantName = 'Vice Allenatore',
  assistantRating = 70,
  quarterLabel,
  clockFormatted,
  onSubstitute,
  onApply,
  onClose,
}) => {
  const [assistantBanner, setAssistantBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TimeoutTacticsTab>('offense');
  const [pace, setPace] = useState<PaceType>(userTeam.tactics.pace);
  const [offensiveFocus, setOffensiveFocus] = useState<OffensiveFocus>(
    userTeam.tactics.offensiveFocus
  );
  const [defense, setDefense] = useState<DefenseType>(userTeam.tactics.defense);
  const [offensiveAggression, setOffensiveAggression] = useState<OffensiveAggression>(
    userTeam.tactics.offensiveAggression ?? 'Normale'
  );
  const [reboundPolicy, setReboundPolicy] = useState<ReboundPolicy>(
    userTeam.tactics.reboundPolicy ?? 'Equilibrato'
  );
  const [pnrCoverage, setPnrCoverage] = useState<PickAndRollCoverage>(
    userTeam.tactics.pnrCoverage ?? 'Hedge & Recover'
  );
  const [defensiveIntensity, setDefensiveIntensity] = useState<DefensiveIntensity>(
    userTeam.tactics.defensiveIntensity ?? 'Standard'
  );
  const [opponentFocus, setOpponentFocus] = useState<OpponentDefensiveFocus>(
    userTeam.tactics.opponentFocus ?? 'Equilibrata'
  );
  const [goToPlayerId, setGoToPlayerId] = useState<string | null>(
    userTeam.goToPlayerId ?? null
  );
  const [secondaryOptionPlayerId, setSecondaryOptionPlayerId] = useState<string | null>(
    userTeam.secondaryOptionPlayerId ?? null
  );
  const [defensiveFocusPlayerId, setDefensiveFocusPlayerId] = useState<string | null>(
    userTeam.defensiveFocusPlayerId ?? null
  );
  const [defensiveMatchups, setDefensiveMatchups] = useState<Record<string, string>>(
    userTeam.defensiveMatchups ?? {}
  );
  const [opponentPlayerRules, setOpponentPlayerRules] = useState<
    Record<string, OpponentPlayerRule>
  >(userTeam.opponentPlayerRules ?? {});
  const [nextAtoPlayId, setNextAtoPlayId] = useState<string | null>(
    userTeam.nextAtoPlayId ?? null
  );
  const [subOutId, setSubOutId] = useState<string>('');

  const customPlays = userTeam.tactics.customPlays ?? [];
  const userActivePlayers = userTeam.players.filter((p) => !p.fouledOut && p.onCourt);
  const userBenchPlayers = userTeam.players.filter((p) => !p.fouledOut && !p.onCourt);
  const userFouledOutPlayers = userTeam.players.filter((p) => p.fouledOut);
  const oppOnCourt = opponentTeam.players.filter((p) => !p.fouledOut && p.onCourt);
  const oppAllActive = opponentTeam.players.filter((p) => !p.fouledOut);

  const buildPlan = (): TimeoutTacticalPlan => ({
    pace,
    offensiveFocus,
    defense,
    offensiveAggression,
    reboundPolicy,
    pnrCoverage,
    defensiveIntensity,
    opponentFocus,
    goToPlayerId,
    secondaryOptionPlayerId,
    defensiveFocusPlayerId,
    defensiveMatchups,
    opponentPlayerRules,
    nextAtoPlayId,
  });

  const handleMatchupChange = (oppPlayerId: string, myPlayerId: string) => {
    setDefensiveMatchups((prev) => {
      const next = { ...prev };
      if (!myPlayerId) {
        delete next[oppPlayerId];
      } else {
        next[oppPlayerId] = myPlayerId;
      }
      return next;
    });
  };

  const handleRuleChange = (oppPlayerId: string, rule: OpponentPlayerRule) => {
    setOpponentPlayerRules((prev) => {
      const next = { ...prev };
      if (rule === 'Standard') {
        delete next[oppPlayerId];
      } else {
        next[oppPlayerId] = rule;
      }
      return next;
    });
  };

  const applyPreset = (preset: TacticsPreset) => {
    setPace(preset.tactics.pace);
    setOffensiveFocus(preset.tactics.offensiveFocus);
    setDefense(preset.tactics.defense);
    setOffensiveAggression(preset.tactics.offensiveAggression ?? 'Normale');
    setReboundPolicy(preset.tactics.reboundPolicy ?? 'Equilibrato');
    setPnrCoverage(preset.tactics.pnrCoverage ?? 'Hedge & Recover');
    setDefensiveIntensity(preset.tactics.defensiveIntensity ?? 'Standard');
    setOpponentFocus(preset.tactics.opponentFocus ?? 'Equilibrata');
    setAssistantBanner(`Preset "${preset.name}" applicato alla lavagna del timeout.`);
  };

  const handleDelegateToAssistant = () => {
    const { plan, summary } = computeAssistantTimeoutPlan(
      userTeam,
      opponentTeam,
      quarter,
      clockRemaining,
      assistantName,
      assistantRating
    );
    setPace(plan.pace);
    setOffensiveFocus(plan.offensiveFocus);
    setDefense(plan.defense);
    setOffensiveAggression(plan.offensiveAggression);
    if (plan.reboundPolicy) setReboundPolicy(plan.reboundPolicy);
    if (plan.pnrCoverage) setPnrCoverage(plan.pnrCoverage);
    if (plan.defensiveIntensity) setDefensiveIntensity(plan.defensiveIntensity);
    if (plan.opponentFocus) setOpponentFocus(plan.opponentFocus);
    setGoToPlayerId(plan.goToPlayerId);
    setSecondaryOptionPlayerId(plan.secondaryOptionPlayerId ?? null);
    setDefensiveFocusPlayerId(plan.defensiveFocusPlayerId);
    setDefensiveMatchups(plan.defensiveMatchups);
    if (plan.opponentPlayerRules) setOpponentPlayerRules(plan.opponentPlayerRules);
    setAssistantBanner(summary);
  };

  const allPresets = [...BUILT_IN_PRESETS, ...(userTeam.tactics.presets ?? [])];

  const activeMatchupsCount = useMemo(
    () =>
      Object.keys(defensiveMatchups).length +
      Object.keys(opponentPlayerRules).length +
      (defensiveFocusPlayerId ? 1 : 0),
    [defensiveMatchups, opponentPlayerRules, defensiveFocusPlayerId]
  );

  const goToPlayer = useMemo(
    () =>
      goToPlayerId ? userTeam.players.find((p) => p.playerId === goToPlayerId) ?? null : null,
    [goToPlayerId, userTeam.players]
  );

  const defensiveFocusPlayer = useMemo(
    () =>
      defensiveFocusPlayerId
        ? opponentTeam.players.find((p) => p.playerId === defensiveFocusPlayerId) ?? null
        : null,
    [defensiveFocusPlayerId, opponentTeam.players]
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="fm-modal border-amber-500/40 rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Livello 1: Header Contestuale */}
        <TimeoutHeader
          quarterLabel={quarterLabel}
          clockFormatted={clockFormatted}
          userTeam={userTeam}
          opponentTeam={opponentTeam}
          handleDelegateToAssistant={handleDelegateToAssistant}
          onClose={onClose}
        />

        {/* Sub-header: Preset Rapidi + Riepilogo Attivo */}
        <TimeoutPresetBar
          allPresets={allPresets}
          applyPreset={applyPreset}
          pace={pace}
          offensiveFocus={offensiveFocus}
          defense={defense}
          pnrCoverage={pnrCoverage}
        />

        {assistantBanner && (
          <div className="px-5 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <UserCog className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">{assistantBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setAssistantBanner(null)}
              className="text-[11px] text-amber-300 hover:text-white underline shrink-0 cursor-pointer"
            >
              Nascondi
            </button>
          </div>
        )}

        {/* Livello 2: Body — Lavagnetta Cambi a sinistra + Deck Tattico a Tab a destra */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6">
            <TimeoutSubstitutionsCard
              userTeamShortName={userTeam.shortName}
              teamFoulsThisQuarter={userTeam.teamFoulsThisQuarter}
              userActivePlayers={userActivePlayers}
              userBenchPlayers={userBenchPlayers}
              userFouledOutPlayers={userFouledOutPlayers}
              goToPlayerId={goToPlayerId}
              secondaryOptionPlayerId={secondaryOptionPlayerId}
              subOutId={subOutId}
              onSelectSubOut={setSubOutId}
              onSubstitute={onSubstitute}
            />
          </div>

          <div className="lg:col-span-6 space-y-3">
            {/* Barra tab gerarchica per le scelte tattiche */}
            <TimeoutTabBar
              setActiveTab={setActiveTab}
              activeTab={activeTab}
              pace={pace}
              offensiveFocus={offensiveFocus}
              defense={defense}
              defensiveIntensity={defensiveIntensity}
              activeMatchupsCount={activeMatchupsCount}
            />

            {activeTab === 'offense' && (
              <div className="space-y-3">
                <TimeoutTacticsColumn
                  section="offense"
                  pace={pace}
                  offensiveFocus={offensiveFocus}
                  offensiveAggression={offensiveAggression}
                  reboundPolicy={reboundPolicy}
                  defense={defense}
                  pnrCoverage={pnrCoverage}
                  defensiveIntensity={defensiveIntensity}
                  opponentFocus={opponentFocus}
                  customPlays={customPlays}
                  nextAtoPlayId={nextAtoPlayId}
                  onChangePace={setPace}
                  onChangeOffensiveFocus={setOffensiveFocus}
                  onChangeOffensiveAggression={setOffensiveAggression}
                  onChangeReboundPolicy={setReboundPolicy}
                  onChangeDefense={setDefense}
                  onChangePnrCoverage={setPnrCoverage}
                  onChangeDefensiveIntensity={setDefensiveIntensity}
                  onChangeOpponentFocus={setOpponentFocus}
                  onChangeNextAtoPlayId={setNextAtoPlayId}
                />
                <TimeoutOffensiveHierarchyCard
                  userActivePlayers={userActivePlayers}
                  userBenchPlayers={userBenchPlayers}
                  goToPlayerId={goToPlayerId}
                  secondaryOptionPlayerId={secondaryOptionPlayerId}
                  onChangeGoToPlayer={setGoToPlayerId}
                  onChangeSecondaryOptionPlayer={setSecondaryOptionPlayerId}
                />
              </div>
            )}

            {activeTab === 'defense' && (
              <TimeoutTacticsColumn
                section="defense"
                pace={pace}
                offensiveFocus={offensiveFocus}
                offensiveAggression={offensiveAggression}
                reboundPolicy={reboundPolicy}
                defense={defense}
                pnrCoverage={pnrCoverage}
                defensiveIntensity={defensiveIntensity}
                opponentFocus={opponentFocus}
                customPlays={customPlays}
                nextAtoPlayId={nextAtoPlayId}
                onChangePace={setPace}
                onChangeOffensiveFocus={setOffensiveFocus}
                onChangeOffensiveAggression={setOffensiveAggression}
                onChangeReboundPolicy={setReboundPolicy}
                onChangeDefense={setDefense}
                onChangePnrCoverage={setPnrCoverage}
                onChangeDefensiveIntensity={setDefensiveIntensity}
                onChangeOpponentFocus={setOpponentFocus}
                onChangeNextAtoPlayId={setNextAtoPlayId}
              />
            )}

            {activeTab === 'matchups' && (
              <TimeoutMatchupsPanel
                userActivePlayers={userActivePlayers}
                oppOnCourt={oppOnCourt}
                oppAllActive={oppAllActive}
                defensiveFocusPlayerId={defensiveFocusPlayerId}
                defensiveMatchups={defensiveMatchups}
                opponentPlayerRules={opponentPlayerRules}
                onChangeDefensiveFocusPlayer={setDefensiveFocusPlayerId}
                onMatchupChange={handleMatchupChange}
                onRuleChange={handleRuleChange}
                onResetMatchups={() => {
                  setDefensiveMatchups({});
                  setOpponentPlayerRules({});
                }}
              />
            )}
          </div>
        </div>

        {/* Livello 3: Footer Azioni */}
        <TimeoutFooter
          goToPlayer={goToPlayer}
          defensiveFocusPlayer={defensiveFocusPlayer}
          onClose={onClose}
          onApply={onApply}
          buildPlan={buildPlan}
        />
      </div>
    </div>
  );
};
