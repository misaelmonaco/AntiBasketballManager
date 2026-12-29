import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Eye,
  Play,
  Shuffle,
  UserCheck,
  Zap,
} from 'lucide-react';
import { ALL_TEAM_TEMPLATES } from '../../data/teams';
import { initMatchState, simulateFullMatch } from '../../engine/matchSimulator';
import {
  applyViceRotationToQuickMatchTeam,
  buildQuickMatchTeam,
  getQuickMatchSummary,
  rebalanceQuickMatchMinutes,
  setQuickMatchPlayerMinutes,
  updateQuickMatchPlayerSlot,
} from '../../engine/quickMatchEngine';
import type { AssistantRotationDepth } from '../../engine/assistantRotationEngine';
import type {
  DefenseType,
  MatchState,
  OffensiveFocus,
  PaceType,
  RosterSlot,
  Team,
} from '../../types';
import {
  QuickMatchControlSide,
  QuickMatchLiveArena,
} from './QuickMatchLiveArena';
import { QuickMatchSetupTeamCard } from './QuickMatchSetupTeamCard';

interface QuickMatchViewProps {
  onBack: () => void;
}

function getDefaultPairIds(): [string, string] {
  const mil = ALL_TEAM_TEMPLATES.find((t) =>
    t.name.toLowerCase().includes('milano rossi')
  );
  const bol = ALL_TEAM_TEMPLATES.find((t) =>
    t.name.toLowerCase().includes('v nera bologna')
  );
  const first = mil?.id ?? ALL_TEAM_TEMPLATES[0]?.id ?? '';
  const second =
    bol?.id ??
    ALL_TEAM_TEMPLATES.find((t) => t.id !== first)?.id ??
    first;
  return [first, second];
}

export const QuickMatchView: React.FC<QuickMatchViewProps> = ({ onBack }) => {
  const [defaultHomeId, defaultAwayId] = useMemo(() => getDefaultPairIds(), []);
  const [homeTeam, setHomeTeam] = useState<Team>(() => buildQuickMatchTeam(defaultHomeId));
  const [awayTeam, setAwayTeam] = useState<Team>(() => buildQuickMatchTeam(defaultAwayId));
  const [controlSide, setControlSide] = useState<QuickMatchControlSide>('home');
  const [phase, setPhase] = useState<'setup' | 'live'>('setup');
  const [activeMatch, setActiveMatch] = useState<MatchState | null>(null);

  const homeSummary = useMemo(() => getQuickMatchSummary(homeTeam), [homeTeam]);
  const awaySummary = useMemo(() => getQuickMatchSummary(awayTeam), [awayTeam]);

  const canStart =
    homeSummary.startersCount === 5 &&
    awaySummary.startersCount === 5 &&
    homeSummary.activeCount >= 5 &&
    awaySummary.activeCount >= 5;

  const handleSwapTeams = () => {
    setHomeTeam(awayTeam);
    setAwayTeam(homeTeam);
  };

  const handleRandomPair = () => {
    const pool = ALL_TEAM_TEMPLATES;
    if (pool.length < 2) return;
    const idxA = Math.floor(Math.random() * pool.length);
    let idxB = Math.floor(Math.random() * pool.length);
    if (idxB === idxA) idxB = (idxA + 1) % pool.length;
    setHomeTeam(buildQuickMatchTeam(pool[idxA].id));
    setAwayTeam(buildQuickMatchTeam(pool[idxB].id));
  };

  const updateSideTeam = (side: 'home' | 'away', updater: (t: Team) => Team) => {
    if (side === 'home') {
      setHomeTeam((prev) => updater(prev));
    } else {
      setAwayTeam((prev) => updater(prev));
    }
  };

  const startLive = () => {
    if (!canStart) return;
    const id = `quick_${Date.now()}`;
    setActiveMatch(initMatchState(id, 1, homeTeam, awayTeam, false));
    setPhase('live');
  };

  const simulateInstant = () => {
    if (!canStart) return;
    const id = `quick_${Date.now()}`;
    setActiveMatch(simulateFullMatch(id, 1, homeTeam, awayTeam, false));
    setPhase('live');
  };

  const handleRematch = () => {
    const id = `quick_re_${Date.now()}`;
    setActiveMatch(initMatchState(id, 1, homeTeam, awayTeam, false));
  };

  if (phase === 'live' && activeMatch) {
    return (
      <QuickMatchLiveArena
        homeTeam={homeTeam}
        awayTeam={awayTeam}
        controlSide={controlSide}
        initialMatch={activeMatch}
        onRematch={handleRematch}
        onBackToSetup={() => setPhase('setup')}
        onExitToMenu={onBack}
      />
    );
  }

  return (
    <div className="w-full max-w-6xl fm-modal rounded-3xl p-5 sm:p-6 relative z-10 max-h-[92vh] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white cursor-pointer transition-colors"
            title="Torna al Menu"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange-400">
              Partita Rapida • Esibizione Standalone
            </div>
            <h2 className="font-display text-xl font-black text-white">
              {homeTeam.name} vs {awayTeam.name}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSwapTeams}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
            Inverti
          </button>
          <button
            type="button"
            onClick={handleRandomPair}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-400" />
            Casuale
          </button>
        </div>
      </div>

      {/* Control Mode Bar */}
      <div className="py-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] shrink-0">
        <div className="text-xs font-semibold text-slate-400">
          Scegli chi guidare in panchina (oppure guarda la sfida CPU vs CPU con il motore reale del gioco):
        </div>
        <div className="inline-flex rounded-xl overflow-hidden border border-white/10 bg-slate-950/90 p-0.5 gap-0.5">
          {(
            [
              { id: 'home', label: 'Allena Casa', icon: UserCheck },
              { id: 'away', label: 'Allena Ospite', icon: UserCheck },
              { id: 'spectator', label: 'Spettatore', icon: Eye },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = controlSide === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setControlSide(opt.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                  active
                    ? 'bg-orange-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Two Teams Grid */}
      <div className="flex-1 overflow-y-auto py-4 pr-1">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <QuickMatchSetupTeamCard
            side="home"
            team={homeTeam}
            isCoached={controlSide === 'home'}
            onSelectTeamId={(id) => setHomeTeam(buildQuickMatchTeam(id))}
            onChangePlayerSlot={(pid: string, slot: RosterSlot) =>
              updateSideTeam('home', (t) => updateQuickMatchPlayerSlot(t, pid, slot))
            }
            onChangePlayerMinutes={(pid: string, m: number) =>
              updateSideTeam('home', (t) => setQuickMatchPlayerMinutes(t, pid, m))
            }
            onRebalanceMinutes={() =>
              updateSideTeam('home', (t) => rebalanceQuickMatchMinutes(t))
            }
            onApplyViceRotation={(d: AssistantRotationDepth) =>
              updateSideTeam('home', (t) => applyViceRotationToQuickMatchTeam(t, d))
            }
            onUpdateTactics={(patch: {
              pace?: PaceType;
              offensiveFocus?: OffensiveFocus;
              defense?: DefenseType;
            }) =>
              updateSideTeam('home', (t) => ({
                ...t,
                tactics: { ...t.tactics, ...patch },
              }))
            }
          />

          <QuickMatchSetupTeamCard
            side="away"
            team={awayTeam}
            isCoached={controlSide === 'away'}
            onSelectTeamId={(id) => setAwayTeam(buildQuickMatchTeam(id))}
            onChangePlayerSlot={(pid: string, slot: RosterSlot) =>
              updateSideTeam('away', (t) => updateQuickMatchPlayerSlot(t, pid, slot))
            }
            onChangePlayerMinutes={(pid: string, m: number) =>
              updateSideTeam('away', (t) => setQuickMatchPlayerMinutes(t, pid, m))
            }
            onRebalanceMinutes={() =>
              updateSideTeam('away', (t) => rebalanceQuickMatchMinutes(t))
            }
            onApplyViceRotation={(d: AssistantRotationDepth) =>
              updateSideTeam('away', (t) => applyViceRotationToQuickMatchTeam(t, d))
            }
            onUpdateTactics={(patch: {
              pace?: PaceType;
              offensiveFocus?: OffensiveFocus;
              defense?: DefenseType;
            }) =>
              updateSideTeam('away', (t) => ({
                ...t,
                tactics: { ...t.tactics, ...patch },
              }))
            }
          />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="text-[11px] text-slate-400">
          {canStart ? (
            <span>
              Nessun salvataggio carriera verrà modificato • Regole FIBA identiche alla carriera.
            </span>
          ) : (
            <span className="text-rose-300 font-bold">
              Ogni squadra deve avere esattamente 5 titolari (TIT) per scendere in campo.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!canStart}
            onClick={simulateInstant}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-45 border border-white/15 text-xs font-extrabold text-white cursor-pointer transition-colors"
          >
            <Zap className="w-4 h-4 text-amber-400" />
            Simula Subito
          </button>

          <button
            type="button"
            disabled={!canStart}
            onClick={startLive}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl fm-btn-primary disabled:opacity-45 text-xs font-black cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Palla a Due Live
          </button>
        </div>
      </div>
    </div>
  );
};
