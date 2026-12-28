import React, { useState } from 'react';
import { CashProjection, CashTimelinePoint } from '../../engine/financialLedgerEngine';
import { formatEuro } from '../../engine/ratings';

interface CashProjectionChartProps {
  projection: CashProjection;
  cashPerHomeGame: number;
  /** Bonus sponsor ancora da centrare, versati a fine stagione */
  possibleSponsorBonus: number;
}

const WIDTH = 900;
const HEIGHT = 240;
const PAD = { top: 26, right: 34, bottom: 28, left: 62 };
const LINE = '#f59e0b';

function niceStep(max: number): number {
  const raw = max / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
  const factor = [1, 2, 2.5, 5, 10].find((f) => f * magnitude >= raw) ?? 10;
  return factor * magnitude;
}

const formatTick = (value: number) =>
  value === 0
    ? '0'
    : value >= 1_000_000
    ? `${(value / 1_000_000).toLocaleString('it-IT', { maximumFractionDigits: 2 })} mln`
    : `${Math.round(value / 1000).toLocaleString('it-IT')}k`;

export const CashProjectionChart: React.FC<CashProjectionChartProps> = ({
  projection,
  cashPerHomeGame,
  possibleSponsorBonus,
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const { points } = projection;

  const maxCash = Math.max(1, ...points.map((p) => p.cash));
  const step = niceStep(maxCash);
  const top = Math.ceil(maxCash / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const xAt = (i: number) =>
    PAD.left + (points.length === 1 ? 0 : (i / (points.length - 1)) * plotW);
  const yAt = (cash: number) => PAD.top + plotH - (cash / top) * plotH;
  const pathFor = (from: number, to: number) =>
    points
      .slice(from, to + 1)
      .map((p, k) => `${k === 0 ? 'M' : 'L'}${xAt(from + k).toFixed(1)} ${yAt(p.cash).toFixed(1)}`)
      .join(' ');

  const todayIndex = points.findIndex((p) => p.key === 'today');
  const lastIndex = points.length - 1;
  const active: CashTimelinePoint | null = activeIndex === null ? null : points[activeIndex];

  const describe = (p: CashTimelinePoint) =>
    p.key === 'today'
      ? 'Saldo di oggi'
      : !p.isProjected
      ? 'Chiusura del mese'
      : p.homeGames > 0
      ? `Stima • ${p.homeGames} ${p.homeGames === 1 ? 'gara' : 'gare'} in casa`
      : 'Stima • nessuna gara in casa';

  return (
    <section className="fm-card rounded-2xl p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">Cassa fino a giugno</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {projection.homeGames > 0 ? (
              <>
                {projection.homeGames} gare in casa da giocare, circa{' '}
                {formatEuro(cashPerHomeGame)} l&apos;una:{' '}
                <b className="text-slate-200">+{formatEuro(projection.matchdayIncome)}</b>
              </>
            ) : (
              'Nessuna gara casalinga di campionato ancora in calendario.'
            )}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400">Stima a fine giugno</div>
          <div className="text-lg font-bold tabular-nums text-white">
            {formatEuro(projection.finalCash)}
          </div>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-auto"
          role="img"
          aria-label={`Cassa: ${formatEuro(points[todayIndex].cash)} oggi, ${formatEuro(
            projection.finalCash
          )} stimati a fine giugno`}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
            const index = Math.round(((x - PAD.left) / plotW) * lastIndex);
            setActiveIndex(Math.max(0, Math.min(lastIndex, index)));
          }}
          onPointerLeave={() => setActiveIndex(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={yAt(tick)}
                y2={yAt(tick)}
                stroke="rgba(148,163,184,0.14)"
              />
              <text
                x={PAD.left - 10}
                y={yAt(tick) + 4}
                textAnchor="end"
                fontSize="12"
                fill="#a1a9b9"
              >
                {formatTick(tick)}
              </text>
            </g>
          ))}

          {activeIndex !== null && (
            <line
              x1={xAt(activeIndex)}
              x2={xAt(activeIndex)}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke="rgba(203,213,225,0.45)"
            />
          )}

          <path d={pathFor(0, todayIndex)} fill="none" stroke={LINE} strokeWidth="2" />
          <path
            d={pathFor(todayIndex, lastIndex)}
            fill="none"
            stroke={LINE}
            strokeWidth="2"
            strokeDasharray="6 5"
          />

          {points.map((p, i) => (
            <g key={p.key}>
              <circle
                cx={xAt(i)}
                cy={yAt(p.cash)}
                r={i === activeIndex || p.key === 'today' ? 5.5 : 4}
                fill={p.isProjected ? '#171b23' : LINE}
                stroke={p.isProjected ? LINE : '#171b23'}
                strokeWidth="2"
              />
              <text
                x={xAt(i)}
                y={HEIGHT - 8}
                textAnchor="middle"
                fontSize="12"
                fontWeight={p.key === 'today' ? 700 : 400}
                fill={p.key === 'today' ? '#ffffff' : '#a1a9b9'}
              >
                {p.label}
              </text>
            </g>
          ))}
        </svg>

        {active && activeIndex !== null && (
          <div
            className="pointer-events-none absolute top-0 px-3 py-2 rounded-lg bg-slate-900 border border-slate-600 shadow-xl text-xs whitespace-nowrap"
            style={{
              left: `${(xAt(activeIndex) / WIDTH) * 100}%`,
              transform: `translateX(${activeIndex > lastIndex / 2 ? 'calc(-100% - 10px)' : '10px'})`,
            }}
          >
            <div className="font-bold text-white tabular-nums">{formatEuro(active.cash)}</div>
            <div className="text-slate-400">
              {active.label} • {describe(active)}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-400">
        <span className="inline-flex items-center gap-2">
          <svg width="22" height="6" aria-hidden="true">
            <line x1="0" x2="22" y1="3" y2="3" stroke={LINE} strokeWidth="2" />
          </svg>
          Reale
        </span>
        <span className="inline-flex items-center gap-2">
          <svg width="22" height="6" aria-hidden="true">
            <line x1="0" x2="22" y1="3" y2="3" stroke={LINE} strokeWidth="2" strokeDasharray="6 5" />
          </svg>
          Stima
        </span>
        <span>
          Esclusi premi di fine stagione, playoff, acquisti e lavori alle strutture.
          {possibleSponsorBonus > 0 && (
            <>
              {' '}
              Con gli obiettivi sponsor centrati:{' '}
              <b className="text-slate-200">fino a +{formatEuro(possibleSponsorBonus)}</b>.
            </>
          )}
        </span>
      </div>

      <details className="text-xs text-slate-300">
        <summary className="cursor-pointer font-semibold text-slate-400 hover:text-white w-fit">
          Dettaglio mese per mese
        </summary>
        <table className="mt-2 w-full max-w-md text-left">
          <thead className="fm-table-head">
            <tr>
              <th className="py-2 px-3">Periodo</th>
              <th className="py-2 px-3">Voce</th>
              <th className="py-2 px-3 text-right">Cassa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {points.map((p) => (
              <tr key={p.key}>
                <td className="py-1.5 px-3">{p.label}</td>
                <td className="py-1.5 px-3 text-slate-400">{describe(p)}</td>
                <td className="py-1.5 px-3 text-right tabular-nums">{formatEuro(p.cash)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
};
