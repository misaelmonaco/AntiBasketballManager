import React, { useState } from 'react';
import { BarChart3, Eye, Flame, Play, Sparkles } from 'lucide-react';
import { getSeriesPoints, isHigherSeedHome, isTwoLegged } from '../../engine/playoffFormats';
import { getNextPlayoffGameTeams } from '../../engine/seasonEngine';
import { PlayoffSeries, ScheduledGame, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { MatchBoxScoreModal } from './MatchBoxScoreModal';

interface PlayoffSeriesInspectorProps {
  series: PlayoffSeries;
  teamMap: Map<string, Team>;
  seedByTeamId: Map<string, number>;
  hasLivePlayoffs: boolean;
  isPlayoffPhase: boolean;
  userTeamId: string;
  onOpenTeamProfile: (teamId: string) => void;
  onOpenPlayerProfile?: (playerId: string) => void;
  onOpenPreMatchModal: () => void;
}

export const PlayoffSeriesInspector: React.FC<PlayoffSeriesInspectorProps> = ({
  series,
  teamMap,
  seedByTeamId,
  hasLivePlayoffs,
  isPlayoffPhase,
  userTeamId,
  onOpenTeamProfile,
  onOpenPlayerProfile,
  onOpenPreMatchModal,
}) => {
  const [selectedGameIndex, setSelectedGameIndex] = useState<number | null>(null);
  const hiTeam = teamMap.get(series.higherSeedId);
  const loTeam = teamMap.get(series.lowerSeedId);
  if (!hiTeam || !loTeam) return null;

  const hiSeed = seedByTeamId.get(hiTeam.id) ?? 1;
  const loSeed = seedByTeamId.get(loTeam.id) ?? 8;
  const hiStar = [...hiTeam.roster].sort((a, b) => b.overall - a.overall)[0];
  const loStar = [...loTeam.roster].sort((a, b) => b.overall - a.overall)[0];
  const twoLegged = isTwoLegged(series);
  const points = getSeriesPoints(series);
  const isUserActiveSeries =
    hasLivePlayoffs &&
    isPlayoffPhase &&
    !series.winnerId &&
    (hiTeam.id === userTeamId || loTeam.id === userTeamId);

  return (
    <div className="fm-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2 text-xs font-semibold text-orange-400">
          <Sparkles strokeWidth={1.5} className="w-4 h-4" />
          Dettaglio Serie Selezionata • {series.stage} (
          {series.bestOf === 1
            ? 'Gara secca'
            : twoLegged
            ? 'Andata e ritorno'
            : `Al meglio delle ${series.bestOf}`}
          )
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenTeamProfile(hiTeam.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151922] hover:bg-[#1d222e] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Eye strokeWidth={1.5} className="w-3.5 h-3.5 text-orange-400" />
            Rosa {hiTeam.shortName}
          </button>
          <button
            type="button"
            onClick={() => onOpenTeamProfile(loTeam.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151922] hover:bg-[#1d222e] border border-white/10 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Eye strokeWidth={1.5} className="w-3.5 h-3.5 text-sky-400" />
            Rosa {loTeam.shortName}
          </button>
          {isUserActiveSeries && (
            <button
              type="button"
              onClick={onOpenPreMatchModal}
              className="fm-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs cursor-pointer"
            >
              <Play strokeWidth={1.5} className="w-3.5 h-3.5 fill-current" />
              Pre-Partita &amp; Gioca Gara {series.games.length + 1}
            </button>
          )}
        </div>
      </div>

      {/* Matchup Header */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <ClubBadge
            shortName={hiTeam.shortName}
            primaryColor={hiTeam.primaryColor}
            secondaryColor={hiTeam.secondaryColor}
            size="lg"
          />
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-bold text-orange-300 truncate">
              Seed #{hiSeed} • Fattore Campo
            </div>
            <div className="font-broadcast text-2xl font-bold text-white leading-tight truncate">
              {hiTeam.name}
            </div>
            {hiStar && (
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <Flame strokeWidth={1.5} className="w-3 h-3 text-orange-400" />
                Star:{' '}
                <span className="font-medium text-slate-200">
                  {hiStar.firstName[0]}. {hiStar.lastName}
                </span>{' '}
                (OVR {hiStar.overall})
              </div>
            )}
          </div>
        </div>

        <div className="mx-auto px-5 py-2.5 rounded-xl bg-[#0f1218] border border-white/10 text-center">
          <div className="text-[11px] font-medium text-slate-500">
            {!hasLivePlayoffs ? 'Proiezione' : twoLegged ? 'Punti totali' : 'Serie'}
          </div>
          <div className="font-broadcast text-3xl font-bold text-white leading-none mt-0.5 tabular-nums">
            {hasLivePlayoffs
              ? twoLegged
                ? `${points.higher} - ${points.lower}`
                : `${series.higherSeedWins} - ${series.lowerSeedWins}`
              : 'VS'}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 text-right min-w-0">
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-bold text-sky-300 truncate">
              Seed #{loSeed} • Sfidante
            </div>
            <div className="font-broadcast text-2xl font-bold text-white leading-tight truncate">
              {loTeam.name}
            </div>
            {loStar && (
              <div className="text-[11px] text-slate-400 flex items-center justify-end gap-1">
                <Flame strokeWidth={1.5} className="w-3 h-3 text-sky-400" />
                Star:{' '}
                <span className="font-medium text-slate-200">
                  {loStar.firstName[0]}. {loStar.lastName}
                </span>{' '}
                (OVR {loStar.overall})
              </div>
            )}
          </div>
          <ClubBadge
            shortName={loTeam.shortName}
            primaryColor={loTeam.primaryColor}
            secondaryColor={loTeam.secondaryColor}
            size="lg"
          />
        </div>
      </div>

      {/* Game Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
        {Array.from({ length: series.bestOf }, (_, gIdx) => {
          const playedGame = series.games[gIdx];
          const higherHome = isHigherSeedHome(series, gIdx);
          const scheduledHome = higherHome ? hiTeam : loTeam;
          const scheduledAway = higherHome ? loTeam : hiTeam;
          const isNextGame =
            hasLivePlayoffs && !series.winnerId && gIdx === series.games.length;

          const nextPair = isNextGame ? getNextPlayoffGameTeams(series) : null;
          const dispHome = playedGame
            ? teamMap.get(playedGame.homeTeamId) ?? scheduledHome
            : nextPair
            ? teamMap.get(nextPair.homeTeamId) ?? scheduledHome
            : scheduledHome;
          const dispAway = playedGame
            ? teamMap.get(playedGame.awayTeamId) ?? scheduledAway
            : nextPair
            ? teamMap.get(nextPair.awayTeamId) ?? scheduledAway
            : scheduledAway;

          const cardClass = `rounded-xl p-3 border text-xs ${
            playedGame
              ? 'bg-[#0f1218] border-white/15 hover:border-orange-400/60 hover:bg-[#141924] transition-colors cursor-pointer text-left w-full group'
              : isNextGame
              ? 'bg-orange-500/12 border-orange-400/50'
              : 'fm-subcard opacity-65'
          }`;

          const cardBody = (
            <>
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 mb-1.5">
                <span className="flex items-center gap-1">
                  Gara {gIdx + 1}
                  {playedGame && (
                    <BarChart3
                      strokeWidth={1.6}
                      className="w-3 h-3 text-orange-400/80 group-hover:text-orange-400 transition-colors"
                    />
                  )}
                </span>
                <span>
                  {!twoLegged && gIdx >= Math.ceil(series.bestOf / 2) && !playedGame
                    ? 'Ev.'
                    : `@${dispHome.shortName}`}
                </span>
              </div>
              {playedGame ? (
                <div className="space-y-1 font-mono">
                  <div className="flex justify-between">
                    <span
                      className={
                        playedGame.homeScore > playedGame.awayScore
                          ? 'font-bold text-white'
                          : 'text-slate-400'
                      }
                    >
                      {dispHome.shortName}
                    </span>
                    <span className="font-bold text-orange-300">
                      {playedGame.homeScore}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span
                      className={
                        playedGame.awayScore > playedGame.homeScore
                          ? 'font-bold text-white'
                          : 'text-slate-400'
                      }
                    >
                      {dispAway.shortName}
                    </span>
                    <span className="font-bold text-orange-300">
                      {playedGame.awayScore}
                    </span>
                  </div>
                  <div className="pt-1 text-[11px] font-sans font-semibold text-slate-500 group-hover:text-orange-300 transition-colors">
                    Apri tabellino →
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-slate-400">
                  <div className="font-semibold text-slate-200">
                    {dispHome.shortName} vs {dispAway.shortName}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {dispHome.arena}
                  </div>
                </div>
              )}
            </>
          );

          return playedGame ? (
            <button
              key={gIdx}
              type="button"
              onClick={() => setSelectedGameIndex(gIdx)}
              className={cardClass}
            >
              {cardBody}
            </button>
          ) : (
            <div key={gIdx} className={cardClass}>
              {cardBody}
            </div>
          );
        })}
      </div>

      {selectedGameIndex !== null && (() => {
        const g = series.games[selectedGameIndex];
        if (!g) return null;
        const home = teamMap.get(g.homeTeamId);
        const away = teamMap.get(g.awayTeamId);
        if (!home || !away) return null;
        const modalGame: ScheduledGame = {
          id: g.id ?? `${series.id}_g${selectedGameIndex + 1}`,
          round: selectedGameIndex + 1,
          homeTeamId: g.homeTeamId,
          awayTeamId: g.awayTeamId,
          played: true,
          homeScore: g.homeScore,
          awayScore: g.awayScore,
          summary: g.summary,
        };
        return (
          <MatchBoxScoreModal
            game={modalGame}
            date={g.date}
            homeTeam={home}
            awayTeam={away}
            onClose={() => setSelectedGameIndex(null)}
            onOpenPlayerProfile={
              onOpenPlayerProfile
                ? (playerId) => {
                    setSelectedGameIndex(null);
                    onOpenPlayerProfile(playerId);
                  }
                : undefined
            }
          />
        );
      })()}
    </div>
  );
};
