import { GripVertical } from 'lucide-react';
import React from 'react';
import { getStaminaTextClass } from './TimeoutLineupHeader';
import { ROLE_COLORS } from '../tactics/customPlayCanvasDraw';
import { PlayerBoxScore } from '../../types';

export function getStaminaBarClass(staminaPct: number): string {
  if (staminaPct >= 65) return 'bg-emerald-500';
  if (staminaPct >= 40) return 'bg-amber-400';
  return 'bg-red-500';
}

interface TimeoutBenchPanelProps {
  userBenchPlayers: PlayerBoxScore[];
  userFouledOutPlayers: PlayerBoxScore[];
  subInId: string;
  selectedOutPlayer: PlayerBoxScore | null;
  goToPlayerId: string | null;
  secondaryOptionPlayerId: string | null;
  setDragBenchId: React.Dispatch<React.SetStateAction<string | null>>;
  onSelectSubOut: (playerId: string) => void;
  setSubInId: React.Dispatch<React.SetStateAction<string>>;
  setDragOverCourtId: React.Dispatch<React.SetStateAction<string | null>>;
  subOutId: string;
  executeSwap: (outPlayerId: string, inPlayerId: string) => void;
}

/** Panchina con i cambi possibili. */
export const TimeoutBenchPanel: React.FC<TimeoutBenchPanelProps> = ({
  userBenchPlayers,
  userFouledOutPlayers,
  subInId,
  selectedOutPlayer,
  goToPlayerId,
  secondaryOptionPlayerId,
  setDragBenchId,
  onSelectSubOut,
  setSubInId,
  setDragOverCourtId,
  subOutId,
  executeSwap,
}) => {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
          Panchina disponibile ({userBenchPlayers.length})
        </span>
        {userFouledOutPlayers.length > 0 && (
          <span className="text-[11px] font-bold text-red-400">
            {userFouledOutPlayers.length} fuori per falli
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
        {userBenchPlayers.map((p) => {
          const stamPct = Math.round(p.stamina);
          const isSelectedIn = subInId === p.playerId;
          const sameRoleAsOut =
            selectedOutPlayer !== null && selectedOutPlayer.position === p.position;
          const isPrimaryOpt = goToPlayerId === p.playerId;
          const isSecondaryOpt = secondaryOptionPlayerId === p.playerId;

          return (
            <button
              key={p.playerId}
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', p.playerId);
                e.dataTransfer.effectAllowed = 'move';
                setDragBenchId(p.playerId);
                onSelectSubOut('');
                setSubInId('');
              }}
              onDragEnd={() => {
                setDragBenchId(null);
                setDragOverCourtId(null);
              }}
              onClick={() => {
                if (subOutId) {
                  executeSwap(subOutId, p.playerId);
                  return;
                }
                setSubInId(isSelectedIn ? '' : p.playerId);
              }}
              className={`group w-full text-left px-2.5 py-2 rounded-xl border text-[11px] transition cursor-pointer ${
                isSelectedIn
                  ? 'bg-emerald-500/20 border-emerald-400 text-white ring-1 ring-emerald-400/50'
                  : subOutId
                  ? sameRoleAsOut
                    ? 'bg-slate-900/95 border-amber-500/45 hover:border-emerald-400 hover:bg-emerald-500/15 text-slate-100'
                    : 'bg-slate-900/80 border-slate-800 hover:border-emerald-400 hover:bg-emerald-500/15 text-slate-200'
                  : 'bg-slate-950/75 border-slate-800/90 hover:border-slate-600 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <GripVertical className="w-3 h-3 text-slate-600 group-hover:text-slate-400 shrink-0" />
                  <span
                    className="px-1 py-[1px] rounded text-[11px] font-black text-slate-950 shrink-0"
                    style={{ backgroundColor: ROLE_COLORS[p.position] }}
                  >
                    {p.position}
                  </span>
                  <span className="font-bold truncate text-slate-100">{p.name}</span>
                </div>
                <span className="text-[11px] font-bold text-slate-400 tabular-nums shrink-0">
                  {p.points}p
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 mt-1">
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  <div className="h-1 flex-1 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${getStaminaBarClass(stamPct)}`}
                      style={{ width: `${stamPct}%` }}
                    />
                  </div>
                  <span className={`text-[11px] font-bold tabular-nums ${getStaminaTextClass(stamPct)}`}>
                    {stamPct}%
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isPrimaryOpt && (
                    <span className="px-1 rounded bg-emerald-500/20 text-[11px] font-black text-emerald-300">
                      ★1
                    </span>
                  )}
                  {isSecondaryOpt && (
                    <span className="px-1 rounded bg-sky-500/20 text-[11px] font-black text-sky-300">
                      #2
                    </span>
                  )}
                  {sameRoleAsOut && (
                    <span className="px-1 py-[1px] rounded bg-amber-500/20 border border-amber-500/35 text-[11px] font-bold text-amber-300">
                      Stesso ruolo
                    </span>
                  )}
                  <span
                    className={`text-[11px] tabular-nums ${
                      p.fouls >= 4 ? 'text-red-400 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {p.fouls}/5F
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        {userFouledOutPlayers.map((p) => (
          <div
            key={p.playerId}
            className="w-full px-2.5 py-2 rounded-xl border border-red-900/40 bg-red-950/15 opacity-55 text-[11px] text-slate-400 cursor-not-allowed"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1 rounded text-[11px] font-black bg-slate-700 text-slate-300 shrink-0">
                  {p.position}
                </span>
                <span className="font-semibold truncate line-through">{p.name}</span>
              </div>
              <span className="px-1.5 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-[11px] font-black text-red-300 shrink-0">
                5F OUT
              </span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {p.points}p • Espulso per falli
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
