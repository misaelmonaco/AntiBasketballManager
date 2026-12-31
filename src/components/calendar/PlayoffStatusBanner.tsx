import { Award, Crown } from 'lucide-react';
import React from 'react';
import { Team } from '../../types';

interface PlayoffStatusBannerProps {
  hasLivePlayoffs: boolean;
  championTeam: Team | undefined;
  directPromotedTeam: Team | undefined;
}

/** Una riga sopra il tabellone: è quello ufficiale o una proiezione, e chi ha già vinto. */
export const PlayoffStatusBanner: React.FC<PlayoffStatusBannerProps> = ({
  hasLivePlayoffs,
  championTeam,
  directPromotedTeam,
}) => (
  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-xs">
    <span className="text-[#a3a9b8]">
      {hasLivePlayoffs ? (
        <b className="text-white">Tabellone ufficiale</b>
      ) : (
        <>
          <b className="text-sky-300">Proiezione</b> • gli accoppiamenti se la stagione finisse oggi
        </>
      )}
    </span>
    {championTeam ? (
      <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
        <Crown className="w-3.5 h-3.5" />
        Campione: {championTeam.name}
      </span>
    ) : (
      directPromotedTeam && (
        <span className="inline-flex items-center gap-1.5 text-emerald-300">
          <Award className="w-3.5 h-3.5" />
          Promozione diretta: <b>{directPromotedTeam.name}</b>
        </span>
      )
    )}
  </div>
);
