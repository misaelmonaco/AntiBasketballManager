import { Award, Crown, Flame, Globe2, Shield, Sparkles, Trophy, UserCheck } from 'lucide-react';
import React from 'react';
import { TROPHY_META } from '../TrophyShowcase';
import { SeasonAwardRecord } from '../../types';

interface SeasonAwardsCardProps {
  rec: SeasonAwardRecord;
  renderPlayerName: (name: string | undefined, playerId?: string) => React.JSX.Element;
}

/** Vincitori e premi di una stagione. */
export const SeasonAwardsCard: React.FC<SeasonAwardsCardProps> = ({ rec, renderPlayerName }) => {
  return (
    <div className="p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <img
            src={
              rec.leagueId === 'ITA_LBA' || rec.leagueName.includes('LBA')
                ? TROPHY_META.scudetto.imgSrc
                : TROPHY_META.promozione.imgSrc
            }
            alt="Trofeo"
            className="w-10 h-10 rounded-xl object-cover border border-amber-500/35 shrink-0"
          />
          <div>
            <div className="text-sm font-black text-white">
              Stagione {rec.seasonLabel} —{' '}
              <span className="text-orange-400">{rec.leagueName}</span>
            </div>
            {rec.runnerUpTeamName && (
              <div className="text-[11px] text-slate-400">
                Finalista / 2ª classificata:{' '}
                <span className="text-slate-200 font-semibold">
                  {rec.runnerUpTeamName}
                </span>
              </div>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
          <Crown className="w-3.5 h-3.5" />
          Campione: {rec.championTeamName}
        </span>
      </div>

      {/* Coppe vinte nella stessa stagione (se allegate) */}
      {(rec.coppaItaliaWinnerName ||
        rec.euroleagueChampionName ||
        rec.eurocupChampionName ||
        rec.bclChampionName) && (
        <div className="flex flex-wrap gap-2 text-[11px]">
          {rec.coppaItaliaWinnerName && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-300 font-semibold">
              <Trophy className="w-3 h-3" /> Coppa Italia:{' '}
              <strong className="text-white">{rec.coppaItaliaWinnerName}</strong>
            </span>
          )}
          {rec.euroleagueChampionName && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 font-semibold">
              <Globe2 className="w-3 h-3" /> Eurolega:{' '}
              <strong className="text-white">{rec.euroleagueChampionName}</strong>
            </span>
          )}
          {rec.eurocupChampionName && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-semibold">
              <Globe2 className="w-3 h-3" /> EuroCup:{' '}
              <strong className="text-white">{rec.eurocupChampionName}</strong>
            </span>
          )}
          {rec.bclChampionName && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/25 text-purple-300 font-semibold">
              <Globe2 className="w-3 h-3" /> BCL:{' '}
              <strong className="text-white">{rec.bclChampionName}</strong>
            </span>
          )}
        </div>
      )}

      {/* 6 Premi Individuali */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5 text-xs">
        <div className="fm-subcard rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-orange-400 flex items-center gap-1">
            <Award className="w-3 h-3" /> MVP Stagione
          </div>
          <div className="mt-1 truncate">
            {renderPlayerName(rec.mvpName, rec.mvpPlayerId)}
          </div>
          {rec.mvpStats && (
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              {rec.mvpStats}
            </div>
          )}
        </div>

        <div className="fm-subcard rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-amber-400 flex items-center gap-1">
            <Flame className="w-3 h-3" /> Capocannoniere
          </div>
          <div className="mt-1 truncate">
            {renderPlayerName(rec.topScorerName, rec.topScorerPlayerId)}
          </div>
          {rec.topScorerStats && (
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              {rec.topScorerStats}
            </div>
          )}
        </div>

        <div className="fm-subcard rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-emerald-400 flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Miglior Giovane
          </div>
          <div className="mt-1 truncate">
            {renderPlayerName(rec.bestYoungName, rec.bestYoungPlayerId)}
          </div>
          {rec.bestYoungStats && (
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              {rec.bestYoungStats}
            </div>
          )}
        </div>

        <div className="fm-subcard rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-sky-400">
            Sesto Uomo
          </div>
          <div className="mt-1 truncate">
            {renderPlayerName(rec.sixthManName, rec.sixthManPlayerId)}
          </div>
          {rec.sixthManStats && (
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              {rec.sixthManStats}
            </div>
          )}
        </div>

        <div className="fm-subcard rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-rose-400 flex items-center gap-1">
            <Shield className="w-3 h-3" /> Miglior Difensore
          </div>
          <div className="mt-1 truncate">
            {renderPlayerName(rec.bestDefenderName, rec.bestDefenderPlayerId)}
          </div>
          {rec.bestDefenderStats && (
            <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              {rec.bestDefenderStats}
            </div>
          )}
        </div>

        <div className="fm-subcard rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-purple-400 flex items-center gap-1">
            <UserCheck className="w-3 h-3" /> Coach dell&apos;Anno
          </div>
          <div className="font-bold text-white mt-1 truncate">
            {rec.coachOfTheYearName}
          </div>
        </div>
      </div>
    </div>
  );
};
