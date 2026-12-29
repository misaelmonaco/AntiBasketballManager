import { Crown } from 'lucide-react';
import React from 'react';
import { SeasonAwardRecord } from '../../types';

interface SeasonHonours {
  seasonLabel: string;
  records: SeasonAwardRecord[];
  cupsSource: SeasonAwardRecord | undefined;
}

interface AllLeaguesHonoursProps {
  groupedBySeason: SeasonHonours[];
  renderPlayerName: (name: string | undefined, playerId?: string) => React.JSX.Element;
}

/** Albo d'oro di tutti i campionati. */
export const AllLeaguesHonours: React.FC<AllLeaguesHonoursProps> = ({ groupedBySeason, renderPlayerName }) => {
  return (
    <div className="divide-y divide-slate-800/70">
      {groupedBySeason.map(({ seasonLabel, records, cupsSource }) => (
        <div key={seasonLabel} className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-black text-white flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400" />
              Stagione {seasonLabel} — Campioni &amp; Premi Europei
            </div>
            {cupsSource && (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {cupsSource.euroleagueChampionName && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
                    Eurolega: {cupsSource.euroleagueChampionName}
                  </span>
                )}
                {cupsSource.eurocupChampionName && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                    EuroCup: {cupsSource.eurocupChampionName}
                  </span>
                )}
                {cupsSource.bclChampionName && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 font-bold">
                    BCL: {cupsSource.bclChampionName}
                  </span>
                )}
                {cupsSource.coppaItaliaWinnerName && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold">
                    Coppa Italia: {cupsSource.coppaItaliaWinnerName}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800/80">
            <table className="w-full text-xs text-left">
              <thead className="fm-table-head">
                <tr>
                  <th className="py-2.5 px-3">Campionato</th>
                  <th className="py-2.5 px-3">Campione</th>
                  <th className="py-2.5 px-3">MVP</th>
                  <th className="py-2.5 px-3">Capocannoniere</th>
                  <th className="py-2.5 px-3">Miglior Giovane</th>
                  <th className="py-2.5 px-3">Difensore</th>
                  <th className="py-2.5 px-3">Coach</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {records.map((rec, rIdx) => (
                  <tr
                    key={`${seasonLabel}_${rec.leagueId ?? rec.leagueName}_${rIdx}`}
                    className="hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-3 font-bold text-orange-400 whitespace-nowrap">
                      {rec.leagueName}
                    </td>
                    <td className="py-2.5 px-3 font-extrabold text-amber-300 whitespace-nowrap">
                      {rec.championTeamName}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div>{renderPlayerName(rec.mvpName, rec.mvpPlayerId)}</div>
                      {rec.mvpStats && (
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {rec.mvpStats}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div>{renderPlayerName(rec.topScorerName, rec.topScorerPlayerId)}</div>
                      {rec.topScorerStats && (
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {rec.topScorerStats}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div>{renderPlayerName(rec.bestYoungName, rec.bestYoungPlayerId)}</div>
                      {rec.bestYoungStats && (
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {rec.bestYoungStats}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div>
                        {renderPlayerName(rec.bestDefenderName, rec.bestDefenderPlayerId)}
                      </div>
                      {rec.bestDefenderStats && (
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {rec.bestDefenderStats}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200 whitespace-nowrap">
                      {rec.coachOfTheYearName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
};
