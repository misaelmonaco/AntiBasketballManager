import { Trophy } from 'lucide-react';
import React from 'react';
import { getSerieB2ConferenceForLeague } from '../../data/teams';
import { PlayoffSeries } from '../../types';

interface PlayoffRulesNoteProps {
  ofSeries: PlayoffSeries[];
  renderSeriesNode: (series: PlayoffSeries | undefined, fallbackTitle: string, placeholderHi: string, placeholderLo: string) => React.JSX.Element;
  qfSeries: PlayoffSeries[];
  sfSeries: PlayoffSeries[];
  b2Conf: NonNullable<ReturnType<typeof getSerieB2ConferenceForLeague>>;
  finalSeries: PlayoffSeries | undefined;
}

/** Formula dei playoff della lega. */
export const PlayoffRulesNote: React.FC<PlayoffRulesNoteProps> = ({
  ofSeries,
  renderSeriesNode,
  qfSeries,
  sfSeries,
  b2Conf,
  finalSeries,
}) => {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      <div className="xl:col-span-3 space-y-2.5">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-orange-400 px-1">
          Ottavi di Finale (Bo3 • 1-1-1)
        </div>
        {ofSeries.map((ser, idx) => (
          <React.Fragment key={ser?.id ?? idx}>
            {renderSeriesNode(
              ser,
              `Ottavo ${idx + 1}`,
              'Seed Superiore',
              'Seed Inferiore'
            )}
          </React.Fragment>
        ))}
      </div>
      <div className="xl:col-span-3 space-y-4">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-sky-400 px-1">
          Quarti di Finale (Bo3)
        </div>
        {qfSeries.map((ser, idx) => (
          <React.Fragment key={ser?.id ?? idx}>
            {renderSeriesNode(
              ser,
              `Quarto ${idx + 1}`,
              `Vincente Ottavo ${idx * 2 + 1}`,
              `Vincente Ottavo ${idx * 2 + 2}`
            )}
          </React.Fragment>
        ))}
      </div>
      <div className="xl:col-span-3 space-y-6">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-indigo-400 px-1">
          Semifinali (Bo3)
        </div>
        {renderSeriesNode(sfSeries[0], 'Semifinale 1', 'Vincente Quarto 1', 'Vincente Quarto 2')}
        {renderSeriesNode(sfSeries[1], 'Semifinale 2', 'Vincente Quarto 3', 'Vincente Quarto 4')}
      </div>
      <div className="xl:col-span-3 space-y-4">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-400 px-1 flex items-center gap-1.5">
          <Trophy className="w-3.5 h-3.5" />
          Finale {b2Conf.label}
        </div>
        {renderSeriesNode(finalSeries, 'Finale Conference', 'Vincente SF 1', 'Vincente SF 2')}
      </div>
    </div>
  );
};
