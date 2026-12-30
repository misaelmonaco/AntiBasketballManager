import React from 'react';
import { BarChart3, Crown, Trophy } from 'lucide-react';
import { formatItalianDate } from '../../engine/calendarUtils';
import { NATIONAL_CUPS_CATALOG } from '../../engine/nationalCupEngine';
import {
  CoppaItaliaState,
  GameSummaryBox,
  LeagueId,
  NationalCupId,
  NationalCupState,
} from '../../types';
import { CountryFlag } from '../CountryFlag';

interface OpenCupBoxPayload {
  id: string;
  round: number;
  homeTeamId: string;
  awayTeamId: string;
  homeScore?: number;
  awayScore?: number;
  date?: string;
  summary?: GameSummaryBox;
}

interface NationalCupsPanelProps {
  seasonYear: number;
  userTeamId: string;
  defaultCupId: NationalCupId;
  selectedCupId: NationalCupId;
  onSelectCup: (id: NationalCupId) => void;
  nationalCups?: Partial<Record<NationalCupId, NationalCupState>>;
  legacyCoppa?: CoppaItaliaState;
  /** Leghe presenti nella carriera: le altre non hanno coppa da mostrare. */
  leagueIds: ReadonlySet<LeagueId>;
  onOpenBoxScore: (payload: OpenCupBoxPayload) => void;
}

export const NationalCupsPanel: React.FC<NationalCupsPanelProps> = ({
  seasonYear,
  userTeamId,
  defaultCupId,
  selectedCupId,
  onSelectCup,
  nationalCups,
  legacyCoppa,
  leagueIds,
  onOpenBoxScore,
}) => {
  const cupData = nationalCups?.[selectedCupId];
  const cupDef =
    NATIONAL_CUPS_CATALOG.find((c) => c.id === selectedCupId) ??
    NATIONAL_CUPS_CATALOG[0];
  const matches =
    cupData?.matches ??
    (selectedCupId === 'ITA_LBA_CUP' ? legacyCoppa?.matches ?? [] : []);
  const winnerName =
    cupData?.winnerName ??
    (selectedCupId === 'ITA_LBA_CUP' ? legacyCoppa?.winnerName : undefined);
  const qualLabel =
    selectedCupId === 'ITA_B_CUP'
      ? 'Prime 4 di Girone A e Prime 4 di Girone B al termine del girone d’andata'
      : `Prime 8 in classifica al termine del girone d’andata (G${cupData?.halfwayRound ?? 15})`;
  const datesLabel =
    cupData?.quarterfinalsDate && cupData?.semifinalsDate && cupData?.finalDate
      ? `Mar ${formatItalianDate(cupData.quarterfinalsDate)} (Quarti) • Gio ${formatItalianDate(cupData.semifinalsDate)} (Semifinali) • Dom ${formatItalianDate(cupData.finalDate)} (Finale)`
      : 'Settimana dedicata: Martedì Quarti • Giovedì Semifinali • Domenica Finale';

  return (
    <div className="space-y-4">
      <div className="fm-card rounded-2xl p-3 flex flex-wrap gap-1.5">
        {NATIONAL_CUPS_CATALOG.filter((def) =>
          def.leagueIds.some((id) => leagueIds.has(id))
        ).map((def) => {
          const st = nationalCups?.[def.id];
          const isUserCup = def.id === defaultCupId;
          const isSelected = def.id === selectedCupId;
          return (
            <button
              key={def.id}
              type="button"
              onClick={() => onSelectCup(def.id)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                isSelected
                  ? 'bg-sky-600/25 border-sky-400 text-white'
                  : isUserCup
                  ? 'bg-orange-500/10 border-orange-500/35 text-orange-200 hover:border-orange-400'
                  : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
              }`}
            >
              <CountryFlag nationality={def.country} size="sm" />
              <span>{def.shortName}</span>
              {st?.finished && (
                <Crown className="w-3 h-3 text-amber-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      <div className="fm-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-black text-white flex items-center gap-2">
              <CountryFlag nationality={cupDef.country} size="sm" />
              <Trophy className="w-4 h-4 text-sky-400" />
              Final Eight {cupDef.name} {seasonYear + 1}
            </div>
            <div className="text-[11px] text-slate-400">
              {qualLabel} • {datesLabel}
            </div>
          </div>
          {winnerName && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
              <Crown className="w-3.5 h-3.5" />
              Vincitrice: {winnerName}
            </span>
          )}
        </div>

        {matches.length === 0 ? (
          <div className="text-xs text-slate-400 py-8 text-center border border-dashed border-slate-800 rounded-xl">
            La Final Eight di {cupDef.name} inizierà al termine del girone d&apos;andata (G{cupData?.halfwayRound ?? 15}), con sosta settimanale dedicata di campionato e coppe europee.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['Quarti', 'Semifinali', 'Finale'] as const).map((stage) => {
              const stageMatches = matches.filter((m) => m.stage === stage);
              return (
                <div key={stage} className="space-y-2.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400 flex items-center justify-between">
                    <span>{stage}</span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {stage === 'Quarti' && cupData?.quarterfinalsDate
                        ? `Mar ${formatItalianDate(cupData.quarterfinalsDate)}`
                        : stage === 'Semifinali' && cupData?.semifinalsDate
                        ? `Gio ${formatItalianDate(cupData.semifinalsDate)}`
                        : stage === 'Finale' && cupData?.finalDate
                        ? `Dom ${formatItalianDate(cupData.finalDate)}`
                        : ''}
                    </span>
                  </div>
                  {stageMatches.length === 0 ? (
                    <div className="fm-subcard rounded-xl p-3 text-[11px] text-slate-500 text-center">
                      In attesa del turno precedente
                    </div>
                  ) : (
                    stageMatches.map((m) => {
                      const isUser =
                        m.homeTeamId === userTeamId ||
                        m.awayTeamId === userTeamId;
                      const hasBox = Boolean(m.played && m.summary);
                      return (
                        <div
                          key={m.id}
                          onClick={() =>
                            hasBox &&
                            onOpenBoxScore({
                              id: m.id,
                              round: cupData?.halfwayRound ?? 15,
                              homeTeamId: m.homeTeamId,
                              awayTeamId: m.awayTeamId,
                              homeScore: m.homeScore,
                              awayScore: m.awayScore,
                              date: m.date,
                              summary: m.summary,
                            })
                          }
                          className={`fm-subcard rounded-xl p-3 space-y-1.5 text-xs ${
                            isUser ? 'border-orange-500/45 bg-orange-500/5' : ''
                          } ${
                            hasBox
                              ? 'hover:border-sky-400/50 cursor-pointer transition-colors'
                              : ''
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>
                              {m.date ? formatItalianDate(m.date) : stage}
                            </span>
                            {hasBox && (
                              <span className="inline-flex items-center gap-1 text-sky-400 font-semibold">
                                <BarChart3 className="w-3 h-3" />
                                Tabellino
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-bold truncate ${
                                m.winnerId === m.homeTeamId
                                  ? 'text-amber-300'
                                  : 'text-slate-200'
                              }`}
                            >
                              {m.homeTeamName}
                            </span>
                            <span className="font-mono font-black text-white">
                              {m.homeScore ?? '-'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-bold truncate ${
                                m.winnerId === m.awayTeamId
                                  ? 'text-amber-300'
                                  : 'text-slate-200'
                              }`}
                            >
                              {m.awayTeamName}
                            </span>
                            <span className="font-mono font-black text-white">
                              {m.awayScore ?? '-'}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
