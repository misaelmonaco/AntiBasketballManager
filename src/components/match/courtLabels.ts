export interface LabelAnchor {
  id: string;
  px: number;
  py: number;
  width: number;
  /** In mancanza di spazio la scritta si può nascondere (difensori lontani dalla palla). */
  optional: boolean;
}

export interface PlacedLabel {
  id: string;
  x: number;
  y: number;
  slot: number;
}

export const LABEL_HEIGHT = 11;
const TOKEN_RADIUS = 11;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlapArea = (a: Rect, b: Rect): number =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Posizioni provate, in ordine: sotto, sopra, a destra, a sinistra. */
function getSlots(a: LabelAnchor): { x: number; y: number }[] {
  return [
    { x: a.px - a.width / 2, y: a.py + 16 },
    { x: a.px - a.width / 2, y: a.py - 27 },
    { x: a.px + 15, y: a.py - LABEL_HEIGHT / 2 },
    { x: a.px - 15 - a.width, y: a.py - LABEL_HEIGHT / 2 },
  ];
}

/**
 * Dispone i nomi senza accavallarli tra loro né sopra i segnalini.
 * Le scritte partono dalla posizione usata nel fotogramma precedente, così non saltellano.
 */
export function placeNameLabels(
  anchors: LabelAnchor[],
  bounds: { width: number; height: number },
  previousSlots: ReadonlyMap<string, number> = new Map()
): PlacedLabel[] {
  const taken: Rect[] = [];
  const placed: PlacedLabel[] = [];
  const ordered = [...anchors].sort((a, b) => Number(a.optional) - Number(b.optional));

  for (const anchor of ordered) {
    const tokens = anchors
      .filter((o) => o.id !== anchor.id)
      .map((o) => ({
        x: o.px - TOKEN_RADIUS,
        y: o.py - TOKEN_RADIUS,
        w: TOKEN_RADIUS * 2,
        h: TOKEN_RADIUS * 2,
      }));
    const previous = previousSlots.get(anchor.id);
    const options = getSlots(anchor)
      .map((slot, index) => {
        const rect: Rect = { ...slot, w: anchor.width, h: LABEL_HEIGHT };
        const outside =
          rect.x < 0 ||
          rect.y < 0 ||
          rect.x + rect.w > bounds.width ||
          rect.y + rect.h > bounds.height;
        const onLabels = taken.reduce((sum, o) => sum + overlapArea(rect, o), 0);
        const onTokens = tokens.reduce((sum, o) => sum + overlapArea(rect, o), 0);
        return { index, rect, onLabels, cost: onLabels * 3 + onTokens + (outside ? 1000 : 0) };
      })
      .sort(
        (a, b) =>
          a.cost - b.cost ||
          Number(b.index === previous) - Number(a.index === previous) ||
          a.index - b.index
      );
    const best = options[0];
    if (anchor.optional && best.cost > 40) continue;
    taken.push(best.rect);
    placed.push({ id: anchor.id, x: best.rect.x, y: best.rect.y, slot: best.index });
  }
  return placed;
}
