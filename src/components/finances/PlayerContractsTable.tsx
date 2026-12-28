import React from 'react';
import { Users } from 'lucide-react';
import { formatEuro } from '../../engine/ratings';
import { getPlayerBuyoutClause } from '../../engine/transferEvaluationEngine';
import { Player } from '../../types';
import { CountryFlag, FormationBadge } from '../CountryFlag';

interface PlayerContractsTableProps {
  roster: Player[];
  wageBill: number;
  seasonYear: number;
  onOpenProfile: (playerId: string) => void;
}

export const PlayerContractsTable: React.FC<PlayerContractsTableProps> = ({
  roster,
  wageBill,
  seasonYear,
  onOpenProfile,
}) => {
  const sortedRoster = [...roster].sort((a, b) => b.salary - a.salary);

  return (
    <div className="fm-card rounded-2xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Users className="w-4 h-4 text-orange-400" />
          Contratti Giocatori ({sortedRoster.length})
        </div>
        <span className="text-xs text-slate-400">
          Ordinati per stipendio annuale decrescente
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head">
            <tr>
              <th className="py-2.5 px-4">Giocatore</th>
              <th className="py-2.5 px-2 text-center">Ruolo</th>
              <th className="py-2.5 px-2 text-center">Età</th>
              <th className="py-2.5 px-2 text-center">OVR</th>
              <th className="py-2.5 px-3">Ruolo Contrattuale</th>
              <th className="py-2.5 px-3 text-right">Stipendio / Anno</th>
              <th className="py-2.5 px-2 text-center">Scadenza</th>
              <th className="py-2.5 px-3 text-right">Clausola Buyout</th>
              <th className="py-2.5 px-3 text-right">% Monte Ingaggi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {sortedRoster.map((p) => {
              const share =
                wageBill > 0 ? ((p.salary / wageBill) * 100).toFixed(1) : '0.0';
              const buyout = getPlayerBuyoutClause(p);
              return (
                <tr key={p.id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      <CountryFlag nationality={p.nationality} size="sm" />
                      <button
                        onClick={() => onOpenProfile(p.id)}
                        className="font-bold text-slate-100 hover:text-orange-400 hover:underline cursor-pointer text-left"
                      >
                        {p.firstName} {p.lastName}
                      </button>
                      <FormationBadge
                        isItalianFormation={p.isItalianFormation}
                        formationCountry={p.formationCountry}
                        nationality={p.nationality}
                        naturalizedNationality={p.naturalizedNationality}
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-semibold text-slate-300">
                    {p.primaryPosition}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-400">
                    {p.age}
                  </td>
                  <td className="py-2.5 px-2 text-center font-extrabold text-orange-400">
                    {p.overall}
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {p.promisedRole ?? 'Giocatore di rotazione'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold font-mono text-emerald-300 tabular-nums">
                    {formatEuro(p.salary)}
                  </td>
                  <td className="py-2.5 px-2 text-center text-slate-300">
                    {seasonYear + p.contractYears} ({p.contractYears}a)
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-400 tabular-nums">
                    {formatEuro(buyout)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                    {share}%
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
