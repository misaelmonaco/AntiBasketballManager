import React from 'react';
import { AlertTriangle, ArrowRight, Trophy } from 'lucide-react';
import { computeSeasonMovements } from '../../engine/seasonTransition';
import type { RosterValidationResult } from '../../engine/ratings';
import { CareerSave, LeagueId } from '../../types';
import { getTrophyKindForLeague, TROPHY_META } from '../TrophyShowcase';

export const OfficeRegulationBanner: React.FC<{
  regulationAlert: string;
  onOpenCompliance: () => void;
  onDismiss: () => void;
}> = ({ regulationAlert, onOpenCompliance, onDismiss }) => (
  <div className="fm-card rounded-2xl p-4 border border-sky-500/40 bg-sky-500/10 flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
      <div>
        <div className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
          Cambio Categoria — Adeguamento Regolamento Roster
        </div>
        <p className="text-xs text-slate-200 mt-0.5">{regulationAlert}</p>
      </div>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      <button
        onClick={onOpenCompliance}
        className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold cursor-pointer"
      >
        Adatta Roster
      </button>
      <button
        onClick={onDismiss}
        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
      >
        Ho capito
      </button>
    </div>
  </div>
);

export const OfficeOffseasonBanner: React.FC<{
  seasonYear: number;
  validation: RosterValidationResult;
  incomingOffersCount: number;
  onOpenCompliance: () => void;
  onOpenMarket: () => void;
  onStartRegularSeason: () => void;
}> = ({
  seasonYear,
  validation,
  incomingOffersCount,
  onOpenCompliance,
  onOpenMarket,
  onStartRegularSeason,
}) => (
  <div className="fm-card rounded-2xl p-5 border border-sky-500/40 bg-gradient-to-r from-sky-500/10 via-slate-900 to-orange-500/10 flex flex-wrap items-center justify-between gap-4">
    <div>
      <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
        Offseason & Mercato Estivo • Stagione {seasonYear}/{String(seasonYear + 1).slice(-2)}
      </div>
      <h2 className="text-lg font-black text-white">
        Costruzione Squadra & Adeguamento al Campionato
      </h2>
      <p className="text-xs text-slate-300 mt-0.5">
        Regola attiva: <b className="text-orange-300">{validation.ruleLabel}</b> • Stato attuale:{' '}
        {validation.valid ? (
          <span className="text-emerald-400 font-bold">Roster conforme al campionato</span>
        ) : (
          <span className="text-red-400 font-bold">{validation.errors[0]}</span>
        )}
      </p>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={onOpenCompliance}
        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold cursor-pointer"
      >
        Costruttore Roster & Regole
      </button>
      <button
        onClick={onOpenMarket}
        className="px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 text-xs font-bold cursor-pointer"
      >
        Mercato Estivo ({incomingOffersCount > 0 ? `${incomingOffersCount} offerte` : 'Apri'})
      </button>
      <button
        onClick={onStartRegularSeason}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-orange-500/25 cursor-pointer"
      >
        Avvia Regular Season
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  </div>
);

export const OfficeSeasonFinishedBanner: React.FC<{
  career: CareerSave;
  userLeagueId: LeagueId;
  onStartNextSeason: () => void;
}> = ({ career, userLeagueId, onStartNextSeason }) => {
  const movements = computeSeasonMovements(
    career.teams,
    career.schedule,
    userLeagueId,
    career.championTeamId
  );
  const nextSeasonYr = career.seasonYear + 1;
  const isItalianLeague = userLeagueId.startsWith('ITA_');
  const trophyMeta = TROPHY_META[getTrophyKindForLeague(userLeagueId)];
  const championTeam = career.championTeamId
    ? career.teams.find((t) => t.id === career.championTeamId)
    : undefined;
  return (
    <div className="fm-card rounded-2xl p-5 border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-slate-900 to-emerald-500/10 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {isItalianLeague ? (
            <img
              src={trophyMeta.imgSrc}
              alt={trophyMeta.title}
              className="w-16 h-16 rounded-2xl object-cover border border-amber-500/35 shadow-xl shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
              <Trophy className="w-8 h-8 text-amber-400" />
            </div>
          )}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
              Stagione {career.seasonYear}/{String(career.seasonYear + 1).slice(-2)} Conclusa
              {championTeam ? ` • Campione: ${championTeam.name}` : ''}
            </div>
            <h2 className="text-lg font-black text-white">
              {isItalianLeague
                ? 'Promozioni, Retrocessioni & Passaggio alla Nuova Stagione'
                : 'Passaggio alla Nuova Stagione'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Aggiorna i contratti, l’età dei giocatori e avvia la stagione{' '}
              {nextSeasonYr}/{String(nextSeasonYr + 1).slice(-2)} (inizio 3ª settimana di settembre).
            </p>
          </div>
        </div>
        <button
          onClick={onStartNextSeason}
          className="flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-orange-500/25 cursor-pointer"
        >
          Avvia Offseason {nextSeasonYr}/{String(nextSeasonYr + 1).slice(-2)}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {isItalianLeague && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-emerald-400 mb-1">
            Promosse in LBA (1ª + PO A2)
          </div>
          <div className="text-slate-200 font-semibold">
            {movements.promotedToLba.map((t) => t.name).join(' • ') || '-'}
          </div>
        </div>
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-red-400 mb-1">
            Retrocesse in A2 (16ª + Playout)
          </div>
          <div className="text-slate-200 font-semibold">
            {movements.relegatedFromLba.map((t) => t.name).join(' • ') || '-'}
          </div>
        </div>
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-sky-400 mb-1">
            Promosse in A2 (PO B-A & B-B)
          </div>
          <div className="text-slate-200 font-semibold">
            {movements.promotedToA2.map((t) => t.name).join(' • ') || '-'}
          </div>
        </div>
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-amber-400 mb-1">
            Retrocesse in Serie B (19ª e 20ª A2)
          </div>
          <div className="text-slate-200 font-semibold">
            {movements.relegatedFromA2.map((t) => t.name).join(' • ') || '-'}
          </div>
        </div>
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-cyan-400 mb-1">
            Promosse in Serie B (1ª & 2ª B2)
          </div>
          <div className="text-slate-200 font-semibold">
            {movements.promotedToB.map((t) => t.name).join(' • ') || '-'}
          </div>
        </div>
        <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] font-bold uppercase text-rose-400 mb-1">
            Retrocesse in Serie B2 (ultime B-A & B-B)
          </div>
          <div className="text-slate-200 font-semibold">
            {movements.relegatedFromB.map((t) => t.name).join(' • ') || '-'}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
