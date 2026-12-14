import React, { useState } from 'react';
import {
  Binoculars,
  Clock,
  Globe2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LEAGUES } from '../../data/teams';
import { getLocalNationalityCodeForLeague } from '../../engine/ratings';
import { useGameStore } from '../../store/gameStore';
import { ScoutAttributeSearchPanel } from './ScoutAttributeSearchPanel';
import {
  CompetitionScoutFocus,
  CompetitionScoutingAssignment,
  CompetitionScoutTarget,
  ScoutingAssignment,
} from '../../types';

const BASE_FOCUS_OPTIONS: { value: CompetitionScoutFocus; label: string }[] = [
  { value: 'all', label: 'Migliori profili assoluti' },
  { value: 'u23', label: 'Talenti Under 23' },
  { value: 'ita', label: 'Formazione Italiana (ITA)' },
  { value: 'bargain', label: 'Occasioni & Scadenze (1a)' },
];

interface MarketScoutingTabProps {
  activeScouting: ScoutingAssignment[];
  competitionScouting: CompetitionScoutingAssignment[];
  onAssignCompetition: (
    target: CompetitionScoutTarget,
    focus: CompetitionScoutFocus
  ) => void;
  onRemoveCompetition: (id: string) => void;
  onAdvanceDays: (days: number) => void;
}

export const MarketScoutingTab: React.FC<MarketScoutingTabProps> = ({
  activeScouting,
  competitionScouting,
  onAssignCompetition,
  onRemoveCompetition,
  onAdvanceDays,
}) => {
  const career = useGameStore((s) => s.career);
  const userLeagueId = career?.teams.find((t) => t.id === career.userTeamId)?.leagueId;
  const localNat = getLocalNationalityCodeForLeague(userLeagueId);
  const focusOptions = BASE_FOCUS_OPTIONS.map((opt) =>
    opt.value === 'ita' && localNat !== 'ITA'
      ? { ...opt, label: `Formazione Locale (${localNat})` }
      : opt
  );

  const [selectedTarget, setSelectedTarget] =
    useState<CompetitionScoutTarget>(userLeagueId ?? 'ITA_A2');
  const [selectedFocus, setSelectedFocus] =
    useState<CompetitionScoutFocus>('all');

  const canAdvance =
    activeScouting.length > 0 || competitionScouting.length > 0;

  return (
    <div className="space-y-5">
      {/* 0. Incarico Osservatore Mirato per Attributi */}
      <ScoutAttributeSearchPanel />

      {/* 1. Rete Osservatori su Intere Competizioni */}
      <div className="fm-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5" />
              Rete Osservatori Permanente
            </div>
            <h2 className="text-base font-bold text-white mt-0.5">
              Copertura Competizioni ({competitionScouting.length}/3 slot attivi)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Assegna i tuoi osservatori a interi campionati o al pool svincolati per ricevere ciclicamente nuovi report completi.
            </p>
          </div>
          <button
            onClick={() => onAdvanceDays(3)}
            disabled={!canAdvance}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <Clock className="w-4 h-4" />
            Avanza 3 Giorni Scouting
          </button>
        </div>

        {/* Assignment Builder */}
        <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Competizione / Bacino da Monitorare
            </label>
            <select
              value={selectedTarget}
              onChange={(e) =>
                setSelectedTarget(e.target.value as CompetitionScoutTarget)
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-orange-500"
            >
              {LEAGUES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.tier})
                </option>
              ))}
              <option value="FREE_AGENTS">
                Mercato Svincolati (Free Agents)
              </option>
            </select>
          </div>

          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Mandato Tecnico Scout
            </label>
            <select
              value={selectedFocus}
              onChange={(e) =>
                setSelectedFocus(e.target.value as CompetitionScoutFocus)
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-orange-500"
            >
              {focusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={competitionScouting.length >= 3}
              onClick={() => onAssignCompetition(selectedTarget, selectedFocus)}
              className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Assegna Osservatore
            </button>
          </div>
        </div>

        {/* Active Competition Assignments */}
        {competitionScouting.length === 0 ? (
          <div className="py-6 text-center text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
            Nessun campionato presidiato. Assegna fino a 3 competizioni per scoprire automaticamente talenti durante la stagione!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {competitionScouting.map((asg) => {
              const pct = Math.round(
                ((asg.cycleDays - asg.daysRemaining) /
                  Math.max(1, asg.cycleDays)) *
                  100
              );
              const focusLabel =
                focusOptions.find((f) => f.value === asg.focus)?.label ??
                asg.focus;
              return (
                <div
                  key={asg.id}
                  className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {asg.targetLabel}
                        </div>
                        <div className="text-[11px] text-orange-300 font-semibold mt-0.5">
                          {focusLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveCompetition(asg.id)}
                        title="Revoca incarico"
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-950/60 text-slate-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                        <span>Prossimo report ciclo</span>
                        <span className="font-mono font-bold text-sky-400">
                          -{asg.daysRemaining}g
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-orange-500 transition-all"
                          style={{ width: `${Math.max(15, pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 space-y-1">
                    <div className="text-[10.5px] text-emerald-300 font-bold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      {asg.discoveredCount} profili scoperti
                    </div>
                    {asg.lastDiscoveredNames &&
                      asg.lastDiscoveredNames.length > 0 && (
                        <div className="text-[10px] text-slate-400 truncate">
                          Ultimi: {asg.lastDiscoveredNames.join(' • ')}
                        </div>
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Osservazioni Individuali Mirate */}
      <div className="fm-card rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Binoculars className="w-4 h-4 text-sky-400" />
            Dossier Individuali Mirati ({activeScouting.length}/5)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Osservazioni dirette avviate sui singoli giocatori dai tabelloni Mercato, Free Agent o Ricerca.
          </p>
        </div>

        {activeScouting.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-xs">
            Nessun dossier individuale in coda. Clicca &quot;Osserva&quot; su un singolo giocatore per sbloccarne tutti gli attributi esatti.
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeScouting.map((s) => {
              const pct = Math.round(
                ((s.totalDays - s.daysRemaining) / s.totalDays) * 100
              );
              return (
                <div
                  key={s.playerId}
                  className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-4"
                >
                  <div className="flex-1">
                    <div className="font-bold text-white text-sm">
                      {s.playerName}{' '}
                      <span className="text-xs text-slate-400 font-normal">
                        ({s.originLabel})
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 mt-2 overflow-hidden">
                      <div
                        className="h-full bg-sky-500 transition-all"
                        style={{ width: `${Math.max(12, pct)}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-xs font-bold font-mono text-sky-400 shrink-0">
                    -{s.daysRemaining} giorni
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
