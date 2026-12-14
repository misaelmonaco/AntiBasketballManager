import React, { useId } from 'react';

interface ClubBadgeProps {
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

/**
 * Scudetto vettoriale stile FM26 / Modern Broadcast con riflesso speculare e bordo metallico
 */
export const ClubBadge: React.FC<ClubBadgeProps> = ({
  shortName,
  primaryColor,
  secondaryColor,
  size = 'md',
}) => {
  const uid = useId().replace(/:/g, '');

  const config =
    size === 'xs'
      ? { box: 'w-7 h-7', text: 'text-[8.5px] px-1 py-[1px]' }
      : size === 'sm'
      ? { box: 'w-9 h-9', text: 'text-[10px] px-1.5 py-0.5' }
      : size === 'lg'
      ? { box: 'w-14 h-14', text: 'text-xs px-2 py-0.5' }
      : size === 'xl'
      ? { box: 'w-20 h-20', text: 'text-base px-2.5 py-1' }
      : { box: 'w-11 h-11', text: 'text-[11px] px-1.5 py-0.5' };

  return (
    <div
      className={`${config.box} relative flex items-center justify-center shrink-0 select-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)]`}
    >
      <svg
        viewBox="0 0 64 72"
        className="absolute inset-0 w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`shield-${uid}`}>
            <path d="M32 3 L58 12 V34 C58 51 46.5 62.5 32 69 C17.5 62.5 6 51 6 34 V12 Z" />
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
          {/* Diagonal secondary half */}
          <polygon points="64,0 64,72 10,72 48,0" fill={secondaryColor} />
          {/* Thin accent sash */}
          <polygon points="44,0 49,0 11,72 6,72" fill="rgba(255,255,255,0.22)" />
          {/* Top basketball seam arc */}
          <path
            d="M12 18 Q32 28 52 18"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.5"
          />
          {/* Specular sheen */}
          <rect x="0" y="0" width="64" height="72" fill={`url(#sheen-${uid})`} />
        </g>

        {/* Outer metallic shield border */}
        <path
          d="M32 3 L58 12 V34 C58 51 46.5 62.5 32 69 C17.5 62.5 6 51 6 34 V12 Z"
          fill="none"
          stroke={`url(#rim-${uid})`}
          strokeWidth="2.4"
        />
        {/* Inner hairline */}
        <path
          d="M32 6.2 L55 14.2 V33.8 C55 48.8 44.8 59.5 32 65.5 C19.2 59.5 9 48.8 9 33.8 V14.2 Z"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1"
        />
      </svg>

      {/* Monogram Plate */}
      <span
        className={`relative z-10 ${config.text} rounded-md bg-slate-950/88 border border-white/20 font-broadcast font-black uppercase tracking-wider text-white shadow-[0_2px_6px_rgba(0,0,0,0.75)] leading-none backdrop-blur-[2px]`}
      >
        {shortName}
      </span>
    </div>
  );
};
