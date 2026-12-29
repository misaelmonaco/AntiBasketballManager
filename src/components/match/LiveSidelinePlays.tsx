import { BookOpen } from 'lucide-react';
import React from 'react';
import { MatchTeamState } from '../../types';

interface LiveSidelinePlaysProps {
  userTeamState: MatchTeamState;
  callLiveSidelinePlay: (playId: string | null) => void;
}

/** Schemi richiamabili dalla panchina. */
export const LiveSidelinePlays: React.FC<LiveSidelinePlaysProps> = ({ userTeamState, callLiveSidelinePlay }) => {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-amber-400 mr-1">
        <BookOpen className="w-3.5 h-3.5" />
        Chiama Schema Live:
      </span>
      {(userTeamState.tactics.customPlays ?? []).map((cp) => {
        const isQueued = userTeamState.nextAtoPlayId === cp.id;
        const liveStat = userTeamState.customPlayUsage?.[cp.id];
        return (
          <button
            key={cp.id}
            type="button"
            onClick={() => callLiveSidelinePlay(isQueued ? null : cp.id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
              isQueued
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                : 'bg-slate-900/90 hover:bg-slate-800 border-white/10 text-slate-200 hover:border-amber-400/50'
            }`}
          >
            <span>★ {cp.name}</span>
            <span
              className={`font-mono text-[9.5px] px-1 rounded ${
                isQueued ? 'bg-black/20 text-slate-950' : 'bg-white/5 text-slate-400'
              }`}
            >
              {cp.shooterRole}
              {liveStat ? ` • ${liveStat.points}pt/${liveStat.possessions}` : ''}
            </span>
          </button>
        );
      })}
    </div>
  );
};
