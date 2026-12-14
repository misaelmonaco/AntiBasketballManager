import React from 'react';
import { Award, Brain, Shield, Sparkles } from 'lucide-react';
import {
  generateOpponentCoachForTeam,
  getCoachPortraitUrl,
  getOpponentCoachTacticalAdvice,
} from '../../engine/opponentCoachesEngine';
import { OpponentCoachProfile, Team } from '../../types';
import { CountryFlag } from '../CountryFlag';

interface OpponentCoachCardProps {
  team: Team;
  compact?: boolean;
}

export const OpponentCoachCard: React.FC<OpponentCoachCardProps> = ({
  team,
  compact = false,
}) => {
  const coach: OpponentCoachProfile =
    team.headCoach ??
    generateOpponentCoachForTeam({
      teamId: team.id,
      prestige: team.prestige,
      leagueId: team.leagueId,
      tactics: team.tactics,
    });

  const portraitSrc = getCoachPortraitUrl(coach.portraitId, compact);
  const advice = getOpponentCoachTacticalAdvice(coach, team.shortName);

  if (compact) {
    return (
      <div className="fm-subcard rounded-xl p-3 flex items-center gap-3 border border-white/10">
        <img
          src={portraitSrc}
          alt={`Coach ${coach.lastName}`}
          className="w-11 h-11 rounded-xl object-cover border border-white/15 shrink-0 bg-slate-900"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-black text-white truncate">
            <CountryFlag nationality={coach.nationality} size="sm" />
            <span className="truncate">
              Coach {coach.firstName} {coach.lastName}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-500/35 font-mono text-[10px] text-orange-300">
              VAL {coach.rating}
            </span>
          </div>
          <div className="text-[11px] text-sky-300 font-semibold truncate mt-0.5">
            {coach.styleLabel} • {coach.signatureTrait}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fm-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <img
              src={portraitSrc}
              alt={`Coach ${coach.firstName} ${coach.lastName}`}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white/15 shadow-xl bg-slate-900"
            />
            <span className="absolute -bottom-1.5 -right-1.5 px-2 py-0.5 rounded-lg bg-orange-500 text-slate-950 font-mono text-[10px] font-black shadow">
              OVR {coach.rating}
            </span>
          </div>

          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400 flex items-center gap-1">
              <Award className="w-3.5 h-3.5" />
              Head Coach Avversario
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <CountryFlag nationality={coach.nationality} size="sm" />
              <h3 className="text-lg font-black text-white">
                {coach.firstName} {coach.lastName}
              </h3>
              <span className="text-xs text-slate-400 font-mono">
                ({coach.age} anni)
              </span>
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/35 text-[11px] font-bold text-sky-200">
              <Brain className="w-3 h-3 text-sky-400" />
              {coach.styleLabel}
            </div>
          </div>
        </div>

        {/* 3 Tactical Pillars */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="fm-subcard rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">
              Attacco
            </div>
            <div className="font-mono text-sm font-black text-orange-300">
              {coach.offenseRating}/20
            </div>
          </div>
          <div className="fm-subcard rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">
              Difesa
            </div>
            <div className="font-mono text-sm font-black text-emerald-300">
              {coach.defenseRating}/20
            </div>
          </div>
          <div className="fm-subcard rounded-xl px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">
              Clutch
            </div>
            <div className="font-mono text-sm font-black text-amber-300">
              {coach.clutchRating}/20
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="fm-subcard rounded-xl p-3 flex items-start gap-2">
          <Shield className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-white">Marchio di Fabbrica</div>
            <div className="text-slate-300 text-[11.5px] mt-0.5">
              {coach.signatureTrait}
            </div>
          </div>
        </div>
        <div className="fm-subcard rounded-xl p-3 flex items-start gap-2 border border-sky-500/20">
          <Sparkles className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-sky-200">Nota Tattica del tuo Vice</div>
            <div className="text-slate-300 text-[11.5px] mt-0.5 leading-snug">
              {advice}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
