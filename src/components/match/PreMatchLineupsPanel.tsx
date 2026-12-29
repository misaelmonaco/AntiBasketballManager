import React from 'react';
import { ListOrdered, Sliders } from 'lucide-react';
import { getMatchKits } from '../../engine/matchKits';
import { ManagerProfile, Player, Position, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { CountryFlag } from '../CountryFlag';
import { ManagerAvatar } from '../ManagerAvatar';
import { PlayerJersey } from '../PlayerJersey';
import { OpponentCoachCard } from '../opponents/OpponentCoachCard';

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

interface PreMatchLineupsPanelProps {
  managerName: string;
  managerProfile?: ManagerProfile;
  userTeam: Team;
  opponent: Team;
  isHome: boolean;
  userFive: Record<Position, Player | undefined>;
  oppFive: Record<Position, Player | undefined>;
  userStartOvr: number;
  oppStartOvr: number;
  userBenchOvr: number;
  oppBenchOvr: number;
  onOpenPlayerProfile: (playerId: string) => void;
  onOpenRotations: () => void;
  onOpenTactics: () => void;
}

export const PreMatchLineupsPanel: React.FC<PreMatchLineupsPanelProps> = ({
  managerName,
  managerProfile,
  userTeam,
  opponent,
  isHome,
  userFive,
  oppFive,
  userStartOvr,
  oppStartOvr,
  userBenchOvr,
  oppBenchOvr,
  onOpenPlayerProfile,
  onOpenRotations,
  onOpenTactics,
}) => {
  // Le stesse divise che si vedranno in campo
  const kits = isHome ? getMatchKits(userTeam, opponent) : getMatchKits(opponent, userTeam);
  const userKit = isHome ? kits.home : kits.away;
  const opponentKit = isHome ? kits.away : kits.home;

  return (
    <div className="lg:col-span-7 p-5 lg:overflow-y-auto space-y-4">
      {/* Coaching Bench Matchup */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="fm-subcard rounded-xl p-3 flex items-center gap-3 border border-white/10">
          {managerProfile && (
            <ManagerAvatar
              avatar={managerProfile.avatar}
              size="sm"
              clubColor={userTeam.primaryColor}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-black text-white truncate">
              Coach {managerName}
            </div>
            <div className="text-[11px] text-orange-300 font-semibold truncate mt-0.5">
              {userTeam.shortName} • Rep {managerProfile?.reputation ?? 60}
            </div>
          </div>
        </div>
        <OpponentCoachCard team={opponent} compact />
      </div>

      {/* Team Summary Strip */}
      <div className="fm-subcard rounded-2xl p-3.5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ClubBadge
            shortName={userTeam.shortName}
            primaryColor={userTeam.primaryColor}
            secondaryColor={userTeam.secondaryColor}
            size="md"
          />
          <div className="min-w-0">
            <div className="font-broadcast text-xl font-black uppercase text-white truncate">
              {userTeam.name}
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Quintetto <b className="text-orange-300">{userStartOvr}</b> • Panchina{' '}
              <b className="text-slate-200">{userBenchOvr}</b>
            </div>
          </div>
        </div>

        <div className="px-3 py-1 rounded-xl bg-slate-950 border border-white/10 font-broadcast text-base font-black text-orange-400">
          5 VS 5
        </div>

        <div className="flex items-center justify-end gap-3 min-w-0 text-right">
          <div className="min-w-0">
            <div className="font-broadcast text-xl font-black uppercase text-white truncate">
              {opponent.name}
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Quintetto <b className="text-sky-300">{oppStartOvr}</b> • Panchina{' '}
              <b className="text-slate-200">{oppBenchOvr}</b>
            </div>
          </div>
          <ClubBadge
            shortName={opponent.shortName}
            primaryColor={opponent.primaryColor}
            secondaryColor={opponent.secondaryColor}
            size="md"
          />
        </div>
      </div>

      {/* 5 Positional Matchup Rows */}
      <div className="space-y-2.5">
        {POSITIONS.map((pos) => {
          const myP = userFive[pos];
          const opP = oppFive[pos];
          const diff = (myP?.overall ?? 0) - (opP?.overall ?? 0);
          const heightDiff = (myP?.heightCm ?? 0) - (opP?.heightCm ?? 0);
          const myPpg =
            myP && myP.seasonStats.gamesPlayed > 0
              ? (myP.seasonStats.points / myP.seasonStats.gamesPlayed).toFixed(1)
              : null;
          const opPpg =
            opP && opP.seasonStats.gamesPlayed > 0
              ? (opP.seasonStats.points / opP.seasonStats.gamesPlayed).toFixed(1)
              : null;

          return (
            <div
              key={pos}
              className="fm-card rounded-2xl p-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3"
            >
              {/* User Starter */}
              {myP ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlayerJersey player={myP} kit={userKit} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <CountryFlag nationality={myP.nationality} size="sm" />
                      <button
                        type="button"
                        onClick={() => onOpenPlayerProfile(myP.id)}
                        className="text-xs font-bold text-white hover:text-orange-300 truncate cursor-pointer text-left"
                      >
                        {myP.firstName[0]}. {myP.lastName}
                      </button>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      {myP.heightCm}cm • Cond {myP.condition}%
                      {myPpg ? ` • ${myPpg} PT` : ''}
                    </div>
                  </div>
                  <span className="w-8 py-1 rounded-lg bg-orange-500/20 border border-orange-500/35 font-mono text-xs font-extrabold text-orange-300 text-center shrink-0">
                    {myP.overall}
                  </span>
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic">Slot vuoto</div>
              )}

              {/* Center Role & Edge Pill */}
              <div className="flex flex-col items-center justify-center px-2 min-w-[76px]">
                <span className="font-mono text-[11px] font-black text-slate-300">
                  {pos}
                </span>
                <span
                  className={`mt-0.5 px-1.5 py-0.5 rounded font-mono text-[11px] font-extrabold ${
                    diff >= 3
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : diff <= -3
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {diff > 0 ? `+${diff}` : diff === 0 ? 'PARI' : diff}
                </span>
                {Math.abs(heightDiff) >= 8 && (
                  <span className="text-[11px] text-amber-300 font-bold mt-0.5">
                    {heightDiff > 0 ? `+${heightDiff}cm` : `${heightDiff}cm`}
                  </span>
                )}
              </div>

              {/* Opponent Starter */}
              {opP ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 py-1 rounded-lg bg-sky-500/20 border border-sky-500/35 font-mono text-xs font-extrabold text-sky-300 text-center shrink-0">
                    {opP.overall}
                  </span>
                  <div className="min-w-0 flex-1 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenPlayerProfile(opP.id)}
                        className="text-xs font-bold text-white hover:text-sky-300 truncate cursor-pointer"
                      >
                        {opP.firstName[0]}. {opP.lastName}
                      </button>
                      <CountryFlag nationality={opP.nationality} size="sm" />
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      {opPpg ? `${opPpg} PT • ` : ''}
                      {opP.heightCm}cm
                    </div>
                  </div>
                  <PlayerJersey player={opP} kit={opponentKit} />
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic text-right">Slot vuoto</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick Navigation to Rotations / Full Tactics */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenRotations}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
        >
          <ListOrdered className="w-3.5 h-3.5 text-orange-400" />
          Modifica Quintetto &amp; Minuti
        </button>
        <button
          type="button"
          onClick={onOpenTactics}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
        >
          <Sliders className="w-3.5 h-3.5 text-sky-400" />
          Apri Lavagna Tattica Completa
        </button>
      </div>
    </div>
  );
};
