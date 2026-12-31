import { CalendarDays, Eye, Palmtree, Wallet } from 'lucide-react';
import React from 'react';
import { formatItalianDate } from '../../engine/calendarUtils';
import { formatShortDate, NextUserMatch } from '../../engine/nextUserMatch';
import { calculateWageBill, formatEuro } from '../../engine/ratings';
import { DashboardTab } from '../../store/storeTypes';
import { CareerSave, Team } from '../../types';

interface SeasonStatusStripProps {
  career: CareerSave;
  currentDate: string;
  nextMatch: NextUserMatch | null;
  userTeam: Team | undefined;
  setActiveTab: (tab: DashboardTab) => void;
}

function describeNextMatch(career: CareerSave, next: NextUserMatch | null) {
  if (career.phase === 'finished') return { title: 'Stagione conclusa', detail: '' };
  if (!next) return { title: 'Mercato estivo', detail: '' };
  const when =
    next.days === 0 ? 'Oggi' : next.days === 1 ? 'Domani' : formatShortDate(next.date);
  const title = next.opponent
    ? `${when} ${next.isHome ? 'vs' : '@'} ${next.opponent.name}`
    : when;
  return { title, detail: next.label };
}

const CELL =
  'flex items-center gap-2.5 h-10 px-3 rounded-lg hover:bg-white/[0.05] text-left transition-colors cursor-pointer min-w-0';

/** Data, prossima partita e spazio salariale: le uniche informazioni sempre visibili. */
export const SeasonStatusStrip: React.FC<SeasonStatusStripProps> = ({
  career,
  currentDate,
  nextMatch,
  userTeam,
  setActiveTab,
}) => {
  const { title, detail } = describeNextMatch(career, nextMatch);
  const freeCap = userTeam ? userTeam.budget - calculateWageBill(userTeam.roster) : 0;

  return (
    <div className="flex items-center gap-1 min-w-0">
      <button
        type="button"
        onClick={() => setActiveTab('calendar')}
        title="Apri il calendario"
        className={`${CELL} shrink-0`}
      >
        <CalendarDays strokeWidth={1.5} className="w-4 h-4 text-[#7a8296]" />
        <span className="text-xs font-semibold text-[#eef0f5] tabular-nums">
          {formatItalianDate(currentDate)}
        </span>
      </button>

      <span className="w-px h-6 bg-white/10 shrink-0" />

      <button
        type="button"
        onClick={() => setActiveTab(career.observerMode ? 'calendar' : 'office')}
        title={[title, detail].filter(Boolean).join(' • ')}
        className={CELL}
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            nextMatch?.days === 0 ? 'bg-orange-400' : 'bg-white/20'
          }`}
        />
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-[#eef0f5] truncate leading-tight">
            {title}
          </span>
          {detail && (
            <span className="block text-[11px] text-[#7a8296] truncate leading-tight">
              {detail}
            </span>
          )}
        </span>
      </button>

      {userTeam && (
        <>
          <span className="hidden lg:block w-px h-6 bg-white/10 shrink-0" />
          <button
            type="button"
            onClick={() => setActiveTab('finances')}
            title="Spazio salariale: apri le Finanze"
            className={`${CELL} hidden lg:flex shrink-0`}
          >
            <Wallet strokeWidth={1.5} className="w-4 h-4 text-[#7a8296]" />
            <span
              className={`text-xs font-semibold tabular-nums ${
                freeCap >= 0 ? 'text-[#4cc38a]' : 'text-[#e5484d]'
              }`}
            >
              {formatEuro(freeCap)}
            </span>
          </button>
        </>
      )}

      {career.observerMode ? (
        <span className="hidden lg:inline-flex items-center gap-1.5 px-2 text-xs text-purple-300 shrink-0">
          <Eye strokeWidth={1.5} className="w-3.5 h-3.5" />
          Osservatore
        </span>
      ) : (
        career.ignoreFastSimAlerts && (
          <span className="hidden lg:inline-flex items-center gap-1.5 px-2 text-xs text-[#4cc38a] shrink-0">
            <Palmtree strokeWidth={1.5} className="w-3.5 h-3.5" />
            Vacanza
          </span>
        )
      )}
    </div>
  );
};
