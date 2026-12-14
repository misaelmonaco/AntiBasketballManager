import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  MapPin,
  Play,
  Shield,
} from 'lucide-react';
import { ScheduledGame, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';

interface OfficeMatchdayHeroCardProps {
  matchLabel: string;
  userTeam: Team;
  nextOpponent: Team | null;
  isHome: boolean;
  schedule: ScheduledGame[];
  validation: {
    valid: boolean;
    itaCount: number;
    foreignCount: number;
    errors: string[];
  };
  onGoToRoster: () => void;
  onGoToRotations: () => void;
  onPlayDirect: () => void;
  onOpenPreMatch: () => void;
}

export const OfficeMatchdayHeroCard: React.FC<OfficeMatchdayHeroCardProps> = ({
  matchLabel,
  userTeam,
  nextOpponent,
  isHome,
  schedule,
  validation,
  onGoToRoster,
  onGoToRotations,
  onPlayDirect,
  onOpenPreMatch,
}) => {
  const homeTeam = nextOpponent ? (isHome ? userTeam : nextOpponent) : null;
  const awayTeam = nextOpponent ? (isHome ? nextOpponent : userTeam) : null;

  const oppGames = nextOpponent
    ? schedule
        .filter(
          (g) =>
            g.played &&
            (g.homeTeamId === nextOpponent.id || g.awayTeamId === nextOpponent.id)
        )
        .slice(-5)
    : [];

  const oppTopScorer = nextOpponent
    ? [...nextOpponent.roster].sort(
        (a, b) =>
          b.seasonStats.points / Math.max(1, b.seasonStats.gamesPlayed) -
          a.seasonStats.points / Math.max(1, a.seasonStats.gamesPlayed)
      )[0]
    : undefined;

  const oppPpg =
    oppTopScorer && oppTopScorer.seasonStats.gamesPlayed > 0
      ? (oppTopScorer.seasonStats.points / oppTopScorer.seasonStats.gamesPlayed).toFixed(1)
      : null;

  return (
    <div className="lg:col-span-2 fm-panel rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <span className="text-xs font-medium text-orange-300 bg-orange-500/15 px-3 py-1 rounded-lg border border-orange-500/30">
            {matchLabel}
          </span>
          {validation.valid ? (
            <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/25">
              <CheckCircle2 strokeWidth={1.5} className="w-3.5 h-3.5 text-emerald-400" />
              Referto conforme ({validation.itaCount} ITA / {validation.foreignCount} STR)
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-medium text-red-300 bg-red-500/10 px-2.5 py-1 rounded-lg border border-red-500/30">
              <AlertTriangle strokeWidth={1.5} className="w-3.5 h-3.5 text-red-400" />
              Referto non conforme
            </span>
          )}
        </div>

        {nextOpponent && homeTeam && awayTeam ? (
          <div className="relative overflow-hidden bg-[#0f1218] border border-[rgba(238,240,245,0.1)] rounded-xl p-5 sm:p-6 my-2">
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-1"
              style={{ backgroundColor: homeTeam.primaryColor }}
            />
            <div
              className="pointer-events-none absolute inset-y-0 right-0 w-1"
              style={{ backgroundColor: awayTeam.primaryColor }}
            />
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-4">
              {/* Home */}
              <div className="flex items-center gap-3.5 min-w-0">
                <ClubBadge
                  shortName={homeTeam.shortName}
                  primaryColor={homeTeam.primaryColor}
                  secondaryColor={homeTeam.secondaryColor}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="text-[11px] text-orange-400 font-medium">
                    Squadra casa
                  </div>
                  <div className="font-broadcast text-2xl sm:text-3xl font-bold text-[#eef0f5] truncate leading-tight">
                    {homeTeam.name}
                  </div>
                  <div className="text-xs text-[#7a8296] truncate">{homeTeam.city}</div>
                </div>
              </div>

              {/* VS Medallion */}
              <div className="text-center px-4 py-2 rounded-xl bg-[#151922] border border-[rgba(238,240,245,0.08)] mx-auto">
                <div className="font-broadcast text-lg font-bold text-orange-400 leading-none">
                  VS
                </div>
                <div className="text-[11px] text-[#7a8296] mt-1 flex items-center justify-center gap-1 max-w-[145px] truncate">
                  <MapPin strokeWidth={1.5} className="w-3 h-3 shrink-0" />
                  <span className="truncate">{homeTeam.arena}</span>
                </div>
              </div>

              {/* Away */}
              <div className="flex items-center justify-end gap-3.5 min-w-0 text-right">
                <div className="min-w-0">
                  <div className="text-[11px] text-[#a3a9b8] font-medium">Ospiti</div>
                  <div className="font-broadcast text-2xl sm:text-3xl font-bold text-[#eef0f5] truncate leading-tight">
                    {awayTeam.name}
                  </div>
                  <div className="text-xs text-[#7a8296] truncate">{awayTeam.city}</div>
                </div>
                <ClubBadge
                  shortName={awayTeam.shortName}
                  primaryColor={awayTeam.primaryColor}
                  secondaryColor={awayTeam.secondaryColor}
                  size="lg"
                />
              </div>
            </div>

            <div className="mt-5 pt-3.5 border-t border-[rgba(238,240,245,0.08)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#7a8296] font-medium">
                  Forma {nextOpponent.shortName}:
                </span>
                {oppGames.length === 0 ? (
                  <span className="px-2 py-0.5 rounded bg-[#151922] text-[#a3a9b8]">
                    Esordio stagionale
                  </span>
                ) : (
                  <div className="flex items-center gap-1">
                    {oppGames.map((og) => {
                      const won =
                        (og.homeTeamId === nextOpponent.id &&
                          (og.homeScore ?? 0) > (og.awayScore ?? 0)) ||
                        (og.awayTeamId === nextOpponent.id &&
                          (og.awayScore ?? 0) > (og.homeScore ?? 0));
                      return (
                        <span
                          key={og.id}
                          className={`w-5 h-5 rounded flex items-center justify-center font-mono font-bold text-[10px] ${
                            won
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                              : 'bg-red-500/20 text-red-300 border border-red-500/35'
                          }`}
                        >
                          {won ? 'V' : 'P'}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
              {oppTopScorer && (
                <div className="flex flex-wrap items-center gap-3 text-[#a3a9b8]">
                  <span className="inline-flex items-center gap-1">
                    <Flame strokeWidth={1.5} className="w-3.5 h-3.5 text-orange-400" />
                    Star:{' '}
                    <span className="font-medium text-[#eef0f5]">
                      {oppTopScorer.firstName[0]}. {oppTopScorer.lastName}
                    </span>{' '}
                    <span className="font-mono text-[#7a8296]">
                      (OVR {oppTopScorer.overall}
                      {oppPpg ? ` • ${oppPpg} PT` : ''})
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Shield strokeWidth={1.5} className="w-3.5 h-3.5 text-[#7a8296]" />
                    Difesa:{' '}
                    <span className="font-medium text-[#eef0f5]">
                      {nextOpponent.tactics.defense}
                    </span>
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-6 text-center text-[#7a8296] text-sm fm-subcard rounded-xl">
            Nessuna partita in programma al momento. Controlla il tabellone nel Calendario.
          </div>
        )}

        {!validation.valid && (
          <div className="mt-3 p-3.5 rounded-xl bg-red-950/45 border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-3">
            <span>{validation.errors[0]}</span>
            <button
              onClick={onGoToRoster}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-medium shrink-0 cursor-pointer"
            >
              Sistema Roster
            </button>
          </div>
        )}
      </div>

      {nextOpponent && (
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          <button
            onClick={onGoToRotations}
            className="px-4 h-9 rounded-lg bg-[#1d222e] hover:bg-[#252b3a] border border-[rgba(238,240,245,0.08)] text-[#eef0f5] text-xs font-medium transition-colors cursor-pointer"
          >
            Rotazioni
          </button>
          <button
            onClick={onPlayDirect}
            disabled={!validation.valid}
            className="px-4 h-9 rounded-lg bg-[#1d222e] hover:bg-[#252b3a] disabled:opacity-40 border border-[rgba(238,240,245,0.08)] text-[#eef0f5] text-xs font-medium transition-colors cursor-pointer"
          >
            Salta Briefing (Diretta)
          </button>
          <button
            onClick={onOpenPreMatch}
            className="fm-btn-primary flex items-center gap-2 px-5 h-9 rounded-lg text-xs cursor-pointer"
          >
            <Play strokeWidth={1.5} className="w-3.5 h-3.5 fill-current" />
            <span>Pre-Partita &amp; Palla a Due</span>
          </button>
        </div>
      )}
    </div>
  );
};
