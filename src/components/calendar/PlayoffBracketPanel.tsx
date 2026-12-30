import React, { useMemo, useState } from 'react';
import { Crown, Trophy } from 'lucide-react';
import { ABA_LEAGUE_ID } from '../../data/abaLeague';
import { getLeagueConfig, getSerieB2ConferenceForLeague, isSerieB2League } from '../../data/teams';
import {
  getLeaguePlayoffFormat,
  getSeriesPoints,
  isTwoLegged,
  projectOpeningRound,
} from '../../engine/playoffFormats';
import {
  computeStandings,
  createPlayoffQuarterfinals,
  createSerieB2ConferencePlayoffs,
} from '../../engine/seasonEngine';
import { useGameStore } from '../../store/gameStore';
import { LeagueId, PlayoffSeries, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { PlayInBracket } from './PlayInBracket';
import { PlayoffSeriesInspector } from './PlayoffSeriesInspector';
import { PlayoffStatusBanner } from './PlayoffStatusBanner';
import { PlayoffRulesNote } from './PlayoffRulesNote';

interface PlayoffBracketPanelProps {
  leagueId?: LeagueId;
}

function formatLabel(series: PlayoffSeries | undefined): string {
  if (!series) return '';
  return series.bestOf === 1 ? 'Gara secca' : `Best of ${series.bestOf}`;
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

  const format = getLeaguePlayoffFormat(targetLeagueId);
  const effectiveSeries: PlayoffSeries[] = useMemo(() => {
    if (hasLivePlayoffs && career) return career.playoffs;
    if (b2Conf && div1Standings.length >= 8 && div2Standings.length >= 8) {
      return createSerieB2ConferencePlayoffs(div1Standings, div2Standings);
    }
    if (format) return projectOpeningRound(targetLeagueId, format, standings);
    if (standings.length >= 8) {
      return createPlayoffQuarterfinals(standings, targetLeagueId);
    }
    return [];
  }, [hasLivePlayoffs, career, b2Conf, div1Standings, div2Standings, standings, targetLeagueId, format]);

  if (!career) return null;

  const isB2Bracket = Boolean(b2Conf && isSerieB2League(targetLeagueId));
  const hasPlayIn = Boolean(format?.hasPlayIn);
  const ofSeries = [0, 1, 2, 3, 4, 5, 6, 7].map(
    (idx) =>
      effectiveSeries.find((s) => s.id === `po_of_${idx + 1}`) ??
      effectiveSeries.filter((s) => s.stage === 'Ottavi')[idx]
  );
  const qfSeries = [0, 1, 2, 3].map(
    (idx) =>
      effectiveSeries.find((s) => s.id === `po_qf_${idx + 1}`) ??
      (hasPlayIn ? [] : effectiveSeries).filter((s) => s.stage === 'Quarti')[idx]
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
            <span className="w-5 text-[11px] font-mono font-bold text-slate-400 shrink-0">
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
    // Andata e ritorno: contano i punti totali, non le vittorie
    const shownScore = series && isTwoLegged(series)
      ? getSeriesPoints(series)
      : { higher: series?.higherSeedWins, lower: series?.lowerSeedWins };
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
        <div className="px-3 py-1.5 bg-black/35 border-b border-white/[0.06] flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider">
          <span className={involvesUser ? 'text-orange-300' : 'text-slate-400'}>
            {fallbackTitle}
          </span>
            <span className="font-mono text-slate-500">
              {series?.winnerId
                ? 'Conclusa'
                : hasLivePlayoffs && series
                ? series.bestOf === 1
                  ? 'Gara secca'
                  : isTwoLegged(series)
                  ? series.games.length === 0 ? 'Andata' : 'Ritorno'
                  : `Gara ${Math.min(series.bestOf, series.games.length + 1)}/${series.bestOf}`
                : format
                ? formatLabel(series)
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
            shownScore?.higher,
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
            shownScore?.lower,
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
      <PlayoffStatusBanner
        hasLivePlayoffs={hasLivePlayoffs}
        leagueCfg={leagueCfg}
        isB2Bracket={isB2Bracket}
        b2Conf={b2Conf}
        championTeam={championTeam}
        directPromotedTeam={directPromotedTeam}
      />

      {hasPlayIn ? (
        <PlayInBracket
          isAba={targetLeagueId === ABA_LEAGUE_ID}
          leagueName={leagueCfg.name.replace(/ \(.*/, '')}
          playInSeries={effectiveSeries.filter((s) => s.stage === 'Play-In')}
          qfSeries={qfSeries}
          sfSeries={sfSeries}
          finalSeries={finalSeries}
          renderSeriesNode={renderSeriesNode}
        />
      ) : isB2Bracket && b2Conf ? (
        <PlayoffRulesNote
          ofSeries={ofSeries}
          renderSeriesNode={renderSeriesNode}
          qfSeries={qfSeries}
          sfSeries={sfSeries}
          b2Conf={b2Conf}
          finalSeries={finalSeries}
        />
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
                Finale{' '}
                {targetLeagueId === 'ITA_LBA'
                  ? 'Scudetto'
                  : format
                  ? `${leagueCfg.shortName} (andata e ritorno)`
                  : 'Promozione'}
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
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-300">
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
