import React from 'react';
import { Briefcase, CheckCircle2, Handshake, Sparkles } from 'lucide-react';
import { MAX_LOCAL_SPONSORS } from '../../engine/localSponsorsEngine';
import { formatEuro } from '../../engine/ratings';
import { LocalSponsorDeal } from '../../types';

interface Props {
  activeSponsors: LocalSponsorDeal[];
  availableOffers: LocalSponsorDeal[];
  onSignSponsor: (deal: LocalSponsorDeal) => void;
}

export const LocalSponsorsCard: React.FC<Props> = ({
  activeSponsors,
  availableOffers,
  onSignSponsor,
}) => {
  const slotsLeft = Math.max(0, MAX_LOCAL_SPONSORS - activeSponsors.length);

  return (
    <div className="fm-card rounded-2xl p-5 space-y-4 border border-emerald-500/25">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5" />
            Consorzio &amp; Imprenditori Locali (Contratti Annuali)
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Aziende del territorio che investono nel progetto per 1 stagione in base a categoria, classifica e affluenza al palazzetto.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-extrabold text-white">
          Slot occupati: {activeSponsors.length}/{MAX_LOCAL_SPONSORS}
        </span>
      </div>

      {/* Partner già firmati */}
      {activeSponsors.length > 0 && (
        <div className="space-y-2">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
            Partner Attivi questa Stagione
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {activeSponsors.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-white truncate">
                    {s.name}
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                </div>
                <div className="text-[10px] text-emerald-300/80">{s.sector}</div>
                <div className="flex items-center justify-between text-[11px] pt-1">
                  <span className="text-slate-300">
                    Incassati: <b className="font-mono text-emerald-300">{formatEuro(s.upfrontCash)}</b>
                  </span>
                  {s.objectiveBonus > 0 && (
                    <span className="font-mono text-amber-300 font-bold">
                      +{formatEuro(s.objectiveBonus)}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 leading-snug">
                  {s.conditionLabel}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Proposte disponibili */}
      {slotsLeft > 0 ? (
        <div className="space-y-2">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Imprenditori Interessati ({availableOffers.length} proposte disponibili • {slotsLeft}{' '}
            {slotsLeft === 1 ? 'slot libero' : 'slot liberi'})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {availableOffers.slice(0, 3).map((deal) => (
              <div
                key={deal.id}
                className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 flex flex-col justify-between gap-3 hover:border-slate-700 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-white">{deal.name}</div>
                      <div className="text-[10px] text-sky-400 font-semibold">{deal.sector}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 font-mono text-[11px] font-black text-emerald-300 shrink-0">
                      +{formatEuro(deal.upfrontCash)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{deal.tagline}</p>
                  <div className="text-[10.5px] text-amber-200/90 bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
                    {deal.objectiveBonus > 0 ? (
                      <>
                        <b className="font-mono text-amber-300">
                          +{formatEuro(deal.objectiveBonus)}
                        </b>{' '}
                        — {deal.conditionLabel}
                      </>
                    ) : (
                      deal.conditionLabel
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSignSponsor(deal)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  Accetta Partner (1 Anno)
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-xs text-emerald-300/90 bg-emerald-950/25 border border-emerald-500/30 rounded-xl px-3.5 py-2.5">
          Tutti i {MAX_LOCAL_SPONSORS} slot del Consorzio Locale sono al completo per questa stagione! I contratti scadranno a fine anno e si rinegozieranno in base alla nuova categoria e ai risultati.
        </div>
      )}
    </div>
  );
};
