import { Building2, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import React from 'react';
import { ClubBadge } from '../ClubBadge';
import { CustomPlayerTemplate } from '../../services/editorDbService';
import { TeamTemplate } from '../../data/teams';

interface EditorTeamPanelProps {
  effTeam: Pick<
    TeamTemplate,
    'name' | 'shortName' | 'city' | 'arena' | 'primaryColor' | 'secondaryColor'
  >;
  setEditorTab: React.Dispatch<React.SetStateAction<"club" | "players" | "free_agents">>;
  editorTab: "club" | "players" | "free_agents";
  currentRoster: CustomPlayerTemplate[];
  customFreeAgents: CustomPlayerTemplate[];
  setCreatingTeamOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleOpenCreatePlayer: () => void;
  isSelectedCustomTeam: boolean;
  handleDeleteCustomTeam: (teamId: string) => void;
  baseTpl: TeamTemplate;
  handleResetTeam: () => void;
}

/** Dati del club selezionato nell'editor. */
export const EditorTeamPanel: React.FC<EditorTeamPanelProps> = ({
  effTeam,
  setEditorTab,
  editorTab,
  currentRoster,
  customFreeAgents,
  setCreatingTeamOpen,
  handleOpenCreatePlayer,
  isSelectedCustomTeam,
  handleDeleteCustomTeam,
  baseTpl,
  handleResetTeam,
}) => {
  return (
    <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/60 shrink-0">
      <div className="flex items-center gap-3">
        <ClubBadge
          shortName={effTeam.shortName}
          primaryColor={effTeam.primaryColor}
          secondaryColor={effTeam.secondaryColor}
          size="md"
        />
        <div>
          <h3 className="text-base font-extrabold text-white">{effTeam.name}</h3>
          <p className="text-xs text-slate-400">
            {effTeam.city} • {effTeam.arena}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setEditorTab('club')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              editorTab === 'club'
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Club &amp; Colori
          </button>
          <button
            onClick={() => setEditorTab('players')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              editorTab === 'players'
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Giocatori ({currentRoster.length})
          </button>
          <button
            onClick={() => setEditorTab('free_agents')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              editorTab === 'free_agents'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Free Agency ({customFreeAgents.length})
          </button>
        </div>

        <button
          onClick={() => setCreatingTeamOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-300 text-xs font-bold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Crea Squadra
        </button>

        <button
          onClick={handleOpenCreatePlayer}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-xs font-bold cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Crea Giocatore
        </button>

        {isSelectedCustomTeam ? (
          <button
            onClick={() => handleDeleteCustomTeam(baseTpl.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-950/70 hover:bg-red-900 border border-red-800/60 text-[11px] font-bold text-red-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Elimina Club
          </button>
        ) : (
          <button
            onClick={handleResetTeam}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-300 cursor-pointer"
          >
            Ripristina Club
          </button>
        )}
      </div>
    </div>
  );
};
