import { Activity, PlusCircle } from 'lucide-react';
import React from 'react';
import {
  IndividualTrainingDuration,
  IndividualTrainingFocus,
  IndividualTrainingProgram,
  Player,
  Position,
  TrainingIntensity,
} from '../../types';
import {
  TECHNICAL_FOCUS_OPTIONS,
  TRAINING_DURATION_META,
  TRAINING_INTENSITY_META,
} from '../../engine/trainingProgramEngine';
import { estimateProgramOutcome } from '../../engine/trainingProgramEngine';
import { GameStore } from '../../store/storeTypes';

export const DURATION_LIST: IndividualTrainingDuration[] = ['1_week', '2_weeks', '1_month'];

export const INTENSITY_LIST: TrainingIntensity[] = ['Leggera', 'Moderata', 'Intensa'];

interface TrainingProgramFormProps {
  draftFocus: Exclude<IndividualTrainingFocus, 'Nessuno'>;
  setDraftFocus: React.Dispatch<
    React.SetStateAction<Exclude<IndividualTrainingFocus, 'Nessuno'>>
  >;
  setDraftDuration: React.Dispatch<React.SetStateAction<IndividualTrainingDuration>>;
  availRoles: Position[];
  draftTargetPos: Position;
  setDraftTargetPos: React.Dispatch<React.SetStateAction<Position>>;
  canAddRole: boolean;
  p: Player;
  draftDuration: IndividualTrainingDuration;
  draftIntensity: TrainingIntensity;
  setDraftIntensity: React.Dispatch<React.SetStateAction<TrainingIntensity>>;
  previewOutcome: ReturnType<typeof estimateProgramOutcome>;
  validationCheck: { ok: boolean; message: string; program?: IndividualTrainingProgram; } | null;
  setConfiguringPlayerId: React.Dispatch<React.SetStateAction<string | null>>;
  startPlayerTrainingProgram: GameStore['startPlayerTrainingProgram'];
}

/** Scelta di focus, durata e intensità. */
export const TrainingProgramForm: React.FC<TrainingProgramFormProps> = ({
  draftFocus,
  setDraftFocus,
  setDraftDuration,
  availRoles,
  draftTargetPos,
  setDraftTargetPos,
  canAddRole,
  p,
  draftDuration,
  draftIntensity,
  setDraftIntensity,
  previewOutcome,
  validationCheck,
  setConfiguringPlayerId,
  startPlayerTrainingProgram,
}) => {
  return (
    <tr className="bg-slate-950/80">
      <td colSpan={7} className="p-4 border-t border-slate-800">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Focus + Nuovo Ruolo */}
          <div className="lg:col-span-4 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              1. Obiettivo Allenamento
            </div>
            <select
              value={draftFocus}
              onChange={(e) => {
                const next = e.target.value as Exclude<
                  IndividualTrainingFocus,
                  'Nessuno'
                >;
                setDraftFocus(next);
                if (next === 'Nuovo Ruolo') {
                  setDraftDuration('1_month');
                  if (availRoles.length > 0 && !availRoles.includes(draftTargetPos)) {
                    setDraftTargetPos(availRoles[0]);
                  }
                }
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-orange-500 cursor-pointer"
            >
              {TECHNICAL_FOCUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
              <option value="Nuovo Ruolo" disabled={!canAddRole}>
                {canAddRole
                  ? 'Apprendi Nuovo Ruolo (2° Ruolo)'
                  : `Nuovo Ruolo (Già 2 ruoli: ${p.primaryPosition}/${p.secondaryPosition})`}
              </option>
            </select>

            {draftFocus === 'Nuovo Ruolo' && canAddRole && (
              <div className="pt-1">
                <label className="block text-[11px] font-bold text-sky-300 mb-1">
                  Seleziona 2° ruolo da aggiungere a {p.primaryPosition}:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {availRoles.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setDraftTargetPos(pos)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                        draftTargetPos === pos
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Durata */}
          <div className="lg:col-span-4 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              2. Durata Ciclo
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DURATION_LIST.map((dur) => {
                const meta = TRAINING_DURATION_META[dur];
                const active = draftDuration === dur;
                return (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setDraftDuration(dur)}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-orange-500/15 border-orange-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold">{meta.shortLabel}</div>
                    <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                      {dur === '1_week'
                        ? '1 Sett.'
                        : dur === '2_weeks'
                        ? '2 Sett.'
                        : '1 Mese'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 pt-1">
              3. Intensità Esecuzione
            </div>
            <div className="grid grid-cols-3 gap-2">
              {INTENSITY_LIST.map((intVal) => {
                const meta = TRAINING_INTENSITY_META[intVal];
                const active = draftIntensity === intVal;
                return (
                  <button
                    key={intVal}
                    type="button"
                    onClick={() => setDraftIntensity(intVal)}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-500/15 border-amber-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold">{meta.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {meta.efficacyMultiplier}x resa
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Riepilogo e Avvio */}
          <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-sky-300">
              <Activity className="w-3.5 h-3.5" />
              Previsione Programma
            </div>
            <div className="text-xs text-slate-200 font-semibold">
              {previewOutcome.summaryText}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                Efficacia: <b className="text-white">{previewOutcome.efficacyMultiplier}x</b>
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                Impatto forma: <b className="text-amber-300">{previewOutcome.weeklyConditionLabel}</b>
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                Rischio: <b className="text-slate-200">{previewOutcome.riskLabel}</b>
              </span>
            </div>

            {validationCheck && !validationCheck.ok && (
              <div className="text-[11px] text-red-300 font-semibold">
                {validationCheck.message}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfiguringPlayerId(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Chiudi
              </button>
              <button
                type="button"
                disabled={Boolean(validationCheck && !validationCheck.ok)}
                onClick={() => {
                  const res = startPlayerTrainingProgram({
                    playerId: p.id,
                    focus: draftFocus,
                    intensity: draftIntensity,
                    duration: draftDuration,
                    targetPosition:
                      draftFocus === 'Nuovo Ruolo' ? draftTargetPos : undefined,
                  });
                  if (res.ok) {
                    setConfiguringPlayerId(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-black cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Avvia Programma
              </button>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
};
