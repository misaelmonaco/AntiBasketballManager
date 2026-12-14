import React from 'react';
import {
  ArrowUpCircle,
  Building2,
  CheckCircle2,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Store,
} from 'lucide-react';
import {
  FACILITY_DEFINITIONS,
  getFacilityUpgradeCost,
} from '../../engine/facilitiesEngine';
import { formatEuro } from '../../engine/ratings';
import {
  ClubFacilities,
  FacilityUpgradeKey,
  LeagueId,
} from '../../types';

const FACILITY_ICONS: Record<
  FacilityUpgradeKey,
  React.ComponentType<{ className?: string }>
> = {
  arenaLevel: Building2,
  trainingLevel: Dumbbell,
  medicalLevel: HeartPulse,
  youthLevel: GraduationCap,
  hospitalityLevel: Store,
};

const FACILITY_ACCENTS: Record<FacilityUpgradeKey, string> = {
  arenaLevel: 'text-orange-400 bg-orange-500/15 border-orange-500/30',
  trainingLevel: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
  medicalLevel: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
  youthLevel: 'text-purple-400 bg-purple-500/15 border-purple-500/30',
  hospitalityLevel: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
};

export const FACILITY_ARTWORK_PATHS: Record<FacilityUpgradeKey, string> = {
  arenaLevel: '/images/facilities/arena.jpg',
  trainingLevel: '/images/facilities/training.jpg',
  medicalLevel: '/images/facilities/medical.jpg',
  youthLevel: '/images/facilities/youth.jpg',
  hospitalityLevel: '/images/facilities/hospitality.jpg',
};

const FacilityArtworkSlot: React.FC<{ src: string; alt: string }> = ({
  src,
  alt,
}) => {
  const [status, setStatus] = React.useState<'loading' | 'loaded' | 'missing'>(
    'loading'
  );
  if (status === 'missing') return null;

  return (
    <div
      className={
        status === 'loaded'
          ? 'h-36 w-full rounded-xl overflow-hidden border border-white/10 bg-[#050811] relative group'
          : 'sr-only'
      }
    >
      <img
        src={src}
        alt={alt}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('missing')}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080d1a]/75 via-transparent to-transparent" />
    </div>
  );
};

interface FacilityUpgradesGridProps {
  facilities: Required<
    Pick<
      ClubFacilities,
      | 'arenaLevel'
      | 'trainingLevel'
      | 'youthLevel'
      | 'medicalLevel'
      | 'hospitalityLevel'
    >
  >;
  leagueId?: LeagueId;
  freeCap: number;
  onUpgrade: (key: FacilityUpgradeKey) => void;
}

export const FacilityUpgradesGrid: React.FC<FacilityUpgradesGridProps> = ({
  facilities,
  leagueId,
  freeCap,
  onUpgrade,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {FACILITY_DEFINITIONS.map((def) => {
        const Icon = FACILITY_ICONS[def.key];
        const accent = FACILITY_ACCENTS[def.key];
        const lvl = facilities[def.key] ?? 1;
        const isMax = lvl >= 5;
        const cost = getFacilityUpgradeCost(def.key, lvl, leagueId);
        const canAfford = freeCap >= cost;

        return (
          <div
            key={def.key}
            className="fm-card rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <FacilityArtworkSlot
                src={FACILITY_ARTWORK_PATHS[def.key]}
                alt={def.title}
              />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {def.categoryLabel}
                    </div>
                    <h3 className="text-sm font-black text-white leading-snug">
                      {def.title}
                    </h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-white/10 font-mono text-xs font-extrabold text-orange-300 shrink-0">
                  LIV {lvl}/5
                </span>
              </div>

              {/* 5-segment progress bar */}
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((step) => (
                  <div
                    key={step}
                    className={`h-2 rounded-full transition-all ${
                      step <= lvl
                        ? 'bg-gradient-to-r from-orange-500 to-amber-400 shadow-[0_0_8px_rgba(249,115,22,0.45)]'
                        : 'bg-slate-800/90'
                    }`}
                  />
                ))}
              </div>

              <p className="text-[11.5px] text-slate-400 leading-relaxed">
                {def.description}
              </p>

              <div className="fm-subcard rounded-xl p-3 space-y-1.5 text-[11px]">
                <div>
                  <span className="text-slate-400 font-semibold">
                    Effetto Attuale:{' '}
                  </span>
                  <span className="text-emerald-300 font-bold">
                    {def.levelBenefits[lvl - 1]}
                  </span>
                </div>
                {!isMax && (
                  <div className="pt-1 border-t border-white/[0.06]">
                    <span className="text-slate-400 font-semibold">
                      Prossimo Livello ({lvl + 1}/5):{' '}
                    </span>
                    <span className="text-sky-300 font-semibold">
                      {def.levelBenefits[lvl]}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
              {isMax ? (
                <div className="w-full py-2 px-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Infrastruttura al Massimo (5/5)
                </div>
              ) : (
                <>
                  <div className="text-xs">
                    <span className="text-slate-400 block text-[10px]">
                      Costo Lavori
                    </span>
                    <span
                      className={`font-mono font-extrabold ${
                        canAfford ? 'text-white' : 'text-red-400'
                      }`}
                    >
                      {formatEuro(cost)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onUpgrade(def.key)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    Potenzia a Liv. {lvl + 1}
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
