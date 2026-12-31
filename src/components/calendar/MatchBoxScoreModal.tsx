import React, { useState } from 'react';
import { BarChart3, X } from 'lucide-react';
import { ScheduledGame, Team } from '../../types';
import { formatItalianDate } from '../../engine/calendarUtils';
import { ScoringPlayTimeline } from '../match/ScoringPlayTimeline';
import { ShotChartCourt } from '../ShotChartCourt';
import { BoxScoreHeader } from './BoxScoreHeader';
import { BoxScoreTabs } from './BoxScoreTabs';
import { BoxScoreTable } from './BoxScoreTable';

interface MatchBoxScoreModalProps {
  game: ScheduledGame;
  date?: string;
  homeTeam: Team;
  awayTeam: Team;
  onClose: () => void;
  onOpenPlayerProfile?: (playerId: string) => void;
}

export const MatchBoxScoreModal: React.FC<MatchBoxScoreModalProps> = ({
  game,
  date,
  homeTeam,
  awayTeam,
  onClose,
  onOpenPlayerProfile,
}) => {
  const [activeSide, setActiveSide] = useState<'home' | 'away'>('home');
  const [modalTab, setModalTab] = useState<'boxscore' | 'pbp' | 'shotchart'>('boxscore');
  const summary = game.summary;
  const homePlayers = summary?.homePlayers ?? [];
  const awayPlayers = summary?.awayPlayers ?? [];
  const scoringPlays = summary?.scoringPlays ?? [];
  const shotLog = summary?.shotLog ?? [];
  const hasFullBox = homePlayers.length > 0 || awayPlayers.length > 0;

  const activeTeam = activeSide === 'home' ? homeTeam : awayTeam;
  const activePlayers = [...(activeSide === 'home' ? homePlayers : awayPlayers)].sort(
    (a, b) => Number(b.isStarter) - Number(a.isStarter) || b.points - a.points || b.minutes - a.minutes
  );

  const homeQuarters = summary?.homeQuarterScores ?? [];
  const awayQuarters = summary?.awayQuarterScores ?? [];
  const quarterCount = Math.max(homeQuarters.length, awayQuarters.length);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-orange-400" />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Tabellino Partita • Giornata {game.round}
                {date ? ` • ${formatItalianDate(date)}` : ''}
              </div>
              <h3 className="text-base font-extrabold text-white">
                {homeTeam.name} vs {awayTeam.name}
              </h3>
            </div>
          </div>
          <button
            aria-label="Chiudi"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Scoreboard + Quarter Breakdown */}
          <BoxScoreHeader
            homeTeam={homeTeam}
            game={game}
            awayTeam={awayTeam}
            quarterCount={quarterCount}
            homeQuarters={homeQuarters}
            awayQuarters={awayQuarters}
          />

          {/* Modal View Tabs */}
          <BoxScoreTabs
            setModalTab={setModalTab}
            modalTab={modalTab}
            scoringPlays={scoringPlays}
            shotLog={shotLog}
          />

          {modalTab === 'shotchart' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ShotChartCourt
                shots={shotLog.filter((s) => s.side === 'home')}
                title={`Shot Chart — ${homeTeam.shortName}`}
                subtitle={homeTeam.name}
                primaryColor={homeTeam.primaryColor}
                secondaryColor={homeTeam.secondaryColor}
                compact
              />
              <ShotChartCourt
                shots={shotLog.filter((s) => s.side === 'away')}
                title={`Shot Chart — ${awayTeam.shortName}`}
                subtitle={awayTeam.name}
                primaryColor={awayTeam.primaryColor}
                secondaryColor={awayTeam.secondaryColor}
                compact
              />
            </div>
          ) : modalTab === 'pbp' ? (
            scoringPlays.length === 0 ? (
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-6 text-center space-y-1.5">
                <div className="text-sm font-bold text-white">
                  Play-by-Play Marcatori non disponibile per questa partita
                </div>
                <p className="text-xs text-slate-400">
                  La cronologia dettagliata canestro per canestro viene salvata per tutte le partite simulate da questa versione in poi.
                </p>
              </div>
            ) : (
              <div className="h-[460px] flex flex-col">
                <ScoringPlayTimeline
                  plays={scoringPlays}
                  homeShort={homeTeam.shortName}
                  awayShort={awayTeam.shortName}
                />
              </div>
            )
          ) : (
            <>
              {/* Zone di Tiro (Shot Chart Breakdown) */}
              {(() => {
                const sumTeam = (players: typeof homePlayers) => {
                  const fgm = players.reduce((s, p) => s + p.fgm, 0);
                  const fga = players.reduce((s, p) => s + p.fga, 0);
                  const tpm = players.reduce((s, p) => s + p.tpm, 0);
                  const tpa = players.reduce((s, p) => s + p.tpa, 0);
                  const ftm = players.reduce((s, p) => s + p.ftm, 0);
                  const fta = players.reduce((s, p) => s + p.fta, 0);
                  const twoM = Math.max(0, fgm - tpm);
                  const twoA = Math.max(0, fga - tpa);
                  const pct = (m: number, a: number) => (a > 0 ? Math.round((m / a) * 100) : 0);
                  return {
                    two: `${twoM}/${twoA} (${pct(twoM, twoA)}%)`,
                    three: `${tpm}/${tpa} (${pct(tpm, tpa)}%)`,
                    ft: `${ftm}/${fta} (${pct(ftm, fta)}%)`,
                    twoPct: pct(twoM, twoA),
                    threePct: pct(tpm, tpa),
                    ftPct: pct(ftm, fta),
                  };
                };
                const hShot = sumTeam(homePlayers);
                const aShot = sumTeam(awayPlayers);
                if (homePlayers.length === 0 && awayPlayers.length === 0) return null;
                return (
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-2.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400">
                      Mappa Tiri & Percentuali per Zona
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      {(
                        [
                          ['Tiri da 2 / Area', hShot.two, aShot.two, hShot.twoPct, aShot.twoPct],
                          ['Tiri da 3 / Arco', hShot.three, aShot.three, hShot.threePct, aShot.threePct],
                          ['Tiri Liberi (Lunetta)', hShot.ft, aShot.ft, hShot.ftPct, aShot.ftPct],
                        ] as const
                      ).map(([label, hv, av, hp, ap]) => (
                        <div key={label} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800/80 space-y-1.5">
                          <div className="text-[11px] font-bold text-slate-300">{label}</div>
                          <div className="flex justify-between text-[11px] tabular-nums">
                            <span className="text-orange-300 font-bold">{homeTeam.shortName}: {hv}</span>
                            <span className="text-sky-300 font-bold">{awayTeam.shortName}: {av}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 h-1.5">
                            <div className="bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-orange-500" style={{ width: `${hp}%` }} />
                            </div>
                            <div className="bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-sky-400" style={{ width: `${ap}%` }} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {!hasFullBox ? (
                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-6 text-center space-y-2">
                  <div className="text-sm font-bold text-white">
                    Top Scorer: {summary?.homeTopScorer.name ?? '-'} ({summary?.homeTopScorer.points ?? 0} pt) —{' '}
                    {summary?.awayTopScorer.name ?? '-'} ({summary?.awayTopScorer.points ?? 0} pt)
                  </div>
                  <p className="text-xs text-slate-400">
                    Il tabellino completo giocatore per giocatore è disponibile per le partite simulate da questa versione in poi.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Team Toggle */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setActiveSide('home')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                        activeSide === 'home'
                          ? 'bg-orange-500 text-slate-950 border-orange-400'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {homeTeam.name} ({game.homeScore ?? 0})
                    </button>
                    <button
                      onClick={() => setActiveSide('away')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                        activeSide === 'away'
                          ? 'bg-orange-500 text-slate-950 border-orange-400'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {awayTeam.name} ({game.awayScore ?? 0})
                    </button>
                  </div>

                  {/* Box Score Table */}
                  <BoxScoreTable
                    activeTeam={activeTeam}
                    activePlayers={activePlayers}
                    onOpenPlayerProfile={onOpenPlayerProfile}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
