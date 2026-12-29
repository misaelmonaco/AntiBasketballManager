import { MessageSquare, Sliders, XCircle } from 'lucide-react';
import React from 'react';
import { getEffectivePotential } from '../../engine/playerProgressionEngine';
import { ActiveChatModalState, IndividualTrainingProgram, Player } from '../../types';

interface TrainingPlayerRowProps {
  openPlayerProfile: (playerId: string) => void;
  p: Player;
  canAddRole: boolean;
  prog: IndividualTrainingProgram | null | undefined;
  pct: number;
  squadTab: "first" | "youth";
  openChatModal: (target: ActiveChatModalState) => void;
  cancelPlayerTrainingProgram: (playerId: string) => void;
  handleOpenConfig: (player: Player) => void;
  isConfigOpen: boolean;
}

/** Riga di un giocatore con il suo programma. */
export const TrainingPlayerRow: React.FC<TrainingPlayerRowProps> = ({
  openPlayerProfile,
  p,
  canAddRole,
  prog,
  pct,
  squadTab,
  openChatModal,
  cancelPlayerTrainingProgram,
  handleOpenConfig,
  isConfigOpen,
}) => {
  return (
    <tr className="hover:bg-slate-800/40">
      <td className="py-2.5 px-4 font-bold text-slate-100">
        <button
          type="button"
          onClick={() => openPlayerProfile(p.id)}
          className="hover:text-orange-400 hover:underline text-left cursor-pointer"
        >
          {p.firstName} {p.lastName}
        </button>
      </td>
      <td className="py-2.5 px-2">
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-bold text-slate-200">
            {p.primaryPosition}
            {p.secondaryPosition ? ` / ${p.secondaryPosition}` : ''}
          </span>
          <span
            className={`text-[10px] font-semibold ${
              canAddRole ? 'text-sky-400' : 'text-slate-500'
            }`}
          >
            {canAddRole ? '1/2' : '2/2'}
          </span>
        </div>
      </td>
      <td className="py-2.5 px-2 text-center text-slate-300 tabular-nums">{p.age}</td>
      <td className="py-2.5 px-2 text-center tabular-nums">
        <div className="inline-flex items-center gap-1.5">
          <span className="font-black text-orange-400">{p.overall}</span>
          {getEffectivePotential(p) > p.overall && (
            <span className="font-mono text-[10px] font-bold text-sky-300">
              /{getEffectivePotential(p)}
            </span>
          )}
        </div>
      </td>
      <td className="py-2.5 px-2 text-center text-emerald-400 font-semibold tabular-nums">
        {p.condition}%
      </td>
      <td className="py-2.5 px-3 min-w-[220px]">
        {prog ? (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-sky-300 truncate">
                {prog.focus === 'Nuovo Ruolo' && prog.targetPosition
                  ? `Nuovo Ruolo → ${prog.targetPosition}`
                  : prog.focus}
              </span>
              <span className="text-[10px] font-bold text-amber-300 shrink-0">
                {prog.intensity} • {prog.daysCompleted}/{prog.totalDays} gg
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ) : (
          <span className="text-[11px] text-slate-500">Nessun programma attivo</span>
        )}
      </td>
      <td className="py-2.5 px-4 text-right">
        <div className="inline-flex items-center gap-1.5">
          {squadTab === 'first' && (
            <button
              type="button"
              onClick={() => openChatModal({ channel: 'player', playerId: p.id })}
              title="Parla con il giocatore"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-orange-300 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </button>
          )}
          {prog && (
            <button
              type="button"
              onClick={() => cancelPlayerTrainingProgram(p.id)}
              title="Interrompi programma"
              className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-900/50 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => handleOpenConfig(p)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
              isConfigOpen
                ? 'bg-orange-500 text-slate-950 border-orange-400'
                : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-slate-700'
            }`}
          >
            <Sliders className="w-3 h-3" />
            {prog ? 'Modifica' : 'Assegna'}
          </button>
        </div>
      </td>
    </tr>
  );
};
