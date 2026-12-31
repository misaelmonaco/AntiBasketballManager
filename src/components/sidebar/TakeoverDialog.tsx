import { X } from 'lucide-react';
import React from 'react';
import { LeaguePillSelector } from '../LeaguePillSelector';
import { ClubBadge } from '../ClubBadge';
import { CareerSave, LeagueId } from '../../types';

interface TakeoverDialogProps {
  setTakeoverModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  takeoverLeagueId: LeagueId;
  setTakeoverLeagueId: React.Dispatch<React.SetStateAction<LeagueId>>;
  career: CareerSave;
  takeOverTeamFromObserver: (teamId: string) => void;
}

/** Scelta della squadra da prendere in mano. */
export const TakeoverDialog: React.FC<TakeoverDialogProps> = ({
  setTakeoverModalOpen,
  takeoverLeagueId,
  setTakeoverLeagueId,
  career,
  takeOverTeamFromObserver,
}) => {
  return (
    <div
      className="fm-modal rounded-2xl max-w-2xl w-full max-h-[82vh] flex flex-col overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-white">
            Prendi una panchina
          </h3>
          <p className="text-xs text-slate-400">
            Scegli un club per passare dalla Modalità Simulazione alla guida diretta.
          </p>
        </div>
        <button
          aria-label="Chiudi"
          type="button"
          onClick={() => setTakeoverModalOpen(false)}
          className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="px-5 py-3 border-b border-white/10">
        <LeaguePillSelector
          activeLeague={takeoverLeagueId}
          onSelectLeague={setTakeoverLeagueId}
          compact
        />
      </div>
      <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {career.teams
          .filter((t) => (t.leagueId ?? 'ITA_LBA') === takeoverLeagueId)
          .map((team) => (
            <button
              key={team.id}
              type="button"
              onClick={() => {
                setTakeoverModalOpen(false);
                takeOverTeamFromObserver(team.id);
              }}
              className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/90 hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/50 text-left transition-colors cursor-pointer"
            >
              <ClubBadge
                shortName={team.shortName}
                primaryColor={team.primaryColor}
                secondaryColor={team.secondaryColor}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate">{team.name}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {team.city} • Prestigio {team.prestige}
                </div>
              </div>
            </button>
          ))}
      </div>
    </div>
  );
};
