import React from 'react';
import { PenTool } from 'lucide-react';
import { CustomPlay } from '../../types';

const SITUATION_LABELS: Record<string, string> = {
  any: 'Qualsiasi possesso',
  vs_man: 'Contro Uomo',
  vs_zone: 'Contro Zona',
  clutch: "Clutch (Ultimi 3')",
};

interface CoachPlaybookTabProps {
  coachFullName: string;
  personalPlays: CustomPlay[];
  onSyncToClub: () => void;
  onOpenTacticsBoard: () => void;
}

export const CoachPlaybookTab: React.FC<CoachPlaybookTabProps> = ({
  coachFullName,
  personalPlays,
  onSyncToClub,
  onOpenTacticsBoard,
}) => {
  return (
    <div className="space-y-4">
      <div className="fm-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-white">
            Quaderno Schemi Personale di {coachFullName}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            I tuoi schemi disegnati restano legati al tuo profilo allenatore anche se cambi squadra e possono essere chiamati live dalla panchina.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {personalPlays.length > 0 && (
            <button
              type="button"
              onClick={onSyncToClub}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-sky-300 cursor-pointer"
            >
              Sincronizza col Club Attuale
            </button>
          )}
          <button
            type="button"
            onClick={onOpenTacticsBoard}
            className="fm-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs cursor-pointer"
          >
            <PenTool className="w-3.5 h-3.5" />
            Apri Lavagna Schemi
          </button>
        </div>
      </div>

      {personalPlays.length === 0 ? (
        <div className="fm-subcard rounded-2xl p-10 text-center text-xs text-slate-400">
          Non hai ancora disegnato schemi personali. Apri la Lavagna Tattica → Editor Schemi per creare i tuoi giochi offensivi!
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {personalPlays.map((cp) => {
            const poss = cp.stats?.possessions ?? 0;
            const pts = cp.stats?.points ?? 0;
            const ppp = poss > 0 ? (pts / poss).toFixed(2) : '-';
            const scorePct =
              poss > 0
                ? `${Math.round(((cp.stats?.scoringPossessions ?? 0) / poss) * 100)}%`
                : '-';
            return (
              <div key={cp.id} className="fm-subcard rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white truncate">
                    ★ {cp.name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      cp.active
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {cp.active ? 'Attivo' : 'In panchina'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  <span className="px-2 py-0.5 rounded bg-white/5 text-orange-300 font-semibold">
                    Tiratore: {cp.shooterRole}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/5 text-sky-300 font-semibold">
                    {SITUATION_LABELS[cp.situation ?? 'any']}
                  </span>
                </div>
                <div className="pt-2 border-t border-white/[0.06] grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div>
                    <div className="text-slate-500 text-[10px]">Possessi</div>
                    <div className="font-mono font-bold text-white">{poss}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 text-[10px]">% Punti</div>
                    <div className="font-mono font-bold text-emerald-400">{scorePct}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 text-[10px]">PPP</div>
                    <div className="font-mono font-bold text-orange-400">{ppp}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
