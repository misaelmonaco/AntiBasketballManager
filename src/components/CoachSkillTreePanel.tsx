import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Dumbbell,
  Lock,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  canUnlockSkillNode,
  COACH_BRANCH_META,
  COACH_SKILL_TREE_NODES,
  computeCoachTreeBonuses,
  getCoachTitle,
  getRespecCost,
  getXpForNextLevel,
  MAX_COACH_LEVEL,
} from '../engine/managerSkillTree';
import { formatEuro } from '../engine/ratings';
import { CoachBranchId, ManagerProfile } from '../types';

interface CoachSkillTreePanelProps {
  profile: ManagerProfile;
  seasonYear: number;
  isOffseason: boolean;
  onUnlockNode: (nodeId: string) => { ok: boolean; message: string };
  onRespecTree: () => { ok: boolean; message: string };
}

const BRANCH_ICONS: Record<CoachBranchId, React.ComponentType<{ className?: string }>> = {
  allenamento: Dumbbell,
  affari: Coins,
  tattica: Sliders,
};

const BRANCHES: CoachBranchId[] = ['allenamento', 'affari', 'tattica'];
const TIERS: Array<1 | 2 | 3> = [1, 2, 3];

export const CoachSkillTreePanel: React.FC<CoachSkillTreePanelProps> = ({
  profile,
  seasonYear,
  isOffseason,
  onUnlockNode,
  onRespecTree,
}) => {
  const [activeBranch, setActiveBranch] = useState<CoachBranchId>('allenamento');
  const level = profile.level ?? 1;
  const xp = profile.xp ?? 0;
  const xpNeeded = getXpForNextLevel(level);
  const title = getCoachTitle(level);
  const available = profile.treePointsAvailable ?? 0;
  const spent = profile.treePointsSpent ?? 0;
  const unlocked = profile.unlockedNodes ?? {};

  const respecCost = getRespecCost(profile, isOffseason);
  const respecUsedThisSeason = profile.lastRespecSeasonYear === seasonYear;
  const bonuses = useMemo(() => computeCoachTreeBonuses(profile), [profile]);

  const branchNodes = useMemo(
    () => COACH_SKILL_TREE_NODES.filter((n) => n.branch === activeBranch),
    [activeBranch]
  );

  return (
    <div className="space-y-4">
      {/* Level, Title & Points Header */}
      <div className="rounded-xl bg-[#0f1218] border border-[rgba(238,240,245,0.08)] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#eef0f5]">
              Livello {level}
            </span>
            <span className="text-xs px-2 py-0.5 rounded bg-[#1d222e] border border-[rgba(238,240,245,0.1)] text-orange-300 font-medium">
              {title}
            </span>
            <span className="text-xs text-[#7a8296] font-mono tabular-nums">
              {level >= MAX_COACH_LEVEL
                ? 'Cap massimo raggiunto'
                : `${xp} / ${xpNeeded} XP`}
            </span>
          </div>
          <div className="w-64 max-w-full h-1.5 rounded-full bg-[#151922] overflow-hidden">
            <div
              className="h-full bg-orange-500 transition-[width] duration-200"
              style={{
                width: `${
                  level >= MAX_COACH_LEVEL || xpNeeded <= 0
                    ? 100
                    : Math.min(100, Math.round((xp / xpNeeded) * 100))
                }%`,
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-[#151922] border border-[rgba(238,240,245,0.08)] text-xs">
            <span className="text-[#7a8296]">Punti disponibili: </span>
            <span className="font-mono font-semibold text-orange-400 tabular-nums">
              {available}
            </span>
            <span className="text-[#7a8296] ml-2 font-mono tabular-nums">
              ({spent} spesi)
            </span>
          </div>

          <button
            type="button"
            disabled={spent === 0 || respecUsedThisSeason}
            onClick={onRespecTree}
            title={
              respecUsedThisSeason
                ? 'Respec già utilizzato in questa stagione'
                : isOffseason
                ? 'Respec gratuito in Offseason'
                : `Costo Respec: ${formatEuro(respecCost)}`
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151922] hover:bg-[#1d222e] disabled:opacity-40 border border-[rgba(238,240,245,0.1)] text-xs font-medium text-[#a3a9b8] hover:text-[#eef0f5] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              Respec {isOffseason ? '(Gratis)' : spent > 0 ? `(${formatEuro(respecCost)})` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Branch Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {BRANCHES.map((branchId) => {
          const meta = COACH_BRANCH_META[branchId];
          const Icon = BRANCH_ICONS[branchId];
          const isActive = activeBranch === branchId;
          const branchSpent = COACH_SKILL_TREE_NODES.filter((n) => n.branch === branchId).reduce(
            (sum, n) => sum + (unlocked[n.id] ?? 0) * n.costPerRank,
            0
          );
          return (
            <button
              key={branchId}
              type="button"
              onClick={() => setActiveBranch(branchId)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#1d222e] border-orange-500/45 text-[#eef0f5]'
                  : 'bg-[#151922] border-[rgba(238,240,245,0.08)] text-[#a3a9b8] hover:text-[#eef0f5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold">
                  <Icon className={`w-4 h-4 ${meta.accentClass}`} />
                  {meta.label}
                </span>
                <span className="text-[11px] font-mono text-[#7a8296] tabular-nums">
                  {branchSpent} pt
                </span>
              </div>
              <div className="text-[11px] text-[#7a8296] mt-1 line-clamp-1">
                {meta.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Tiers 1 -> 2 -> 3 */}
      <div className="space-y-4">
        {TIERS.map((tier) => {
          const tierNodes = branchNodes.filter((n) => n.tier === tier);
          return (
            <div key={tier} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-medium text-[#a3a9b8]">
                  Tier {tier} {tier === 1 ? '(Base • Lv 1+)' : tier === 2 ? '(Specializzazione • Lv 15+)' : '(Maestria & Capstone • Lv 45+)'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {tierNodes.map((node) => {
                  const rank = unlocked[node.id] ?? 0;
                  const maxed = rank >= node.maxRank;
                  const check = canUnlockSkillNode(profile, node.id);
                  const currentVal = rank > 0 ? node.valuesPerRank[rank - 1] : 0;
                  const nextVal = !maxed ? node.valuesPerRank[rank] : currentVal;

                  return (
                    <div
                      key={node.id}
                      className={`rounded-xl p-3.5 border flex flex-col justify-between gap-3 ${
                        maxed
                          ? 'bg-[#1d222e] border-emerald-500/35'
                          : rank > 0
                          ? 'bg-[#151922] border-orange-500/35'
                          : 'bg-[#0f1218] border-[rgba(238,240,245,0.08)]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {node.isCapstone && (
                              <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            )}
                            <span className="text-xs font-semibold text-[#eef0f5] truncate">
                              {node.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-[#a3a9b8] shrink-0 tabular-nums">
                            {rank}/{node.maxRank}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7a8296] leading-relaxed">
                          {node.description}
                        </p>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-[rgba(238,240,245,0.06)]">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#7a8296]">
                            {rank > 0 ? `Attivo: ${currentVal}${node.unit}` : `Prossimo: ${nextVal}${node.unit}`}
                          </span>
                          <span className="font-mono text-[#a3a9b8]">
                            Lv {node.minCoachLevel}+ • {node.costPerRank} pt
                          </span>
                        </div>

                        {maxed ? (
                          <div className="w-full py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-medium flex items-center justify-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Completato
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!check.ok}
                            onClick={() => onUnlockNode(node.id)}
                            title={check.reason}
                            className={`w-full py-1.5 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors ${
                              check.ok
                                ? 'bg-orange-500 hover:bg-orange-400 text-[#0a0c10] font-semibold cursor-pointer'
                                : 'bg-[#151922] text-[#7a8296] border border-[rgba(238,240,245,0.06)] cursor-not-allowed'
                            }`}
                          >
                            {!check.ok && <Lock className="w-3 h-3" />}
                            <span>
                              {check.ok
                                ? `Sblocca (+${nextVal}${node.unit})`
                                : check.reason}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Active Bonuses Summary */}
      <div className="rounded-xl bg-[#0f1218] border border-[rgba(238,240,245,0.08)] p-3.5 text-[11px] text-[#a3a9b8] flex flex-wrap gap-x-4 gap-y-1">
        <span>
          Bonus attivi: <strong className="text-[#eef0f5]">+{bonuses.extraTrainingSlots}</strong> slot training
        </span>
        <span>
          Drill: <strong className="text-[#eef0f5]">+{bonuses.drillEffectivenessPct}%</strong>
        </span>
        <span>
          Sconto ingaggi: <strong className="text-[#eef0f5]">-{bonuses.salaryDiscountPct}%</strong>
        </span>
        <span>
          Sconto buyout: <strong className="text-[#eef0f5]">-{bonuses.buyoutDiscountPct}%</strong>
        </span>
        <span>
          Sconto strutture: <strong className="text-[#eef0f5]">-{bonuses.facilityDiscountPct}%</strong>
        </span>
        <span>
          Resa schemi: <strong className="text-[#eef0f5]">+{bonuses.tacticsLearnBonusPct}%</strong>
        </span>
        <span>
          Tiro dopo timeout: <strong className="text-[#eef0f5]">+{bonuses.timeoutExecutionBonusPct}%</strong>
        </span>
        <span>
          Tiro nel finale: <strong className="text-[#eef0f5]">+{bonuses.clutchBonusPct}%</strong>
        </span>
        <span>
          Budget stagionale: <strong className="text-[#eef0f5]">+{bonuses.seasonBudgetBonusPct}%</strong>
        </span>
      </div>
    </div>
  );
};
