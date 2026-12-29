import { Binoculars, Eye, Handshake, Star } from 'lucide-react';
import React from 'react';
import { getPlayerLastLeague } from '../../engine/careerStatsUtils';
import { LEAGUES } from '../../data/teams';
import { PlayerTraitBadges, ScoutScorePill } from '../PlayerTraitBadges';
import { CountryFlag, FormationBadge } from '../CountryFlag';
import { getEffectivePotential, getPotentialEstimate } from '../../engine/playerProgressionEngine';
import { PendingFreeAgentOffer, Player, Team } from '../../types';

interface FreeAgentRowProps {
  p: Player;
  openPlayerProfile: (playerId: string) => void;
  isScouted: boolean;
  scoutRating: number;
  formatEst: (val: number, pid: string, key: string, isScouted: boolean) => string;
  userTeam: Team | undefined;
  avgDef: number;
  formatSalaryCell: (p: Player, isScouted: boolean) => string;
  toggleShortlistPlayer: (playerId: string) => void;
  shortlistIds: string[];
  startScoutingPlayer: (playerId: string, playerName: string, originLabel: string) => void;
  isScouting: boolean;
  isObserver: boolean;
  pendingByPlayerId: Map<string, PendingFreeAgentOffer>;
  setNegotiationPlayer: React.Dispatch<React.SetStateAction<Player | null>>;
}

/** Riga di uno svincolato con le azioni. */
export const FreeAgentRow: React.FC<FreeAgentRowProps> = ({
  p,
  openPlayerProfile,
  isScouted,
  scoutRating,
  formatEst,
  userTeam,
  avgDef,
  formatSalaryCell,
  toggleShortlistPlayer,
  shortlistIds,
  startScoutingPlayer,
  isScouting,
  isObserver,
  pendingByPlayerId,
  setNegotiationPlayer,
}) => {
  return (
    <tr className="hover:bg-slate-800/40">
      <td className="py-3 px-4">
        <div className="font-bold text-slate-100 flex items-center gap-2">
          <button
            onClick={() => openPlayerProfile(p.id)}
            className="hover:text-orange-400 hover:underline text-left cursor-pointer"
          >
            {p.firstName} {p.lastName}
          </button>
          {isScouted && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[11px] font-semibold">
              Osservato
            </span>
          )}
          {(() => {
            const lastLg = getPlayerLastLeague(p);
            if (!lastLg) return null;
            const label =
              lastLg === 'NCAA'
                ? 'NCAA'
                : `Ex ${
                    LEAGUES.find((l) => l.id === lastLg)?.shortName ?? lastLg
                  }`;
            return (
              <span className="px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-700/70 text-slate-300 text-[11px] font-medium">
                {label}
              </span>
            );
          })()}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500">{p.personality}</span>
          <PlayerTraitBadges
            player={p}
            isScouted={isScouted}
            scoutRating={scoutRating}
            compact
          />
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
      <td className="py-3 px-2 font-semibold text-slate-200">
        {p.primaryPosition}
      </td>
      <td className="py-3 px-2 text-center text-slate-300 font-semibold">
        {p.age}
      </td>
      <td className="py-3 px-2 text-center">
        <div className="inline-flex flex-col items-center gap-0.5 whitespace-nowrap">
          <span
            className={`inline-block px-2 py-0.5 rounded font-extrabold ${
              isScouted
                ? 'bg-slate-800 text-orange-400'
                : 'bg-slate-950 text-slate-300 border border-slate-800'
            }`}
          >
            {formatEst(p.overall, p.id, 'ovr', isScouted)}
          </span>
          {(() => {
            const truePot = getEffectivePotential(p);
            if (isScouted) {
              return truePot > p.overall ? (
                <span className="font-mono text-[11px] font-bold text-sky-300">
                  POT {truePot}
                </span>
              ) : null;
            }
            const est = getPotentialEstimate(p, scoutRating);
            return est.max > p.overall ? (
              <span className="font-mono text-[11px] text-sky-300/80">
                POT {est.min}-{est.max}
              </span>
            ) : null;
          })()}
        </div>
      </td>
      <td className="py-3 px-2 text-center">
        <ScoutScorePill
          player={p}
          isScouted={isScouted}
          scoutRating={scoutRating}
          userTactics={userTeam?.tactics}
        />
      </td>
      <td className="py-3 px-2 text-center whitespace-nowrap text-slate-300">
        {formatEst(p.attributes.threePoint, p.id, '3pt', isScouted)}
      </td>
      <td className="py-3 px-2 text-center whitespace-nowrap text-slate-300">
        {formatEst(avgDef, p.id, 'def', isScouted)}
      </td>
      <td className="py-3 px-3 whitespace-nowrap font-semibold text-emerald-400">
        {formatSalaryCell(p, isScouted)}
      </td>
      <td className="py-3 px-4 text-right">
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => toggleShortlistPlayer(p.id)}
            title="Aggiungi/Rimuovi dalla Lista di Monitoraggio"
            className={`p-1.5 rounded-lg cursor-pointer ${
              shortlistIds.includes(p.id)
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => openPlayerProfile(p.id)}
            title="Report Scout"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {!isScouted && (
            <button
              onClick={() =>
                startScoutingPlayer(
                  p.id,
                  `${p.firstName} ${p.lastName}`,
                  'Free Agent'
                )
              }
              disabled={isScouting}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-sky-300 font-semibold cursor-pointer"
            >
              <Binoculars className="w-3.5 h-3.5" />
              {isScouting ? 'In corso' : 'Osserva'}
            </button>
          )}
          {!isObserver && (() => {
            const activeBid = pendingByPlayerId.get(p.id);
            return (
              <button
                onClick={() => setNegotiationPlayer(p)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  activeBid
                    ? 'bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200'
                    : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                }`}
              >
                <Handshake className="w-3.5 h-3.5" />
                {activeBid
                  ? `Rilancia (${activeBid.daysRemaining}g)`
                  : 'Offri'}
              </button>
            );
          })()}
        </div>
      </td>
    </tr>
  );
};
