import React, { useMemo, useState } from 'react';
import { Award, Crown, Trophy } from 'lucide-react';
import {
  getLeagueConfig,
  getSerieB2ConferenceForLeague,
  isSerieB2League,
} from '../../data/teams';
import {
  computeStandings,
  createPlayoffQuarterfinals,
  createSerieB2ConferencePlayoffs,
} from '../../engine/seasonEngine';
import { useGameStore } from '../../store/gameStore';
import { LeagueId, PlayoffSeries, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { PlayoffSeriesInspector } from './PlayoffSeriesInspector';

interface PlayoffBracketPanelProps {
  leagueId?: LeagueId;
}

export const PlayoffBracketPanel: React.FC<PlayoffBracketPanelProps> = ({ leagueId }) => {
  const { career, openTeamProfile, openPlayerProfile, openPreMatchModal } = useGameStore();
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>('po_qf_1');

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const targetLeagueId: LeagueId = leagueId ?? userTeam?.leagueId ?? 'ITA_LBA';
  const leagueCfg = getLeagueConfig(targetLeagueId);

  const leagueTeams = useMemo(
    () =>
      (career?.teams ?? []).filter(
        (t) => (t.leagueId ?? 'ITA_LBA') === targetLeagueId
      ),
    [career?.teams, targetLeagueId]
  );

  const leagueSchedule = useMemo(
    () =>
      (career?.schedule ?? []).filter(
        (g) => (g.leagueId ?? 'ITA_LBA') === targetLeagueId
      ),
    [career?.schedule, targetLeagueId]
  );

  const standings = useMemo(
    () => computeStandings(leagueTeams, leagueSchedule),
    [leagueTeams, leagueSchedule]
  );

  const seedByTeamId = useMemo(() => {
    const map = new Map<string, number>();
    standings.forEach((s, idx) => map.set(s.teamId, idx + 1));
    return map;
  }, [standings]);

  const teamMap = useMemo(
    () => new Map((career?.teams ?? []).map((t) => [t.id, t])),
    [career?.teams]
  );

  const b2Conf = getSerieB2ConferenceForLeague(targetLeagueId);
  const userLeagueId = userTeam?.leagueId ?? 'ITA_LBA';
  const isUserLeague = b2Conf
    ? b2Conf.divisions.includes(userLeagueId as (typeof b2Conf.divisions)[number])
    : targetLeagueId === userLeagueId;
  const hasLivePlayoffs = Boolean(
    isUserLeague && career && career.playoffs.length > 0
  );

  const div1Standings = useMemo(
    () =>
      b2Conf
        ? computeStandings(
            (career?.teams ?? []).filter((t) => t.leagueId === b2Conf.divisions[0]),
            (career?.schedule ?? []).filter((g) => g.leagueId === b2Conf.divisions[0])
          )
        : [],
    [career?.teams, career?.schedule, b2Conf]
  );

  const div2Standings = useMemo(
    () =>
      b2Conf
        ? computeStandings(
            (career?.teams ?? []).filter((t) => t.leagueId === b2Conf.divisions[1]),
            (career?.schedule ?? []).filter((g) => g.leagueId === b2Conf.divisions[1])
          )
        : [],
    [career?.teams, career?.schedule, b2Conf]
  );

  const confSeedLabelByTeamId = useMemo(() => {
    const map = new Map<string, string>();
    if (b2Conf) {
      const l1 = b2Conf.divisions[0].slice(-1);
      const l2 = b2Conf.divisions[1].slice(-1);
      div1Standings.forEach((s, idx) => map.set(s.teamId, `${idx + 1}${l1}`));
      div2Standings.forEach((s, idx) => map.set(s.teamId, `${idx + 1}${l2}`));
    }
    return map;
  }, [b2Conf, div1Standings, div2Standings]);

  const effectiveSeries: PlayoffSeries[] = useMemo(() => {
    if (hasLivePlayoffs && career) return career.playoffs;
    if (b2Conf && div1Standings.length >= 8 && div2Standings.length >= 8) {
      return createSerieB2ConferencePlayoffs(div1Standings, div2Standings);
    }
    if (standings.length >= 8) {
      return createPlayoffQuarterfinals(standings, targetLeagueId);
    }
    return [];
  }, [hasLivePlayoffs, career, b2Conf, div1Standings, div2Standings, standings, targetLeagueId]);

  if (!career) return null;

  const isB2Bracket = Boolean(b2Conf && isSerieB2League(targetLeagueId));
  const ofSeries = [0, 1, 2, 3, 4, 5, 6, 7].map(
    (idx) =>
      effectiveSeries.find((s) => s.id === `po_of_${idx + 1}`) ??
      effectiveSeries.filter((s) => s.stage === 'Ottavi')[idx]
  );
  const qfSeries = [0, 1, 2, 3].map(
    (idx) =>
      effectiveSeries.find((s) => s.id === `po_qf_${idx + 1}`) ??
      effectiveSeries.filter((s) => s.stage === 'Quarti')[idx]
  );
  const sfSeries = [0, 1].map(
    (idx) =>
      effectiveSeries.find((s) => s.id === `po_sf_${idx + 1}`) ??
      effectiveSeries.filter((s) => s.stage === 'Semifinali')[idx]
  );
  const finalSeries =
    effectiveSeries.find((s) => s.id === 'po_fin_1') ??
    effectiveSeries.find((s) => s.stage === 'Finale');

  const lbaPlayoutSeries: PlayoffSeries | undefined =
    targetLeagueId === 'ITA_LBA'
      ? hasLivePlayoffs && career.lbaPlayout
        ? career.lbaPlayout
        : standings.length >= 15
        ? {
            id: 'po_playout_lba',
            stage: 'Playout',
            bestOf: 3,
            higherSeedId: standings[13].teamId,
            lowerSeedId: standings[14].teamId,
            higherSeedWins: 0,
            lowerSeedWins: 0,
            games: [],
          }
        : undefined
      : undefined;

  const activeSelectedSeries =
    effectiveSeries.find((s) => s.id === selectedSeriesId) ??
    (lbaPlayoutSeries && lbaPlayoutSeries.id === selectedSeriesId
      ? lbaPlayoutSeries
      : undefined) ??
    effectiveSeries[0] ??
    null;

  const directPromotedTeam =
    targetLeagueId === 'ITA_A2' && standings[0]
      ? teamMap.get(standings[0].teamId)
      : undefined;

  const championTeam =
    isUserLeague && career.championTeamId
      ? teamMap.get(career.championTeamId)
      : finalSeries?.winnerId
      ? teamMap.get(finalSeries.winnerId)
      : undefined;

  const renderTeamSlot = (
    team: Team | undefined,
    seed: number | string | undefined,
    wins: number | undefined,
    isWinner: boolean,
    isEliminated: boolean,
    placeholderLabel: string
  ) => {
    if (!team) {
      return (
        <div className="px-3 py-2 flex items-center justify-between text-xs text-slate-500 italic">
          <span>{placeholderLabel}</span>
          <span className="font-mono">-</span>
        </div>
      );
    }
    const isUser = team.id === career.userTeamId;
    return (
      <div
        className={`px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
          isWinner
            ? 'bg-emerald-500/12 text-white font-bold'
            : isEliminated
            ? 'opacity-50 text-slate-400'
            : isUser
            ? 'bg-orange-500/12 text-orange-200 font-bold'
            : 'text-slate-200'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {seed !== undefined && (
            <span className="w-5 text-[10px] font-mono font-bold text-slate-400 shrink-0">
              #{seed}
            </span>
          )}
          <ClubBadge
            shortName={team.shortName}
            primaryColor={team.primaryColor}
            secondaryColor={team.secondaryColor}
            size="xs"
          />
          <span className="text-xs truncate">{team.name}</span>
        </div>
        <span
          className={`font-broadcast text-lg font-black leading-none tabular-nums ${
            isWinner ? 'text-emerald-400' : 'text-orange-400'
          }`}
        >
          {hasLivePlayoffs ? (wins ?? 0) : '-'}
        </span>
      </div>
    );
  };

  const renderSeriesNode = (
    series: PlayoffSeries | undefined,
    fallbackTitle: string,
    placeholderHi: string,
    placeholderLo: string
  ) => {
    const hi = series ? teamMap.get(series.higherSeedId) : undefined;
    const lo = series ? teamMap.get(series.lowerSeedId) : undefined;
    const isSelected = Boolean(series && activeSelectedSeries?.id === series.id);
    const involvesUser = Boolean(
      series &&
        (series.higherSeedId === career.userTeamId ||
          series.lowerSeedId === career.userTeamId)
    );

    return (
      <div
        onClick={() => {
          if (series) setSelectedSeriesId(series.id);
        }}
        className={`rounded-2xl border overflow-hidden transition-all ${
          series ? 'cursor-pointer' : 'opacity-75'
        } ${
          isSelected
            ? 'bg-[#0d1528] border-orange-400/70 shadow-[0_0_20px_rgba(249,115,22,0.2)]'
            : involvesUser
            ? 'fm-card border-orange-500/35 hover:border-orange-400/60'
            : 'fm-card hover:border-white/25'
        }`}
      >
        <div className="px-3 py-1.5 bg-black/35 border-b border-white/[0.06] flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider">
          <span className={involvesUser ? 'text-orange-300' : 'text-slate-400'}>
            {fallbackTitle}
          </span>
            <span className="font-mono text-slate-500">
              {series?.winnerId
                ? 'Conclusa'
                : hasLivePlayoffs && series
                ? `Gara ${Math.min(series.bestOf, series.games.length + 1)}/${series.bestOf}`
                : isB2Bracket
                ? 'Best of 3'
                : 'Best of 5'}
            </span>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {renderTeamSlot(
            hi,
            hi
              ? isB2Bracket
                ? confSeedLabelByTeamId.get(hi.id)
                : seedByTeamId.get(hi.id)
              : undefined,
            series?.higherSeedWins,
            Boolean(series?.winnerId && series.winnerId === series.higherSeedId),
            Boolean(series?.winnerId && series.winnerId !== series.higherSeedId),
            placeholderHi
          )}
          {renderTeamSlot(
            lo,
            lo
              ? isB2Bracket
                ? confSeedLabelByTeamId.get(lo.id)
                : seedByTeamId.get(lo.id)
              : undefined,
            series?.lowerSeedWins,
            Boolean(series?.winnerId && series.winnerId === series.lowerSeedId),
            Boolean(series?.winnerId && series.winnerId !== series.lowerSeedId),
            placeholderLo
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Status / Projection Banner */}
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
                <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[10px] font-extrabold uppercase">
                  Simulazione Accoppiamenti
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {isB2Bracket
                ? `${b2Conf?.label}: tabellone incrociato a 16 squadre (Ottavi → Quarti → Semifinali → Finale) al meglio delle 3 gare (1-1-1). La vincente sale in Serie B Nazionale; le 3 finaliste perdenti si giocano la 4ª promozione.`
                : 'Formato serie al meglio delle 5 gare (sequenza casa/trasferta 2-2-1). Clicca su qualsiasi serie per esplorare gare, palazzetti e protagonisti.'}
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

      {isB2Bracket && b2Conf ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-3 space-y-2.5">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-orange-400 px-1">
              Ottavi di Finale (Bo3 • 1-1-1)
            </div>
            {ofSeries.map((ser, idx) =>
              renderSeriesNode(
                ser,
                `Ottavo ${idx + 1}`,
                'Seed Superiore',
                'Seed Inferiore'
              )
            )}
          </div>
          <div className="xl:col-span-3 space-y-4">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-sky-400 px-1">
              Quarti di Finale (Bo3)
            </div>
            {qfSeries.map((ser, idx) =>
              renderSeriesNode(
                ser,
                `Quarto ${idx + 1}`,
                `Vincente Ottavo ${idx * 2 + 1}`,
                `Vincente Ottavo ${idx * 2 + 2}`
              )
            )}
          </div>
          <div className="xl:col-span-3 space-y-6">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-indigo-400 px-1">
              Semifinali (Bo3)
            </div>
            {renderSeriesNode(sfSeries[0], 'Semifinale 1', 'Vincente Quarto 1', 'Vincente Quarto 2')}
            {renderSeriesNode(sfSeries[1], 'Semifinale 2', 'Vincente Quarto 3', 'Vincente Quarto 4')}
          </div>
          <div className="xl:col-span-3 space-y-4">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-400 px-1 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              Finale {b2Conf.label}
            </div>
            {renderSeriesNode(finalSeries, 'Finale Conference', 'Vincente SF 1', 'Vincente SF 2')}
          </div>
        </div>
      ) : (
        <>
          {/* Visual 3-Column Bracket Tree: Quarti -> Semifinali -> Finale */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Quarti di Finale (4 serie) */}
            <div className="lg:col-span-4 space-y-3">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-orange-400 px-1">
                Quarti di Finale (Best of 5)
              </div>
              <div className="space-y-2.5">
                {renderSeriesNode(qfSeries[0], 'Quarto A', '#1 Classificata', '#8 Classificata')}
                {renderSeriesNode(qfSeries[1], 'Quarto B', '#4 Classificata', '#5 Classificata')}
              </div>
              <div className="pt-2 space-y-2.5">
                {renderSeriesNode(qfSeries[2], 'Quarto C', '#2 Classificata', '#7 Classificata')}
                {renderSeriesNode(qfSeries[3], 'Quarto D', '#3 Classificata', '#6 Classificata')}
              </div>
            </div>

            {/* Semifinali (2 serie) */}
            <div className="lg:col-span-4 space-y-6">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-sky-400 px-1">
                Semifinali Playoff
              </div>
              {renderSeriesNode(sfSeries[0], 'Semifinale 1', 'Vincente Quarto A', 'Vincente Quarto B')}
              {renderSeriesNode(sfSeries[1], 'Semifinale 2', 'Vincente Quarto C', 'Vincente Quarto D')}
            </div>

            {/* Finale Scudetto / Promozione */}
            <div className="lg:col-span-4 space-y-4">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-400 px-1 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                Finale {targetLeagueId === 'ITA_LBA' ? 'Scudetto' : 'Promozione'}
              </div>
              {renderSeriesNode(
                finalSeries,
                targetLeagueId === 'ITA_LBA' ? 'Finale Scudetto' : 'Finale Playoff',
                'Vincente Semifinale 1',
                'Vincente Semifinale 2'
              )}

              {championTeam && (
                <div className="fm-panel rounded-2xl p-5 border-amber-400/50 text-center space-y-2">
                  <Crown className="w-7 h-7 text-amber-400 mx-auto" />
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-amber-300">
                    Vincitore Playoff
                  </div>
                  <div className="flex items-center justify-center gap-2.5">
                    <ClubBadge
                      shortName={championTeam.shortName}
                      primaryColor={championTeam.primaryColor}
                      secondaryColor={championTeam.secondaryColor}
                      size="md"
                    />
                    <span className="font-broadcast text-2xl font-black uppercase text-white">
                      {championTeam.name}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {lbaPlayoutSeries && (
            <div className="fm-panel rounded-2xl p-5 border-amber-500/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-400">
                  Playout Salvezza LBA (Best of 3) • Perdente retrocede in Serie A2
                </div>
                <span className="text-[11px] text-slate-400">14ª vs 15ª Classificata</span>
              </div>
              <div className="max-w-md">
                {renderSeriesNode(
                  lbaPlayoutSeries,
                  'Playout Salvezza',
                  '#14 Classificata',
                  '#15 Classificata'
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Interactive Series Inspector */}
      {activeSelectedSeries && (
        <PlayoffSeriesInspector
          series={activeSelectedSeries}
          teamMap={teamMap}
          seedByTeamId={seedByTeamId}
          hasLivePlayoffs={hasLivePlayoffs}
          isPlayoffPhase={career.phase === 'playoffs'}
          userTeamId={career.userTeamId}
          onOpenTeamProfile={openTeamProfile}
          onOpenPlayerProfile={openPlayerProfile}
          onOpenPreMatchModal={openPreMatchModal}
        />
      )}
    </div>
  );
};
