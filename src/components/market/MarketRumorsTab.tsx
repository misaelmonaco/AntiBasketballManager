import React, { useMemo, useState } from 'react';
import { buildBuyoutTargets, BuyoutTarget } from '../../engine/buyoutMarketEngine';
import { MarketRumorItem, MarketRumorType } from '../../engine/marketRumorsEngine';
import { Player } from '../../types';
import {
  MarketClause,
  MarketOverall,
  MarketPlayerAction,
  MarketPlayerName,
  MarketPricingContext,
  MarketRowActions,
} from './MarketTableCells';

interface MarketRumorsTabProps {
  rumors: MarketRumorItem[];
  pricing: MarketPricingContext;
  activeScoutSet: Set<string>;
  shortlistIds: string[];
  onOpenProfile: (playerId: string) => void;
  onInspectPlayer: (player: Player, originLabel: string) => void;
  onStartScouting: (playerId: string, playerName: string, originLabel: string) => void;
  onToggleShortlist: (playerId: string) => void;
  onOpenBuyout: MarketPlayerAction;
  onOpenTrade: MarketPlayerAction;
  onOpenLoan: MarketPlayerAction;
}

const TYPE_META: Record<MarketRumorType, { label: string; filterLabel: string; className: string }> = {
  linked: { label: 'Seguito', filterLabel: 'Seguiti', className: 'text-emerald-300' },
  unhappy: { label: 'Scontento', filterLabel: 'Scontenti', className: 'text-rose-300' },
  transfer_listed: { label: 'In uscita', filterLabel: 'In uscita', className: 'text-amber-300' },
  expiring: { label: 'In scadenza', filterLabel: 'In scadenza', className: 'text-sky-300' },
};
const TYPES: MarketRumorType[] = ['linked', 'unhappy', 'transfer_listed', 'expiring'];

export const MarketRumorsTab: React.FC<MarketRumorsTabProps> = ({
  rumors,
  pricing,
  activeScoutSet,
  shortlistIds,
  onOpenProfile,
  onInspectPlayer,
  onStartScouting,
  onToggleShortlist,
  onOpenBuyout,
  onOpenTrade,
  onOpenLoan,
}) => {
  const [filterType, setFilterType] = useState<'all' | MarketRumorType>('all');

  const rows = useMemo(() => {
    const teamIds = new Set(rumors.map((r) => r.team.id));
    const targets = new Map<string, BuyoutTarget>(
      buildBuyoutTargets({
        ...pricing,
        teams: pricing.teams.filter((t) => teamIds.has(t.id)),
      }).map((t) => [t.player.id, t])
    );
    return rumors.flatMap((rumor) => {
      const target = targets.get(rumor.player.id);
      return target ? [{ rumor, target }] : [];
    });
  }, [rumors, pricing]);
  const shown =
    filterType === 'all' ? rows : rows.filter(({ rumor }) => rumor.type === filterType);

  return (
    <div className="space-y-4">
      <div className="fm-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-400">
          Giocatori che potrebbero cambiare squadra. Le voci cambiano con il passare delle giornate.
        </p>
        <div className="fm-tabs" role="group" aria-label="Tipo di voce">
          {(['all', ...TYPES] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={filterType === id}
              onClick={() => setFilterType(id)}
              className={`fm-tab ${filterType === id ? 'fm-tab-active' : ''}`}
            >
              {id === 'all' ? 'Tutte' : TYPE_META[id].filterLabel} (
              {id === 'all' ? rows.length : rows.filter((r) => r.rumor.type === id).length})
            </button>
          ))}
        </div>
      </div>

      <div className="fm-card rounded-2xl overflow-x-auto">
        {shown.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-400">
            Nessuna voce di questo tipo al momento.
          </p>
        ) : (
          <table className="fm-sticky-actions w-full text-xs text-left">
            <thead className="fm-table-head whitespace-nowrap">
              <tr>
                <th className="py-3 px-4">Giocatore</th>
                <th className="py-3 px-2">Voce</th>
                <th className="py-3 px-2">Ruolo</th>
                <th className="py-3 px-2">Età</th>
                <th className="py-3 px-2 text-center">OVR</th>
                <th className="py-3 px-3 text-right">Clausola</th>
                <th className="py-3 px-4 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {shown.map(({ rumor, target }) => (
                <tr key={rumor.id} className="hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <MarketPlayerName player={target.player} onOpenProfile={onOpenProfile} />
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {rumor.team.name} • {rumor.leagueShort}
                    </div>
                  </td>
                  <td className="py-3 px-2 min-w-[240px]">
                    <div className={`font-bold ${TYPE_META[rumor.type].className}`}>
                      {TYPE_META[rumor.type].label}
                    </div>
                    <div className="text-slate-300 leading-snug">{rumor.detail}</div>
                  </td>
                  <td className="py-3 px-2 font-semibold text-slate-200">
                    {target.player.primaryPosition}
                  </td>
                  <td className="py-3 px-2 tabular-nums text-slate-300">{target.player.age}</td>
                  <td className="py-3 px-2 text-center whitespace-nowrap">
                    <MarketOverall target={target} scoutRating={pricing.scoutRating} />
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <MarketClause target={target} />
                  </td>
                  <td className="py-3 px-4">
                    <MarketRowActions
                      target={target}
                      isScouting={activeScoutSet.has(target.player.id)}
                      isShortlisted={shortlistIds.includes(target.player.id)}
                      onToggleShortlist={onToggleShortlist}
                      onInspectPlayer={onInspectPlayer}
                      onStartScouting={onStartScouting}
                      onOpenBuyout={onOpenBuyout}
                      onOpenTrade={onOpenTrade}
                      onOpenLoan={onOpenLoan}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
