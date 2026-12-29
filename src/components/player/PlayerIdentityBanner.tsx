import React from 'react';
import {
  getEffectivePotential,
  getPlayerCareerStage,
  getPotentialEstimate,
} from '../../engine/playerProgressionEngine';
import { getAttributeEstimate } from '../../engine/scoutingEngine';
import { Player, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { COUNTRY_NAMES, CountryFlag, FormationBadge } from '../CountryFlag';
import { PlayerTraitBadges, ScoutScorePill } from '../PlayerTraitBadges';
import { StarRating } from './PlayerSkillsGrid';

interface PlayerIdentityBannerProps {
  player: Player;
  ownerTeam: Team | null;
  userTeam: Team | undefined;
  isScouted: boolean;
  scoutRating: number;
}

export const PlayerIdentityBanner: React.FC<PlayerIdentityBannerProps> = ({
  player,
  ownerTeam,
  userTeam,
  isScouted,
  scoutRating,
}) => {
  const bannerPrimary = ownerTeam?.primaryColor ?? '#334155';
  const bannerSecondary = ownerTeam?.secondaryColor ?? '#94a3b8';

  const ovrEst = !isScouted
    ? getAttributeEstimate(player.overall, player.id, 'ovr', scoutRating)
    : null;
  const truePot = getEffectivePotential(player);
  const potEst = getPotentialEstimate(player, scoutRating);
  const stage = getPlayerCareerStage(player);
  const potDisplay = isScouted
    ? String(truePot)
    : potEst.min === potEst.max
    ? String(potEst.min)
    : `${potEst.min}-${potEst.max}`;

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/15 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-5 shadow-2xl"
      style={{
        background: `linear-gradient(125deg, ${bannerPrimary}66 0%, rgba(12, 18, 34, 0.96) 52%, rgba(7, 11, 21, 0.99) 100%)`,
      }}
    >
      <div
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-72 opacity-15"
        style={{
          clipPath: 'polygon(35% 0, 100% 0, 100% 100%, 0% 100%)',
          backgroundColor: bannerSecondary,
        }}
      />

      <div className="relative z-10 flex items-center gap-4">
        <div
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-white/25 flex flex-col items-center justify-center shadow-xl relative shrink-0 overflow-hidden"
          style={{
            background: `linear-gradient(145deg, ${bannerPrimary}, #0f172a)`,
          }}
        >
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-white/70">
            MAGLIA
          </span>
          <span className="font-broadcast text-3xl sm:text-4xl font-black text-white leading-none mt-0.5">
            #{player.jerseyNumber}
          </span>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CountryFlag nationality={player.nationality} size="lg" />
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {player.firstName} {player.lastName}
            </h1>
            <span className="px-2.5 py-0.5 rounded-lg bg-orange-500/20 border border-orange-500/40 font-mono text-orange-300 text-xs font-extrabold">
              {player.primaryPosition}
              {player.secondaryPosition ? ` / ${player.secondaryPosition}` : ''}
            </span>
            <FormationBadge
              isItalianFormation={player.isItalianFormation}
              formationCountry={player.formationCountry}
              nationality={player.nationality}
              naturalizedNationality={player.naturalizedNationality}
            />
          </div>
          <div className="text-xs text-slate-300 mt-1.5 flex flex-wrap items-center gap-2">
            {ownerTeam && (
              <ClubBadge
                shortName={ownerTeam.shortName}
                primaryColor={ownerTeam.primaryColor}
                secondaryColor={ownerTeam.secondaryColor}
                size="xs"
              />
            )}
            <span className="font-semibold text-white">
              {ownerTeam ? ownerTeam.name : 'Svincolato (Free Agent)'}
            </span>
            <span className="text-slate-500">•</span>
            <span>{COUNTRY_NAMES[player.nationality] ?? player.nationality}</span>
            <span className="text-slate-500">•</span>
            <span className="font-mono">
              {player.heightCm} cm / {player.weightKg} kg
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <ScoutScorePill
              player={player}
              isScouted={isScouted}
              scoutRating={scoutRating}
              userTactics={userTeam?.tactics}
            />
            <PlayerTraitBadges
              player={player}
              isScouted={isScouted}
              scoutRating={scoutRating}
            />
          </div>
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-3">
        <div className="bg-[#060913]/85 border border-white/12 rounded-2xl px-4 py-2.5 backdrop-blur-md">
          <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400 font-extrabold flex items-center gap-1.5">
            <span>Valutazione OVR</span>
            {isScouted && (player.lastOvrDelta ?? 0) !== 0 && (
              <span
                className={`font-mono text-[11px] font-black ${
                  (player.lastOvrDelta ?? 0) > 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {(player.lastOvrDelta ?? 0) > 0
                  ? `▲ +${player.lastOvrDelta}`
                  : `▼ ${player.lastOvrDelta}`}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 mt-0.5">
            <span className="font-broadcast text-3xl font-black text-orange-400 leading-none">
              {isScouted ? player.overall : `${ovrEst!.min}-${ovrEst!.max}`}
            </span>
            <StarRating
              value={
                isScouted
                  ? player.overall
                  : Math.round((ovrEst!.min + ovrEst!.max) / 2)
              }
            />
          </div>
        </div>

        <div className="bg-[#060913]/85 border border-white/12 rounded-2xl px-4 py-2.5 backdrop-blur-md">
          <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400 font-extrabold flex items-center gap-1.5">
            <span>Potenziale</span>
            <span
              className={`px-1.5 py-0.5 rounded border text-[11px] font-extrabold ${stage.badgeClass}`}
            >
              {stage.label}
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-broadcast text-3xl font-black text-sky-300 leading-none">
              {potDisplay}
            </span>
            {isScouted && truePot > player.overall && (
              <span className="text-[11px] font-mono font-bold text-emerald-400">
                +{truePot - player.overall} margine
              </span>
            )}
          </div>
        </div>

        <div className="bg-[#060913]/85 border border-white/12 rounded-2xl px-4 py-2.5 backdrop-blur-md text-center">
          <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400 font-extrabold">
            Forma / Morale
          </div>
          <div className="font-mono text-base font-extrabold text-white mt-1">
            <span
              className={
                player.condition >= 80 ? 'text-emerald-400' : 'text-amber-400'
              }
            >
              {player.condition}%
            </span>{' '}
            <span className="text-slate-600">/</span>{' '}
            <span className="text-sky-300">
              {isScouted ? `${player.morale}%` : '?'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
