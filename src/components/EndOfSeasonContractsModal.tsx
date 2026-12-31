import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSignature,
  GraduationCap,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { getEffectivePotential } from '../engine/playerProgressionEngine';
import { formatEuro } from '../engine/ratings';
import { useGameStore } from '../store/gameStore';
import { CountryFlag, FormationBadge } from './CountryFlag';

export const EndOfSeasonContractsModal: React.FC = () => {
  const {
    career,
    endOfSeasonContractsModalOpen,
    closeEndOfSeasonContractsModal,
    startNextSeason,
  } = useGameStore();

  const [retainFirst, setRetainFirst] = useState<Set<string>>(new Set());
  const [retainYouth, setRetainYouth] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);

  const expiringFirst = useMemo(
    () =>
      (userTeam?.roster ?? [])
        .filter(
          (p) =>
            !p.loanedFromTeamId &&
            (p.contractYears <= 1 ||
              (p.contractOption === 'team_option' && p.contractYears === 2))
        )
        .sort((a, b) => b.overall - a.overall),
    [userTeam]
  );

  const expiringYouth = useMemo(
    () =>
      (userTeam?.youthRoster ?? [])
        .filter((p) => p.contractYears <= 1)
        .sort((a, b) => b.overall - a.overall),
    [userTeam]
  );

  // Reset selezioni ad ogni apertura: nessun rinnovo automatico!
  useEffect(() => {
    if (endOfSeasonContractsModalOpen) {
      setRetainFirst(new Set());
      setRetainYouth(new Set());
      setSubmitting(false);
    }
  }, [endOfSeasonContractsModalOpen]);

  if (!career || !endOfSeasonContractsModalOpen || !userTeam) return null;

  const toggleFirst = (id: string) => {
    setRetainFirst((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleYouth = (id: string) => {
    setRetainYouth((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const keptFirstSalary = expiringFirst
    .filter((p) => retainFirst.has(p.id))
    .reduce((sum, p) => sum + p.salary, 0);
  const totalExpiring = expiringFirst.length + expiringYouth.length;
  const totalRetained = retainFirst.size + retainYouth.size;
  const totalReleased = totalExpiring - totalRetained;

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    await startNextSeason({
      retainFirstTeamIds: Array.from(retainFirst),
      retainYouthIds: Array.from(retainYouth),
    });
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="fm-modal rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-orange-500/40 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-800 shrink-0">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400">
              Fine Stagione {career.seasonYear}/{String(career.seasonYear + 1).slice(-2)} • Step Pre-Offseason
            </div>
            <h2 className="text-xl font-black text-white flex items-center gap-2 mt-0.5">
              <FileSignature className="w-5 h-5 text-orange-400" />
              Scadenze Contrattuali (Prima Squadra &amp; Giovanili)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Nessun contratto viene rinnovato automaticamente. Seleziona chi vuoi{' '}
              <b className="text-emerald-300">confermare (+1 anno)</b> e chi lasciare{' '}
              <b className="text-rose-300">svincolato in Free Agency</b> prima di aprire l’Offseason.
            </p>
          </div>
          <button
            aria-label="Chiudi"
            type="button"
            onClick={closeEndOfSeasonContractsModal}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
          {/* 1. PRIMA SQUADRA IN SCADENZA */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-300">
                <Users className="w-4 h-4" />
                Prima Squadra in Scadenza ({expiringFirst.length})
              </div>
              {expiringFirst.length > 0 && (
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRetainFirst(new Set(expiringFirst.map((p) => p.id)))}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-bold cursor-pointer"
                  >
                    Conferma Tutti
                  </button>
                  <button
                    type="button"
                    onClick={() => setRetainFirst(new Set())}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                  >
                    Svincola Tutti
                  </button>
                </div>
              )}
            </div>

            {expiringFirst.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs text-slate-400">
                Nessun giocatore della Prima Squadra in scadenza di contratto.
              </div>
            ) : (
              <div className="space-y-2">
                {expiringFirst.map((p) => {
                  const isKept = retainFirst.has(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                        isKept
                          ? 'bg-emerald-950/30 border-emerald-500/45'
                          : 'bg-slate-950/75 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlag nationality={p.nationality} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold text-white">
                              {p.firstName} {p.lastName}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-orange-500/20 text-orange-300 font-mono text-[11px] font-bold">
                              {p.primaryPosition}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-slate-800 text-white font-mono text-[11px] font-bold">
                              OVR {p.overall}
                            </span>
                            <FormationBadge
                              isItalianFormation={p.isItalianFormation}
                              formationCountry={p.formationCountry}
                              nationality={p.nationality}
                              naturalizedNationality={p.naturalizedNationality}
                            />
                            {p.contractOption === 'team_option' && p.contractYears === 2 && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                                Opzione Squadra (+1)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {p.age} anni • Ingaggio:{' '}
                            <b className="font-mono text-slate-200">{formatEuro(p.salary)}</b>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFirst(p.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors border ${
                            isKept
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-rose-950/60 hover:bg-emerald-950/60 text-rose-200 border-rose-500/40'
                          }`}
                        >
                          {isKept ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {p.contractOption === 'team_option' && p.contractYears === 2
                                ? 'Esercita Opzione (+1a)'
                                : 'Confermato (+1a)'}
                            </>
                          ) : (
                            <>
                              <UserMinus className="w-3.5 h-3.5" />
                              {p.contractOption === 'team_option' && p.contractYears === 2
                                ? 'Rifiuta Opzione'
                                : 'Svincola (FA)'}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. GIOVANILI U19 IN SCADENZA */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                <GraduationCap className="w-4 h-4" />
                Giovanili U19 in Scadenza ({expiringYouth.length})
              </div>
              {expiringYouth.length > 0 && (
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRetainYouth(new Set(expiringYouth.map((p) => p.id)))}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-bold cursor-pointer"
                  >
                    Conferma Tutti
                  </button>
                  <button
                    type="button"
                    onClick={() => setRetainYouth(new Set())}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                  >
                    Svincola Tutti
                  </button>
                </div>
              )}
            </div>

            {expiringYouth.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs text-slate-400">
                Nessun giocatore del Settore Giovanile in scadenza questa stagione.
              </div>
            ) : (
              <div className="space-y-2">
                {expiringYouth.map((yp) => {
                  const isKept = retainYouth.has(yp.id);
                  const pot = getEffectivePotential(yp);
                  return (
                    <div
                      key={yp.id}
                      className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                        isKept
                          ? 'bg-emerald-950/30 border-emerald-500/45'
                          : 'bg-slate-950/75 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlag nationality={yp.nationality} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold text-white">
                              {yp.firstName} {yp.lastName}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[11px] font-bold">
                              {yp.primaryPosition}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-slate-800 text-white font-mono text-[11px] font-bold">
                              OVR {yp.overall}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-300 font-mono text-[11px] font-bold">
                              POT {pot}
                            </span>
                            <FormationBadge
                              isItalianFormation={yp.isItalianFormation}
                              formationCountry={yp.formationCountry}
                              nationality={yp.nationality}
                              naturalizedNationality={yp.naturalizedNationality}
                            />
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {yp.age} anni • Stipendio:{' '}
                            <b className="font-mono text-slate-200">{formatEuro(yp.salary)}</b>{' '}
                            <span className="text-emerald-400/90">
                              • Acquisisce status Formato a fine stagione
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleYouth(yp.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors border shrink-0 ${
                          isKept
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-rose-950/60 hover:bg-emerald-950/60 text-rose-200 border-rose-500/40'
                        }`}
                      >
                        {isKept ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Confermato (+1a)
                          </>
                        ) : (
                          <>
                            <UserMinus className="w-3.5 h-3.5" />
                            Svincola (FA)
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-300 space-y-0.5">
            <div>
              Confermati: <b className="text-emerald-400">{totalRetained}</b> • In Free Agency:{' '}
              <b className="text-rose-300">{totalReleased}</b>
            </div>
            {keptFirstSalary > 0 && (
              <div className="text-[11px] text-slate-400">
                Monte ingaggi rinnovi 1ª Squadra:{' '}
                <b className="font-mono text-white">{formatEuro(keptFirstSalary)}</b>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeEndOfSeasonContractsModal}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              {submitting ? 'Avvio Offseason...' : 'Conferma Scelte & Avvia Offseason'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
