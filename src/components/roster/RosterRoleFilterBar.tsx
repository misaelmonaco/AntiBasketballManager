import React from 'react';
import { Layers } from 'lucide-react';
import { Player, Position } from '../../types';

export const ROSTER_POSITIONS: readonly Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
export const ROSTER_POS_LABELS: Record<Position, string> = {
  PG: 'Playmaker (PG)',
  SG: 'Guardia (SG)',
  SF: 'Ala Piccola (SF)',
  PF: 'Ala Grande (PF)',
  C: 'Centro (C)',
};

interface RosterRoleFilterBarProps {
  players: Player[];
  roleFilter: 'ALL' | Position;
  groupByRole: boolean;
  onChangeRoleFilter: (role: 'ALL' | Position) => void;
  onToggleGroupByRole: () => void;
  /** Filtri aggiuntivi mostrati prima dei ruoli */
  children?: React.ReactNode;
}

export const RosterRoleFilterBar: React.FC<RosterRoleFilterBarProps> = ({
  players,
  roleFilter,
  groupByRole,
  onChangeRoleFilter,
  onToggleGroupByRole,
  children,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-[#151922] border border-[rgba(238,240,245,0.08)] rounded-xl px-3 py-2">
      {children}
      <div className="flex flex-wrap items-center gap-1.5 mr-auto">
        <span className="text-xs font-medium text-[#7a8296] mr-0.5">Ruolo</span>
        <button
          onClick={() => onChangeRoleFilter('ALL')}
          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            roleFilter === 'ALL'
              ? 'bg-orange-500 text-[#0a0c10] font-semibold'
              : 'bg-[#1d222e] text-[#a3a9b8] hover:text-[#eef0f5]'
          }`}
        >
          Tutti
        </button>
        {ROSTER_POSITIONS.map((pos) => {
          const count = players.filter((p) => p.primaryPosition === pos).length;
          return (
            <button
              key={pos}
              onClick={() => onChangeRoleFilter(pos)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                roleFilter === pos
                  ? 'bg-orange-500 text-[#0a0c10] font-semibold'
                  : 'bg-[#1d222e] text-[#a3a9b8] hover:text-[#eef0f5]'
              }`}
            >
              {pos} ({count})
            </button>
          );
        })}
      </div>

      <button
        onClick={onToggleGroupByRole}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
          groupByRole && roleFilter === 'ALL'
            ? 'bg-[#1d222e] border-orange-500/40 text-orange-300'
            : 'bg-[#0f1218] border-[rgba(238,240,245,0.08)] text-[#a3a9b8] hover:text-[#eef0f5]'
        }`}
      >
        <Layers strokeWidth={1.5} className="w-3.5 h-3.5" />
        Dividi per ruolo
      </button>
    </div>
  );
};
