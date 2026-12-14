import React, { useMemo, useState } from 'react';
import { Award, Crown, Trophy } from 'lucide-react';
import { getLeagueConfig } from '../../data/teams';
import {
  computeStandings,
  createPlayoffQuarterfinals,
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

  const isUserLeague = targetLeagueId === (userTeam?.leagueId ?? 'ITA_LBA');
  const hasLivePlayoffs = Boolean(
    isUserLeague && career && career.playoffs.length > 0
  );

  const effectiveSeries: PlayoffSeries[] = useMemo(() => {
    if (hasLivePlayoffs && career) return career.playoffs;
    if (standings.length >= 8) {
      return createPlayoffQuarterfinals(standings, targetLeagueId);
    }
    return [];
  }, [hasLivePlayoffs, career, standings, targetLeagueId]);

  if (!career) return null;

  const qfSeries = [0, 1, 2, 3].map(
    (idx) => effectiveSeries.find((s) => s.id === `po_qf_${idx + 1}`) ?? effectiveSeries[idx]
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
    seed: number | undefined,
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
              : 'Best of 5'}
          </span>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {renderTeamSlot(
            hi,
            hi ? seedByTeamId.get(hi.id) : undefined,
            series?.higherSeedWins,
            Boolean(series?.winnerId && series.winnerId === series.higherSeedId),
            Boolean(series?.winnerId && series.winnerId !== series.higherSeedId),
            placeholderHi
          )}
          {renderTeamSlot(
            lo,
            lo ? seedByTeamId.get(lo.id) : undefined,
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
              Formato serie al meglio delle 5 gare (sequenza casa/trasferta 2-2-1). Clicca su qualsiasi serie per esplorare gare, palazzetti e protagonisti.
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

      {targetLeagueId === 'ITA_B_INT' ? (
        <div className="fm-panel rounded-2xl p-6 border-sky-500/35 text-center space-y-2">
          <Award className="w-8 h-8 text-sky-400 mx-auto" />
          <div className="font-broadcast text-lg font-black uppercase text-white">
            Serie B2 — Promozione Diretta
          </div>
          <p className="text-xs text-slate-300 max-w-xl mx-auto">
            In Serie B2 non si disputano i Playoff: al termine della Regular Season le prime 2
            classificate vengono promosse direttamente in Serie B Nazionale (1ª in Serie B-A, 2ª in
            Serie B-B).
          </p>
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
