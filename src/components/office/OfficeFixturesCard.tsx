import React from 'react';
import { formatShortDate, getUserFixtures } from '../../engine/nextUserMatch';
import { useGameStore } from '../../store/gameStore';
import { CareerSave } from '../../types';

/** Le partite dopo la prossima. A calendario finito, gli ultimi risultati. */
export const OfficeFixturesCard: React.FC<{ career: CareerSave }> = ({ career }) => {
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const fixtures = getUserFixtures(career);
  // La prima è già nel riquadro della prossima partita
  const upcoming =
    career.phase === 'regular' ? fixtures.filter((f) => !f.score).slice(1, 13) : [];
  const shown =
    upcoming.length > 0 ? upcoming : fixtures.filter((f) => f.score).slice(-12).reverse();

  return (
    <section className="fm-card rounded-2xl flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="px-5 pt-4 pb-2 flex items-center justify-between">
        <h2 className="font-display text-sm font-bold text-white">
          {upcoming.length > 0 || shown.length === 0 ? 'Poi si gioca' : 'Ultimi risultati'}
        </h2>
        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className="text-xs font-bold text-orange-400 hover:text-orange-300 cursor-pointer"
        >
          Calendario →
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="px-5 pb-4 text-xs text-[#7a8296]">
          Il calendario arriva con l&apos;inizio della stagione regolare.
        </p>
      ) : (
        <ul className="flex-1 min-h-0 overflow-y-auto divide-y divide-white/[0.05] pb-2">
          {shown.map((f) => (
            <li key={f.id} className="px-5 py-2 flex items-center gap-2 text-xs">
              <span className="w-[68px] shrink-0 text-[#a3a9b8] tabular-nums">
                {formatShortDate(f.date)}
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold text-[#eef0f5]">
                <span className="text-[#7a8296] font-normal">{f.isHome ? 'vs' : '@'}</span>{' '}
                {f.opponentName}
              </span>
              <span
                className={`shrink-0 text-[11px] tabular-nums ${
                  !f.score
                    ? 'text-[#7a8296]'
                    : f.score.own > f.score.opponent
                    ? 'text-emerald-400 font-bold'
                    : 'text-red-400 font-bold'
                }`}
              >
                {f.score ? `${f.score.own}-${f.score.opponent}` : f.competition}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
