import React from 'react';
import { PlayerStatCategory } from './LeagueStatsFilters';
import { CountryFlag, FormationBadge } from '../CountryFlag';
import { ClubBadge } from '../ClubBadge';
import { LeaguePlayerRow } from './leaguePlayerRow';

interface LeagueLeaderRowProps {
  row: LeaguePlayerRow;
  isUserClub: boolean;
  idx: number;
  openPlayerProfile: (playerId: string) => void;
  openTeamProfile: (teamId: string) => void;
  statCat: PlayerStatCategory;
}

/** Riga della classifica individuale. */
export const LeagueLeaderRow: React.FC<LeagueLeaderRowProps> = ({
  row,
  isUserClub,
  idx,
  openPlayerProfile,
  openTeamProfile,
  statCat,
}) => {
  return (
    <tr
      className={
        isUserClub
          ? 'bg-orange-500/12 hover:bg-orange-500/18'
          : 'hover:bg-white/[0.03]'
      }
    >
      <td className="py-2.5 px-4 font-mono font-bold text-slate-400">
        {idx + 1}
      </td>
      <td className="py-2.5 px-3">
        <div className="flex items-center gap-2">
          <CountryFlag nationality={row.player.nationality} size="sm" />
          <button
            type="button"
            onClick={() => openPlayerProfile(row.player.id)}
            className="font-bold text-white hover:text-orange-400 transition-colors cursor-pointer text-left"
          >
            {row.player.firstName} {row.player.lastName}
          </button>
          <FormationBadge
            isItalianFormation={row.player.isItalianFormation}
            formationCountry={row.player.formationCountry}
            nationality={row.player.nationality}
            naturalizedNationality={row.player.naturalizedNationality}
          />
        </div>
      </td>
      <td className="py-2.5 px-3">
        <button
          type="button"
          onClick={() => openTeamProfile(row.team.id)}
          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white font-semibold cursor-pointer"
        >
          <ClubBadge
            shortName={row.team.shortName}
            primaryColor={row.team.primaryColor}
            secondaryColor={row.team.secondaryColor}
            size="xs"
          />
          <span>{row.team.shortName}</span>
        </button>
      </td>
      <td className="py-2.5 px-2 text-center font-mono text-slate-300">
        {row.player.primaryPosition}
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'gp'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-400'
        }`}
      >
        {row.gp}
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'mpg'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-400'
        }`}
      >
        {row.mpg.toFixed(1)}
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'ppg'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-200'
        }`}
      >
        {row.ppg.toFixed(1)}
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'rpg'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-200'
        }`}
      >
        {row.rpg.toFixed(1)}
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'apg'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-200'
        }`}
      >
        {row.apg.toFixed(1)}
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'spg'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-300'
        }`}
      >
        {row.spg.toFixed(1)}
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'bpg'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-300'
        }`}
      >
        {row.bpg.toFixed(1)}
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'fgPct'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-300'
        }`}
      >
        {row.fgPct.toFixed(1)}%
      </td>
      <td
        className={`py-2.5 px-2 text-center font-mono ${
          statCat === 'tpPct'
            ? 'font-extrabold text-orange-400'
            : 'text-slate-300'
        }`}
      >
        {row.tpPct.toFixed(1)}%
      </td>
      <td
        className={`py-2.5 px-3 text-center font-mono ${
          statCat === 'pir'
            ? 'font-extrabold text-amber-400'
            : 'text-emerald-300 font-semibold'
        }`}
      >
        {row.pir.toFixed(1)}
      </td>
    </tr>
  );
};
