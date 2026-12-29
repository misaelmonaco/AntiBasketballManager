import React from 'react';

/** Valori cercati che non hanno una colonna, sotto il nome del giocatore. */
export const PlayerHighlights: React.FC<{ items: string[] }> = ({ items }) =>
  items.length === 0 ? null : (
    <div className="mt-1 flex flex-wrap gap-x-2.5 text-[11px] font-semibold text-sky-300 tabular-nums">
      {items.map((item) => (
        <span key={item} className="whitespace-nowrap">
          {item}
        </span>
      ))}
    </div>
  );
