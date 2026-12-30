import React, { useMemo, useState } from 'react';
import { formatEuro } from '../../engine/ratings';
import { CareerSave, LeagueId, TransferKind } from '../../types';
import { CountryFlag } from '../CountryFlag';
import { LeagueDropdown } from '../LeagueDropdown';
import { MARKET_FIELD, MARKET_SECONDARY_BUTTON } from '../market/MarketTableCells';
import {
  formatFee,
  formatSeason,
  formatTransferDate,
  getActivePlayerIds,
  getTransferOverall,
  KIND_META,
  TransferClub,
  TransferPlayerName,
} from './transferDisplay';

const PAGE_SIZE = 50;

type KindFilter = 'all' | 'buyout' | 'free' | 'loan' | 'swap' | 'released';

const KIND_FILTERS: { id: KindFilter; label: string; kinds: TransferKind[] }[] = [
  { id: 'all', label: 'Tutti', kinds: Object.keys(KIND_META) as TransferKind[] },
  { id: 'buyout', label: 'Acquisti', kinds: ['buyout', 'transfer'] },
  { id: 'free', label: 'Parametro zero', kinds: ['free'] },
  { id: 'loan', label: 'Prestiti', kinds: ['loan', 'loan_return'] },
  { id: 'swap', label: 'Scambi', kinds: ['swap'] },
  { id: 'released', label: 'Svincoli', kinds: ['released'] },
];

type Scope = LeagueId | 'ALL' | 'MINE';

/** Registro completo dei movimenti: Mercato in carriera, schermata dedicata in simulazione. */
export const TransferLogPanel: React.FC<{ career: CareerSave }> = ({ career }) => {
  const userTeam = career.observerMode
    ? undefined
    : career.teams.find((t) => t.id === career.userTeamId);
  const [scope, setScope] = useState<Scope>(userTeam?.leagueId ?? 'ALL');
  const [kind, setKind] = useState<KindFilter>('all');
  const [season, setSeason] = useState(career.seasonYear);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const log = career.transferLog ?? [];
  const seasons = useMemo(
    () => [...new Set([career.seasonYear, ...log.map((r) => r.seasonYear)])].sort((a, b) => b - a),
    [log, career.seasonYear]
  );
  const activeIds = useMemo(() => getActivePlayerIds(career), [career.teams, career.freeAgents]);

  const inScope = useMemo(() => {
    const leagueOf = new Map(career.teams.map((t) => [t.id, t.leagueId ?? 'ITA_LBA']));
    const nameOf = new Map(career.teams.map((t) => [t.id, t.name.toLowerCase()]));
    const text = query.trim().toLowerCase();
    return log.filter((r) => {
      const clubs = [r.fromTeamId, r.toTeamId].filter((id): id is string => Boolean(id));
      return (
        r.seasonYear === season &&
        (scope === 'ALL' ||
          (scope === 'MINE'
            ? clubs.includes(career.userTeamId)
            : clubs.some((id) => leagueOf.get(id) === scope))) &&
        (!text ||
          r.name.toLowerCase().includes(text) ||
          clubs.some((id) => nameOf.get(id)?.includes(text)))
      );
    });
  }, [log, career.teams, career.userTeamId, season, scope, query]);

  const matches = (filter: KindFilter) => {
    const { kinds } = KIND_FILTERS.find((f) => f.id === filter)!;
    return inScope.filter((r) => kinds.includes(r.kind));
  };
  const rows = matches(kind);
  const spent = inScope.reduce((sum, r) => sum + (r.fee ?? 0), 0);
  const top = inScope.reduce<(typeof inScope)[number] | undefined>(
    (best, r) => ((r.fee ?? 0) > (best?.fee ?? 0) ? r : best),
    undefined
  );
  // Ogni cambio di filtro riparte dall'inizio dell'elenco
  const change = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setLimit(PAGE_SIZE);
  };

  return (
    <div className="space-y-4">
      <div className="fm-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <LeagueDropdown<Scope>
            value={scope}
            onChange={change(setScope)}
            ariaLabel="Campionato dei movimenti"
            extraOptions={[
              { value: 'ALL', label: 'Tutti i campionati' },
              ...(userTeam ? [{ value: 'MINE' as const, label: 'La mia squadra' }] : []),
            ]}
          />
          {seasons.length > 1 && (
            <select
              aria-label="Stagione"
              value={season}
              onChange={(e) => change(setSeason)(Number(e.target.value))}
              className={MARKET_FIELD}
            >
              {seasons.map((year) => (
                <option key={year} value={year}>
                  Stagione {formatSeason(year)}
                </option>
              ))}
            </select>
          )}
          <input
            type="search"
            aria-label="Cerca giocatore o squadra"
            placeholder="Cerca giocatore o squadra"
            value={query}
            onChange={(e) => change(setQuery)(e.target.value)}
            className={`${MARKET_FIELD} w-56`}
          />
          <p className="ml-auto text-xs text-slate-400">
            Spesa in clausole: <b className="text-white">{formatEuro(spent)}</b>
            {top && (
              <>
                {' '}
                • Colpo più caro: <b className="text-white">{top.name}</b> ({formatFee(top)})
              </>
            )}
          </p>
        </div>
        <div className="fm-tabs w-fit max-w-full" role="group" aria-label="Tipo di movimento">
          {KIND_FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => change(setKind)(id)}
              className={`fm-tab ${kind === id ? 'fm-tab-active' : ''}`}
            >
              {label} ({matches(id).length})
            </button>
          ))}
        </div>
      </div>

      <div className="fm-card rounded-2xl overflow-x-auto">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-400">
            Nessun movimento con questi filtri. I nuovi trasferimenti compaiono qui man mano che la
            stagione va avanti.
          </p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="fm-table-head whitespace-nowrap">
              <tr>
                <th className="py-3 px-4">Data</th>
                <th className="py-3 px-2">Giocatore</th>
                <th className="py-3 px-2">Ruolo</th>
                <th className="py-3 px-2">Età</th>
                <th className="py-3 px-2 text-center">OVR</th>
                <th className="py-3 px-2">Da</th>
                <th className="py-3 px-2">A</th>
                <th className="py-3 px-2">Tipo</th>
                <th className="py-3 px-4 text-right">Costo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {rows.slice(0, limit).map((r, i) => (
                <tr key={`${r.playerId}_${r.date}_${r.kind}_${i}`} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 whitespace-nowrap text-slate-400">
                    {formatTransferDate(r)}
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <CountryFlag nationality={r.nationality} size="sm" />
                      <TransferPlayerName record={r} isActive={activeIds.has(r.playerId)} />
                    </div>
                  </td>
                  <td className="py-2.5 px-2 font-semibold text-slate-200">{r.position}</td>
                  <td className="py-2.5 px-2 tabular-nums text-slate-300">{r.age}</td>
                  <td className="py-2.5 px-2 text-center font-bold tabular-nums text-amber-400 whitespace-nowrap">
                    {getTransferOverall(r, career)}
                  </td>
                  <td className="py-2.5 px-2">
                    <TransferClub career={career} teamId={r.fromTeamId} />
                  </td>
                  <td className="py-2.5 px-2">
                    <TransferClub career={career} teamId={r.toTeamId} />
                  </td>
                  <td className={`py-2.5 px-2 font-bold whitespace-nowrap ${KIND_META[r.kind].className}`}>
                    {KIND_META[r.kind].label}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap text-slate-200">
                    {['released', 'loan_return', 'swap'].includes(r.kind) ? '—' : formatFee(r)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {rows.length > limit && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => setLimit(limit + PAGE_SIZE)}
            className={MARKET_SECONDARY_BUTTON}
          >
            Mostra altri ({rows.length - limit})
          </button>
        </div>
      )}
    </div>
  );
};
