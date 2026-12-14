import React from 'react';
import { Flame } from 'lucide-react';
import { MatchTeamState } from '../../types';
import { ClubBadge } from '../ClubBadge';

interface MatchScoreboardHeaderProps {
  home: MatchTeamState;
  away: MatchTeamState;
  finished: boolean;
  quarterLabel: string;
  clockFormatted: string;
  homeCoachLabel?: string;
  awayCoachLabel?: string;
}

export const MatchScoreboardHeader: React.FC<MatchScoreboardHeaderProps> = ({
  home,
  away,
  finished,
  quarterLabel,
  clockFormatted,
  homeCoachLabel,
  awayCoachLabel,
}) => {
  return (
    <div className="relative bg-[#060913] border-b border-white/10 px-4 sm:px-6 py-3 shrink-0 overflow-hidden shadow-xl">
      {/* Broadcast Club Color Wings */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-[38%] opacity-25"
        style={{
          clipPath: 'polygon(0 0, 100% 0, 82% 100%, 0% 100%)',
          background: `linear-gradient(90deg, ${home.primaryColor} 0%, transparent 95%)`,
        }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-[38%] opacity-25"
        style={{
          clipPath: 'polygon(18% 0, 100% 0, 100% 100%, 0% 100%)',
          background: `linear-gradient(270deg, ${away.primaryColor} 0%, transparent 95%)`,
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4">
        {/* Home Team Wing */}
        <div className="flex items-center gap-3.5 min-w-0">
          <ClubBadge
            shortName={home.shortName}
            primaryColor={home.primaryColor}
            secondaryColor={home.secondaryColor}
            size="lg"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-broadcast text-xl sm:text-2xl font-black uppercase tracking-wide text-white truncate leading-none">
                {home.name}
              </span>
              {home.teamFoulsThisQuarter >= 4 && (
                <span className="px-1.5 py-0.5 rounded bg-red-500/25 border border-red-500/50 text-red-200 text-[9.5px] font-mono font-extrabold uppercase tracking-wider">
                  BONUS
                </span>
              )}
              {home.momentum >= 5 && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-500/40 text-orange-300 text-[9.5px] font-extrabold uppercase">
                  <Flame className="w-2.5 h-2.5" />
                  Inerzia
                </span>
              )}
            </div>

            {/* Fouls & Timeouts LEDs */}
            <div className="flex items-center gap-3 mt-1.5 text-[10.5px] text-slate-400">
              <div className="flex items-center gap-1" title="Falli di squadra nel quarto">
                <span className="uppercase font-bold text-[9.5px] text-slate-500 mr-0.5">
                  Falli
                </span>
                {[1, 2, 3, 4, 5].map((f) => (
                  <span
                    key={f}
                    className={`w-2 h-2 rounded-sm ${
                      home.teamFoulsThisQuarter >= f
                        ? f >= 4
                          ? 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.7)]'
                          : 'bg-amber-400'
                        : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1" title="Timeout rimanenti">
                <span className="uppercase font-bold text-[9.5px] text-slate-500 mr-0.5">TO</span>
                {[1, 2, 3, 4, 5].map((to) => (
                  <span
                    key={to}
                    className={`w-2.5 h-1.5 rounded-full ${
                      home.timeoutsRemaining >= to ? 'bg-sky-400' : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              {homeCoachLabel && (
                <>
                  <span className="text-slate-700 hidden sm:inline">|</span>
                  <span className="hidden sm:inline text-[10px] font-semibold text-slate-300 truncate max-w-[165px]">
                    {homeCoachLabel}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Center Broadcast TV Scorebug */}
        <div className="mx-auto flex items-center gap-4 sm:gap-6 bg-[#090e1c]/95 px-5 sm:px-7 py-2 rounded-2xl border border-white/15 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)]">
          <span
            className={`font-broadcast text-4xl sm:text-5xl font-black leading-none tabular-nums ${
              home.score >= away.score ? 'text-white' : 'text-slate-300'
            }`}
          >
            {home.score}
          </span>

          <div className="text-center px-4 border-x border-white/10 min-w-[110px]">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-orange-400">
              {!finished && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
              <span>{finished ? 'FINALE' : quarterLabel}</span>
            </div>
            <div className="font-mono text-xl sm:text-2xl font-extrabold text-amber-300 leading-tight mt-0.5 tracking-tight">
              {clockFormatted}
            </div>
            {home.quarterScores.length > 0 && (
              <div className="font-mono text-[9.5px] text-slate-500 mt-0.5">
                {home.quarterScores.map((hs, idx) => `${hs}-${away.quarterScores[idx] ?? 0}`).join(' / ')}
              </div>
            )}
          </div>

          <span
            className={`font-broadcast text-4xl sm:text-5xl font-black leading-none tabular-nums ${
              away.score >= home.score ? 'text-white' : 'text-slate-300'
            }`}
          >
            {away.score}
          </span>
        </div>

        {/* Away Team Wing */}
        <div className="flex items-center justify-end gap-3.5 min-w-0 text-right">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {away.momentum >= 5 && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-500/40 text-orange-300 text-[9.5px] font-extrabold uppercase">
                  <Flame className="w-2.5 h-2.5" />
                  Inerzia
                </span>
              )}
              {away.teamFoulsThisQuarter >= 4 && (
                <span className="px-1.5 py-0.5 rounded bg-red-500/25 border border-red-500/50 text-red-200 text-[9.5px] font-mono font-extrabold uppercase tracking-wider">
                  BONUS
                </span>
              )}
              <span className="font-broadcast text-xl sm:text-2xl font-black uppercase tracking-wide text-white truncate leading-none">
                {away.name}
              </span>
            </div>

            {/* Away Fouls & Timeouts LEDs */}
            <div className="flex items-center justify-end gap-3 mt-1.5 text-[10.5px] text-slate-400">
              {awayCoachLabel && (
                <>
                  <span className="hidden sm:inline text-[10px] font-semibold text-slate-300 truncate max-w-[165px]">
                    {awayCoachLabel}
                  </span>
                  <span className="text-slate-700 hidden sm:inline">|</span>
                </>
              )}
              <div className="flex items-center gap-1" title="Timeout rimanenti">
                {[1, 2, 3, 4, 5].map((to) => (
                  <span
                    key={to}
                    className={`w-2.5 h-1.5 rounded-full ${
                      away.timeoutsRemaining >= to ? 'bg-sky-400' : 'bg-slate-800'
                    }`}
                  />
                ))}
                <span className="uppercase font-bold text-[9.5px] text-slate-500 ml-0.5">TO</span>
              </div>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1" title="Falli di squadra nel quarto">
                {[1, 2, 3, 4, 5].map((f) => (
                  <span
                    key={f}
                    className={`w-2 h-2 rounded-sm ${
                      away.teamFoulsThisQuarter >= f
                        ? f >= 4
                          ? 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.7)]'
                          : 'bg-amber-400'
                        : 'bg-slate-800'
                    }`}
                  />
                ))}
                <span className="uppercase font-bold text-[9.5px] text-slate-500 ml-0.5">
                  Falli
                </span>
              </div>
            </div>
          </div>
          <ClubBadge
            shortName={away.shortName}
            primaryColor={away.primaryColor}
            secondaryColor={away.secondaryColor}
            size="lg"
          />
        </div>
      </div>
    </div>
  );
};
