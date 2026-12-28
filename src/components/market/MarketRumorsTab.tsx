import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Eye,
  Flame,
  Newspaper,
  Search,
  Tag,
} from 'lucide-react';
import { MarketRumorItem, MarketRumorType } from '../../engine/marketRumorsEngine';
import { formatEuro } from '../../engine/ratings';
import { Player } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { CountryFlag, FormationBadge } from '../CountryFlag';

interface MarketRumorsTabProps {
  rumors: MarketRumorItem[];
  scoutedSet: Set<string>;
  activeScoutSet: Set<string>;
  onOpenProfile: (playerId: string) => void;
  onStartScouting: (playerId: string, playerName: string, originLabel: string) => void;
  onOpenBuyout: (
    player: Player,
    fromTeamId: string,
    fromTeamName: string,
    buyoutCost: number
  ) => void;
  onOpenTrade: (player: Player, fromTeamId: string, fromTeamName: string) => void;
}

const TYPE_META: Record<
  MarketRumorType,
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  unhappy: {
    label: 'Scontento',
    badgeClass: 'bg-rose-500/15 border-rose-500/40 text-rose-300',
    icon: Flame,
  },
  transfer_listed: {
    label: 'Sul Mercato / Esubero',
    badgeClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
    icon: Tag,
  },
  expiring: {
    label: 'In Scadenza',
    badgeClass: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
    icon: Clock,
  },
};

export const MarketRumorsTab: React.FC<MarketRumorsTabProps> = ({
  rumors,
  scoutedSet,
  activeScoutSet,
  onOpenProfile,
  onStartScouting,
  onOpenBuyout,
  onOpenTrade,
}) => {
  const [filterType, setFilterType] = useState<'all' | MarketRumorType>('all');

  const filtered = useMemo(
    () =>
      filterType === 'all' ? rumors : rumors.filter((r) => r.type === filterType),
    [rumors, filterType]
  );

  return (
    <div className="space-y-4">
      <div className="fm-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/35 flex items-center justify-center text-orange-400">
            <Newspaper className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-white">
              Voci di Mercato &amp; Occasioni ({filtered.length})
            </div>
            <div className="text-[11px] text-slate-400">
              Indiscrezioni su giocatori scontenti, contratti in scadenza e club bisognosi di alleggerire il monte ingaggi
            </div>
          </div>
        </div>

        <div className="fm-tabs">
          {(
            [
              ['all', `Tutte (${rumors.length})`],
              ['unhappy', 'Scontenti'],
              ['transfer_listed', 'In Uscita'],
              ['expiring', 'In Scadenza'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterType(id)}
              className={`fm-tab ${filterType === id ? 'fm-tab-active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="fm-card rounded-2xl p-10 text-center text-xs text-slate-400">
          Nessuna indiscrezione attiva per questo filtro. Avanza di qualche giornata per aggiornare le voci di mercato.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
          {filtered.map((r) => {
            const meta = TYPE_META[r.type];
            const Icon = meta.icon;
            const isScouted = scoutedSet.has(r.player.id);
            const isScouting = activeScoutSet.has(r.player.id);

            return (
              <div
                key={r.id}
                className="fm-card rounded-2xl p-4 flex flex-col justify-between gap-3 border border-white/10 hover:border-orange-500/35 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClubBadge
                        shortName={r.team.shortName}
                        primaryColor={r.team.primaryColor}
                        secondaryColor={r.team.secondaryColor}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {r.headline}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                          <CountryFlag nationality={r.player.nationality} size="sm" />
                          <FormationBadge
                            isItalianFormation={r.player.isItalianFormation}
                            formationCountry={r.player.formationCountry}
                            nationality={r.player.nationality}
                            naturalizedNationality={r.player.naturalizedNationality}
                          />
                          <span className="font-mono font-bold text-orange-300">
                            {r.player.primaryPosition}
                          </span>
                          <span>•</span>
                          <span>{r.player.age}a</span>
                          <span>•</span>
                          <span className="font-bold text-emerald-300">
                            OVR {isScouted ? r.player.overall : `~${Math.max(45, r.player.overall - 3)}-${Math.min(95, r.player.overall + 3)}`}
                          </span>
                          <span>•</span>
                          <span>{r.leagueShort}</span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${meta.badgeClass}`}
                    >
                      <Icon className="w-3 h-3" />
                      {meta.label}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{r.detail}</p>
                </div>

                <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-400">
                    Buyout stimato:{' '}
                    <span className="font-mono font-bold text-amber-300">
                      {formatEuro(r.buyoutEstimate)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(r.player.id)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      title="Apri scheda giocatore"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    {!isScouted && (
                      <button
                        type="button"
                        disabled={isScouting}
                        onClick={() =>
                          onStartScouting(
                            r.player.id,
                            `${r.player.firstName} ${r.player.lastName}`,
                            r.team.name
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-50 border border-sky-500/35 text-sky-300 text-[11px] font-bold cursor-pointer"
                      >
                        <Search className="w-3 h-3" />
                        {isScouting ? 'In osservazione' : 'Osserva'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenTrade(r.player, r.team.id, r.team.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-[11px] font-bold cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3 h-3 text-sky-400" />
                      Scambio
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onOpenBuyout(r.player, r.team.id, r.team.name, r.buyoutEstimate)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                    >
                      Tratta / Buyout
                    </button>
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
