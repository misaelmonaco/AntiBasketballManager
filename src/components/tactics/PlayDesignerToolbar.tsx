import { Play, RotateCcw, Square } from 'lucide-react';
import React from 'react';
import { CustomPlay } from '../../types';

interface PlayDesignerToolbarProps {
  activePlay: CustomPlay;
  updatePlay: (updated: CustomPlay, mergeKey?: string) => void;
  handleResetPlayToBlank: () => void;
  setPreviewing: React.Dispatch<React.SetStateAction<boolean>>;
  previewing: boolean;
}

/** Nome dello schema, anteprima e tema della lavagna. */
export const PlayDesignerToolbar: React.FC<PlayDesignerToolbarProps> = ({
  activePlay,
  updatePlay,
  handleResetPlayToBlank,
  setPreviewing,
  previewing,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
      <div className="flex items-center gap-2 flex-1 min-w-[220px]">
        <input
          type="text"
          value={activePlay.name}
          maxLength={36}
          onChange={(e) =>
            updatePlay({ ...activePlay, name: e.target.value }, `name:${activePlay.id}`)
          }
          aria-label="Nome dello schema"
          className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-extrabold text-white focus:outline-none focus:border-orange-500 flex-1 max-w-xs"
        />
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 cursor-pointer">
          <input
            type="checkbox"
            checked={activePlay.active}
            onChange={(e) =>
              updatePlay({ ...activePlay, active: e.target.checked })
            }
            className="accent-emerald-500"
          />
          Attivo nel Playbook
        </label>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleResetPlayToBlank}
          title="Azzera posizioni, blocchi e passaggi"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Azzera
        </button>

        <button
          type="button"
          onClick={() => setPreviewing((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
            previewing
              ? 'bg-rose-500 text-white hover:bg-rose-400'
              : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
          }`}
        >
          {previewing ? (
            <>
              <Square className="w-3.5 h-3.5" />
              Ferma Anteprima
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Anteprima Animata
            </>
          )}
        </button>
      </div>
    </div>
  );
};
