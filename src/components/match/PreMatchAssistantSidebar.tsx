import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Play,
  Shield,
  Sparkles,
  UserCog,
} from 'lucide-react';
import {
  DefenseType,
  PaceType,
  PickAndRollCoverage,
  Player,
  Tactics,
  Team,
} from '../../types';

interface RosterValidationSummary {
  valid: boolean;
  itaCount: number;
  foreignCount: number;
  errors: string[];
}

interface PreMatchAssistantSidebarProps {
  userTeam: Team;
  opponent: Team;
  oppStar?: Player;
  oppAvg3pt: number;
  weakSpotNote: string;
  recommendedDefense: DefenseType;
  recommendedPnrCoverage?: PickAndRollCoverage;
  validation: RosterValidationSummary;
  onApplyAssistantTactics: () => void;
  onUpdateTactics: (partial: Partial<Tactics>) => void;
  onFixRoster: () => void;
  onClose: () => void;
  onTipOff: () => void;
}

export const PreMatchAssistantSidebar: React.FC<PreMatchAssistantSidebarProps> = ({
  userTeam,
  opponent,
  oppStar,
  oppAvg3pt,
  weakSpotNote,
  recommendedDefense,
  recommendedPnrCoverage,
  validation,
  onApplyAssistantTactics,
  onUpdateTactics,
  onFixRoster,
  onClose,
  onTipOff,
}) => {
  const assistant = userTeam.staff?.assistant_coach;

  return (
    <aside className="lg:col-span-5 bg-[#060913]/95 border-t lg:border-t-0 lg:border-l border-white/10 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
      <div className="space-y-4">
        {/* Assistant Identity & Report */}
        <div className="fm-card rounded-2xl p-4 space-y-3 border-amber-500/30">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0">
                <UserCog className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-extrabold text-white">
                  Report del Vice:{' '}
                  {assistant
                    ? `${assistant.firstName} ${assistant.lastName}`
                    : 'Staff Tecnico'}
                </div>
                <div className="text-[10.5px] text-amber-300 font-semibold">
                  {assistant
                    ? `${assistant.specialty} • Valutazione ${assistant.rating}`
                    : 'Analisi Pre-Gara'}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
            <div className="fm-subcard rounded-xl p-2.5">
              <span className="text-sky-300 font-bold block text-[11px] uppercase tracking-wider mb-0.5">
                Sistema {opponent.shortName}
              </span>
              Giocano a ritmo <b>{opponent.tactics.pace}</b> con focus{' '}
              <b>{opponent.tactics.offensiveFocus}</b> e difesa base{' '}
              <b>{opponent.tactics.defense}</b> (Tiro da 3 medio: <b>{oppAvg3pt}</b>).
            </div>

            {oppStar && (
              <div className="fm-subcard rounded-xl p-2.5">
                <span className="text-orange-300 font-bold flex items-center gap-1 text-[11px] uppercase tracking-wider mb-0.5">
                  <Flame className="w-3 h-3" />
                  Osservato Speciale #{oppStar.jerseyNumber}
                </span>
                <b>
                  {oppStar.firstName} {oppStar.lastName}
                </b>{' '}
                ({oppStar.primaryPosition}, OVR {oppStar.overall}) è il terminale principale:
                consigliata pressione dedicata e aiuti sui suoi blocchi.
              </div>
            )}

            <div className="fm-subcard rounded-xl p-2.5">
              <span className="text-emerald-300 font-bold flex items-center gap-1 text-[11px] uppercase tracking-wider mb-0.5">
                <Shield className="w-3 h-3" />
                Chiave Tattica Suggerita
              </span>
              {weakSpotNote}
            </div>
          </div>

          <button
            type="button"
            onClick={onApplyAssistantTactics}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-extrabold transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Applica Contromosse del Vice ({recommendedDefense} • {recommendedPnrCoverage})
          </button>
        </div>

        {/* Quick Pre-Tipoff Adjustments */}
        <div className="fm-subcard rounded-2xl p-4 space-y-3 text-xs">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
            Assetto Attivo della Tua Squadra
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Ritmo</label>
              <select
                value={userTeam.tactics.pace}
                onChange={(e) => onUpdateTactics({ pace: e.target.value as PaceType })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold text-white"
              >
                {(['Controllo', 'Lento', 'Bilanciato', 'Ritmo Alto', 'Run & Gun'] as PaceType[]).map(
                  (p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Difesa</label>
              <select
                value={userTeam.tactics.defense}
                onChange={(e) => onUpdateTactics({ defense: e.target.value as DefenseType })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold text-sky-300"
              >
                {(
                  [
                    'Uomo',
                    'Cambio Sistematico',
                    'Zona 2-3',
                    'Zona 3-2',
                    'Zona 1-3-1',
                    'Box-and-One',
                    'Pressing',
                  ] as DefenseType[]
                ).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">
                Copertura P&amp;R
              </label>
              <select
                value={userTeam.tactics.pnrCoverage ?? 'Hedge & Recover'}
                onChange={(e) =>
                  onUpdateTactics({ pnrCoverage: e.target.value as PickAndRollCoverage })
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold text-emerald-300"
              >
                {(['Drop', 'Hedge & Recover', 'Switch', 'Trap'] as PickAndRollCoverage[]).map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Validation + Tip-Off Footer */}
      <div className="space-y-3 pt-3 border-t border-white/10">
        {validation.valid ? (
          <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Referto convalidato ({validation.itaCount} ITA / {validation.foreignCount} STR) — Squadra pronta per la palla a due.
            </span>
          </div>
        ) : (
          <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              {validation.errors[0]}
            </span>
            <button
              type="button"
              onClick={onFixRoster}
              className="px-2.5 py-1 rounded bg-red-600 text-white font-bold shrink-0 cursor-pointer"
            >
              Correggi
            </button>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-slate-300 cursor-pointer"
          >
            Indietro
          </button>
          <button
            type="button"
            onClick={onTipOff}
            disabled={!validation.valid}
            className="fm-btn-primary flex-1 flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl disabled:opacity-40 text-sm cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span className="font-display">Scendi in Campo — Palla a Due</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
