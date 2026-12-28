import React from 'react';
import { AlertTriangle, Dices, GraduationCap, Users } from 'lucide-react';
import { formatEuro } from '../../engine/ratings';
import { Nationality, Player, Position } from '../../types';

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const NATIONALITIES: { code: Nationality; label: string }[] = [
  { code: 'ITA', label: 'ITA (Italiano)' },
  { code: 'USA', label: 'USA (Formato ITA)' },
  { code: 'SRB', label: 'SRB (Formato ITA)' },
  { code: 'ESP', label: 'ESP (Formato ITA)' },
  { code: 'FRA', label: 'FRA (Formato ITA)' },
  { code: 'GRE', label: 'GRE (Formato ITA)' },
  { code: 'ARG', label: 'ARG (Formato ITA)' },
  { code: 'LTU', label: 'LTU (Formato ITA)' },
];

interface RoadToGloryRosterStepProps {
  roster: Player[];
  youthRoster: Player[];
  foreignCount: number;
  isRosterValid: boolean;
  onRegenerateRoster: () => void;
  onUpdateFirstTeamPlayer: (playerId: string, patch: Partial<Player>) => void;
  onUpdateYouthPlayer: (playerId: string, patch: Partial<Player>) => void;
}

export const RoadToGloryRosterStep: React.FC<RoadToGloryRosterStepProps> = ({
  roster,
  youthRoster,
  foreignCount,
  isRosterValid,
  onRegenerateRoster,
  onUpdateFirstTeamPlayer,
  onUpdateYouthPlayer,
}) => {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 fm-card rounded-2xl p-4">
        <div className="space-y-0.5">
          <div className="text-xs font-extrabold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-orange-400" />
            Rosa Generata ({roster.length} Prima Squadra + {youthRoster.length} U19)
          </div>
          <div className="text-[11px] text-slate-400">
            Modifica liberamente numeri di maglia, nomi, cognomi, ruoli, età e nazionalità prima di iniziare.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
              foreignCount === 0 && isRosterValid
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
            }`}
          >
            {foreignCount === 0 && isRosterValid ? (
              'Conforme B2 (solo formazione ITA — 0 STR)'
            ) : (
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Stranieri (STR) non ammessi in B2: {foreignCount}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={onRegenerateRoster}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white cursor-pointer"
          >
            <Dices className="w-3.5 h-3.5 text-orange-400" />
            Rigenera Rosa Casuale
          </button>
        </div>
      </div>

      <div className="fm-card rounded-2xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-800 text-xs font-extrabold uppercase tracking-wider text-orange-300">
          Prima Squadra (12 Giocatori)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="fm-table-head">
              <tr>
                <th className="py-2 px-3 w-16">#</th>
                <th className="py-2 px-2">Nome</th>
                <th className="py-2 px-2">Cognome</th>
                <th className="py-2 px-2 w-24">Ruolo</th>
                <th className="py-2 px-2 w-20">Età</th>
                <th className="py-2 px-2 w-36">Nazionalità</th>
                <th className="py-2 px-2 text-center">OVR</th>
                <th className="py-2 px-3 text-right">Ingaggio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {roster.map((p) => {
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30">
                    <td className="py-1.5 px-3">
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={p.jerseyNumber}
                        onChange={(e) =>
                          onUpdateFirstTeamPlayer(p.id, {
                            jerseyNumber: Math.max(
                              0,
                              Math.min(99, Number(e.target.value) || 0)
                            ),
                          })
                        }
                        className="w-12 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-white text-center"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="text"
                        maxLength={20}
                        value={p.firstName}
                        onChange={(e) =>
                          onUpdateFirstTeamPlayer(p.id, {
                            firstName: e.target.value,
                          })
                        }
                        className="w-full min-w-[95px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="text"
                        maxLength={22}
                        value={p.lastName}
                        onChange={(e) =>
                          onUpdateFirstTeamPlayer(p.id, {
                            lastName: e.target.value,
                          })
                        }
                        className="w-full min-w-[105px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-bold"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <select
                        value={p.primaryPosition}
                        onChange={(e) =>
                          onUpdateFirstTeamPlayer(p.id, {
                            primaryPosition: e.target.value as Position,
                          })
                        }
                        className="px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-orange-300"
                      >
                        {POSITIONS.map((pos) => (
                          <option key={pos} value={pos}>
                            {pos}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 px-2">
                      <input
                        type="number"
                        min={16}
                        max={40}
                        value={p.age}
                        onChange={(e) =>
                          onUpdateFirstTeamPlayer(p.id, {
                            age: Math.max(
                              16,
                              Math.min(40, Number(e.target.value) || 20)
                            ),
                          })
                        }
                        className="w-14 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 font-mono text-white text-center"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <select
                        value={p.nationality}
                        onChange={(e) => {
                          const nat = e.target.value as Nationality;
                          onUpdateFirstTeamPlayer(p.id, {
                            nationality: nat,
                            isItalianFormation: true,
                            formationCountry: 'ITA',
                          });
                        }}
                        className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-200"
                      >
                        {NATIONALITIES.map((n) => (
                          <option key={n.code} value={n.code}>
                            {n.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 px-2 text-center">
                      <span className="px-2 py-0.5 rounded bg-slate-800 font-mono font-extrabold text-orange-400">
                        {p.overall}
                      </span>
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono text-emerald-400">
                      {formatEuro(p.salary)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="fm-card rounded-2xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-800 text-xs font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
          <GraduationCap className="w-4 h-4" />
          Settore Giovanile U19 (4 Prospetti)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="fm-table-head">
              <tr>
                <th className="py-2 px-3 w-16">#</th>
                <th className="py-2 px-2">Nome</th>
                <th className="py-2 px-2">Cognome</th>
                <th className="py-2 px-2 w-24">Ruolo</th>
                <th className="py-2 px-2 text-center">Età</th>
                <th className="py-2 px-2 text-center">OVR</th>
                <th className="py-2 px-3 text-center">POT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {youthRoster.map((yp) => (
                <tr key={yp.id} className="hover:bg-slate-800/30">
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={yp.jerseyNumber}
                      onChange={(e) =>
                        onUpdateYouthPlayer(yp.id, {
                          jerseyNumber: Math.max(
                            0,
                            Math.min(99, Number(e.target.value) || 0)
                          ),
                        })
                      }
                      className="w-12 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-white text-center"
                    />
                  </td>
                  <td className="py-1.5 px-2">
                    <input
                      type="text"
                      maxLength={20}
                      value={yp.firstName}
                      onChange={(e) =>
                        onUpdateYouthPlayer(yp.id, { firstName: e.target.value })
                      }
                      className="w-full min-w-[95px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-semibold"
                    />
                  </td>
                  <td className="py-1.5 px-2">
                    <input
                      type="text"
                      maxLength={22}
                      value={yp.lastName}
                      onChange={(e) =>
                        onUpdateYouthPlayer(yp.id, { lastName: e.target.value })
                      }
                      className="w-full min-w-[105px] px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-bold"
                    />
                  </td>
                  <td className="py-1.5 px-2">
                    <select
                      value={yp.primaryPosition}
                      onChange={(e) =>
                        onUpdateYouthPlayer(yp.id, {
                          primaryPosition: e.target.value as Position,
                        })
                      }
                      className="px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-emerald-300"
                    >
                      {POSITIONS.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-1.5 px-2 text-center font-mono text-slate-300">
                    {yp.age}
                  </td>
                  <td className="py-1.5 px-2 text-center font-mono font-bold text-orange-400">
                    {yp.overall}
                  </td>
                  <td className="py-1.5 px-3 text-center font-mono font-bold text-sky-300">
                    {yp.potential ?? yp.overall}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};
