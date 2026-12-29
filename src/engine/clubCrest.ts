/** Forma e disegno dello stemma: dipendono solo dalla sigla, quindi sono fissi e uguali in ogni schermata. */
export const CREST_SHAPES = [
  'scudo',
  'cerchio',
  'pallone',
  'rombo',
  'esagono',
  'gonfalone',
  'scudoSvizzero',
  'scudoFrancese',
] as const;

export const CREST_PATTERNS = [
  'diagonale',
  'meta',
  'pali',
  'fascia',
  'punta',
  'quarti',
] as const;

export type CrestShape = (typeof CREST_SHAPES)[number];
export type CrestPattern = (typeof CREST_PATTERNS)[number];

export interface ClubCrest {
  shape: CrestShape;
  pattern: CrestPattern;
}

/** Scelto perché nello stesso campionato non ci siano due stemmi uguali con gli stessi colori. */
const CREST_SEED = 2695;

function hashCode(text: string): number {
  let h = 2166136261 ^ CREST_SEED;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export function getClubCrest(shortName: string): ClubCrest {
  const code = hashCode(shortName.trim().toUpperCase());
  return {
    shape: CREST_SHAPES[code % CREST_SHAPES.length],
    pattern: CREST_PATTERNS[Math.floor(code / CREST_SHAPES.length) % CREST_PATTERNS.length],
  };
}

/** Contorni in un riquadro 64x72, usati sia dall'SVG sia dal logo a centrocampo. */
export const CREST_OUTLINES: Record<CrestShape, string> = {
  scudo: 'M32 3 L58 12 V34 C58 51 46.5 62.5 32 69 C17.5 62.5 6 51 6 34 V12 Z',
  cerchio: 'M32 6 A30 30 0 0 1 32 66 A30 30 0 0 1 32 6 Z',
  pallone: 'M32 6 A30 30 0 0 1 32 66 A30 30 0 0 1 32 6 Z',
  rombo:
    'M35 4.5 L60.5 33 Q63 36 60.5 39 L35 67.5 Q32 70.5 29 67.5 L3.5 39 Q1 36 3.5 33 L29 4.5 Q32 1.5 35 4.5 Z',
  esagono: 'M32 3 L60 19 V53 L32 69 L4 53 V19 Z',
  gonfalone: 'M7 4 H57 V69 L32 57 L7 69 Z',
  scudoSvizzero: 'M6 6 Q20 12 32 4 Q44 12 58 6 V36 C58 54 46 62 32 69 C18 62 6 54 6 36 Z',
  scudoFrancese:
    'M7 5 H57 V52 Q57 60 49 60 H43 Q35 60 32 69 Q29 60 21 60 H15 Q7 60 7 52 Z',
};

/** Zone nel secondo colore del club, da ritagliare dentro il contorno. */
export const CREST_PATTERN_PATHS: Record<CrestPattern, string> = {
  diagonale: 'M48 0 H64 V72 H10 Z',
  meta: 'M32 0 H64 V72 H32 Z',
  pali: 'M10 0 H19 V72 H10 Z M27.5 0 H36.5 V72 H27.5 Z M45 0 H54 V72 H45 Z',
  fascia: 'M0 22 H64 V50 H0 Z',
  punta: 'M0 72 V46 L32 18 L64 46 V72 Z',
  quarti: 'M32 0 H64 V36 H32 Z M0 36 H32 V72 H0 Z',
};

/** Cuciture della forma a pallone. */
export const CREST_BALL_SEAMS =
  'M32 6 V66 M2 36 H62 M11 15 Q25 36 11 57 M53 15 Q39 36 53 57';
