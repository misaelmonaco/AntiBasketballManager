import React from 'react';
import { Award, Trophy } from 'lucide-react';
import { CoppaItaliaState, EuroCompetitionState, EuropeanCupId } from '../../types';
import { TrophyShowcaseBanner } from '../TrophyShowcase';

interface CompetitionsPanelProps {
  coppaItalia?: CoppaItaliaState;
  euroLeagues?: Record<EuropeanCupId, EuroCompetitionState>;
  userTeamId: string;
}

export const CompetitionsPanel: React.FC<CompetitionsPanelProps> = ({
  coppaItalia,
  userTeamId,
}) => {
  const compTab = 'coppa' as const;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 fm-card rounded-2xl p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-[#eef0f5]">
          <Trophy strokeWidth={1.5} className="w-4 h-4 text-orange-400" />
          Coppa Italia LBA
        </div>
      </div>

      {compTab === 'coppa' && (
        <div className="space-y-4">
          <TrophyShowcaseBanner
            kind="coppa_italia"
            holderLabel={
              coppaItalia?.winnerName
                ? `Vincitrice: ${coppaItalia.winnerName}`
                : undefined
            }
            description="Final Eight a eliminazione diretta tra le prime 8 classificate al giro di boa della Serie A LBA."
          />
          <div className="fm-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                Final Eight Coppa Italia LBA
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Si disputa tra le prime 8 squadre della Serie A al termine del girone d'andata (16ª giornata).
              </p>
            </div>
            {coppaItalia?.winnerName && (
              <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-extrabold flex items-center gap-1.5">
                <Award className="w-4 h-4" />
                Vincitrice: {coppaItalia.winnerName}
              </div>
            )}
          </div>

          {!coppaItalia?.started ? (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
              La Final Eight inizierà automaticamente alla 16ª giornata di Regular Season.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['Quarti', 'Semifinali', 'Finale'] as const).map((stage) => {
                const stageMatches = coppaItalia.matches.filter((m) => m.stage === stage);
                return (
                  <div key={stage} className="space-y-2.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400">
                      {stage}
                    </div>
                    {stageMatches.map((m) => {
                      const isUser =
                        m.homeTeamId === userTeamId || m.awayTeamId === userTeamId;
                      return (
                        <div
                          key={m.id}
                          className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                            isUser
                              ? 'bg-orange-500/10 border-orange-500/40'
                              : 'bg-slate-950/70 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={
                                m.winnerId === m.homeTeamId
                                  ? 'font-extrabold text-white'
                                  : 'text-slate-400'
                              }
                            >
                              {m.homeTeamName}
                            </span>
                            <span className="font-mono font-bold text-orange-400">
                              {m.homeScore ?? '-'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span
                              className={
                                m.winnerId === m.awayTeamId
                                  ? 'font-extrabold text-white'
                                  : 'text-slate-400'
                              }
                            >
                              {m.awayTeamName}
                            </span>
                            <span className="font-mono font-bold text-orange-400">
                              {m.awayScore ?? '-'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>
      )}
    </div>
  );
};
