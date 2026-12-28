import React, { useMemo } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, History } from 'lucide-react';
import {
  buildMonthlyCashflowSummary,
  LEDGER_CATEGORY_LABELS,
} from '../../engine/financialLedgerEngine';
import { formatEuro } from '../../engine/ratings';
import { FinancialLedgerEntry } from '../../types';

interface CashMovementsCardProps {
  ledger: FinancialLedgerEntry[] | undefined;
  currentCash: number;
  seasonYear: number;
}

export const CashMovementsCard: React.FC<CashMovementsCardProps> = ({
  ledger,
  currentCash,
  seasonYear,
}) => {
  const summary = useMemo(
    () => buildMonthlyCashflowSummary(ledger, currentCash, seasonYear),
    [ledger, currentCash, seasonYear]
  );

  const entries = useMemo(
    () => [...(ledger ?? [])].reverse(),
    [ledger]
  );

  return (
    <div className="fm-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-300">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-extrabold text-white">
              Movimenti di cassa
            </div>
            <div className="text-[11px] text-slate-400">
              Totali per voce e registro delle operazioni, dalla più recente
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 font-mono font-bold text-emerald-300">
            <ArrowUpRight className="w-3.5 h-3.5" />
            Entrate: {formatEuro(summary.totalIncome)}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 font-mono font-bold text-rose-300">
            <ArrowDownRight className="w-3.5 h-3.5" />
            Uscite: {formatEuro(summary.totalExpense)}
          </span>
        </div>
      </div>

      <div className="fm-subcard rounded-2xl p-3.5 space-y-2.5">
        <div className="text-[11px] text-slate-400 font-semibold">
          Bilancio Netto per Voce
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1.5">
          {summary.categoryTotals.map((cat) => (
            <div
              key={cat.category}
              className="flex items-center justify-between text-xs py-1 border-b border-slate-800/70"
            >
              <span className="text-slate-300">{cat.label}</span>
              <span
                className={`font-mono font-bold ${
                  cat.total >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {cat.total >= 0 ? '+' : ''}
                {formatEuro(cat.total)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Registro Ultimi Movimenti */}
      {entries.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <History className="w-3.5 h-3.5 text-slate-400" />
            Registro operazioni ({entries.length})
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-800/80">
            <table className="w-full text-xs text-left">
              <thead className="fm-table-head">
                <tr>
                  <th className="py-2 px-3">Data</th>
                  <th className="py-2 px-3">Voce</th>
                  <th className="py-2 px-3">Descrizione</th>
                  <th className="py-2 px-3 text-right">Importo</th>
                  <th className="py-2 px-3 text-right">Cassa Dopo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {entries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/35">
                    <td className="py-2 px-3 font-mono text-slate-400">{item.date}</td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-900 border border-white/10 text-[11px] font-bold text-slate-300">
                        {LEDGER_CATEGORY_LABELS[item.category]}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-200">{item.label}</td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-bold ${
                        item.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {item.amount >= 0 ? '+' : ''}
                      {formatEuro(item.amount)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-amber-300">
                      {formatEuro(item.cashAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
