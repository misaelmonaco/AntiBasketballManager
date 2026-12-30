import React from 'react';
import { formatItalianDate } from '../../engine/calendarUtils';
import { formatEuro } from '../../engine/ratings';
import { getAttributeEstimate } from '../../engine/scoutingEngine';
import { useGameStore } from '../../store/gameStore';
import { CareerSave, TransferKind, TransferRecord } from '../../types';

/** Testi e celle comuni al registro generale e alla scheda di un club. */

export const KIND_META: Record<TransferKind, { label: string; className: string }> = {
  buyout: { label: 'Acquisto', className: 'text-emerald-300' },
  free: { label: 'Parametro zero', className: 'text-sky-300' },
  loan: { label: 'Prestito', className: 'text-amber-300' },
  loan_return: { label: 'Fine prestito', className: 'text-slate-300' },
  swap: { label: 'Scambio', className: 'text-violet-300' },
  released: { label: 'Svincolato', className: 'text-rose-300' },
  transfer: { label: 'Trasferimento', className: 'text-slate-300' },
};

export const formatSeason = (year: number) => `${year}/${String((year + 1) % 100).padStart(2, '0')}`;

export const formatTransferDate = (record: TransferRecord) =>
  record.date ? formatItalianDate(record.date) : '—';

export const formatFee = (record: TransferRecord) =>
  record.fee ? formatEuro(record.fee) : record.kind === 'transfer' ? '—' : 'Gratis';

/** Il valore vero solo di chi è osservato o in rosa, come nel resto del Mercato. */
export function getTransferOverall(record: TransferRecord, career: CareerSave): string {
  const own = [record.fromTeamId, record.toTeamId].includes(career.userTeamId);
  if (career.observerMode || own || career.scoutedPlayerIds.includes(record.playerId)) {
    return String(record.overall);
  }
  const staff = career.teams.find((t) => t.id === career.userTeamId)?.staff;
  const rating = staff?.scout?.rating ?? staff?.scout_director?.rating ?? 60;
  const { min, max } = getAttributeEstimate(record.overall, record.playerId, 'ovr', rating);
  return `${min}-${max}`;
}

/** Nome cliccabile finché il giocatore è ancora nel gioco. */
export const TransferPlayerName: React.FC<{ record: TransferRecord; isActive: boolean }> = ({
  record,
  isActive,
}) => {
  const openPlayerProfile = useGameStore((s) => s.openPlayerProfile);
  return isActive ? (
    <button
      type="button"
      onClick={() => openPlayerProfile(record.playerId)}
      className="font-bold text-white hover:text-orange-400 text-left cursor-pointer"
    >
      {record.name}
    </button>
  ) : (
    <span className="font-bold text-slate-300">{record.name}</span>
  );
};

/** Nome del club, o "Svincolati" quando il giocatore arriva o finisce senza squadra. */
export const TransferClub: React.FC<{ career: CareerSave; teamId?: string }> = ({
  career,
  teamId,
}) => {
  const openTeamProfile = useGameStore((s) => s.openTeamProfile);
  const team = teamId ? career.teams.find((t) => t.id === teamId) : undefined;
  if (!team) return <span className="text-slate-400">Svincolati</span>;
  if (team.id === career.userTeamId) {
    return <span className="font-bold text-orange-300">{team.name}</span>;
  }
  return (
    <button
      type="button"
      onClick={() => openTeamProfile(team.id)}
      className="font-semibold text-slate-200 hover:text-orange-400 text-left cursor-pointer"
    >
      {team.name}
    </button>
  );
};

export function getActivePlayerIds(career: CareerSave): Set<string> {
  return new Set([...career.teams.flatMap((t) => t.roster), ...career.freeAgents].map((p) => p.id));
}
