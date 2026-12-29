import React from 'react';
import { BarChart3 } from 'lucide-react';
import { formatItalianDate } from '../../engine/calendarUtils';
import { EuroKnockoutMatch, GameSummaryBox } from '../../types';

interface OpenBoxPayload {
  id: string;
  round: number;
  homeTeamId: string;
  awayTeamId: string;
  homeScore?: number;
  awayScore?: number;
  date?: string;
  summary?: GameSummaryBox;
}

interface EuroKnockoutBracketPanelProps {
  knockout: EuroKnockoutMatch[];
  isEL: boolean;
  onOpenBoxScore: (payload: OpenBoxPayload) => void;
}

const KNOCKOUT_STAGES: EuroKnockoutMatch['stage'][] = [
  'Play-In',
  'Ottavi',
  'Quarti',
  'Semifinali',
  'Finale',
];

export const EuroKnockoutBracketPanel: React.FC<
  EuroKnockoutBracketPanelProps
> = ({ knockout, isEL, onOpenBoxScore }) => {
  if (knockout.length === 0) {
    return (
      <div className="fm-card rounded-2xl p-6 text-center text-xs text-slate-400">
        La fase a eliminazione diretta (
        {isEL
          ? 'Play-In, Quarti Bo5 & Final Four'
          : 'Ottavi, Quarti, Semifinali Bo3 & Finale Bo3'}
        ) inizierà al termine della Regular Season europea.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {KNOCKOUT_STAGES.map((stage) => {
        const items = knockout.filter((k) => k.stage === stage);
        if (items.length === 0) return null;
        return (
          <div key={stage} className="fm-card rounded-2xl p-4 space-y-3">
            <div
              className={`text-xs font-extrabold uppercase tracking-wider ${
                isEL ? 'text-orange-400' : 'text-emerald-400'
              }`}
            >
              {stage}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {items.map((m) => {
                const hasBox = Boolean(m.summary);
                const [hs, as] = (m.lastScore ?? '').split('-').map(Number);
                return (
                  <div
                    key={m.id}
                    onClick={() =>
                      hasBox &&
                      onOpenBoxScore({
                        id: m.id,
                        round: 40,
                        homeTeamId: m.homeTeamId,
                        awayTeamId: m.awayTeamId,
                        homeScore: Number.isFinite(hs) ? hs : m.homeWins,
                        awayScore: Number.isFinite(as) ? as : m.awayWins,
                        date: m.date,
                        summary: m.summary,
                      })
                    }
                    className={`fm-subcard rounded-xl p-3 space-y-1.5 text-xs ${
                      hasBox
                        ? 'hover:border-orange-500/40 cursor-pointer transition-colors'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                      <span>
                        {m.label}
                        {m.date ? ` • ${formatItalianDate(m.date)}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {m.bestOf === 1 ? 'Gara secca' : `Bo${m.bestOf}`}
                        {hasBox && <BarChart3 className="w-3 h-3 text-sky-400" />}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-bold ${
                          m.winnerId === m.homeTeamId
                            ? 'text-amber-300'
                            : 'text-slate-200'
                        }`}
                      >
                        {m.homeTeamName}
                      </span>
                      <span className="font-mono font-black text-white">
                        {m.bestOf === 1 && m.lastScore
                          ? m.lastScore.split('-')[0]
                          : m.homeWins}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-bold ${
                          m.winnerId === m.awayTeamId
                            ? 'text-amber-300'
                            : 'text-slate-200'
                        }`}
                      >
                        {m.awayTeamName}
                      </span>
                      <span className="font-mono font-black text-white">
                        {m.bestOf === 1 && m.lastScore
                          ? m.lastScore.split('-')[1]
                          : m.awayWins}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
