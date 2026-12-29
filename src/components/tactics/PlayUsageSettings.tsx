import React from 'react';
import { CustomPlay, CustomPlayFrequency, CustomPlaySituation } from '../../types';

interface PlayUsageSettingsProps {
  activePlay: CustomPlay;
  updatePlay: (updated: CustomPlay, mergeKey?: string) => void;
}

/** Quando e quanto spesso usare lo schema. */
export const PlayUsageSettings: React.FC<PlayUsageSettingsProps> = ({ activePlay, updatePlay }) => {
  return (
    <div className="fm-subcard rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Situazione:
          </span>
          <select
            value={activePlay.situation ?? 'any'}
            onChange={(e) =>
              updatePlay({
                ...activePlay,
                situation: e.target.value as CustomPlaySituation,
              })
            }
            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold text-sky-300 focus:outline-none focus:border-sky-400 cursor-pointer"
          >
            <option value="any">Qualsiasi possesso</option>
            <option value="vs_man">Contro Difesa a Uomo</option>
            <option value="vs_zone">Contro Difesa a Zona</option>
            <option value="clutch">Clutch (Ultimi 3&apos; punto a punto)</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Frequenza:
          </span>
          <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-white/10">
            {(
              [
                ['low', 'Bassa'],
                ['normal', 'Normale'],
                ['high', 'Alta'],
              ] as [CustomPlayFrequency, string][]
            ).map(([fVal, fLab]) => (
              <button
                key={fVal}
                type="button"
                onClick={() => updatePlay({ ...activePlay, frequency: fVal })}
                className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                  (activePlay.frequency ?? 'normal') === fVal
                    ? 'bg-orange-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {fLab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {(() => {
        const poss = activePlay.stats?.possessions ?? 0;
        const pts = activePlay.stats?.points ?? 0;
        const succ = activePlay.stats?.scoringPossessions ?? 0;
        return (
          <div className="flex items-center gap-3 font-mono text-[11px] text-slate-300">
            <span>
              Eseguito: <b className="text-white">{poss}x</b>
            </span>
            <span>•</span>
            <span>
              % Punti:{' '}
              <b className="text-emerald-400">
                {poss > 0 ? `${Math.round((succ / poss) * 100)}%` : '-'}
              </b>
            </span>
            <span>•</span>
            <span>
              PPP:{' '}
              <b className="text-orange-400">
                {poss > 0 ? (pts / poss).toFixed(2) : '-'}
              </b>
            </span>
          </div>
        );
      })()}
    </div>
  );
};
