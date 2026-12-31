import React, { useId } from 'react';
import { ManagerAvatarConfig, ManagerFaceShape } from '../../types';

/** Schiarisce (amount > 0) o scurisce (amount < 0) un colore esadecimale. */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = amount > 0 ? 255 : 0;
  const mix = (c: number) => Math.round(c + (target - c) * Math.abs(amount));
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

const FACE_PATHS: Record<ManagerFaceShape, string> = {
  oval: 'M30 40 C30 23 38 16 50 16 C62 16 70 23 70 40 C70 54 61 67 50 67 C39 67 30 54 30 40 Z',
  round: 'M29 41 C29 23 38 16 50 16 C62 16 71 23 71 41 C71 57 62 65 50 65 C38 65 29 57 29 41 Z',
  square:
    'M30 40 C30 23 38 16 50 16 C62 16 70 23 70 40 L69 53 C67 60 60 67 50 67 C40 67 33 60 31 53 Z',
};

const BODY = 'M8 101 C8 82 20 77 36 73 L64 73 C80 77 92 82 92 101 Z';
const BEARD =
  'M26 40 L32.5 42 C33.5 50 37 53 42 52.5 C46 50.5 54 50.5 58 52.5 C63 53 66.5 50 67.5 42 L74 40 L74 72 L26 72 Z';
const MUSTACHE = 'M41.5 55 C43 51.5 47 50.8 50 52 C53 50.8 57 51.5 58.5 55 C55 54.6 53 54 50 54 C47 54 45 54.6 41.5 55 Z';

const Outfit: React.FC<{ outfit: ManagerAvatarConfig['outfit']; clubColor: string }> = ({
  outfit,
  clubColor,
}) => {
  switch (outfit) {
    case 'suit':
      return (
        <g>
          <path d={BODY} fill="#1e293b" />
          <path d="M39 72 L61 72 L50 101 Z" fill="#f8fafc" />
          <path d="M47.5 77 L52.5 77 L54.5 95 L50 101 L45.5 95 Z" fill={clubColor} />
          <path d="M47 75 L53 75 L52 79 L48 79 Z" fill={shade(clubColor, -0.25)} />
          <path d="M38 72 L50 101 L39 101 L30 82 L35 80 L31 77 Z" fill="#0f172a" />
          <path d="M62 72 L50 101 L61 101 L70 82 L65 80 L69 77 Z" fill="#0f172a" />
        </g>
      );
    case 'blazer':
      return (
        <g>
          <path d={BODY} fill="#475569" />
          <path d="M38 72 L62 72 L52 101 L48 101 Z" fill="#e2e8f0" />
          <path d="M39 71 L50 84 L44 88 L36 75 Z" fill="#f8fafc" />
          <path d="M61 71 L50 84 L56 88 L64 75 Z" fill="#f8fafc" />
          <path d="M36 73 L48 101 L38 101 L29 82 L34 80 L30 77 Z" fill="#334155" />
          <path d="M64 73 L52 101 L62 101 L71 82 L66 80 L70 77 Z" fill="#334155" />
        </g>
      );
    case 'polo':
      return (
        <g>
          <path d={BODY} fill={clubColor} />
          <path d="M47.5 80 H52.5 V96 H47.5 Z" fill={shade(clubColor, -0.25)} />
          <circle cx="50" cy="85" r="0.9" fill="#f8fafc" />
          <circle cx="50" cy="91" r="0.9" fill="#f8fafc" />
          <path d="M38 71 L50 82 L43 87 L34 75 Z" fill={shade(clubColor, 0.18)} />
          <path d="M62 71 L50 82 L57 87 L66 75 Z" fill={shade(clubColor, 0.18)} />
        </g>
      );
    case 'tracksuit':
      return (
        <g>
          <path d={BODY} fill={shade(clubColor, -0.35)} />
          <path d="M20 78 C15 82 13 90 13 101 L20 101 C20 91 21 84 26 76 Z" fill={clubColor} />
          <path d="M80 78 C85 82 87 90 87 101 L80 101 C80 91 79 84 74 76 Z" fill={clubColor} />
          <path d="M37 69 C41 76 59 76 63 69 L66 77 C58 84 42 84 34 77 Z" fill={clubColor} />
          <path d="M50 76 V101" stroke="#e2e8f0" strokeWidth="1.4" />
          <path d="M50 82 V86" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case 'sweater':
      return (
        <g>
          <path d={BODY} fill="#27272a" />
          <path d="M39 64 C44 69 56 69 61 64 L63 77 C56 82 44 82 37 77 Z" fill="#3f3f46" />
          <path d="M38 71 C44 76 56 76 62 71" stroke="#27272a" strokeWidth="1" fill="none" />
        </g>
      );
  }
};

const Hair: React.FC<{ style: ManagerAvatarConfig['hairStyle']; color: string }> = ({
  style,
  color,
}) => {
  const light = shade(color, 0.22);
  switch (style) {
    case 'buzz':
      return (
        <path
          d="M29.5 38 C29 20 38 14.5 50 14.5 C62 14.5 71 20 70.5 38 C69 30 65 26 60 25 C54 23.5 46 23.5 40 25 C35 26 31 30 29.5 38 Z"
          fill={color}
          fillOpacity="0.78"
        />
      );
    case 'short':
      return (
        <g>
          <path
            d="M29 42 C26 20 36 11 50 11 C64 11 74 20 71 42 L69 41 C69 33 66 28 62 26 C54 24 46 24 38 26 C34 28 31 33 31 41 Z"
            fill={color}
          />
          <path d="M38 18 C44 14.5 54 14 61 17" stroke={light} strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'classic':
      return (
        <g>
          <path
            d="M28.5 43 C24 20 35 9 52 9 C69 9 76 21 71.5 43 L69.5 41 C69 34 67 29 63 27 C54 28 44 26 39 20 C38 27 32 31 30.5 41 Z"
            fill={color}
          />
          <path d="M42 19 C50 23 59 23 66 24 M43 14 C52 15 61 16 67 21" stroke={light} strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'slicked':
      return (
        <g>
          <path
            d="M29 43 C25 20 36 9.5 50 9.5 C64 9.5 75 20 71 43 L69.5 40 C69 31 67 26 63 22.5 C56 19 44 19 37 22.5 C33 26 31 31 30.5 40 Z"
            fill={color}
          />
          <path d="M42 19.5 C42 15 44 12.5 46 11.5 M50 18.8 V11 M58 19.5 C58 15 56 12.5 54 11.5" stroke={light} strokeWidth="1.1" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'curly':
      return (
        <g fill={color}>
          <path d="M29 41 C27 22 36 14 50 14 C64 14 73 22 71 41 C68 30 62 26 50 25 C38 26 32 30 29 41 Z" />
          {[
            [30, 33, 4.5], [31, 26, 5.5], [36, 19, 6], [43, 15, 6.2], [51, 13.5, 6.4], [59, 15.5, 6.2],
            [65, 20, 6], [69, 27, 5.5], [70, 34, 4.5], [41, 24, 4], [49, 23, 4.2], [57, 24, 4],
          ].map(([cx, cy, r]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
          ))}
          <path d="M39 16 a4 4 0 0 1 6 -2 M50 11 a4 4 0 0 1 6 2 M61 18 a4 4 0 0 1 4 4" stroke={light} strokeWidth="1.1" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'long':
      return (
        <path
          d="M28 52 C24 24 37 10 50 11 C63 10 76 24 72 52 C70 40 64 29 51 19 C38 29 31 40 28 52 Z"
          fill={color}
        />
      );
    case 'receding':
      return (
        <g fill={color}>
          <path d="M29 44 C26 34 28 25 35.5 20 C34 27 33 33 32 41 Z" />
          <path d="M71 44 C74 34 72 25 64.5 20 C66 27 67 33 68 41 Z" />
          <path d="M38 19 C43 12.5 57 12.5 62 19 C56 17.2 44 17.2 38 19 Z" fillOpacity="0.8" />
        </g>
      );
    case 'bald':
      return (
        <path d="M40 21 C43 18.5 47 18 50 18.2" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="2" fill="none" strokeLinecap="round" />
      );
  }
};

/** Ritratto disegnato dell'allenatore: ogni tratto della configurazione cambia l'immagine. */
export const CoachPortraitSvg: React.FC<{
  avatar: ManagerAvatarConfig;
  clubColor: string;
  size: number;
}> = ({ avatar, clubColor, size }) => {
  const id = useId();
  const { skinTone, hairColor, beardStyle } = avatar;
  const face = FACE_PATHS[avatar.faceShape ?? 'oval'];
  const skinDark = shade(skinTone, -0.2);
  const brow = shade(hairColor, -0.25);
  const lips = shade(skinTone, -0.38);

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="block" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={shade(skinTone, 0.12)} />
          <stop offset="1" stopColor={shade(skinTone, -0.1)} />
        </linearGradient>
        <radialGradient id={`${id}-bg`} cx="0.5" cy="0.4" r="0.7">
          <stop offset="0" stopColor={clubColor} stopOpacity="0.38" />
          <stop offset="1" stopColor={clubColor} stopOpacity="0.04" />
        </radialGradient>
        <clipPath id={`${id}-face`}>
          <path d={face} />
        </clipPath>
      </defs>

      <rect width="100" height="100" fill={`url(#${id}-bg)`} />
      {avatar.hairStyle === 'long' && (
        <path
          d="M26 40 C23 16 37 8 50 9 C63 8 77 16 74 40 C75 55 75 66 71 76 L29 76 C25 66 25 55 26 40 Z"
          fill={shade(hairColor, -0.22)}
        />
      )}

      <path d="M42 56 H58 V72 C56 79 44 79 42 72 Z" fill={skinTone} />
      <path d="M42 62 C46 70 54 70 58 62 V67 C54 74 46 74 42 67 Z" fill={skinDark} fillOpacity="0.75" />
      <Outfit outfit={avatar.outfit} clubColor={clubColor} />

      <ellipse cx="29.5" cy="43" rx="3.4" ry="5" fill={skinTone} />
      <ellipse cx="70.5" cy="43" rx="3.4" ry="5" fill={skinDark} />
      <path d={face} fill={`url(#${id}-skin)`} />

      <g clipPath={`url(#${id}-face)`}>
        {beardStyle === 'stubble' && <path d={BEARD} fill={hairColor} fillOpacity="0.3" />}
        {beardStyle === 'full' && <path d={BEARD} fill={hairColor} />}
        {beardStyle === 'goatee' && (
          <path
            d="M41.5 54 L44 54 C44 58 45 60 50 60 C55 60 56 58 56 54 L58.5 54 C59.5 61 57 68 50 68 C43 68 40.5 61 41.5 54 Z"
            fill={hairColor}
          />
        )}
      </g>
      {(beardStyle === 'mustache' || beardStyle === 'goatee' || beardStyle === 'full') && (
        <path d={MUSTACHE} fill={hairColor} />
      )}

      <path d="M36 37 C38.5 34.8 42.5 34.8 45.5 36.6" stroke={brow} strokeWidth="1.9" strokeLinecap="round" fill="none" />
      <path d="M54.5 36.6 C57.5 34.8 61.5 34.8 64 37" stroke={brow} strokeWidth="1.9" strokeLinecap="round" fill="none" />
      {[41, 59].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="41.5" rx="3.5" ry="2.2" fill="#f8fafc" />
          <circle cx={x} cy="41.5" r="1.9" fill="#3b2a1e" />
          <circle cx={x + 0.6} cy="40.9" r="0.55" fill="#ffffff" />
          <path d={`M${x - 3.8} 41 C${x - 2} 38.8 ${x + 2} 38.8 ${x + 3.8} 41`} stroke="#1c1917" strokeWidth="1" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d="M49.5 42 C49 45.5 47 48 47.2 49 C48.5 50.4 51.5 50.4 52.8 49" stroke={skinDark} strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path d="M44.5 56.8 C47 56 53 56 55.5 56.8 C53.5 59.4 46.5 59.4 44.5 56.8 Z" fill={beardStyle === 'full' ? '#b4655a' : lips} fillOpacity="0.9" />

      <Hair style={avatar.hairStyle} color={hairColor} />

      {avatar.glasses && (
        <g stroke="#111827" strokeWidth="1.5" fill="#ffffff" fillOpacity="0.14">
          <rect x="34.5" y="37.6" width="13" height="8.6" rx="3" />
          <rect x="52.5" y="37.6" width="13" height="8.6" rx="3" />
          <path d="M47.5 41 C49 40 51 40 52.5 41 M34.5 40.5 L30.5 40 M65.5 40.5 L69.5 40" fill="none" />
        </g>
      )}
    </svg>
  );
};
