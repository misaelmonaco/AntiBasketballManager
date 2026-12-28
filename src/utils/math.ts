export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function randBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function pickWeighted<T>(items: T[], weights: number[]): T {
  const safeW = (w: number | undefined) =>
    typeof w === 'number' && Number.isFinite(w) && w > 0.01 ? w : 0.01;
  const total = weights.reduce((a, b) => a + safeW(b), 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= safeW(weights[i]);
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}
