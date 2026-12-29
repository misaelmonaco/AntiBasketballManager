import React, { useId } from 'react';
import { getShirtName } from '../engine/jerseyNumbers';
import { getClubKit, MatchKit } from '../engine/matchKits';
import { Player, Team } from '../types';

const SHIRT =
  'M29 5 C31 17 38 25 50 25 C62 25 69 17 71 5 L83 8 C81 22 84 34 94 40 V104 Q50 112 6 104 V40 C16 34 19 22 17 8 Z';
const TRIM =
  'M29 5 C31 17 38 25 50 25 C62 25 69 17 71 5 M83 8 C81 22 84 34 94 40 M17 8 C19 22 16 34 6 40';
const FREE_AGENT_COLORS = { primaryColor: '#334155', secondaryColor: '#cbd5e1' };

interface PlayerJerseyProps {
  player: Pick<Player, 'firstName' | 'lastName' | 'jerseyNumber'>;
  /** Senza squadra (svincolato) la maglia è grigia. */
  team?: Pick<Team, 'primaryColor' | 'secondaryColor'> | null;
  /** Divisa già scelta, per esempio quella da trasferta. */
  kit?: MatchKit;
  /** `lg` porta anche il cognome; `sm` solo il numero, perché il nome è scritto accanto. */
  size?: 'sm' | 'lg';
}

export const PlayerJersey: React.FC<PlayerJerseyProps> = ({ player, team, kit, size = 'sm' }) => {
  const uid = useId().replace(/:/g, '');
  const colors = kit ?? getClubKit(team ?? FREE_AGENT_COLORS);
  const large = size === 'lg';
  const name = getShirtName(player.lastName);

  return (
    <svg
      viewBox="0 0 100 112"
      role="img"
      aria-label={`Maglia numero ${player.jerseyNumber} di ${player.firstName} ${player.lastName}`}
      className={`${large ? 'w-28 h-32' : 'w-9 h-10'} shrink-0 select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]`}
    >
      <defs>
        <linearGradient id={`fold-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.3" />
          <stop offset="28%" stopColor="#ffffff" stopOpacity="0.1" />
          <stop offset="70%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <path d={SHIRT} fill={colors.shirt} />
      <path d={SHIRT} fill={`url(#fold-${uid})`} />
      <path d={SHIRT} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={large ? 1.2 : 3} />
      <path d={TRIM} fill="none" stroke={colors.number} strokeWidth={large ? 3.5 : 6} />
      {large && (
        <text
          x="50"
          y="45"
          textAnchor="middle"
          fill={colors.number}
          fontSize="11"
          className="font-broadcast font-bold"
          {...(name.length > 13 ? { textLength: 76, lengthAdjust: 'spacingAndGlyphs' as const } : {})}
        >
          {name}
        </text>
      )}
      <text
        x="50"
        y={large ? 90 : 84}
        textAnchor="middle"
        fill={colors.number}
        fontSize={large ? 48 : 52}
        className="font-broadcast font-black"
      >
        {player.jerseyNumber}
      </text>
    </svg>
  );
};
