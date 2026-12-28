import React, { useState } from 'react';
import {
  ChevronDown,
  Flame,
  Shield,
  Sparkles,
  UserCog,
} from 'lucide-react';
import { OpponentTacticalReport } from '../../engine/opponentReportEngine';
import {
  DefenseType,
  PaceType,
  PickAndRollCoverage,
  Player,
  Tactics,
  Team,
} from '../../types';

interface PreMatchAssistantSidebarProps {
  userTeam: Team;
  opponent: Team;
  oppStar?: Player;
  oppAvg3pt: number;
  weakSpotNote: string;
  recommendedDefense: DefenseType;
  recommendedPnrCoverage?: PickAndRollCoverage;
  opponentReport: OpponentTacticalReport;
  onApplyAssistantTactics: () => void;
  onUpdateTactics: (partial: Partial<Tactics>) => void;
}

export const PreMatchAssistantSidebar: React.FC<PreMatchAssistantSidebarProps> = ({
  userTeam,
  opponent,
  oppStar,
  oppAvg3pt,
  weakSpotNote,
  recommendedDefense,
  recommendedPnrCoverage,
  opponentReport,
  onApplyAssistantTactics,
  onUpdateTactics,
}) => {
  const assistant = userTeam.staff?.assistant_coach;
  const [reportApplied, setReportApplied] = useState(false);

  const handleApplyReport = () => {
    onUpdateTactics(opponentReport.combinedPatch);
    setReportApplied(true);
    setTimeout(() => setReportApplied(false), 2600);
  };

  return (
    <aside className="lg:col-span-5 bg-[#060913]/95 border-t lg:border-t-0 lg:border-l border-white/10 p-5 lg:overflow-y-auto">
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

          {/* Report Avversario Azionabile */}
          <details className="group fm-subcard rounded-xl">
            <summary className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl list-none [&::-webkit-details-marker]:hidden cursor-pointer text-xs font-bold text-sky-300 hover:text-sky-200">
              Scouting avversario ({opponentReport.findings.length} contromosse)
              <ChevronDown className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-1.5 px-2 pb-2">
              {opponentReport.findings.map((f) => (
                <div
                  key={f.id}
                  className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-extrabold text-white">
                      {f.title}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-[10px] font-mono font-bold text-sky-300 shrink-0">
                      {f.metricBadge}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 leading-snug">
                    {f.detail}
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateTactics(f.tacticsPatch)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10px] font-extrabold text-emerald-300 cursor-pointer"
                  >
                    Applica: {f.counterLabel}
                  </button>
                </div>
              ))}
            </div>
          </details>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleApplyReport}
              className={`w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                reportApplied
                  ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                  : 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-400/50 text-sky-200'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              {reportApplied ? 'Report Applicato!' : 'Adatta Tattica al Report'}
            </button>

            <button
              type="button"
              onClick={onApplyAssistantTactics}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-extrabold transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Vice ({recommendedDefense} • {recommendedPnrCoverage})
            </button>
          </div>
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
    </aside>
  );
};
