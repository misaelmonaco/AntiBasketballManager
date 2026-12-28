import { PlayPoint } from '../../types';

/** Dimensioni logiche della lavagna: l'area di gioco rispetta i 14 x 15 m reali della metà campo FIBA. */
export const BOARD_PAD = 20;
export const BOARD_W = 14 * 35 + BOARD_PAD * 2;
export const BOARD_H = 15 * 35 + BOARD_PAD * 2;

const HALF_LENGTH_M = 14;
const COURT_WIDTH_M = 15;

export type BoardTheme = 'parquet' | 'tactical';

export interface HalfCourtProjection {
  hoopPx: { x: number; y: number };
  toPx: (pt: PlayPoint) => { px: number; py: number };
  fromPx: (px: number, py: number) => PlayPoint;
}

const clampRound = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number(v.toFixed(1))));

/** Proiezione fra coordinate schema (x 50..100, y 0..100, attacco verso destra) e pixel logici. */
export function createHalfCourtProjection(w: number, h: number, pad: number): HalfCourtProjection {
  const cw = w - pad * 2;
  const ch = h - pad * 2;
  return {
    hoopPx: { x: pad + cw * (1 - 1.575 / HALF_LENGTH_M), y: pad + ch / 2 },
    toPx: (pt) => ({ px: pad + ((pt.x - 50) / 50) * cw, py: pad + (pt.y / 100) * ch }),
    fromPx: (px, py) => ({
      x: clampRound(50 + ((px - pad) / cw) * 50, 52, 96),
      y: clampRound(((py - pad) / ch) * 100, 4, 96),
    }),
  };
}

function drawParquet(ctx: CanvasRenderingContext2D, pad: number, cw: number, ch: number): void {
  const plankH = 13;
  const tones = ['#c08a52', '#c6915a', '#bb844c', '#c99660'];
  for (let row = 0; row * plankH < ch; row++) {
    const y = pad + row * plankH;
    const rowH = Math.min(plankH, pad + ch - y);
    const offset = (row * 47) % 96;
    for (let i = -1; i * 96 < cw; i++) {
      const x0 = Math.max(pad, pad + i * 96 + offset);
      const x1 = Math.min(pad + cw, pad + (i + 1) * 96 + offset);
      if (x1 <= x0) continue;
      ctx.fillStyle = tones[(row * 3 + i + 4) % tones.length];
      ctx.fillRect(x0, y, x1 - x0, rowH);
      ctx.fillStyle = 'rgba(60, 30, 8, 0.16)';
      ctx.fillRect(x1 - 0.8, y, 0.8, rowH);
    }
    ctx.fillStyle = 'rgba(60, 30, 8, 0.12)';
    ctx.fillRect(pad, y, cw, 0.8);
  }
  const light = ctx.createRadialGradient(
    pad + cw * 0.6,
    pad + ch / 2,
    ch * 0.1,
    pad + cw * 0.6,
    pad + ch / 2,
    ch * 0.8
  );
  light.addColorStop(0, 'rgba(255, 240, 214, 0.16)');
  light.addColorStop(1, 'rgba(40, 18, 4, 0.3)');
  ctx.fillStyle = light;
  ctx.fillRect(pad, pad, cw, ch);
}

function drawBoard(ctx: CanvasRenderingContext2D, pad: number, cw: number, ch: number): void {
  ctx.fillStyle = '#131a24';
  ctx.fillRect(pad, pad, cw, ch);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let m = 1; m < HALF_LENGTH_M; m++) {
    ctx.moveTo(pad + (cw * m) / HALF_LENGTH_M, pad);
    ctx.lineTo(pad + (cw * m) / HALF_LENGTH_M, pad + ch);
  }
  for (let m = 1; m < COURT_WIDTH_M; m++) {
    ctx.moveTo(pad, pad + (ch * m) / COURT_WIDTH_M);
    ctx.lineTo(pad + cw, pad + (ch * m) / COURT_WIDTH_M);
  }
  ctx.stroke();
}

/** Disegna la metà campo FIBA in scala, con canestro a destra. */
export function drawHalfCourt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pad: number,
  theme: BoardTheme
): HalfCourtProjection {
  const projection = createHalfCourtProjection(w, h, pad);
  const { hoopPx } = projection;
  const cw = w - pad * 2;
  const ch = h - pad * 2;
  const midY = pad + ch / 2;
  const right = pad + cw;
  const mx = cw / HALF_LENGTH_M;
  const my = ch / COURT_WIDTH_M;
  const isParquet = theme === 'parquet';

  ctx.fillStyle = isParquet ? '#4a2a12' : '#0b0f15';
  ctx.fillRect(0, 0, w, h);
  if (isParquet) drawParquet(ctx, pad, cw, ch);
  else drawBoard(ctx, pad, cw, ch);

  const line = isParquet ? 'rgba(255, 252, 245, 0.92)' : 'rgba(203, 213, 225, 0.62)';
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;

  // Area dei 3 secondi (5,8 x 4,9 m)
  const keyX = right - 5.8 * mx;
  const keyH = 4.9 * my;
  ctx.fillStyle = isParquet ? 'rgba(154, 52, 18, 0.5)' : 'rgba(249, 115, 22, 0.1)';
  ctx.fillRect(keyX, midY - keyH / 2, 5.8 * mx, keyH);
  ctx.strokeRect(keyX, midY - keyH / 2, 5.8 * mx, keyH);

  // Tacche rimbalzo lungo l'area
  ctx.beginPath();
  for (const d of [1.75, 2.6, 3.0, 3.85, 4.7]) {
    for (const side of [-1, 1]) {
      const y = midY + (side * keyH) / 2;
      ctx.moveTo(right - d * mx, y);
      ctx.lineTo(right - d * mx, y + side * 5);
    }
  }
  ctx.stroke();

  // Lunetta del tiro libero, con metà interna tratteggiata
  ctx.beginPath();
  ctx.arc(keyX, midY, 1.8 * my, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(keyX, midY, 1.8 * my, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.restore();

  // Arco da 3 punti (6,75 m, 0,90 m dalle linee laterali)
  const threeR = 6.75 * my;
  const cornerDy = 6.6 * my;
  const angle = Math.asin(cornerDy / threeR);
  const cornerX = hoopPx.x - Math.sqrt(threeR * threeR - cornerDy * cornerDy);
  ctx.beginPath();
  ctx.moveTo(right, midY + cornerDy);
  ctx.lineTo(cornerX, midY + cornerDy);
  ctx.arc(hoopPx.x, midY, threeR, Math.PI - angle, Math.PI + angle, false);
  ctx.lineTo(right, midY - cornerDy);
  ctx.stroke();

  // Semicerchio no-sfondamento
  ctx.beginPath();
  ctx.moveTo(hoopPx.x + 0.375 * mx, midY + 1.25 * my);
  ctx.arc(hoopPx.x, midY, 1.25 * my, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.lineTo(hoopPx.x + 0.375 * mx, midY - 1.25 * my);
  ctx.stroke();

  // Cerchio di centrocampo e perimetro
  ctx.beginPath();
  ctx.arc(pad, midY, 1.8 * my, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.strokeRect(pad, pad, cw, ch);

  // Tabellone, supporto, retina e ferro
  const boardX = right - 1.2 * mx;
  ctx.strokeStyle = isParquet ? '#1f2937' : '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(right, midY);
  ctx.lineTo(boardX, midY);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(boardX, midY - 0.9 * my);
  ctx.lineTo(boardX, midY + 0.9 * my);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(hoopPx.x, midY, 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fill();
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 3;
  ctx.stroke();

  return projection;
}
