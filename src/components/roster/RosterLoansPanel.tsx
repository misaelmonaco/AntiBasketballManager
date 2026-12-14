import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Eye,
  Handshake,
} from 'lucide-react';
import { getLeagueConfig } from '../../data/teams';
import { formatEuro } from '../../engine/ratings';
import { Player, Team } from '../../types';
import { CountryFlag, FormationBadge } from '../CountryFlag';

export interface OutgoingLoanEntry {
  player: Player;
  hostTeam: Team;
}

interface Props {
  incomingLoans: Player[];
  outgoingLoans: OutgoingLoanEntry[];
  onOpenProfile: (playerId: string) => void;
  onExerciseLoanBuyout: (playerId: string) => { ok: boolean; message: string };
}

export const RosterLoansPanel: React.FC<Props> = ({
  incomingLoans,
  outgoingLoans,
  onOpenProfile,
  onExerciseLoanBuyout,
}) => {
  const fmtAvg = (total: number, gp: number) =>
    gp > 0 ? (total / gp).toFixed(1) : '-';

  return (
    <div className="space-y-5">
      {/* 1. PRESTITI IN ENTRATA */}
      <div className="fm-card rounded-2xl overflow-hidden border border-sky-500/25">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-sky-950/20">
          <div className="flex items-center gap-2">
            <ArrowDownLeft className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-extrabold text-white">
              Giocatori in Prestito in Entrata ({incomingLoans.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            In rosa fino al termine della stagione (con eventuale diritto di riscatto)
          </span>
        </div>

        {incomingLoans.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            Nessun giocatore attualmente in prestito in entrata. Puoi richiedere giocatori in prestito dalla sezione <b>Mercato → Altre Squadre</b>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="fm-table-head">
                <tr>
                  <th className="py-2.5 px-4">Giocatore</th>
                  <th className="py-2.5 px-2">Ruolo</th>
                  <th className="py-2.5 px-2 text-center">Età</th>
                  <th className="py-2.5 px-2 text-center">OVR</th>
                  <th className="py-2.5 px-3">Club Proprietario</th>
                  <th className="py-2.5 px-2 text-center">PG</th>
                  <th className="py-2.5 px-2 text-center">PTS</th>
                  <th className="py-2.5 px-2 text-center">PIR</th>
                  <th className="py-2.5 px-3 text-right">Ingaggio a carico</th>
                  <th className="py-2.5 px-4 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {incomingLoans.map((p) => {
                  const gp = p.seasonStats.gamesPlayed;
                  return (
                    <tr key={p.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <CountryFlag nationality={p.nationality} size="sm" />
                          <button
                            type="button"
                            onClick={() => onOpenProfile(p.id)}
                            className="font-bold text-white hover:text-orange-300 cursor-pointer text-left"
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
                      <td className="py-3 px-2 font-mono font-bold text-orange-300">
                        {p.primaryPosition}
                      </td>
                      <td className="py-3 px-2 text-center text-slate-300">{p.age}</td>
                      <td className="py-3 px-2 text-center">
                        <span className="px-2 py-0.5 rounded bg-slate-800 font-extrabold text-orange-400">
                          {p.overall}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-sky-300 font-semibold">
                        {p.loanedFromTeamName ?? 'Club Proprietario'}
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-slate-300">{gp}</td>
                      <td className="py-3 px-2 text-center font-mono font-bold text-white">
                        {fmtAvg(p.seasonStats.points, gp)}
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-emerald-300">
                        {fmtAvg(p.seasonStats.pir, gp)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-400 font-semibold">
                        {formatEuro(p.salary)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenProfile(p.id)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                            title="Apri Dossier"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {p.loanBuyoutOption && p.loanBuyoutOption > 0 && (
                            <button
                              type="button"
                              onClick={() => onExerciseLoanBuyout(p.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                            >
                              <Handshake className="w-3.5 h-3.5" />
                              Riscatta ({formatEuro(p.loanBuyoutOption)})
                            </button>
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

      {/* 2. PRESTITI IN USCITA */}
      <div className="fm-card rounded-2xl overflow-hidden border border-amber-500/25">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-amber-950/20">
          <div className="flex items-center gap-2">
            <ArrowUpRight className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-extrabold text-white">
              Giocatori di Proprietà in Prestito Altrove ({outgoingLoans.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Rientreranno automaticamente al club al termine della stagione
          </span>
        </div>

        {outgoingLoans.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            Nessun giocatore di proprietà attualmente in prestito in altri club. Puoi mettere giovani o riserve in <b>Lista Prestiti</b> dalla scheda <b>Mercato → Offerte</b>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="fm-table-head">
                <tr>
                  <th className="py-2.5 px-4">Giocatore</th>
                  <th className="py-2.5 px-2">Ruolo</th>
                  <th className="py-2.5 px-2 text-center">Età</th>
                  <th className="py-2.5 px-2 text-center">OVR</th>
                  <th className="py-2.5 px-3">Squadra Ospitante</th>
                  <th className="py-2.5 px-2 text-center">PG</th>
                  <th className="py-2.5 px-2 text-center">MIN</th>
                  <th className="py-2.5 px-2 text-center">PTS</th>
                  <th className="py-2.5 px-2 text-center">PIR</th>
                  <th className="py-2.5 px-3 text-right">Riscatto</th>
                  <th className="py-2.5 px-4 text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {outgoingLoans.map(({ player: p, hostTeam }) => {
                  const gp = p.seasonStats.gamesPlayed;
                  const hostLeague = getLeagueConfig(hostTeam.leagueId ?? 'ITA_LBA');
                  return (
                    <tr key={p.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <CountryFlag nationality={p.nationality} size="sm" />
                          <button
                            type="button"
                            onClick={() => onOpenProfile(p.id)}
                            className="font-bold text-white hover:text-orange-300 cursor-pointer text-left"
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
                      <td className="py-3 px-2 font-mono font-bold text-orange-300">
                        {p.primaryPosition}
                      </td>
                      <td className="py-3 px-2 text-center text-slate-300">{p.age}</td>
                      <td className="py-3 px-2 text-center">
                        <span className="px-2 py-0.5 rounded bg-slate-800 font-extrabold text-orange-400">
                          {p.overall}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-amber-200">{hostTeam.name}</div>
                        <div className="text-[10px] text-slate-400">{hostLeague.shortName}</div>
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-slate-300">{gp}</td>
                      <td className="py-3 px-2 text-center font-mono text-slate-300">
                        {fmtAvg(p.seasonStats.minutes, gp)}
                      </td>
                      <td className="py-3 px-2 text-center font-mono font-bold text-white">
                        {fmtAvg(p.seasonStats.points, gp)}
                      </td>
                      <td className="py-3 px-2 text-center font-mono text-emerald-300">
                        {fmtAvg(p.seasonStats.pir, gp)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-300">
                        {p.loanBuyoutOption && p.loanBuyoutOption > 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Coins className="w-3 h-3" />
                            {formatEuro(p.loanBuyoutOption)}
                          </span>
                        ) : (
                          <span className="text-slate-500">Secco</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(p.id)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                          title="Apri Dossier"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
