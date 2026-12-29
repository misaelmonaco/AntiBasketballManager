import React, { useId } from 'react';
import {
  CREST_BALL_SEAMS,
  CREST_OUTLINES,
  CREST_PATTERN_PATHS,
  getClubCrest,
} from '../engine/clubCrest';

interface ClubBadgeProps {
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

/**
 * Stemma vettoriale del club: forma e disegno vengono dalla sigla, i colori sono quelli sociali.
 * Nella misura più piccola la sigla non ci sta senza coprire lo stemma, quindi resta solo il disegno.
 */
export const ClubBadge: React.FC<ClubBadgeProps> = ({
  shortName,
  primaryColor,
  secondaryColor,
  size = 'md',
}) => {
  const uid = useId().replace(/:/g, '');
  const { shape, pattern } = getClubCrest(shortName);
  const outline = CREST_OUTLINES[shape];

  const config =
    size === 'xs'
      ? { box: 'w-7 h-7', text: null }
      : size === 'sm'
      ? { box: 'w-9 h-9', text: 'text-[11px] px-1 py-px translate-y-2.5' }
      : size === 'lg'
      ? { box: 'w-14 h-14', text: 'text-xs px-2 py-0.5' }
      : size === 'xl'
      ? { box: 'w-20 h-20', text: 'text-base px-2.5 py-1' }
      : { box: 'w-11 h-11', text: 'text-[11px] px-1.5 py-0.5' };

  return (
    <div
      title={shortName}
      className={`${config.box} relative flex items-center justify-center shrink-0 select-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)]`}
    >
      <svg
        viewBox="0 0 64 72"
        className="absolute inset-0 w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`shield-${uid}`}>
            <path d={outline} />
          </clipPath>
          <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id={`rim-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#cbd5e1" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0.8" />
          </linearGradient>
        </defs>

        <g clipPath={`url(#shield-${uid})`}>
          {/* Base primary color */}
          <rect x="0" y="0" width="64" height="72" fill={primaryColor} />
          {/* Disegno nel secondo colore */}
          <path d={CREST_PATTERN_PATHS[pattern]} fill={secondaryColor} />
          {shape === 'pallone' && (
            <>
              <path d={CREST_BALL_SEAMS} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="3.6" />
              <path d={CREST_BALL_SEAMS} fill="none" stroke="#0f172a" strokeWidth="1.8" />
            </>
          )}
          {/* Specular sheen */}
          <rect x="0" y="0" width="64" height="72" fill={`url(#sheen-${uid})`} />
        </g>

        {/* Outer metallic shield border */}
        <path
          d={outline}
          fill="none"
          stroke={`url(#rim-${uid})`}
          strokeWidth="2.4"
        />
      </svg>

      {/* Monogram Plate */}
      {config.text && (
        <span
          className={`relative z-10 ${config.text} rounded-md bg-slate-950/88 border border-white/20 font-broadcast font-black uppercase tracking-wider text-white shadow-[0_2px_6px_rgba(0,0,0,0.75)] leading-none backdrop-blur-[2px]`}
        >
          {shortName}
        </span>
      )}
    </div>
  );
};
