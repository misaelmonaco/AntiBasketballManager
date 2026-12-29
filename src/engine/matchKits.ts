/** Colori delle maglie in campo: se le due squadre si somigliano, gli ospiti cambiano divisa. */
export interface MatchKit {
  shirt: string;
  number: string;
}

interface ClubColors {
  primaryColor: string;
  secondaryColor: string;
}

const NEUTRAL_LIGHT = '#f8fafc';
const NEUTRAL_DARK = '#111827';

/** Distanza minima (OKLab) perché due maglie si distinguano a colpo d'occhio. */
const MIN_SHIRT_DISTANCE = 0.24;
const MIN_NUMBER_CONTRAST = 3;

function toLinearRgb(hex: string): [number, number, number] {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  const value = Number.parseInt(full.slice(0, 6), 16);
  const safe = Number.isFinite(value) ? value : 0x64748b;
  const channel = (shift: number) => {
    const c = ((safe >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel(16), channel(8), channel(0)];
}

function toOklab(hex: string): [number, number, number] {
  const [r, g, b] = toLinearRgb(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function getColorDistance(a: string, b: string): number {
  const x = toOklab(a);
  const y = toOklab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

export function getContrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = toLinearRgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function buildKit(shirt: string, club: ClubColors): MatchKit {
  const number = [club.secondaryColor, club.primaryColor].find(
    (c) => getContrastRatio(c, shirt) >= MIN_NUMBER_CONTRAST
  );
  if (number) return { shirt, number };
  return {
    shirt,
    number:
      getContrastRatio(NEUTRAL_LIGHT, shirt) >= getContrastRatio(NEUTRAL_DARK, shirt)
        ? NEUTRAL_LIGHT
        : NEUTRAL_DARK,
  };
}

/** Prima divisa del club, con il numero sempre leggibile sul colore della maglia. */
export function getClubKit(club: ClubColors): MatchKit {
  return buildKit(club.primaryColor, club);
}

/** La squadra di casa tiene il primo colore; gli ospiti passano al secondo, poi al bianco o allo scuro. */
export function getMatchKits(home: ClubColors, away: ClubColors): { home: MatchKit; away: MatchKit } {
  const homeShirt = home.primaryColor;
  const awayShirt =
    [away.primaryColor, away.secondaryColor, NEUTRAL_LIGHT].find(
      (c) => getColorDistance(c, homeShirt) >= MIN_SHIRT_DISTANCE
    ) ?? NEUTRAL_DARK;
  return { home: buildKit(homeShirt, home), away: buildKit(awayShirt, away) };
}
