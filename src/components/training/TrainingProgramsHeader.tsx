import { GraduationCap, UserCheck } from 'lucide-react';
import React from 'react';
import { Player, Team } from '../../types';

interface TrainingProgramsHeaderProps {
  activeProgramsCount: number;
  setSquadTab: React.Dispatch<React.SetStateAction<"first" | "youth">>;
  setConfiguringPlayerId: React.Dispatch<React.SetStateAction<string | null>>;
  squadTab: "first" | "youth";
  userTeam: Team;
  activeFirstCount: number;
  youthRoster: Player[];
  activeYouthCount: number;
}

/** Riepilogo e filtri dei programmi. */
export const TrainingProgramsHeader: React.FC<TrainingProgramsHeaderProps> = ({
  activeProgramsCount,
  setSquadTab,
  setConfiguringPlayerId,
  squadTab,
  userTeam,
  activeFirstCount,
  youthRoster,
  activeYouthCount,
}) => {
  return (
    <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <UserCheck className="w-4 h-4 text-sky-400" />
          Programmi di Allenamento Individuale ({activeProgramsCount} attivi)
        </div>
        <span className="text-[11px] text-slate-400">
          Imposta ciclo (1 sett / 2 sett / 1 mese) × intensità o insegna un 2° ruolo — sui giovani U21 un ciclo mensile può dare anche +1 POT!
        </span>
      </div>

      <div className="fm-tabs">
        <button
          type="button"
          onClick={() => {
            setSquadTab('first');
            setConfiguringPlayerId(null);
          }}
          className={`fm-tab ${squadTab === 'first' ? 'fm-tab-active' : ''}`}
        >
          Prima Squadra ({userTeam.roster.length} • {activeFirstCount} att.)
        </button>
        <button
          type="button"
          onClick={() => {
            setSquadTab('youth');
            setConfiguringPlayerId(null);
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            squadTab === 'youth'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          Giovanili U19 ({youthRoster.length} • {activeYouthCount} att.)
        </button>
      </div>
    </div>
  );
};
