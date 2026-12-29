import React, { useState } from 'react';
import {
  Clock,
  Plus,
  Trash2,
} from 'lucide-react';
import { getLocalNationalityCodeForLeague } from '../../engine/ratings';
import { useGameStore } from '../../store/gameStore';
import { LeagueDropdown } from '../LeagueDropdown';
import { MARKET_FIELD, MARKET_SECONDARY_BUTTON } from './MarketTableCells';
import { ScoutAttributeSearchPanel } from './ScoutAttributeSearchPanel';
import {
  CompetitionScoutFocus,
  CompetitionScoutingAssignment,
  CompetitionScoutTarget,
  ScoutingAssignment,
} from '../../types';

const BASE_FOCUS_OPTIONS: { value: CompetitionScoutFocus; label: string }[] = [
  { value: 'all', label: 'I migliori' },
  { value: 'u23', label: 'Giovani fino a 23 anni' },
  { value: 'ita', label: 'Formazione italiana' },
  { value: 'bargain', label: 'Occasioni e contratti in scadenza' },
];

const MAX_COMPETITIONS = 3;
const formatDays = (days: number) => (days === 1 ? '1 giorno' : `${days} giorni`);

const ProgressLine: React.FC<{ done: number; total: number; label: string }> = ({
  done,
  total,
  label,
}) => (
  <div className="flex items-center gap-3">
    <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
      <div
        className="h-full rounded-full bg-orange-500 transition-all"
        style={{ width: `${Math.max(4, (done / Math.max(1, total)) * 100)}%` }}
      />
    </div>
    <span className="text-xs text-slate-300 tabular-nums shrink-0">{label}</span>
  </div>
);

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
      ? { ...opt, label: `Formazione locale (${localNat})` }
      : opt
  );

  const [selectedTarget, setSelectedTarget] =
    useState<CompetitionScoutTarget>(userLeagueId ?? 'ITA_A2');
  const [selectedFocus, setSelectedFocus] =
    useState<CompetitionScoutFocus>('all');

  const canAdvance =
    activeScouting.length > 0 || competitionScouting.length > 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <section className="fm-card rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-white">
              Campionati seguiti ({competitionScouting.length}/{MAX_COMPETITIONS})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Un osservatore fisso ti porta nuovi giocatori a ogni ciclo.
            </p>
          </div>

          <ul className="space-y-2">
            {competitionScouting.map((asg) => (
              <li key={asg.id} className="fm-subcard rounded-xl p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">{asg.targetLabel}</div>
                    <div className="text-xs text-slate-400">
                      {focusOptions.find((f) => f.value === asg.focus)?.label ?? asg.focus} •{' '}
                      {asg.discoveredCount} trovati
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveCompetition(asg.id)}
                    aria-label={`Smetti di seguire ${asg.targetLabel}`}
                    title="Smetti di seguire"
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <ProgressLine
                  done={asg.cycleDays - asg.daysRemaining}
                  total={asg.cycleDays}
                  label={`Prossimo report tra ${formatDays(asg.daysRemaining)}`}
                />
                {(asg.lastDiscoveredNames?.length ?? 0) > 0 && (
                  <div className="text-[11px] text-slate-400">
                    Ultimi: {asg.lastDiscoveredNames!.join(', ')}
                  </div>
                )}
              </li>
            ))}
          </ul>

          {competitionScouting.length < MAX_COMPETITIONS && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[180px]">
                <LeagueDropdown<CompetitionScoutTarget>
                  value={selectedTarget}
                  onChange={setSelectedTarget}
                  fullWidth
                  extraOptions={[
                    { value: 'FREE_AGENTS', label: 'Svincolati', position: 'bottom' },
                  ]}
                  ariaLabel="Campionato da seguire"
                />
              </div>
              <select
                value={selectedFocus}
                onChange={(e) => setSelectedFocus(e.target.value as CompetitionScoutFocus)}
                aria-label="Chi cercare"
                className={`${MARKET_FIELD} flex-1 min-w-[160px]`}
              >
                {focusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onAssignCompetition(selectedTarget, selectedFocus)}
                className="fm-btn-primary h-9 inline-flex items-center gap-1.5 px-4 rounded-xl text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Segui
              </button>
            </div>
          )}
        </section>

        <section className="fm-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">
                Giocatori in osservazione ({activeScouting.length}/5)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                A fine lavoro vedi i valori esatti nella scheda Osservati.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAdvanceDays(3)}
              disabled={!canAdvance}
              title="Fa avanzare di 3 giorni tutti gli incarichi degli osservatori"
              className={`${MARKET_SECONDARY_BUTTON} inline-flex items-center gap-1.5`}
            >
              <Clock className="w-3.5 h-3.5" />
              Avanza di 3 giorni
            </button>
          </div>

          {activeScouting.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              Nessuno in osservazione. Scegli &quot;Osserva&quot; dal menu di un giocatore.
            </p>
          ) : (
            <ul className="space-y-2">
              {activeScouting.map((s) => (
                <li key={s.playerId} className="fm-subcard rounded-xl p-3.5 space-y-2">
                  <div className="text-sm font-bold text-white">
                    {s.playerName}{' '}
                    <span className="text-xs font-normal text-slate-400">{s.originLabel}</span>
                  </div>
                  <ProgressLine
                    done={s.totalDays - s.daysRemaining}
                    total={s.totalDays}
                    label={`Pronto tra ${formatDays(s.daysRemaining)}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ScoutAttributeSearchPanel />
    </div>
  );
};
