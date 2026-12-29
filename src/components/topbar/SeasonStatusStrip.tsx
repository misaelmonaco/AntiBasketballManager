import { Calendar, Eye, Palmtree, Wallet } from 'lucide-react';
import React from 'react';
import { formatItalianDate } from '../../engine/calendarUtils';
import { formatEuro } from '../../engine/ratings';
import { DashboardTab } from '../../store/storeTypes';
import { CareerSave, Team } from '../../types';

interface SeasonStatusStripProps {
  setActiveTab: (tab: DashboardTab) => void;
  currentDate: string;
  career: CareerSave;
  daysToNextMatch: number;
  userTeam: Team | undefined;
  freeCap: number;
  vacationOn: boolean;
}

/** Data, prossima partita e spazio salariale. */
export const SeasonStatusStrip: React.FC<SeasonStatusStripProps> = ({
  setActiveTab,
  currentDate,
  career,
  daysToNextMatch,
  userTeam,
  freeCap,
  vacationOn,
}) => {
  return (
    <div className="relative z-10 flex items-center gap-2.5 min-w-0">
      <button
        type="button"
        onClick={() => setActiveTab('calendar')}
        title="Apri Calendario"
        className="flex items-center gap-2 px-3 h-8 rounded-lg bg-[#151922] hover:bg-[#1d222e] border border-[rgba(238,240,245,0.08)] text-xs font-medium text-[#eef0f5] transition-colors cursor-pointer"
      >
        <Calendar strokeWidth={1.5} className="w-3.5 h-3.5 text-[#a3a9b8] shrink-0" />
        <span className="font-mono text-xs tabular-nums">
          {formatItalianDate(currentDate)}
        </span>
        <span className="text-[#7a8296]">|</span>
        <span className="text-xs text-[#a3a9b8] tabular-nums">
          {career.seasonYear}/{String(career.seasonYear + 1).slice(-2)}
        </span>
      </button>

      <div className="hidden md:flex items-center gap-2 text-xs text-[#a3a9b8] truncate">
        {career.phase === 'finished' ? (
          <span className="px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300 font-medium text-xs">
            Stagione conclusa
          </span>
        ) : career.phase === 'offseason' ? (
          <span className="px-2.5 py-1 rounded-md bg-[#151922] border border-[rgba(238,240,245,0.08)] text-[#a3a9b8] font-medium text-xs">
            Offseason • Mercato estivo
          </span>
        ) : daysToNextMatch === 0 ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-300 font-medium text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
            Matchday • {career.phase === 'regular' ? `Giornata ${career.currentRound}` : 'Playoff'}
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-md bg-[#151922] border border-[rgba(238,240,245,0.08)] text-xs text-[#a3a9b8]">
            Prossima gara tra{' '}
            <span className="font-mono font-medium text-[#eef0f5] tabular-nums">{daysToNextMatch}</span>{' '}
            {daysToNextMatch === 1 ? 'giorno' : 'giorni'}
          </span>
        )}
      </div>

      {userTeam && (
        <button
          type="button"
          onClick={() => setActiveTab('finances')}
          title="Spazio Salariale residuo"
          className="hidden xl:inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#151922] hover:bg-[#1d222e] border border-[rgba(238,240,245,0.08)] text-xs transition-colors cursor-pointer"
        >
          <Wallet strokeWidth={1.5} className="w-3.5 h-3.5 text-[#7a8296]" />
          <span className="text-[#7a8296]">Cap:</span>
          <span
            className={`font-mono font-medium tabular-nums ${
              freeCap >= 0 ? 'text-[#4cc38a]' : 'text-[#e5484d]'
            }`}
          >
            {formatEuro(freeCap)}
          </span>
        </button>
      )}

      {career.observerMode ? (
        <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-500/15 border border-purple-500/35 text-purple-300 text-xs font-medium">
          <Eye strokeWidth={1.5} className="w-3.5 h-3.5" />
          Osservatore
        </span>
      ) : (
        vacationOn && (
          <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#151922] border border-[rgba(238,240,245,0.08)] text-[#4cc38a] text-xs font-medium">
            <Palmtree strokeWidth={1.5} className="w-3.5 h-3.5" />
            Vacanza
          </span>
        )
      )}
    </div>
  );
};
