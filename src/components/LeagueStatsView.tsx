import React, { useMemo, useState } from 'react';
import { Award, BarChart3, Flame, Layers, Shield, Target, Users } from 'lucide-react';
import { LEAGUES } from '../data/teams';
import {
  getLocalFilterLabelForLeague,
  isPlayerLocalForLeague,
} from '../engine/ratings';
import { getCombinedSeasonStats } from '../engine/careerStatsUtils';
import { computeStandings } from '../engine/seasonEngine';
import { useGameStore } from '../store/gameStore';
import { LeagueId, Position, Team } from '../types';
import { ClubBadge } from './ClubBadge';
import { LeagueDropdown } from './LeagueDropdown';
import {
  LeagueTeamRankingsPanel,
  TeamSortMetric,
} from './calendar/LeagueTeamRankingsPanel';
import { CountryFlag, FormationBadge } from './CountryFlag';
import { PageHeader } from './PageHeader';
import { LineupStatsPanel } from './stats/LineupStatsPanel';

type PlayerStatCategory =
  | 'ppg'
  | 'rpg'
  | 'apg'
  | 'pir'
  | 'spg'
  | 'bpg'
  | 'tpPct'
  | 'fgPct';

const STAT_CATS: { id: PlayerStatCategory; label: string; short: string }[] = [
  { id: 'ppg', label: 'Punti (PPG)', short: 'PPG' },
  { id: 'pir', label: 'Valutazione MVP (PIR)', short: 'PIR' },
  { id: 'rpg', label: 'Rimbalzi (RPG)', short: 'RPG' },
  { id: 'apg', label: 'Assist (APG)', short: 'APG' },
  { id: 'spg', label: 'Recuperi (SPG)', short: 'SPG' },
  { id: 'bpg', label: 'Stoppate (BPG)', short: 'BPG' },
  { id: 'tpPct', label: 'Tiro da 3 (3P%)', short: '3P%' },
  { id: 'fgPct', label: 'Dal Campo (FG%)', short: 'FG%' },
];

export const LeagueStatsView: React.FC = () => {
  const { career, openPlayerProfile, openTeamProfile } = useGameStore();

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const defaultLeague: LeagueId = userTeam?.leagueId ?? 'ITA_LBA';

  const [selectedLeagueId, setSelectedLeagueId] = useState<LeagueId>(defaultLeague);
  const [mode, setMode] = useState<'players' | 'teams' | 'lineups'>('players');
  const [statCat, setStatCat] = useState<PlayerStatCategory>('ppg');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [eligFilter, setEligFilter] = useState<'all' | 'ita' | 'foreign' | 'u22'>('all');
  const [teamSort, setTeamSort] = useState<TeamSortMetric>('diff');

  const leagueTeams = useMemo(
    () =>
      (career?.teams ?? []).filter(
        (t) => (t.leagueId ?? 'ITA_LBA') === selectedLeagueId
      ),
    [career?.teams, selectedLeagueId]
  );

  const leagueSchedule = useMemo(
    () =>
      (career?.schedule ?? []).filter(
        (g) => (g.leagueId ?? 'ITA_LBA') === selectedLeagueId
      ),
    [career?.schedule, selectedLeagueId]
  );

  const allPlayerRows = useMemo(() => {
    return leagueTeams
      .flatMap((team) => team.roster.map((player) => ({ player, team })))
      .map(({ player, team }) => ({
        player,
        team,
        s: getCombinedSeasonStats(player),
      }))
      .filter(({ s }) => s.gamesPlayed > 0)
      .map(({ player, team, s }) => {
        const gp = Math.max(1, s.gamesPlayed);
        return {
          player,
          team,
          gp: s.gamesPlayed,
          mpg: s.minutes / gp,
          ppg: s.points / gp,
          rpg: s.rebounds / gp,
          apg: s.assists / gp,
          spg: s.steals / gp,
          bpg: s.blocks / gp,
          pir: s.pir / gp,
          fgPct: s.fga > 0 ? (s.fgm / s.fga) * 100 : 0,
          tpPct: s.tpa > 0 ? (s.tpm / s.tpa) * 100 : 0,
          ftPct: s.fta > 0 ? (s.ftm / s.fta) * 100 : 0,
          fga: s.fga,
          tpa: s.tpa,
        };
      });
  }, [leagueTeams]);

  const podium = useMemo(() => {
    const topBy = (key: 'ppg' | 'rpg' | 'apg' | 'pir') =>
      [...allPlayerRows].sort((a, b) => b[key] - a[key])[0] ?? null;
    return [
      { title: 'Capocannoniere', unit: 'PPG', row: topBy('ppg'), valKey: 'ppg' as const, icon: Flame, accent: 'text-orange-400' },
      { title: 'Corsa MVP (PIR)', unit: 'PIR', row: topBy('pir'), valKey: 'pir' as const, icon: Award, accent: 'text-amber-400' },
      { title: 'Re dei Rimbalzi', unit: 'RPG', row: topBy('rpg'), valKey: 'rpg' as const, icon: Shield, accent: 'text-emerald-400' },
      { title: 'Miglior Assistman', unit: 'APG', row: topBy('apg'), valKey: 'apg' as const, icon: Target, accent: 'text-sky-400' },
    ];
  }, [allPlayerRows]);

  const filteredLeaders = useMemo(() => {
    return allPlayerRows
      .filter((r) => {
        if (posFilter !== 'ALL' && r.player.primaryPosition !== posFilter) return false;
        const isLocal = isPlayerLocalForLeague(r.player, selectedLeagueId);
        if (eligFilter === 'ita' && !isLocal) return false;
        if (eligFilter === 'foreign' && isLocal) return false;
        if (eligFilter === 'u22' && r.player.age > 22) return false;
        if (statCat === 'tpPct' && r.tpa < Math.max(3, r.gp * 1.5)) return false;
        if (statCat === 'fgPct' && r.fga < Math.max(5, r.gp * 3)) return false;
        return true;
      })
      .sort((a, b) => b[statCat] - a[statCat])
      .slice(0, 30);
  }, [allPlayerRows, posFilter, eligFilter, statCat]);

  const teamAnalytics = useMemo(() => {
    const standings = computeStandings(leagueTeams, leagueSchedule);
    const stMap = new Map(standings.map((s) => [s.teamId, s]));

    return leagueTeams
      .map((team: Team) => {
        const st = stMap.get(team.id);
        const gp = Math.max(1, st?.played ?? 0);
        const hasPlayed = (st?.played ?? 0) > 0;

        let reb = 0;
        let ast = 0;
        let stl = 0;
        let blk = 0;
        let tov = 0;
        let fgm = 0;
        let fga = 0;
        let tpm = 0;
        let tpa = 0;
        let ftm = 0;
        let fta = 0;
        let pir = 0;

        for (const p of team.roster) {
          reb += p.seasonStats.rebounds;
          ast += p.seasonStats.assists;
          stl += p.seasonStats.steals;
          blk += p.seasonStats.blocks;
          tov += p.seasonStats.turnovers;
          fgm += p.seasonStats.fgm;
          fga += p.seasonStats.fga;
          tpm += p.seasonStats.tpm;
          tpa += p.seasonStats.tpa;
          ftm += p.seasonStats.ftm;
          fta += p.seasonStats.fta;
          pir += p.seasonStats.pir;
        }

        const ptsFor = hasPlayed ? (st!.pointsFor / gp) : 0;
        const ptsAgainst = hasPlayed ? (st!.pointsAgainst / gp) : 0;
        const diff = ptsFor - ptsAgainst;

        return {
          team,
          played: st?.played ?? 0,
          wins: st?.wins ?? 0,
          losses: st?.losses ?? 0,
          ptsFor,
          ptsAgainst,
          diff,
          rebPg: hasPlayed ? reb / gp : 0,
          astPg: hasPlayed ? ast / gp : 0,
          stlPg: hasPlayed ? stl / gp : 0,
          blkPg: hasPlayed ? blk / gp : 0,
          tovPg: hasPlayed ? tov / gp : 0,
          fgPct: fga > 0 ? (fgm / fga) * 100 : 0,
          tpPct: tpa > 0 ? (tpm / tpa) * 100 : 0,
          ftPct: fta > 0 ? (ftm / fta) * 100 : 0,
          pirPg: hasPlayed ? pir / gp : 0,
        };
      })
      .sort((a, b) => {
        if (teamSort === 'ptsAgainst') {
          if (a.played === 0 && b.played === 0) return 0;
          if (a.played === 0) return 1;
          if (b.played === 0) return -1;
          return a.ptsAgainst - b.ptsAgainst;
        }
        return b[teamSort] - a[teamSort];
      });
  }, [leagueTeams, leagueSchedule, teamSort]);

  if (!career) return null;

  const leagueInfo = LEAGUES.find((l) => l.id === selectedLeagueId) ?? LEAGUES[0];

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Analytics & Rendimento"
        title="Centro Statistiche di Lega"
        subtitle={`Classifiche individuali, percentuali al tiro ed efficienza offensiva/difensiva dei club di ${leagueInfo.name}`}
        right={
          <>
            <LeagueDropdown
              value={selectedLeagueId}
              onChange={setSelectedLeagueId}
            />

            <div className="fm-tabs">
              <button
                type="button"
                onClick={() => setMode('players')}
                className={`fm-tab flex items-center gap-1.5 ${
                  mode === 'players' ? 'fm-tab-active' : ''
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Leader Giocatori
              </button>
              <button
                type="button"
                onClick={() => setMode('teams')}
                className={`fm-tab flex items-center gap-1.5 ${
                  mode === 'teams' ? 'fm-tab-active' : ''
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Analytics Squadre
              </button>
              <button
                type="button"
                onClick={() => setMode('lineups')}
                className={`fm-tab flex items-center gap-1.5 ${
                  mode === 'lineups' ? 'fm-tab-active' : ''
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Quintetti +/-
              </button>
            </div>
          </>
        }
      />

      {allPlayerRows.length === 0 ? (
        <div className="fm-card rounded-2xl p-12 text-center space-y-2">
          <BarChart3 className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="font-display text-base font-bold text-white">
            Nessuna gara ancora disputata in {leagueInfo.name}
          </div>
          <p className="text-xs text-slate-400">
            Simula o gioca la 1ª giornata di campionato per popolare leader individuali e analytics di squadra.
          </p>
        </div>
      ) : mode === 'players' ? (
        <>
          {/* Top 4 Hero Podium Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {podium.map((card) => {
              const Icon = card.icon;
              const r = card.row;
              if (!r) return null;
              return (
                <div
                  key={card.title}
                  onClick={() => openPlayerProfile(r.player.id)}
                  className="fm-card-interactive rounded-2xl p-4 cursor-pointer flex items-center justify-between gap-3 relative overflow-hidden"
                >
                  <div
                    className="pointer-events-none absolute right-0 top-0 bottom-0 w-20 opacity-15"
                    style={{
                      clipPath: 'polygon(35% 0, 100% 0, 100% 100%, 0% 100%)',
                      backgroundColor: r.team.primaryColor,
                    }}
                  />
                  <div className="min-w-0 relative z-10">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      <Icon className={`w-3.5 h-3.5 ${card.accent}`} />
                      <span>{card.title}</span>
                    </div>
                    <div className="font-display text-sm font-bold text-white truncate mt-1">
                      {r.player.firstName} {r.player.lastName}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                      <ClubBadge
                        shortName={r.team.shortName}
                        primaryColor={r.team.primaryColor}
                        secondaryColor={r.team.secondaryColor}
                        size="xs"
                      />
                      <span className="truncate">{r.team.shortName}</span>
                      <span>•</span>
                      <span className="font-mono">{r.player.primaryPosition}</span>
                    </div>
                  </div>
                  <div className="text-right relative z-10 shrink-0">
                    <div className={`font-broadcast text-3xl font-black leading-none ${card.accent}`}>
                      {r[card.valKey].toFixed(1)}
                    </div>
                    <div className="text-[10px] font-mono font-bold text-slate-500 mt-0.5">
                      {card.unit}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Filters Bar */}
          <div className="fm-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {STAT_CATS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setStatCat(c.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    statCat === c.id
                      ? 'fm-btn-primary'
                      : 'bg-slate-950/80 border border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="fm-tabs">
                {(['ALL', 'PG', 'SG', 'SF', 'PF', 'C'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosFilter(pos)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      posFilter === pos
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {pos === 'ALL' ? 'Tutti Ruoli' : pos}
                  </button>
                ))}
              </div>

              <select
                value={eligFilter}
                onChange={(e) =>
                  setEligFilter(e.target.value as 'all' | 'ita' | 'foreign' | 'u22')
                }
                className="px-3 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <option value="all">Tutti i giocatori</option>
                <option value="ita">{getLocalFilterLabelForLeague(selectedLeagueId)}</option>
                <option value="foreign">Solo Stranieri</option>
                <option value="u22">Solo Under 22</option>
              </select>
            </div>
          </div>

          {/* Leaders Table */}
          <div className="fm-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="fm-table-head">
                  <tr>
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-3">Giocatore</th>
                    <th className="py-3 px-3">Club</th>
                    <th className="py-3 px-2 text-center">Ruolo</th>
                    <th className="py-3 px-2 text-center">GP</th>
                    <th className="py-3 px-2 text-center">MIN</th>
                    <th className="py-3 px-2 text-center">PPG</th>
                    <th className="py-3 px-2 text-center">RPG</th>
                    <th className="py-3 px-2 text-center">APG</th>
                    <th className="py-3 px-2 text-center">SPG</th>
                    <th className="py-3 px-2 text-center">BPG</th>
                    <th className="py-3 px-2 text-center">FG%</th>
                    <th className="py-3 px-2 text-center">3P%</th>
                    <th className="py-3 px-3 text-center">PIR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredLeaders.map((row, idx) => {
                    const isUserClub = row.team.id === career.userTeamId;
                    return (
                      <tr
                        key={row.player.id}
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
                        <td className="py-2.5 px-2 text-center font-mono text-slate-400">
                          {row.gp}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono text-slate-400">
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
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : mode === 'lineups' ? (
        <LineupStatsPanel
          teams={leagueTeams}
          defaultTeamId={
            leagueTeams.some((t) => t.id === career.userTeamId)
              ? career.userTeamId
              : leagueTeams[0]?.id ?? career.userTeamId
          }
          onOpenPlayerProfile={openPlayerProfile}
        />
      ) : (
        <LeagueTeamRankingsPanel
          teamAnalytics={teamAnalytics}
          teamSort={teamSort}
          onChangeTeamSort={setTeamSort}
          userTeamId={career.userTeamId}
          onOpenTeamProfile={openTeamProfile}
        />
      )}
    </div>
  );
};
