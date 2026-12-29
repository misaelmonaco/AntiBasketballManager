import React from 'react';
import { Award, LogOut, Save } from 'lucide-react';
import { getCoachPreset } from '../../engine/managerEngine';
import { getCoachTitle, getXpForNextLevel, MAX_COACH_LEVEL } from '../../engine/managerSkillTree';
import { ManagerAvatarConfig, ManagerProfile, Nationality } from '../../types';
import { COUNTRY_NAMES, CountryFlag } from '../CountryFlag';
import { ManagerAvatar } from '../ManagerAvatar';

interface CoachPreviewSidebarProps {
  baseProfile: ManagerProfile;
  firstName: string;
  lastName: string;
  age: number;
  nationality: Nationality;
  avatar: ManagerAvatarConfig;
  primaryColor: string;
  onCancel: () => void;
  onSave: () => void;
  /** Presente solo se si allena una squadra. */
  onResign?: () => void;
}

export const CoachPreviewSidebar: React.FC<CoachPreviewSidebarProps> = ({
  baseProfile,
  firstName,
  lastName,
  age,
  nationality,
  avatar,
  primaryColor,
  onCancel,
  onSave,
  onResign,
}) => {
  const wins = baseProfile.careerWins ?? 0;
  const losses = baseProfile.careerLosses ?? 0;
  const totalGames = wins + losses;
  const winPct = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;

  const coachLvl = baseProfile.level ?? 1;
  const xpNeed = getXpForNextLevel(coachLvl);
  const curXp = baseProfile.xp ?? 0;
  const pct =
    coachLvl >= MAX_COACH_LEVEL || xpNeed <= 0
      ? 100
      : Math.min(100, Math.round((curXp / xpNeed) * 100));

  return (
    <aside className="lg:col-span-4 bg-[#060913]/95 border-t lg:border-t-0 lg:border-l border-white/10 p-6 flex flex-col justify-between gap-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-orange-400">
            Anteprima Card Coach
          </span>
          <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/30 font-mono text-[11px] font-bold text-orange-300">
            Rep. {baseProfile.reputation}/100
          </span>
        </div>

        <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-white/15 shadow-xl bg-slate-900">
          <img
            src="/images/main-menu-bg.jpg"
            alt="Anteprima Spogliatoio"
            className="absolute inset-0 w-full h-full object-cover object-left"
          />
          <img
            src={getCoachPreset(avatar.coachPresetId).imagePath}
            alt="Coach"
            className="absolute inset-0 w-full h-full object-cover object-left drop-shadow-[0_12px_18px_rgba(0,0,0,0.7)]"
          />
        </div>

        <div className="fm-subcard rounded-2xl p-3.5 flex items-center gap-3">
          <ManagerAvatar avatar={avatar} clubColor={primaryColor} size="lg" />
          <div className="min-w-0">
            <div className="font-display text-base font-bold text-white truncate">
              {firstName || 'Coach'} {lastName || 'Rossi'}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
              <CountryFlag nationality={nationality} size="sm" />
              <span className="truncate">{COUNTRY_NAMES[nationality]}</span>
              <span>•</span>
              <span className="font-mono">{age}a</span>
            </div>
          </div>
        </div>

        <div className="fm-subcard rounded-2xl p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5 font-semibold">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              Lv {coachLvl} • {getCoachTitle(coachLvl)}
            </span>
            <span className="font-mono font-bold text-amber-300">
              {coachLvl >= MAX_COACH_LEVEL ? 'MAX' : `${curXp} / ${xpNeed} XP`}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-950 border border-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-orange-500 transition-[width]"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500">
            Ogni livello sblocca +1 Punto Abilità e +1 Punto Albero (bonus ogni 10 livelli e per ogni trofeo).
          </div>

          <div className="pt-2 border-t border-white/[0.06] grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-[11px] text-slate-500">Bilancio</div>
              <div className="font-mono font-bold text-white">
                {wins}V-{losses}P
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">% Vittorie</div>
              <div className="font-mono font-bold text-sky-300">{winPct}%</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Trofei</div>
              <div className="font-mono font-bold text-amber-400">
                {baseProfile.trophiesWon ?? 0}
              </div>
            </div>
          </div>
        </div>
      </div>

      {onResign && (
        <button
          type="button"
          onClick={onResign}
          title="Lascia la panchina e passa in Modalità Osservatore per candidarti altrove"
          className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Dimettiti dalla panchina
        </button>
      )}

      <div className="w-full flex items-center gap-2.5 pt-3 border-t border-white/10">
        <button
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
        >
          Annulla
        </button>
        <button
          onClick={onSave}
          className="fm-btn-primary flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Salva Tesserino
        </button>
      </div>
    </aside>
  );
};
