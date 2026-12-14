import React, { useEffect, useState } from 'react';
import {
  Check,
  Coins,
  Edit3,
  Flame,
  Handshake,
  Minus,
  Plus,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import {
  computeArenaMatchdayEconomics,
  getTicketPriceBoundsForLeague,
  PRICING_STRATEGIES,
} from '../../engine/facilitiesEngine';
import { formatEuro } from '../../engine/ratings';
import { StandingRow, Team, TicketPricingStrategy } from '../../types';

interface TicketingAndSponsorPanelProps {
  team: Team;
  standings: StandingRow[];
  homeGamesTotal: number;
  savedTicketPrice: number;
  savedStrategy: TicketPricingStrategy;
  sponsorName?: string;
  sponsorAnnualBonus?: number;
  onSaveTicketing: (price: number, strategy: TicketPricingStrategy) => void;
  onRenameArena: (newName: string) => void;
  onSelectSponsor: (name: string, bonus: number) => void;
}

export const TicketingAndSponsorPanel: React.FC<
  TicketingAndSponsorPanelProps
> = ({
  team,
  standings,
  homeGamesTotal,
  savedTicketPrice,
  savedStrategy,
  sponsorName,
  sponsorAnnualBonus,
  onSaveTicketing,
  onRenameArena,
  onSelectSponsor,
}) => {
  const bounds = getTicketPriceBoundsForLeague(team.leagueId);
  const [draftPrice, setDraftPrice] = useState<number>(savedTicketPrice);
  const [draftStrategy, setDraftStrategy] =
    useState<TicketPricingStrategy>(savedStrategy);
  const [arenaDraft, setArenaDraft] = useState<string>(team.arena);
  const [editingArena, setEditingArena] = useState<boolean>(false);

  useEffect(() => {
    setDraftPrice(savedTicketPrice);
    setDraftStrategy(savedStrategy);
  }, [savedTicketPrice, savedStrategy]);

  useEffect(() => {
    setArenaDraft(team.arena);
  }, [team.arena]);

  const simEcon = computeArenaMatchdayEconomics({
    team,
    standings,
    overrideTicketPrice: draftPrice,
    overrideStrategy: draftStrategy,
  });

  const hasUnsavedPricing =
    draftPrice !== savedTicketPrice || draftStrategy !== savedStrategy;

  const sponsorOptions = [
    {
      name: 'Banco Nazionale Sport',
      bonus: Math.round(team.budget * 0.08),
      desc: 'Istituto bancario solido • Premio firma garantito',
    },
    {
      name: 'TechArena Energia',
      bonus: Math.round(team.budget * 0.11),
      desc: 'Main partner tecnologico ad alto rendimento',
    },
    {
      name: `Consorzio ${team.city} Imprese`,
      bonus: Math.round(team.budget * 0.065),
      desc: 'Partner territoriale legato alla tifoseria locale',
    },
  ];

  const occupancyPct = Math.round(simEcon.occupancyRate * 100);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left 7 cols: Console Biglietteria & Simulatore Elastico */}
      <div className="lg:col-span-7 fm-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-sky-400 flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5" />
              Botteghino &amp; Politica Prezzi
            </div>
            <h2 className="text-base font-black text-white mt-0.5">
              Configurazione Prezzo Biglietti &amp; Strategie Arena
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Il prezzo medio per la tua categoria è <b>€{bounds.reference}</b>. Regola listino e promozioni bilanciando incassi e spinta del pubblico.
            </p>
          </div>

          <button
            type="button"
            disabled={!hasUnsavedPricing}
            onClick={() => onSaveTicketing(draftPrice, draftStrategy)}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Check className="w-4 h-4" />
            {hasUnsavedPricing ? 'Salva Listino Prezzi' : 'Listino Attivo'}
          </button>
        </div>

        {/* Price Slider */}
        <div className="fm-subcard rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-200">
              Prezzo Tagliando Ordinario
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setDraftPrice((p) => Math.max(bounds.min, p - 1))
                }
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-3.5 py-1 rounded-xl bg-slate-950 border border-orange-500/40 font-mono text-lg font-black text-orange-400 min-w-[74px] text-center">
                €{draftPrice}
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraftPrice((p) => Math.min(bounds.max, p + 1))
                }
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <input
            type="range"
            min={bounds.min}
            max={bounds.max}
            step={1}
            value={draftPrice}
            onChange={(e) => setDraftPrice(Number(e.target.value))}
            className="w-full accent-orange-500 cursor-pointer"
          />

          <div className="flex justify-between text-[10.5px] font-mono text-slate-400">
            <span>Min €{bounds.min}</span>
            <button
              type="button"
              onClick={() => setDraftPrice(bounds.reference)}
              className="text-sky-400 hover:underline cursor-pointer"
            >
              Media Lega: €{bounds.reference}
            </button>
            <span>Max €{bounds.max}</span>
          </div>
        </div>

        {/* Pricing Strategy Cards */}
        <div>
          <div className="text-xs font-bold text-slate-300 mb-2">
            Politica Commerciale &amp; Abbonamenti
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PRICING_STRATEGIES.map((st) => {
              const active = draftStrategy === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setDraftStrategy(st.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-orange-500/15 border-orange-500 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-extrabold">{st.label}</div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5 leading-snug">
                    {st.shortDesc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Matchday Forecast */}
        <div className="p-4 rounded-2xl bg-[#060a14] border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Simulazione Impatto Prossima Gara in Casa
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/30 text-orange-300 font-bold text-[11px]">
              {simEcon.atmosphereLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="fm-subcard rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3 text-sky-400" />
                Affluenza Stimata
              </div>
              <div className="font-mono font-black text-white text-sm mt-0.5">
                {simEcon.expectedAttendance.toLocaleString('it-IT')}{' '}
                <span className="text-[11px] text-sky-300">
                  ({occupancyPct}%)
                </span>
              </div>
            </div>

            <div className="fm-subcard rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <Flame className="w-3 h-3 text-orange-400" />
                Fattore Campo
              </div>
              <div className="font-mono font-black text-orange-300 text-sm mt-0.5">
                +{(simEcon.homeCourtShotBonus * 100).toFixed(1)}% Tiro
              </div>
            </div>

            <div className="fm-subcard rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">
                Incasso Netto / Gara
              </div>
              <div className="font-mono font-black text-emerald-400 text-sm mt-0.5">
                {formatEuro(simEcon.netMatchdayRevenuePerGame)}
              </div>
            </div>

            <div className="fm-subcard rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">
                Stima Stagionale ({homeGamesTotal}g)
              </div>
              <div className="font-mono font-black text-emerald-300 text-sm mt-0.5">
                {formatEuro(
                  (simEcon.gateRevenuePerGame +
                    simEcon.hospitalityRevenuePerGame) *
                    Math.max(1, homeGamesTotal)
                )}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>
              Botteghino: <b className="text-slate-200">{formatEuro(simEcon.gateRevenuePerGame)}</b> •
              Store &amp; VIP:{' '}
              <b className="text-amber-300">
                {formatEuro(simEcon.hospitalityRevenuePerGame)}
              </b>{' '}
              (€{simEcon.hospitalityPerSpectator}/spett.) • Gestione:{' '}
              <b className="text-rose-300">
                -{formatEuro(simEcon.maintenanceCostPerGame)}
              </b>
            </span>
            <span className="font-semibold text-sky-300">
              Tifosi: {simEcon.fanSentimentLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Right 5 cols: Naming Rights Palazzetto & Main Sponsor */}
      <div className="lg:col-span-5 space-y-5">
        {/* Naming Arena */}
        <div className="fm-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-extrabold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Edit3 className="w-3.5 h-3.5" />
              Denominazione &amp; Naming Rights Arena
            </div>
          </div>
          <p className="text-xs text-slate-400">
            Personalizza il nome ufficiale del palazzetto di {team.city} (es. per accordi di Naming Rights con uno sponsor).
          </p>
          {editingArena ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={arenaDraft}
                maxLength={44}
                onChange={(e) => setArenaDraft(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-orange-500"
              />
              <button
                type="button"
                onClick={() => {
                  onRenameArena(arenaDraft);
                  setEditingArena(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                Conferma
              </button>
            </div>
          ) : (
            <div className="fm-subcard rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-black text-white">{team.arena}</div>
                <div className="text-[11px] text-slate-400">
                  Capienza omologata:{' '}
                  <b className="font-mono text-slate-200">
                    {team.arenaCapacity.toLocaleString('it-IT')} posti
                  </b>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingArena(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Rinomina
              </button>
            </div>
          )}
        </div>

        {/* Main Sponsor */}
        <div className="fm-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
            <Handshake className="w-4 h-4" />
            Main Sponsor &amp; Partner Arena
          </div>

          {sponsorName ? (
            <div className="fm-subcard rounded-xl p-4 space-y-1.5 border border-emerald-500/30">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                Contratto Sponsorizzazione Attivo
              </div>
              <div className="text-base font-black text-white">
                {sponsorName}
              </div>
              <div className="text-xs text-slate-300 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-emerald-400" />
                Contributo versato nel budget:{' '}
                <b className="font-mono text-emerald-300">
                  {formatEuro(sponsorAnnualBonus ?? 0)}
                </b>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              <p className="text-slate-400 text-[11.5px]">
                Scegli il Main Sponsor stagionale per incassare subito liquidità fresca da investire sul roster o nei lavori per le strutture:
              </p>
              {sponsorOptions.map((sp) => (
                <div
                  key={sp.name}
                  className="fm-subcard rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-white">{sp.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {sp.desc} • Bonus:{' '}
                      <b className="font-mono text-emerald-400">
                        +{formatEuro(sp.bonus)}
                      </b>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectSponsor(sp.name, sp.bonus)}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold shrink-0 cursor-pointer"
                  >
                    Firma
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
