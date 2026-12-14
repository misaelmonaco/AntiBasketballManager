import React from 'react';
import { ArrowRight, Award, Calendar, Trophy, UserMinus } from 'lucide-react';
import { useGameStore } from '../store/gameStore';

export const SeasonRecapModal: React.FC = () => {
  const { career, seasonRecapModalData, proceedFromSeasonRecapToRosterModal } =
    useGameStore();

  if (!career || !seasonRecapModalData) return null;

  const isItalian = seasonRecapModalData.userLeagueId.startsWith('ITA_');

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl fm-modal rounded-2xl border border-amber-500/35 p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                Recap Stagione {seasonRecapModalData.seasonLabel} • {seasonRecapModalData.leagueName}
              </div>
              <h2 className="text-xl font-black text-white mt-0.5">
                Riepilogo Stagionale &amp; Avvio Offseason {seasonRecapModalData.nextSeasonLabel}
              </h2>
            </div>
          </div>
        </div>

        {/* Campione & Esito */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <div className="text-[10px] font-extrabold uppercase text-amber-400">
              Campione del Campionato
            </div>
            <div className="text-sm font-black text-white mt-1">
              {seasonRecapModalData.championTeamName}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <div className="text-[10px] font-extrabold uppercase text-sky-400">
              Stato Club / Nuova Stagione
            </div>
            <div className="text-sm font-bold text-slate-200 mt-1">
              {isItalian && seasonRecapModalData.promoted
                ? 'Promozione conquistata!'
                : isItalian && seasonRecapModalData.relegated
                ? 'Retrocessione registrata'
                : `Pronti per l’Offseason ${seasonRecapModalData.nextSeasonLabel}`}
            </div>
          </div>
        </div>

        {/* Premi Stagionali */}
        <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
            <Award className="w-4 h-4" />
            Premi Ufficiali {seasonRecapModalData.leagueName}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="flex justify-between gap-2 bg-slate-900/70 rounded-lg px-3 py-2">
              <span className="text-slate-400">MVP Stagione</span>
              <span className="font-bold text-white text-right">
                {seasonRecapModalData.mvpName}
              </span>
            </div>
            <div className="flex justify-between gap-2 bg-slate-900/70 rounded-lg px-3 py-2">
              <span className="text-slate-400">Miglior Giovane</span>
              <span className="font-bold text-white text-right">
                {seasonRecapModalData.bestYoungName}
              </span>
            </div>
            <div className="flex justify-between gap-2 bg-slate-900/70 rounded-lg px-3 py-2">
              <span className="text-slate-400">Sesto Uomo</span>
              <span className="font-bold text-white text-right">
                {seasonRecapModalData.sixthManName}
              </span>
            </div>
            <div className="flex justify-between gap-2 bg-slate-900/70 rounded-lg px-3 py-2">
              <span className="text-slate-400">Coach dell’Anno</span>
              <span className="font-bold text-white text-right">
                {seasonRecapModalData.coachOfTheYearName}
              </span>
            </div>
          </div>
        </div>

        {/* Svincolati a fine contratto */}
        <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <UserMinus className="w-3.5 h-3.5 text-rose-400" />
            Giocatori Svincolati a Fine Contratto
          </div>
          <div className="text-xs text-slate-200">
            {seasonRecapModalData.releasedUserPlayers.length > 0
              ? seasonRecapModalData.releasedUserPlayers.join(' • ')
              : 'Nessun giocatore del tuo roster era in scadenza.'}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            {career.observerMode
              ? 'Offseason avviata: le squadre CPU sono già attive sul mercato estivo.'
              : 'Prossimo step: verifica rosa e costruzione squadra per la nuova stagione.'}
          </div>
          <button
            type="button"
            onClick={proceedFromSeasonRecapToRosterModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer"
          >
            {career.observerMode ? 'Continua nell’Offseason' : 'Procedi alla Costruzione Squadra'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
