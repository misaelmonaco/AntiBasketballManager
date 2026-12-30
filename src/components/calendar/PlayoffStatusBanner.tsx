import { Award, Crown, Trophy } from 'lucide-react';
import React from 'react';
import { getSerieB2ConferenceForLeague } from '../../data/teams';
import { LeagueConfig, Team } from '../../types';
import { getLeaguePlayoffFormat } from '../../engine/playoffFormats';

interface PlayoffStatusBannerProps {
  hasLivePlayoffs: boolean;
  leagueCfg: LeagueConfig;
  isB2Bracket: boolean;
  b2Conf: ReturnType<typeof getSerieB2ConferenceForLeague>;
  championTeam: Team | undefined;
  directPromotedTeam: Team | undefined;
}

/** Stato dei playoff o proiezione attuale. */
export const PlayoffStatusBanner: React.FC<PlayoffStatusBannerProps> = ({
  hasLivePlayoffs,
  leagueCfg,
  isB2Bracket,
  b2Conf,
  championTeam,
  directPromotedTeam,
}) => {
  return (
    <div className="fm-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0">
          <Trophy className="w-5 h-5" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm sm:text-base font-bold text-white">
              {hasLivePlayoffs
                ? `Tabellone Ufficiale Playoff — ${leagueCfg.name}`
                : `Proiezione Playoff Live ("Se finisse oggi") — ${leagueCfg.name}`}
            </span>
            {!hasLivePlayoffs && (
              <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[11px] font-extrabold uppercase">
                Simulazione Accoppiamenti
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {isB2Bracket
              ? `${b2Conf?.label}: tabellone incrociato a 16 squadre (Ottavi → Quarti → Semifinali → Finale) al meglio delle 3 gare (1-1-1). La vincente sale in Serie B Nazionale; le 3 finaliste perdenti si giocano la 4ª promozione.`
              : getLeaguePlayoffFormat(leagueCfg.id)?.description ??
                'Formato serie al meglio delle 5 gare (sequenza casa/trasferta 2-2-1). Clicca su qualsiasi serie per esplorare gare, palazzetti e protagonisti.'}
          </p>
        </div>
      </div>

      {championTeam ? (
        <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/50">
          <Crown className="w-4 h-4 text-amber-300" />
          <span className="text-xs font-extrabold text-amber-200">
            Campione: {championTeam.name}
          </span>
        </div>
      ) : directPromotedTeam ? (
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs">
          <Award className="w-4 h-4 text-emerald-400" />
          <span className="text-emerald-200">
            1ª Promozione Diretta: <b>{directPromotedTeam.name}</b>
          </span>
        </div>
      ) : null}
    </div>
  );
};
