import React from 'react';
import { CheckCircle2, Handshake } from 'lucide-react';
import { MainSponsorOffer } from '../../engine/localSponsorsEngine';
import { formatEuro } from '../../engine/ratings';

interface MainSponsorCardProps {
  sponsorName?: string;
  sponsorBonus?: number;
  offers: MainSponsorOffer[];
  onSelect: (name: string, bonus: number) => void;
}

/** Sponsor principale della stagione: uno solo, pagato subito in Cassa. */
export const MainSponsorCard: React.FC<MainSponsorCardProps> = ({
  sponsorName,
  sponsorBonus,
  offers,
  onSelect,
}) => (
  <div className="fm-card rounded-2xl p-5 space-y-3">
    <div>
      <h2 className="flex items-center gap-2 text-sm font-bold text-white">
        <Handshake className="w-4 h-4 text-emerald-400" />
        Main sponsor
      </h2>
      {!sponsorName && (
        <p className="text-xs text-slate-400 mt-0.5">
          Se ne firma uno a stagione e paga subito in Cassa.
        </p>
      )}
    </div>
    {sponsorName ? (
      <div className="fm-subcard rounded-xl p-3.5 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-bold text-white min-w-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate">{sponsorName}</span>
        </span>
        <span className="text-xs text-slate-400">
          Incassati{' '}
          <b className="text-emerald-300 tabular-nums">{formatEuro(sponsorBonus ?? 0)}</b>
        </span>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {offers.map((offer) => (
          <div
            key={offer.name}
            className="fm-subcard rounded-xl p-3.5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">{offer.name}</div>
              <div className="text-[11px] text-slate-400">{offer.desc}</div>
              <div className="text-sm font-bold text-emerald-300 tabular-nums mt-1">
                +{formatEuro(offer.bonus)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelect(offer.name, offer.bonus)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold shrink-0 cursor-pointer"
            >
              Firma
            </button>
          </div>
        ))}
      </div>
    )}
  </div>
);
