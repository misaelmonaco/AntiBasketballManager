import { Save } from 'lucide-react';
import React from 'react';
import { calculateOverall } from '../../engine/ratings';
import { CustomPlayerTemplate } from '../../services/editorDbService';
import { PlayerAttributes } from '../../types';

interface PlayerEditorFooterProps {
  onClose: () => void;
  onSave: (updated: CustomPlayerTemplate, destinationId?: string) => void;
  draft: CustomPlayerTemplate;
  attrs: PlayerAttributes;
  destinationOptions: { teams: { id: string; name: string; }[]; initialTarget: string; } | undefined;
  destinationId: string;
  isNew: boolean;
}

/** Pulsanti di salvataggio della scheda. */
export const PlayerEditorFooter: React.FC<PlayerEditorFooterProps> = ({
  onClose,
  onSave,
  draft,
  attrs,
  destinationOptions,
  destinationId,
  isNew,
}) => {
  return (
    <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
      >
        Annulla
      </button>
      <button
        type="button"
        onClick={() =>
          onSave(
            {
              ...draft,
              overall: calculateOverall(attrs, draft.primaryPosition),
            },
            destinationOptions ? destinationId : undefined
          )
        }
        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-extrabold cursor-pointer"
      >
        <Save className="w-3.5 h-3.5" />
        {isNew ? 'Crea Giocatore' : 'Applica Modifiche'}
      </button>
    </div>
  );
};
