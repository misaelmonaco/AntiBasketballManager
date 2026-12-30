import React, { useMemo, useState } from 'react';
import { formatEuro } from '../../engine/ratings';
import { CareerSave, TransferRecord } from '../../types';
import { CountryFlag } from '../CountryFlag';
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

const total = (records: TransferRecord[]) => records.reduce((sum, r) => sum + (r.fee ?? 0), 0);

/** Arrivi e partenze di un club, stagione per stagione. */
export const ClubTransfersTab: React.FC<{ career: CareerSave; teamId: string }> = ({
  career,
  teamId,
}) => {
  const [season, setSeason] = useState(career.seasonYear);
  const own = (career.transferLog ?? []).filter(
    (r) => r.fromTeamId === teamId || r.toTeamId === teamId
  );
  const seasons = [...new Set([career.seasonYear, ...own.map((r) => r.seasonYear)])].sort(
    (a, b) => b - a
  );
  const shown = own.filter((r) => r.seasonYear === season);
  const arrivals = shown.filter((r) => r.toTeamId === teamId);
  const departures = shown.filter((r) => r.fromTeamId === teamId);
  const balance = total(departures) - total(arrivals);
  const activeIds = useMemo(() => getActivePlayerIds(career), [career.teams, career.freeAgents]);

  const renderList = (title: string, records: TransferRecord[], incoming: boolean) => (
    <section className="fm-card rounded-2xl overflow-hidden">
      <h3 className="px-4 py-3 border-b border-slate-800 text-sm font-bold text-white">
        {title} <span className="text-slate-400">({records.length})</span>
      </h3>
      {records.length === 0 ? (
        <p className="p-6 text-center text-xs text-slate-400">Nessun movimento in questa stagione.</p>
      ) : (
        <ul className="divide-y divide-slate-800/60">
          {records.map((r, i) => (
            <li
              key={`${r.playerId}_${i}`}
              className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <CountryFlag nationality={r.nationality} size="sm" />
                  <TransferPlayerName record={r} isActive={activeIds.has(r.playerId)} />
                  <span className="text-slate-400 whitespace-nowrap">
                    {r.position} • {r.age} anni •{' '}
                    <b className="text-amber-400">{getTransferOverall(r, career)}</b>
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {incoming ? 'da ' : 'a '}
                  <TransferClub career={career} teamId={incoming ? r.fromTeamId : r.toTeamId} />
                </div>
              </div>
              <div className="text-right whitespace-nowrap shrink-0">
                <div className={`font-bold ${KIND_META[r.kind].className}`}>
                  {KIND_META[r.kind].label}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {r.fee ? `${formatFee(r)} • ` : ''}
                  {formatTransferDate(r)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="fm-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <p>
          Speso: <b className="text-white">{formatEuro(total(arrivals))}</b> • Incassato:{' '}
          <b className="text-white">{formatEuro(total(departures))}</b> • Saldo:{' '}
          <b className={balance >= 0 ? 'text-emerald-400' : 'text-rose-300'}>{formatEuro(balance)}</b>
        </p>
        <div className="fm-tabs" role="group" aria-label="Stagione">
          {seasons.map((year) => (
            <button
              key={year}
              type="button"
              aria-pressed={season === year}
              onClick={() => setSeason(year)}
              className={`fm-tab ${season === year ? 'fm-tab-active' : ''}`}
            >
              {formatSeason(year)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {renderList('Arrivi', arrivals, true)}
        {renderList('Partenze', departures, false)}
      </div>
    </div>
  );
};
