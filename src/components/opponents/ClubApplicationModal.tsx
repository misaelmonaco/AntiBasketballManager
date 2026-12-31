import { Briefcase, CheckCircle2, X, XCircle } from 'lucide-react';
import React from 'react';
import { ClubBadge } from '../ClubBadge';
import { CareerSave, LeagueConfig, Team } from '../../types';
import { OpponentTeamMetrics } from './opponentAnalytics';
import { CoachJobApplicationEvaluation } from '../../engine/managerEngine';
import { GameStore } from '../../store/storeTypes';

interface ClubApplicationModalProps {
  selectedTeam: Team;
  isSandboxObserver: boolean;
  selectedLeagueCfg: LeagueConfig;
  metrics: OpponentTeamMetrics;
  setApplyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  fitColor: string;
  jobEval: CoachJobApplicationEvaluation;
  barColor: "bg-emerald-500" | "bg-amber-500" | "bg-orange-500" | "bg-rose-500";
  applyFeedback: { accepted: boolean; message: string; } | null;
  career: CareerSave;
  userTeam: Team | null;
  submitDisabled: boolean;
  takeOverTeamFromObserver: (teamId: string) => void;
  applyForClubJob: GameStore['applyForClubJob'];
  setApplyFeedback: React.Dispatch<React.SetStateAction<{ accepted: boolean; message: string; } | null>>;
}

/** Candidatura alla panchina di un altro club. */
export const ClubApplicationModal: React.FC<ClubApplicationModalProps> = ({
  selectedTeam,
  isSandboxObserver,
  selectedLeagueCfg,
  metrics,
  setApplyModalOpen,
  fitColor,
  jobEval,
  barColor,
  applyFeedback,
  career,
  userTeam,
  submitDisabled,
  takeOverTeamFromObserver,
  applyForClubJob,
  setApplyFeedback,
}) => {
  return (
    <div
      className="fm-modal rounded-2xl max-w-lg w-full p-6 space-y-4 border border-white/10"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ClubBadge
            shortName={selectedTeam.shortName}
            primaryColor={selectedTeam.primaryColor}
            secondaryColor={selectedTeam.secondaryColor}
            size="md"
          />
          <div className="min-w-0">
            <h3 className="font-display text-lg font-extrabold text-white truncate">
              {isSandboxObserver ? 'Assumi il controllo' : 'Candidatura alla Panchina'}
            </h3>
            <p className="text-xs text-slate-400 truncate">
              {selectedTeam.name} • {selectedLeagueCfg.name} • #{metrics.rank}/{metrics.totalInLeague} ({metrics.wins}V-{metrics.losses}P)
            </p>
          </div>
        </div>
        <button
          aria-label="Chiudi"
          type="button"
          onClick={() => setApplyModalOpen(false)}
          className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isSandboxObserver ? (
        <p className="text-xs text-slate-300 leading-relaxed">
          Sei in <strong>Modalità Simulazione</strong>: puoi prendere subito la guida tecnica di{' '}
          <strong className="text-white">{selectedTeam.name}</strong> e gestire la squadra in prima persona.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-300">Probabilità di accettazione</span>
              <span className={`px-2 py-0.5 rounded-md border text-[11px] font-black ${fitColor}`}>
                {jobEval.fitLabel} • {jobEval.chancePct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${barColor}`}
                style={{ width: `${Math.max(2, jobEval.chancePct)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-0.5">
              <span>Obiettivo club: <strong className="text-slate-200">{jobEval.targetObjective}</strong></span>
              <span>
                Fascia coach: <strong className="text-slate-200">≤{jobEval.coachMaxPrestige}</strong> vs Club{' '}
                <strong className="text-slate-200">{jobEval.effectiveClubPrestige}</strong>
              </span>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-300">
            {jobEval.reasons.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                <span>{r}</span>
              </li>
            ))}
          </ul>

          {applyFeedback ? (
            <div
              className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
                applyFeedback.accepted
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
              }`}
            >
              {applyFeedback.accepted ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{applyFeedback.message}</span>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-[11px] text-amber-200/90 leading-relaxed">
              {career.observerMode
                ? 'Sei svincolato: un eventuale rifiuto attiverà solo un periodo di attesa di 45 giorni per questo club.'
                : `Se accettata, lascerai subito ${userTeam?.name ?? 'il tuo club attuale'} alla CPU (trattative e offerte pendenti azzerate). Un rifiuto comporta -4 Fiducia Dirigenza e 45 giorni di attesa per ricandidarti qui.`}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={() => setApplyModalOpen(false)}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
        >
          {applyFeedback ? 'Chiudi' : 'Annulla'}
        </button>
        {!applyFeedback && (
          <button
            type="button"
            disabled={submitDisabled}
            onClick={() => {
              if (isSandboxObserver) {
                setApplyModalOpen(false);
                takeOverTeamFromObserver(selectedTeam.id);
                return;
              }
              const res = applyForClubJob(selectedTeam.id);
              if (res.accepted) {
                setApplyModalOpen(false);
              } else {
                setApplyFeedback({
                  accepted: false,
                  message: res.message,
                });
              }
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-colors ${
              submitDisabled
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer shadow-lg shadow-emerald-500/20'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            {isSandboxObserver ? 'Conferma Subentro' : 'Invia Candidatura'}
          </button>
        )}
      </div>
    </div>
  );
};
