import React, { useMemo, useState } from 'react';
import { Binoculars, Eye, Search, Star } from 'lucide-react';
import { getEffectivePotential } from '../../engine/playerProgressionEngine';
import { formatEuro } from '../../engine/ratings';
import { getPlayerBuyoutClause } from '../../engine/scoutingEngine';
import { Player, Position, Team } from '../../types';
import { CountryFlag, FormationBadge } from '../CountryFlag';

export interface ScoutedPlayerEntry {
  player: Player;
  team?: Team;
  originLabel: string;
}

interface MarketScoutedTabProps {
  entries: ScoutedPlayerEntry[];
  shortlistIds: string[];
  onOpenProfile: (playerId: string) => void;
  onInspectPlayer: (player: Player, originLabel: string) => void;
  onToggleShortlist: (playerId: string, playerName: string) => void;
  onOpenBuyout: (
    player: Player,
    fromTeamId: string,
    fromTeamName: string,
    buyoutCost: number
  ) => void;
  onOpenLoan: (player: Player, fromTeamId: string, fromTeamName: string) => void;
  onOpenTrade: (player: Player, fromTeamId: string, fromTeamName: string) => void;
}

const POSITIONS: readonly Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export const MarketScoutedTab: React.FC<MarketScoutedTabProps> = ({
  entries,
  shortlistIds,
  onOpenProfile,
  onInspectPlayer,
  onToggleShortlist,
  onOpenBuyout,
  onOpenLoan,
  onOpenTrade,
}) => {
  const [query, setQuery] = useState('');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'RIVALS' | 'FA' | 'SHORTLIST'>('ALL');

  const shortlistSet = useMemo(() => new Set(shortlistIds), [shortlistIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter(({ player, team }) => {
        if (posFilter !== 'ALL' && player.primaryPosition !== posFilter) return false;
        if (sourceFilter === 'RIVALS' && !team) return false;
        if (sourceFilter === 'FA' && team) return false;
        if (sourceFilter === 'SHORTLIST' && !shortlistSet.has(player.id)) return false;
        if (q) {
          const fullName = `${player.firstName} ${player.lastName}`.toLowerCase();
          const teamName = (team?.name ?? 'free agent').toLowerCase();
          if (!fullName.includes(q) && !teamName.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.player.overall - a.player.overall);
  }, [entries, posFilter, query, shortlistSet, sourceFilter]);

  return (
    <div className="fm-card rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Binoculars className="w-4 h-4 text-sky-400" />
            Giocatori Osservati ({entries.length})
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Tutti i giocatori con report scouting completato: valori reali, potenziale e azioni rapide di mercato.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca giocatore o club..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="fm-tabs">
            {(
              [
                ['ALL', 'Tutti'],
                ['RIVALS', 'Club'],
                ['FA', 'Free Agent'],
                ['SHORTLIST', 'Preferiti'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setSourceFilter(id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  sourceFilter === id
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => setPosFilter('ALL')}
          className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
            posFilter === 'ALL'
              ? 'bg-orange-500 text-slate-950'
              : 'bg-slate-800 text-slate-300 hover:text-white'
          }`}
        >
          Tutti ({entries.length})
        </button>
        {POSITIONS.map((pos) => (
          <button
            key={pos}
            onClick={() => setPosFilter(pos)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
              posFilter === pos
                ? 'bg-orange-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {pos} ({entries.filter((e) => e.player.primaryPosition === pos).length})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-sm text-slate-400 py-8 text-center">
          {entries.length === 0
            ? 'Nessun giocatore osservato al momento. Avvia uno scouting dalle Altre Squadre o dai Free Agent.'
            : 'Nessun giocatore osservato corrisponde ai filtri selezionati.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <th className="py-2 px-3 text-left">Giocatore</th>
                <th className="py-2 px-2 text-center">Ruolo</th>
                <th className="py-2 px-2 text-center">Età</th>
                <th className="py-2 px-2 text-center">OVR / POT</th>
                <th className="py-2 px-3 text-left">Club / Stato</th>
                <th className="py-2 px-3 text-right">Ingaggio</th>
                <th className="py-2 px-3 text-right">Buyout</th>
                <th className="py-2 px-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map(({ player, team, originLabel }) => {
                const isShortlisted = shortlistSet.has(player.id);
                const buyout = getPlayerBuyoutClause(player);
                const pot = getEffectivePotential(player);
                return (
                  <tr key={player.id} className="hover:bg-slate-800/35">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <CountryFlag nationality={player.nationality} size="sm" />
                        <button
                          type="button"
                          onClick={() => onOpenProfile(player.id)}
                          className="font-bold text-white hover:text-orange-400 cursor-pointer text-left"
                        >
                          {player.firstName[0]}. {player.lastName}
                        </button>
                        <FormationBadge
                          isItalianFormation={player.isItalianFormation}
                          formationCountry={player.formationCountry}
                          nationality={player.nationality}
                          naturalizedNationality={player.naturalizedNationality}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-bold text-slate-200">
                      {player.primaryPosition}
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-300">{player.age}</td>
                    <td className="py-2.5 px-2 text-center">
                      <span className="font-extrabold text-emerald-400">{player.overall}</span>
                      <span className="text-slate-500"> / </span>
                      <span className="font-bold text-sky-300">{pot}</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {team ? (
                        <span className="font-semibold text-slate-200">{team.name}</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                          Free Agent
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200 tabular-nums">
                      {formatEuro(player.salary)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-300 tabular-nums">
                      {team ? formatEuro(buyout) : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectPlayer(player, originLabel)}
                          title="Report Scouting"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleShortlist(
                              player.id,
                              `${player.firstName[0]}. ${player.lastName}`
                            )
                          }
                          title={isShortlisted ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            isShortlisted
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                        {team && (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenBuyout(player, team.id, team.name, buyout)}
                              className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold cursor-pointer"
                            >
                              Buyout
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenLoan(player, team.id, team.name)}
                              className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-[11px] font-bold cursor-pointer"
                            >
                              Prestito
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenTrade(player, team.id, team.name)}
                              className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[11px] font-bold cursor-pointer"
                            >
                              Scambio
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
