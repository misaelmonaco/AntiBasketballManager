import React from 'react';
import { CompactScoringPlay, MatchShotAttempt } from '../../types';

interface BoxScoreTabsProps {
  setModalTab: React.Dispatch<React.SetStateAction<"boxscore" | "pbp" | "shotchart">>;
  modalTab: "boxscore" | "pbp" | "shotchart";
  scoringPlays: CompactScoringPlay[];
  shotLog: MatchShotAttempt[];
}

/** Schede del tabellino. */
export const BoxScoreTabs: React.FC<BoxScoreTabsProps> = ({ setModalTab, modalTab, scoringPlays, shotLog }) => {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
      <button
        type="button"
        onClick={() => setModalTab('boxscore')}
        className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
          modalTab === 'boxscore'
            ? 'bg-orange-500 text-slate-950 border-orange-400'
            : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
        }`}
      >
        Tabellino & Statistiche
      </button>
      {scoringPlays.length > 0 && (
        <button
          type="button"
          onClick={() => setModalTab('pbp')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
            modalTab === 'pbp'
              ? 'bg-orange-500 text-slate-950 border-orange-400'
              : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
          }`}
        >
          Play-by-Play Marcatori ({scoringPlays.length})
        </button>
      )}
      {shotLog.length > 0 && (
        <button
          type="button"
          onClick={() => setModalTab('shotchart')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
            modalTab === 'shotchart'
              ? 'bg-orange-500 text-slate-950 border-orange-400'
              : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
          }`}
        >
          Shot Chart Mappa Tiri ({shotLog.length})
        </button>
      )}
    </div>
  );
};
