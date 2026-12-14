import React, { useMemo, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { ShotChartAttempt } from '../types';

interface ShotChartCourtProps {
  shots: ShotChartAttempt[];
  title?: string;
  subtitle?: string;
  primaryColor?: string;
  secondaryColor?: string;
  compact?: boolean;
}

type ShotFilter = 'all' | '2pt' | '3pt';

interface ZoneStat {
  label: string;
  made: number;
  att: number;
  pct: number;
}

export const ShotChartCourt: React.FC<ShotChartCourtProps> = ({
  shots,
  title = 'Shot Chart — Mappa Zone di Tiro',
  subtitle,
  primaryColor = '#ea580c',
  secondaryColor = '#fbbf24',
  compact = false,
}) => {
  const [filter, setFilter] = useState<ShotFilter>('all');

  const filteredShots = useMemo(() => {
    if (filter === '2pt') return shots.filter((s) => s.pts === 2);
    if (filter === '3pt') return shots.filter((s) => s.pts === 3);
    return shots;
  }, [shots, filter]);

  const zones: ZoneStat[] = useMemo(() => {
    const calc = (label: string, subset: ShotChartAttempt[]): ZoneStat => {
      const att = subset.length;
      const made = subset.filter((s) => s.made).length;
      return {
        label,
        made,
        att,
        pct: att > 0 ? Math.round((made / att) * 100) : 0,
      };
    };
    return [
      calc(
        'Al Ferro / Pitturato',
        shots.filter((s) => s.pts === 2 && s.hx >= 84)
      ),
      calc(
        'Mid-Range (Media)',
        shots.filter((s) => s.pts === 2 && s.hx < 84)
      ),
      calc(
        'Angoli 3PT',
        shots.filter((s) => s.pts === 3 && (s.hy <= 16 || s.hy >= 84))
      ),
      calc(
        'Arco 45° & Punta 3PT',
        shots.filter((s) => s.pts === 3 && s.hy > 16 && s.hy < 84)
      ),
    ];
  }, [shots]);

  const totalAtt = filteredShots.length;
  const totalMade = filteredShots.filter((s) => s.made).length;
  const totalPct = totalAtt > 0 ? ((totalMade / totalAtt) * 100).toFixed(1) : '0.0';

  // Map normalized half-court (hx: 50..100, hy: 0..100) onto horizontal half-court SVG (340 x 300)
  // Baseline at bottom (y=280), half-court at top (y=16), sidelines x=20..320
  const mapPoint = (hx: number, hy: number) => {
    const clampedHx = Math.max(50, Math.min(99, hx));
    const clampedHy = Math.max(2, Math.min(98, hy));
    const svgX = 20 + (clampedHy / 100) * 300;
    const svgY = 16 + ((clampedHx - 50) / 50) * 264;
    return { svgX, svgY };
  };

  return (
    <div className="fm-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-400">
            <Crosshair className="w-4 h-4" />
            {title}
          </div>
          {subtitle && (
            <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              ['all', `Tutti (${shots.length})`],
              ['2pt', '2 Punti'],
              ['3pt', '3 Punti'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                filter === id
                  ? 'bg-orange-500 text-slate-950 border-orange-400'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {shots.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
          Nessun tiro dal campo registrato finora. Simula o gioca una partita per popolare la Shot Chart!
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 ${
            compact ? '' : 'lg:grid-cols-12'
          } gap-4 items-center`}
        >
          {/* Half-Court SVG */}
          <div className={compact ? '' : 'lg:col-span-7'}>
            <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#070c18] p-2">
              <svg
                viewBox="0 0 340 296"
                className="w-full max-w-[420px] mx-auto block select-none"
              >
                <defs>
                  <linearGradient id="scParquet" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#131c31" />
                    <stop offset="100%" stopColor="#090f1d" />
                  </linearGradient>
                </defs>

                {/* Half-Court Floor */}
                <rect
                  x="20"
                  y="16"
                  width="300"
                  height="264"
                  rx="4"
                  fill="url(#scParquet)"
                  stroke="rgba(226,232,240,0.65)"
                  strokeWidth="1.8"
                />

                {/* Center half-circle at top */}
                <path
                  d="M 134 16 A 36 36 0 0 0 206 16"
                  fill="none"
                  stroke="rgba(226,232,240,0.45)"
                  strokeWidth="1.5"
                />

                {/* Painted Key (3-second lane) */}
                <rect
                  x="121"
                  y="170"
                  width="98"
                  height="110"
                  fill={primaryColor}
                  fillOpacity="0.24"
                  stroke={secondaryColor}
                  strokeOpacity="0.7"
                  strokeWidth="1.6"
                />

                {/* Free-throw semicircle (FIBA 1.80m radius = 36px at 20px/m) */}
                <path
                  d="M 134 170 A 36 36 0 0 1 206 170"
                  fill="none"
                  stroke="rgba(226,232,240,0.65)"
                  strokeWidth="1.5"
                />
                <path
                  d="M 134 170 A 36 36 0 0 0 206 170"
                  fill="none"
                  stroke="rgba(226,232,240,0.35)"
                  strokeWidth="1.3"
                  strokeDasharray="4 4"
                />

                {/* FIBA 3-Point Line (corners + 6.75m arc around hoop at 170, 251) */}
                <path
                  d="M 38 280 L 38 212 A 136 136 0 0 1 302 212 L 302 280"
                  fill="none"
                  stroke="rgba(226,232,240,0.75)"
                  strokeWidth="1.8"
                />

                {/* Restricted area arc */}
                <path
                  d="M 145 251 A 25 25 0 0 1 195 251"
                  fill="none"
                  stroke="rgba(226,232,240,0.55)"
                  strokeWidth="1.4"
                />

                {/* Backboard & Rim */}
                <line
                  x1="152"
                  y1="262"
                  x2="188"
                  y2="262"
                  stroke="#e2e8f0"
                  strokeWidth="2.8"
                />
                <circle
                  cx="170"
                  cy="251"
                  r="6"
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="2.2"
                />

                {/* Plotted Shots: Misses underneath, Makes on top */}
                {filteredShots
                  .filter((s) => !s.made)
                  .map((s, idx) => {
                    const { svgX, svgY } = mapPoint(s.hx, s.hy);
                    return (
                      <g key={`miss_${idx}`} opacity="0.78">
                        <line
                          x1={svgX - 3.6}
                          y1={svgY - 3.6}
                          x2={svgX + 3.6}
                          y2={svgY + 3.6}
                          stroke="#f87171"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        <line
                          x1={svgX + 3.6}
                          y1={svgY - 3.6}
                          x2={svgX - 3.6}
                          y2={svgY + 3.6}
                          stroke="#f87171"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  })}

                {filteredShots
                  .filter((s) => s.made)
                  .map((s, idx) => {
                    const { svgX, svgY } = mapPoint(s.hx, s.hy);
                    return (
                      <circle
                        key={`made_${idx}`}
                        cx={svgX}
                        cy={svgY}
                        r={s.pts === 3 ? 4.8 : 4.2}
                        fill={s.pts === 3 ? '#fbbf24' : '#10b981'}
                        fillOpacity="0.9"
                        stroke="#052e16"
                        strokeWidth="1.2"
                      />
                    );
                  })}
              </svg>

              {/* Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-1.5 text-[10.5px] text-slate-400">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                    2PT Segnato
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                    3PT Segnato
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <span className="font-black">×</span> Errore
                  </span>
                </div>
                <span className="font-mono font-bold text-white">
                  Totale: {totalMade}/{totalAtt} ({totalPct}%)
                </span>
              </div>
            </div>
          </div>

          {/* 4-Zone Breakdown */}
          <div className={`${compact ? '' : 'lg:col-span-5'} space-y-2.5`}>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Efficienza per Zona di Campo
            </div>
            {zones.map((z) => {
              const barColor =
                z.att === 0
                  ? 'bg-slate-700'
                  : z.pct >= 52
                  ? 'bg-emerald-400'
                  : z.pct >= 36
                  ? 'bg-amber-400'
                  : 'bg-rose-400';
              return (
                <div key={z.label} className="fm-subcard rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">{z.label}</span>
                    <span className="font-mono font-extrabold text-white">
                      {z.made}/{z.att}{' '}
                      <span className="text-orange-300">({z.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, z.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
