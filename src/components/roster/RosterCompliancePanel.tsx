import { AlertTriangle, CheckCircle2, ListOrdered } from 'lucide-react';
import React from 'react';
import { RosterValidationResult } from '../../engine/ratings';
import { LbaRosterFormat, Player, Team } from '../../types';
import { DashboardTab } from '../../store/storeTypes';

interface RosterCompliancePanelProps {
  validation: RosterValidationResult;
  youthRoster: Player[];
  setSquadView: React.Dispatch<React.SetStateAction<"first" | "youth" | "loans" | "stats">>;
  callUpYouthItalianPlayer: () => void;
  userTeam: Team;
  squadView: "first" | "youth" | "loans" | "stats";
  lbaFormat: LbaRosterFormat;
  setUserLbaRosterFormat: (format: LbaRosterFormat) => void;
  setActiveTab: (tab: DashboardTab) => void;
}

/** Regolarità del referto e azioni rapide. */
export const RosterCompliancePanel: React.FC<RosterCompliancePanelProps> = ({
  validation,
  youthRoster,
  setSquadView,
  callUpYouthItalianPlayer,
  userTeam,
  squadView,
  lbaFormat,
  setUserLbaRosterFormat,
  setActiveTab,
}) => {
  return (
    <div
      className={`px-4 py-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${
        validation.valid
          ? 'bg-emerald-950/25 border-emerald-800/50'
          : 'bg-red-950/30 border-red-800/60'
      }`}
    >
      <div className="flex items-center gap-3">
        {validation.valid ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
        )}
        <div>
          <div className="text-sm font-bold text-white">
            {validation.valid
              ? validation.injuryExemption
                ? `Referto Valido (Deroga Infortuni • ${validation.ruleLabel})`
                : `Referto conforme (${validation.ruleLabel})`
              : validation.errors[0]}
          </div>
          {validation.warnings.length > 0 && (
            <div className="text-xs text-amber-300 mt-0.5">{validation.warnings[0]}</div>
          )}
          {!validation.valid && (
            <div className="text-xs text-slate-400 mt-0.5">
              Titolari: <b>{validation.startersCount}/5</b> • Panchina:{' '}
              <b>{validation.benchCount}/7</b>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        {validation.injuryExemption && (
          <button
            onClick={() => {
              if (youthRoster.length > 0) {
                setSquadView('youth');
              } else {
                callUpYouthItalianPlayer();
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold cursor-pointer transition-colors"
          >
            + Convoca Giovane U19 (ITA)
          </button>
        )}
        <span
          className={`px-2.5 py-1 rounded-lg border ${
            validation.activeCount === 12
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/15 border-red-500/30 text-red-300'
          }`}
        >
          Convocati: {validation.activeCount}/12
        </span>
        {validation.minIta > 0 && (
          <span
            className={`px-2.5 py-1 rounded-lg border ${
              validation.itaCount >= validation.minIta
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-red-500/15 border-red-500/30 text-red-300'
            }`}
          >
            Formazione ITA: {validation.itaCount}/{validation.minIta} min.
          </span>
        )}
        <span
          className={`px-2.5 py-1 rounded-lg border ${
            validation.foreignCount <= validation.maxForeign
              ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
              : 'bg-red-500/15 border-red-500/30 text-red-300'
          }`}
        >
          Stranieri: {validation.foreignCount}/{validation.maxForeign} max.
        </span>
        {userTeam.leagueId === 'ITA_LBA' && squadView === 'first' && (
          <div className="fm-tabs" role="group" aria-label="Formato referto LBA">
            {(['6+6', '5+5'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                aria-pressed={lbaFormat === fmt}
                title={`Formato ${fmt}: ${fmt === '5+5' ? '10' : '12'} giocatori`}
                onClick={() => setUserLbaRosterFormat(fmt)}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                  lbaFormat === fmt
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        )}
        <button
          onClick={() => setActiveTab('rotations')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold cursor-pointer transition-colors"
        >
          <ListOrdered className="w-3.5 h-3.5" />
          Rotazioni
        </button>
      </div>
    </div>
  );
};
