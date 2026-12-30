import React from 'react';
import { PlayoffSeries } from '../../types';

interface PlayInBracketProps {
  /** ABA League: teste di serie da Top 8 e Play-Out, semifinali e finale in Final Four. */
  isAba: boolean;
  leagueName: string;
  playInSeries: PlayoffSeries[];
  qfSeries: (PlayoffSeries | undefined)[];
  sfSeries: (PlayoffSeries | undefined)[];
  finalSeries: PlayoffSeries | undefined;
  renderSeriesNode: (
    series: PlayoffSeries | undefined,
    fallbackTitle: string,
    placeholderHi: string,
    placeholderLo: string
  ) => React.JSX.Element;
}

const Heading: React.FC<{ className: string; children: React.ReactNode }> = ({
  className,
  children,
}) => (
  <div className={`text-[11px] font-extrabold uppercase tracking-[0.16em] px-1 ${className}`}>
    {children}
  </div>
);

/** Tabellone con Play-In: ABA League e Winner League israeliana. */
export const PlayInBracket: React.FC<PlayInBracketProps> = ({
  isAba,
  leagueName,
  playInSeries,
  qfSeries,
  sfSeries,
  finalSeries,
  renderSeriesNode,
}) => {
  const playIn = (id: string) => playInSeries.find((s) => s.id === id);
  const seed = (rank: number) => (isAba ? `${rank}ª Top 8` : `#${rank} Classificata`);
  const phase = isAba ? 'Final Four – ' : '';
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-center">
      <div className="space-y-2.5">
        <Heading className="text-emerald-400">Play-In (gara secca)</Heading>
        {renderSeriesNode(playIn('po_pi_1'), isAba ? 'Top 8: 7ª – 8ª' : '7ª – 8ª', seed(7), seed(8))}
        {renderSeriesNode(
          playIn('po_pi_2'),
          isAba ? 'Play-Out: 1ª – 2ª' : '9ª – 10ª',
          isAba ? '1ª Play-Out' : seed(9),
          isAba ? '2ª Play-Out' : seed(10)
        )}
        {renderSeriesNode(
          playIn('po_pi_3'),
          'Ultimo posto',
          'Perdente 7ª – 8ª',
          isAba ? 'Vincente Play-Out' : 'Vincente 9ª – 10ª'
        )}
      </div>
      <div className="space-y-2.5">
        <Heading className="text-orange-400">Quarti (al meglio delle 3)</Heading>
        {renderSeriesNode(qfSeries[0], 'Quarto A', seed(1), 'Vincente ultimo posto')}
        {renderSeriesNode(qfSeries[1], 'Quarto B', seed(4), seed(5))}
        {renderSeriesNode(qfSeries[2], 'Quarto C', seed(2), 'Vincente 7ª – 8ª')}
        {renderSeriesNode(qfSeries[3], 'Quarto D', seed(3), seed(6))}
      </div>
      <div className="space-y-2.5">
        <Heading className="text-sky-400">{phase}Semifinali</Heading>
        {renderSeriesNode(sfSeries[0], 'Semifinale 1', 'Vincente Quarto A', 'Vincente Quarto B')}
        {renderSeriesNode(sfSeries[1], 'Semifinale 2', 'Vincente Quarto C', 'Vincente Quarto D')}
      </div>
      <div className="space-y-2.5">
        <Heading className="text-amber-400">{phase}Finale</Heading>
        {renderSeriesNode(
          finalSeries,
          `Finale ${leagueName}`,
          'Vincente Semifinale 1',
          'Vincente Semifinale 2'
        )}
      </div>
    </div>
  );
};
