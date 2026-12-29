import React, { useEffect, useRef, useState } from 'react';
import { MatchState } from '../types';
import {
  Vec2,
  clamp01,
  computePlayKeyframes,
  drawFibaCourtFloor,
  easeInOutCubic,
  getActiveSchemeName,
} from '../engine/courtPlaybook';
import {
  RecordedShot,
  drawBallTrail,
  drawCourtBasketball,
  drawMovementArrows,
  CourtNameTag,
  drawPlayerCircle,
  drawPlayerNames,
  drawRimFlash,
  drawScreenRings,
  drawShotChartLayer,
  getPlayerNumber,
  interpolateKeyframes,
} from './match/courtCanvasRenderer';
import { getMatchKits } from '../engine/matchKits';

interface Props {
  match: MatchState;
  speed: 1 | 2 | 5;
  playing: boolean;
}

type CourtTheme = 'parquet' | 'tactical';
type CourtViewMode = 'live' | 'shotchart';

const LOGICAL_W = 640;
const LOGICAL_H = 340;

export const BasketballCourtCanvas: React.FC<Props> = ({ match, speed, playing }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState<CourtTheme>('parquet');
  const [viewMode, setViewMode] = useState<CourtViewMode>('live');
  const [showArrows, setShowArrows] = useState<boolean>(true);
  const [showNames, setShowNames] = useState<boolean>(true);

  const prevPositionsRef = useRef<{
    attackSide: 'home' | 'away';
    off: Vec2[];
    def: Vec2[];
  } | null>(null);
  const labelSlotsRef = useRef<Map<string, number>>(new Map());
  const latestRenderedRef = useRef<{ off: Vec2[]; def: Vec2[] } | null>(null);
  const animRef = useRef<{ startTime: number; duration: number }>({
    startTime: performance.now(),
    duration: 920,
  });

  useEffect(() => {
    if (latestRenderedRef.current) {
      prevPositionsRef.current = {
        attackSide: match.visual.attackSide,
        off: latestRenderedRef.current.off.map((p) => ({ ...p })),
        def: latestRenderedRef.current.def.map((p) => ({ ...p })),
      };
    }
    const duration = speed === 1 ? 940 : speed === 2 ? 440 : 140;
    animRef.current = {
      startTime: performance.now(),
      duration,
    };
  }, [match.possessionCount, match.visual, speed]);

  useEffect(() => {
    let rafId = 0;

    const renderFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // HiDPI Retina crisp scaling while keeping logical 640x340 coordinate space
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(LOGICAL_W * dpr);
      const targetH = Math.round(LOGICAL_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = LOGICAL_W;
      const h = LOGICAL_H;
      const pad = 18;
      const cw = w - pad * 2;
      const ch = h - pad * 2;

      const elapsed = now - animRef.current.startTime;
      const rawT = playing ? clamp01(elapsed / animRef.current.duration) : 1;
      const t = easeInOutCubic(rawT);

      const { leftHoopX, rightHoopX, midY } = drawFibaCourtFloor(
        ctx,
        w,
        h,
        pad,
        theme,
        match.home.primaryColor,
        match.away.primaryColor,
        {
          teamId: match.home.teamId,
          shortName: match.home.shortName,
          arenaName: match.home.name,
          secondaryColor: match.home.secondaryColor,
        }
      );
      const toPx = (v: Vec2) => ({
        px: pad + (v.x / 100) * cw,
        py: pad + (v.y / 100) * ch,
      });

      if (viewMode === 'shotchart') {
        // Il registro del motore include anche i tiri dei quarti simulati senza animazione
        const shots: RecordedShot[] = (match.shotLog ?? []).map((s) => ({
          x: s.side === 'home' ? s.hx : 100 - s.hx,
          y: s.hy,
          made: s.made,
          isThree: s.pts === 3,
        }));
        drawShotChartLayer(ctx, pad, cw, ch, shots, toPx);
        return;
      }

      const keyframes = computePlayKeyframes(match);
      const { offPositions, defPositions, hasMultiFrames } = interpolateKeyframes(
        keyframes,
        t,
        prevPositionsRef.current
      );
      latestRenderedRef.current = { off: offPositions, def: defPositions };

      if (showArrows) {
        drawMovementArrows(ctx, keyframes, hasMultiFrames, theme, toPx);
      }

      drawScreenRings(ctx, keyframes, t, toPx);

      const ballState = keyframes.ballAt(t, offPositions, defPositions);
      drawBallTrail(ctx, ballState.trail, toPx);
      drawRimFlash(ctx, keyframes.rimFlash, match.visual.attackSide, leftHoopX, rightHoopX, midY, t);

      const kits = getMatchKits(match.home, match.away);
      const attackIsHome = match.visual.attackSide === 'home';
      const homeActive = match.home.players.filter((p) => p.onCourt).slice(0, 5);
      const awayActive = match.away.players.filter((p) => p.onCourt).slice(0, 5);
      const activeShooterId = match.visual.shooterId;

      const nameTags: CourtNameTag[] = [
        { players: homeActive, kit: kits.home, isOffense: attackIsHome },
        { players: awayActive, kit: kits.away, isOffense: !attackIsHome },
      ].flatMap(({ players, kit, isOffense }) =>
        players.map((player, i) => {
          const pos = (isOffense ? offPositions : defPositions)[i] ?? { x: 50, y: 50 };
          const isBallFocus = Boolean(activeShooterId && player.playerId === activeShooterId);
          drawPlayerCircle(
            ctx,
            player,
            pos,
            kit.shirt,
            kit.number,
            getPlayerNumber(player, i),
            isOffense,
            isBallFocus,
            showNames,
            toPx
          );
          return { player, pos, shirt: kit.shirt, isOffense, isBallFocus };
        })
      );

      drawCourtBasketball(ctx, ballState, toPx);
      if (showNames) {
        labelSlotsRef.current = drawPlayerNames(
          ctx,
          nameTags,
          { width: w, height: h },
          labelSlotsRef.current,
          toPx
        );
      }

      if (rawT < 1 && playing) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [match, theme, viewMode, showArrows, showNames, playing, speed]);

  const activeScheme = getActiveSchemeName(match);
  const possessionTeam = match.visual.attackSide === 'home' ? match.home : match.away;
  const possessionKit = getMatchKits(match.home, match.away)[match.visual.attackSide];

  return (
    <div className="fm-panel rounded-2xl p-3 space-y-2.5 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full ring-2 ring-white/20"
            style={{ backgroundColor: possessionKit.shirt }}
          />
          <span className="font-display font-bold text-white uppercase tracking-wide">
            {possessionTeam.shortName}
          </span>
          <span className="px-2.5 py-0.5 rounded-md bg-slate-950/90 border border-orange-500/30 text-amber-300 font-bold">
            {activeScheme}
          </span>
          {viewMode === 'shotchart' && (
            <div className="flex items-center gap-2 ml-1 text-[11px] font-bold">
              <span className="text-emerald-400">● Canestro</span>
              <span className="text-rose-400">✕ Errore</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'live' ? 'shotchart' : 'live'))}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              viewMode === 'shotchart'
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-950/80 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {viewMode === 'shotchart' ? 'Campo Live' : 'Shot Chart'}
          </button>
          <button
            type="button"
            onClick={() => setShowNames((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              showNames
                ? 'bg-orange-500/20 border-orange-500/40 text-orange-300'
                : 'bg-slate-950/80 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            Nomi
          </button>
          <button
            type="button"
            onClick={() => setShowArrows((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              showArrows
                ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                : 'bg-slate-950/80 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            Traiettorie
          </button>
          <div className="flex items-center gap-1 bg-slate-950/90 p-0.5 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setTheme('parquet')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                theme === 'parquet' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Parquet
            </button>
            <button
              type="button"
              onClick={() => setTheme('tactical')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                theme === 'tactical' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Lavagna
            </button>
          </div>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={LOGICAL_W}
        height={LOGICAL_H}
        style={{ aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}` }}
        className="w-full h-auto rounded-xl border border-white/12 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.85)] bg-[#050811]"
      />
    </div>
  );
};
