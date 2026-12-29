import React from 'react';
import { Check } from 'lucide-react';
import { MarketPlayerName } from './MarketTableCells';
import { formatEuro } from '../../engine/ratings';
import { getPlayerBuyoutClause } from '../../engine/scoutingEngine';
import { Player } from '../../types';

export const ListToggle: React.FC<{
  label: string;
  playerName: string;
  active: boolean;
  onToggle: () => void;
}> = ({ label, playerName, active, onToggle }) => (
  <button
    type="button"
    aria-pressed={active}
    aria-label={`${label}: ${playerName}`}
    onClick={onToggle}
    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
      active
        ? 'bg-orange-500/15 border-orange-500/50 text-orange-300'
        : 'bg-slate-800 border-transparent hover:bg-slate-700 text-slate-300'
    }`}
  >
    {active && <Check className="w-3.5 h-3.5" />}
    {label}
  </button>
);

interface TransferListTableProps {
  roster: Player[];
  sortedRoster: Player[];
  onOpenProfile: (playerId: string) => void;
  onExerciseLoanBuyout: (playerId: string) => void;
  onToggleTransferList: (playerId: string) => void;
  onToggleLoanList: (playerId: string) => void;
}

/** Rosa con lista cessioni e prestiti. */
export const TransferListTable: React.FC<TransferListTableProps> = ({
  roster,
  sortedRoster,
  onOpenProfile,
  onExerciseLoanBuyout,
  onToggleTransferList,
  onToggleLoanList,
}) => {
  return (
    <div className="fm-card rounded-2xl overflow-hidden">
      <div className="p-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">I tuoi giocatori</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Mettili in vendita o disponibili al prestito per ricevere offerte.
          </p>
        </div>
        <span className="text-xs text-slate-400">
          <b className="text-white">{roster.filter((p) => p.onTransferList).length}</b> in vendita •{' '}
          <b className="text-white">{roster.filter((p) => p.onLoanList).length}</b> per il prestito
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head whitespace-nowrap">
            <tr>
              <th className="py-3 px-5">Giocatore</th>
              <th className="py-3 px-2">Ruolo</th>
              <th className="py-3 px-2">Età</th>
              <th className="py-3 px-2 text-center">OVR</th>
              <th className="py-3 px-3 text-right">Stipendio</th>
              <th className="py-3 px-3 text-right">Clausola</th>
              <th className="py-3 px-5 text-right">Disponibile per</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {sortedRoster.map((p) => (
              <tr key={p.id} className="hover:bg-slate-800/40">
                <td className="py-2.5 px-5">
                  <MarketPlayerName player={p} onOpenProfile={onOpenProfile} />
                </td>
                <td className="py-2.5 px-2 font-semibold text-slate-200">{p.primaryPosition}</td>
                <td className="py-2.5 px-2 tabular-nums text-slate-300">{p.age}</td>
                <td className="py-2.5 px-2 text-center font-extrabold tabular-nums text-orange-400">
                  {p.overall}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-slate-300">
                  {formatEuro(p.salary)}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-slate-300">
                  {p.loanedFromTeamId ? '—' : formatEuro(getPlayerBuyoutClause(p))}
                </td>
                <td className="py-2.5 px-5">
                  <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                    {p.loanedFromTeamId ? (
                      <>
                        <span className="text-slate-400">
                          In prestito da {p.loanedFromTeamName ?? 'un altro club'}
                        </span>
                        {p.loanBuyoutOption ? (
                          <button
                            type="button"
                            onClick={() => onExerciseLoanBuyout(p.id)}
                            className="fm-btn-primary px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Riscatta ({formatEuro(p.loanBuyoutOption)})
                          </button>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <ListToggle
                          label="Vendita"
                          playerName={`${p.firstName} ${p.lastName}`}
                          active={Boolean(p.onTransferList)}
                          onToggle={() => onToggleTransferList(p.id)}
                        />
                        <ListToggle
                          label="Prestito"
                          playerName={`${p.firstName} ${p.lastName}`}
                          active={Boolean(p.onLoanList)}
                          onToggle={() => onToggleLoanList(p.id)}
                        />
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
