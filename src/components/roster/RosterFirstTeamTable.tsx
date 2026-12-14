import React from 'react';
import {
  ArrowDownLeft,
  Eye,
  FileSignature,
  Tag,
  UserX,
} from 'lucide-react';
import {
  getEffectivePotential,
  getPlayerCareerStage,
} from '../../engine/playerProgressionEngine';
import { formatEuro } from '../../engine/ratings';
import { Player, Position } from '../../types';
import { CountryFlag, FormationBadge } from '../CountryFlag';
import { SortableTh, SortDir } from '../SortableHeader';
import { RosterSortKey } from './RosterYouthTable';

const POS_PILL_STYLE: Record<Position, string> = {
  PG: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  SG: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  SF: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  PF: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  C: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

function ovrBadgeClass(ovr: number): string {
  if (ovr >= 84)
    return 'bg-gradient-to-br from-orange-500/30 to-amber-500/20 border-orange-400/50 text-orange-300';
  if (ovr >= 76)
    return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300';
  if (ovr >= 68) return 'bg-sky-500/15 border-sky-500/35 text-sky-300';
  return 'bg-slate-800/90 border-white/10 text-slate-300';
}

interface RosterFirstTeamTableProps {
  players: Player[];
  seasonYear: number;
  sortKey: RosterSortKey;
  sortDir: SortDir;
  onSort: (key: RosterSortKey) => void;
  onToggleMatchdaySquad: (playerId: string) => void;
  onOpenProfile: (playerId: string) => void;
  onDemoteToYouth: (playerId: string) => void;
  onToggleTransferList: (playerId: string) => void;
  onRenewPlayer: (player: Player) => void;
  onConfirmCut: (player: Player) => void;
}

export const RosterFirstTeamTable: React.FC<RosterFirstTeamTableProps> = ({
  players,
  seasonYear,
  sortKey,
  sortDir,
  onSort,
  onToggleMatchdaySquad,
  onOpenProfile,
  onDemoteToYouth,
  onToggleTransferList,
  onRenewPlayer,
  onConfirmCut,
}) => {
  return (
    <div className="fm-card rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head">
            <tr>
              <SortableTh
                label="Referto"
                sortKey="slot"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                align="center"
                className="py-3 px-3"
              />
              <SortableTh
                label="Giocatore"
                sortKey="name"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                className="py-3 px-3"
              />
              <SortableTh
                label="Naz."
                sortKey="nationality"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                className="py-3 px-2"
              />
              <SortableTh
                label="Ruolo"
                sortKey="position"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                className="py-3 px-2"
              />
              <SortableTh
                label="Età"
                sortKey="age"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                align="center"
                className="py-3 px-2"
              />
              <SortableTh
                label="OVR"
                sortKey="overall"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                align="center"
                className="py-3 px-2"
              />
              <SortableTh
                label="Cond."
                sortKey="condition"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                align="center"
                className="py-3 px-2"
              />
              <SortableTh
                label="Morale"
                sortKey="morale"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                align="center"
                className="py-3 px-2"
              />
              <SortableTh
                label="Stipendio"
                sortKey="salary"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                className="py-3 px-3"
              />
              <SortableTh
                label="Scadenza"
                sortKey="contract"
                activeKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                className="py-3 px-3"
              />
              <th className="py-3 px-3 text-right">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {players.map((p) => {
              const isActive = p.rosterSlot !== 'reserve';
              const expiryYear = seasonYear + p.contractYears;
              return (
                <tr
                  key={p.id}
                  className={`transition-colors border-l-2 ${
                    p.isItalianFormation
                      ? 'border-l-emerald-500/75'
                      : 'border-l-amber-500/55'
                  } ${
                    isActive
                      ? 'hover:bg-white/[0.035]'
                      : 'bg-black/25 opacity-75 hover:opacity-100'
                  }`}
                >
                  <td className="py-3 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={() => onToggleMatchdaySquad(p.id)}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-950 accent-orange-500 cursor-pointer"
                      title={
                        isActive ? 'Rimuovi dai convocati' : 'Convoca A Referto'
                      }
                    />
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-slate-900 border border-white/10 font-mono text-[10.5px] font-bold text-slate-300 flex items-center justify-center shrink-0">
                        #{p.jerseyNumber}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => onOpenProfile(p.id)}
                            className="font-bold text-slate-100 hover:text-orange-400 transition-colors text-left cursor-pointer"
                          >
                            {p.firstName} {p.lastName}
                          </button>
                          {p.onTransferList && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[9px] font-extrabold uppercase">
                              Sul Mercato
                            </span>
                          )}
                          {p.loanedFromTeamName && (
                            <span
                              title={`In prestito da ${p.loanedFromTeamName}`}
                              className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[9px] font-extrabold uppercase"
                            >
                              Prestito
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span
                            className={
                              p.rosterSlot === 'starter'
                                ? 'text-orange-300/90 font-semibold'
                                : ''
                            }
                          >
                            {p.rosterSlot === 'starter'
                              ? 'Quintetto Base'
                              : p.rosterSlot === 'bench'
                              ? 'Panchina'
                              : 'Fuori Referto'}
                          </span>
                          {p.injuryWeeks > 0 && (
                            <span className="text-red-400 font-bold">
                              • Infortunato ({p.injuryWeeks} sett.)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-1.5">
                      <CountryFlag nationality={p.nationality} size="sm" />
                      <FormationBadge
                        isItalianFormation={p.isItalianFormation}
                        formationCountry={p.formationCountry}
                        nationality={p.nationality}
                        naturalizedNationality={p.naturalizedNationality}
                      />
                    </div>
                  </td>
                  <td className="py-3 px-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[11px] font-bold ${
                        POS_PILL_STYLE[p.primaryPosition]
                      }`}
                    >
                      {p.primaryPosition}
                      {p.secondaryPosition ? `/${p.secondaryPosition}` : ''}
                    </span>
                  </td>
                  <td className="py-3 px-2 text-center font-mono text-slate-300">{p.age}</td>
                  <td className="py-3 px-2 text-center">
                    {(() => {
                      const pot = getEffectivePotential(p);
                      const hasUpside = pot > p.overall;
                      const delta = p.lastOvrDelta ?? 0;
                      const stage = getPlayerCareerStage(p);
                      return (
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <div className="flex items-center gap-1">
                            <span
                              className={`inline-flex items-center justify-center w-8 py-0.5 rounded-lg border font-mono font-extrabold ${ovrBadgeClass(
                                p.overall
                              )}`}
                            >
                              {p.overall}
                            </span>
                            {delta !== 0 && (
                              <span
                                title={`Variazione OVR ultima stagione: ${delta > 0 ? `+${delta}` : delta}`}
                                className={`font-mono text-[10px] font-black ${
                                  delta > 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}
                              </span>
                            )}
                          </div>
                          {hasUpside ? (
                            <span
                              title={`Potenziale stimato: ${pot} (${stage.label})`}
                              className="font-mono text-[9.5px] font-bold text-sky-300 leading-none"
                            >
                              POT {pot}
                            </span>
                          ) : p.age >= 33 ? (
                            <span className="font-mono text-[9px] font-bold text-rose-400/90 leading-none">
                              Calo
                            </span>
                          ) : null}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="py-3 px-2 text-center">
                    <div className="inline-flex flex-col items-center gap-1 min-w-[44px]">
                      <span
                        className={`font-mono font-bold text-[11px] leading-none ${
                          p.condition >= 85
                            ? 'text-emerald-400'
                            : p.condition >= 68
                            ? 'text-amber-400'
                            : 'text-red-400'
                        }`}
                      >
                        {p.condition}%
                      </span>
                      <div className="w-10 h-1 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            p.condition >= 85
                              ? 'bg-emerald-400'
                              : p.condition >= 68
                              ? 'bg-amber-400'
                              : 'bg-red-400'
                          }`}
                          style={{ width: `${Math.min(100, p.condition)}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-center">
                    <span
                      className={`font-mono font-bold ${
                        p.morale >= 70
                          ? 'text-emerald-400'
                          : p.morale >= 50
                          ? 'text-amber-400'
                          : 'text-red-400'
                      }`}
                    >
                      {p.morale}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-slate-200">
                    {formatEuro(p.salary)}
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-400">Giu {expiryYear}</td>
                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => onOpenProfile(p.id)}
                        title="Dossier giocatore"
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {p.age <= 19 && (
                        <button
                          onClick={() => onDemoteToYouth(p.id)}
                          title="Rimanda nelle Giovanili U19"
                          className="p-1.5 rounded-lg bg-slate-900 hover:bg-emerald-500/20 border border-white/10 text-slate-300 hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => onToggleTransferList(p.id)}
                        title={
                          p.onTransferList
                            ? 'Rimuovi dalla lista trasferimenti'
                            : 'Metti sul mercato (attira offerte)'
                        }
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          p.onTransferList
                            ? 'bg-amber-500/25 border-amber-500/50 text-amber-300'
                            : 'bg-slate-900 hover:bg-amber-500/20 border-white/10 text-slate-300 hover:text-amber-300'
                        }`}
                      >
                        <Tag className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onRenewPlayer(p)}
                        title="Rinnova contratto"
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-orange-500/20 border border-white/10 text-slate-300 hover:text-orange-300 transition-colors cursor-pointer"
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onConfirmCut(p)}
                        title="Taglia giocatore (con buonuscita)"
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-950/70 border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                      >
                        <UserX className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
