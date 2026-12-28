import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal, UserCog } from 'lucide-react';
import { ALL_TEAM_TEMPLATES } from '../../data/teams';
import type { AssistantRotationDepth } from '../../engine/assistantRotationEngine';
import { getQuickMatchSummary } from '../../engine/quickMatchEngine';
import type {
  DefenseType,
  LeagueId,
  OffensiveFocus,
  PaceType,
  RosterSlot,
  Team,
} from '../../types';
import { ClubBadge } from '../ClubBadge';
import { LeagueDropdown } from '../LeagueDropdown';

const PACE_OPTIONS: PaceType[] = ['Controllo', 'Lento', 'Bilanciato', 'Ritmo Alto', 'Run & Gun'];
const OFFENSE_OPTIONS: OffensiveFocus[] = [
  'Pick & Roll',
  'Tiro da 3',
  'Gioco interno',
  'Motion',
  'Isolamento',
  'Transizione',
];
const DEFENSE_OPTIONS: DefenseType[] = [
  'Uomo',
  'Cambio Sistematico',
  'Zona 2-3',
  'Zona 3-2',
  'Zona 1-3-1',
  'Box-and-One',
  'Pressing',
];
const ROTATION_DEPTHS: AssistantRotationDepth[] = [8, 9, 10, 11, 12];

interface QuickMatchSetupTeamCardProps {
  side: 'home' | 'away';
  team: Team;
  isCoached: boolean;
  onSelectTeamId: (teamId: string) => void;
  onChangePlayerSlot: (playerId: string, slot: RosterSlot) => void;
  onChangePlayerMinutes: (playerId: string, minutes: number) => void;
  onRebalanceMinutes: () => void;
  onApplyViceRotation: (depth: AssistantRotationDepth) => void;
  onUpdateTactics: (patch: {
    pace?: PaceType;
    offensiveFocus?: OffensiveFocus;
    defense?: DefenseType;
  }) => void;
}

export const QuickMatchSetupTeamCard: React.FC<QuickMatchSetupTeamCardProps> = ({
  side,
  team,
  isCoached,
  onSelectTeamId,
  onChangePlayerSlot,
  onChangePlayerMinutes,
  onRebalanceMinutes,
  onApplyViceRotation,
  onUpdateTactics,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [viceDepth, setViceDepth] = useState<AssistantRotationDepth>(10);

  const activeLeagueId: LeagueId = team.leagueId ?? 'ITA_LBA';
  const leagueTeams = useMemo(
    () => ALL_TEAM_TEMPLATES.filter((t) => t.leagueId === activeLeagueId),
    [activeLeagueId]
  );

  const summary = useMemo(() => getQuickMatchSummary(team), [team]);

  const sortedRoster = useMemo(() => {
    const slotRank: Record<RosterSlot, number> = { starter: 0, bench: 1, reserve: 2 };
    return [...team.roster].sort(
      (a, b) => slotRank[a.rosterSlot] - slotRank[b.rosterSlot] || b.overall - a.overall
    );
  }, [team.roster]);

  const handleLeagueChange = (nextLeagueId: LeagueId) => {
    const first = ALL_TEAM_TEMPLATES.find((t) => t.leagueId === nextLeagueId);
    if (first) onSelectTeamId(first.id);
  };

  const minutesTone =
    summary.totalMinutes === 200
      ? 'text-emerald-300 border-emerald-500/35 bg-emerald-500/12'
      : Math.abs(summary.totalMinutes - 200) <= 10
      ? 'text-amber-300 border-amber-500/35 bg-amber-500/12'
      : 'text-rose-300 border-rose-500/35 bg-rose-500/12';

  return (
    <div
      className={`fm-card rounded-2xl border overflow-hidden flex flex-col ${
        isCoached ? 'border-orange-500/50 shadow-lg shadow-orange-500/10' : 'border-white/10'
      }`}
    >
      {/* Team Color Top Header */}
      <div
        className="p-4 sm:p-5 border-b border-white/10 relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${team.primaryColor}45 0%, rgba(10,15,28,0.95) 60%, rgba(7,11,21,0.98) 100%)`,
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-black/40 border border-white/15 text-[10px] font-extrabold uppercase tracking-wider text-slate-200">
              {side === 'home' ? 'Squadra Casa' : 'Squadra Ospite'}
            </span>
            {isCoached && (
              <span className="px-2 py-0.5 rounded-md bg-orange-500/20 border border-orange-400/50 text-[10px] font-extrabold uppercase tracking-wider text-orange-300">
                Tua Panchina
              </span>
            )}
          </div>
          <span className="px-2.5 py-0.5 rounded-lg bg-slate-950/80 border border-white/15 font-mono text-xs font-black text-amber-300">
            OVR {summary.avgActiveOvr}
          </span>
        </div>

        <div className="flex items-center gap-3.5">
          <ClubBadge
            shortName={team.shortName}
            primaryColor={team.primaryColor}
            secondaryColor={team.secondaryColor}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-black text-white truncate">
              {team.name}
            </h3>
            <div className="text-[11px] text-slate-300 truncate">
              {team.city} • {team.arena}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10.5px] font-bold">
              <span
                className={
                  summary.startersCount === 5 ? 'text-emerald-300' : 'text-rose-300'
                }
              >
                {summary.startersCount}/5 Titolari
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-300">
                {summary.activeCount}/12 Convocati
              </span>
              <span className="text-slate-600">•</span>
              <span className={`px-1.5 py-0.2 rounded border font-mono ${minutesTone}`}>
                {summary.totalMinutes}/200&apos;
              </span>
            </div>
          </div>
        </div>

        {/* League & Team Pickers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
          <LeagueDropdown
            value={activeLeagueId}
            onChange={handleLeagueChange}
            fullWidth
            ariaLabel={`Lega ${side === 'home' ? 'casa' : 'ospite'}`}
          />

          <select
            value={team.id}
            onChange={(e) => onSelectTeamId(e.target.value)}
            aria-label={`Squadra ${side === 'home' ? 'casa' : 'ospite'}`}
            className="px-3 py-2 rounded-xl bg-slate-950/90 border border-white/12 text-xs font-bold text-white focus:outline-none focus:border-orange-500 cursor-pointer"
          >
            {leagueTeams.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} ({tpl.city})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Expandable Optional Roster / Lineup / Rotations Editor */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-2.5 bg-slate-950/60 hover:bg-slate-900/80 border-b border-white/[0.06] flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white cursor-pointer transition-colors"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
          Convocati, Quintetto Base, Rotazioni &amp; Tattica
        </span>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="p-4 space-y-3 bg-[#070b15]/80">
          {/* Quick Tactics */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Ritmo
              </label>
              <select
                value={team.tactics.pace}
                onChange={(e) => onUpdateTactics({ pace: e.target.value as PaceType })}
                className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-semibold text-slate-200 focus:outline-none focus:border-orange-500"
              >
                {PACE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Attacco
              </label>
              <select
                value={team.tactics.offensiveFocus}
                onChange={(e) =>
                  onUpdateTactics({ offensiveFocus: e.target.value as OffensiveFocus })
                }
                className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-semibold text-slate-200 focus:outline-none focus:border-orange-500"
              >
                {OFFENSE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Difesa
              </label>
              <select
                value={team.tactics.defense}
                onChange={(e) => onUpdateTactics({ defense: e.target.value as DefenseType })}
                className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-semibold text-slate-200 focus:outline-none focus:border-orange-500"
              >
                {DEFENSE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Rotation Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-xl p-1">
              <select
                value={viceDepth}
                onChange={(e) =>
                  setViceDepth(Number(e.target.value) as AssistantRotationDepth)
                }
                aria-label="Profondità rotazione Vice"
                className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-bold text-slate-200 focus:outline-none cursor-pointer"
              >
                {ROTATION_DEPTHS.map((d) => (
                  <option key={d} value={d}>
                    {d} uom.
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onApplyViceRotation(viceDepth)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-100 cursor-pointer transition-colors"
              >
                <UserCog className="w-3.5 h-3.5 text-sky-400" />
                Rotazione Vice
              </button>
            </div>

            <button
              type="button"
              onClick={onRebalanceMinutes}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
              Bilancia 200&apos;
            </button>
          </div>

          {/* Roster Table */}
          <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.05] rounded-xl border border-white/10 bg-slate-950/60">
            {sortedRoster.map((p) => {
              const isOut = p.rosterSlot === 'reserve';
              return (
                <div
                  key={p.id}
                  className={`px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] ${
                    p.rosterSlot === 'starter'
                      ? 'bg-orange-500/[0.06]'
                      : isOut
                      ? 'opacity-55'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="w-5 font-mono text-[10px] text-slate-500 shrink-0 text-right">
                      #{p.jerseyNumber}
                    </span>
                    <span className="px-1.5 py-0.2 rounded bg-white/5 border border-white/10 text-[9.5px] font-bold text-slate-300 shrink-0 w-7 text-center">
                      {p.primaryPosition}
                    </span>
                    <span className="font-semibold text-slate-100 truncate">
                      {p.firstName[0]}. {p.lastName}
                    </span>
                    <span className="font-mono font-bold text-amber-300 text-[10px] shrink-0">
                      {p.overall}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="inline-flex rounded-lg overflow-hidden border border-white/10 bg-slate-900">
                      {(
                        [
                          { slot: 'starter', label: 'TIT' },
                          { slot: 'bench', label: 'PAN' },
                          { slot: 'reserve', label: 'OUT' },
                        ] as const
                      ).map((opt) => {
                        const active = p.rosterSlot === opt.slot;
                        return (
                          <button
                            key={opt.slot}
                            type="button"
                            onClick={() => onChangePlayerSlot(p.id, opt.slot)}
                            className={`px-1.5 py-0.5 text-[9.5px] font-extrabold cursor-pointer transition-colors ${
                              active
                                ? opt.slot === 'starter'
                                  ? 'bg-orange-500 text-slate-950'
                                  : opt.slot === 'bench'
                                  ? 'bg-sky-500 text-slate-950'
                                  : 'bg-slate-600 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {!isOut ? (
                      <div className="flex items-center gap-0.5">
                        <input
                          type="number"
                          min={0}
                          max={40}
                          value={p.targetMinutes ?? 0}
                          onChange={(e) =>
                            onChangePlayerMinutes(p.id, Number(e.target.value) || 0)
                          }
                          aria-label={`Minuti target ${p.lastName}`}
                          className="w-11 px-1 py-0.5 rounded bg-slate-900 border border-slate-700 text-center font-mono text-[10.5px] font-bold text-white focus:outline-none focus:border-orange-500"
                        />
                        <span className="text-[10px] text-slate-500">&apos;</span>
                      </div>
                    ) : (
                      <span className="w-12 text-center text-[10px] text-slate-600 font-mono">
                        —
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
