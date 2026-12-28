import React, { useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { computeStandings } from '../engine/seasonEngine';
import { getIsoYearMonth, getRoundDate } from '../engine/calendarUtils';
import { getNationalCupIdForLeague } from '../engine/nationalCupEngine';
import { getLeagueConfig } from '../data/teams';
import { LeagueId } from '../types';
import { LeagueDropdown } from './LeagueDropdown';
import {
  CalendarGameBadge,
  MonthScheduledGame,
  MonthlyCalendarPanel,
} from './calendar/MonthlyCalendarPanel';
import { CalendarOffseasonFriendliesCard } from './calendar/CalendarOffseasonFriendliesCard';
import { CalendarRoundSchedulePanel } from './calendar/CalendarRoundSchedulePanel';
import { CalendarStandingsPanel } from './calendar/CalendarStandingsPanel';
import { FriendlySchedulerModal } from './calendar/FriendlySchedulerModal';
import { LeaderCategory, LeagueLeadersPanel } from './calendar/LeagueLeadersPanel';
import { PlayoffBracketPanel } from './calendar/PlayoffBracketPanel';
import { MatchBoxScoreModal } from './calendar/MatchBoxScoreModal';
import { PageHeader } from './PageHeader';

interface CalendarViewProps {
  defaultTab?: 'monthly' | 'standings';
}

export const CalendarView: React.FC<CalendarViewProps> = ({ defaultTab = 'monthly' }) => {
  const {
    career,
    requestFastSim,
    openPlayerProfile,
    openTeamProfile,
    scheduleFriendlyMatch,
    cancelFriendlyMatch,
    startFriendlyMatch,
    setToast,
  } = useGameStore();
  const [subTab, setSubTab] = useState<
    'standings' | 'schedule' | 'monthly' | 'leaders' | 'playoffs'
  >(defaultTab);
  const [leaderCat, setLeaderCat] = useState<LeaderCategory>('ppg');
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [friendlyModalOpen, setFriendlyModalOpen] = useState(false);

  useEffect(() => {
    setSubTab(defaultTab);
  }, [defaultTab]);

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const userLeagueId: LeagueId = userTeam?.leagueId ?? 'ITA_LBA';
  const [selectedLeagueId, setSelectedLeagueId] = useState<LeagueId>(userLeagueId);

  const selectedLeagueCfg = getLeagueConfig(selectedLeagueId);
  const userLeagueCfg = getLeagueConfig(userLeagueId);

  const [viewRound, setViewRound] = useState<number>(
    career ? Math.min(selectedLeagueCfg.totalRounds, career.currentRound) : 1
  );

  const initialDate = career
    ? career.currentDate ??
      getRoundDate(career.seasonYear, career.currentRound, userLeagueCfg.totalRounds)
    : '2026-10-04';
  const initialYM = getIsoYearMonth(initialDate);
  const [calYear, setCalYear] = useState(initialYM.year);
  const [calMonth, setCalMonth] = useState(initialYM.monthIndex0);

  if (!career) return null;

  const currentDate =
    career.currentDate ??
    getRoundDate(career.seasonYear, career.currentRound, userLeagueCfg.totalRounds);

  const leagueTeams = career.teams.filter(
    (t) => (t.leagueId ?? 'ITA_LBA') === selectedLeagueId
  );
  const leagueSchedule = career.schedule.filter(
    (g) => (g.leagueId ?? 'ITA_LBA') === selectedLeagueId
  );

  const standings = computeStandings(leagueTeams, leagueSchedule);
  const teamMap = new Map(career.teams.map((t) => [t.id, t]));
  const clampedViewRound = Math.min(selectedLeagueCfg.totalRounds, Math.max(1, viewRound));
  const roundGames = leagueSchedule.filter((g) => g.round === clampedViewRound);

  // Mappa data -> tutte le partite schedulate del campionato selezionato
  const gamesByDate = new Map<string, MonthScheduledGame[]>();
  for (const g of leagueSchedule) {
    const d = getRoundDate(career.seasonYear, g.round, selectedLeagueCfg.totalRounds);
    const home = teamMap.get(g.homeTeamId);
    const away = teamMap.get(g.awayTeamId);
    const list = gamesByDate.get(d) ?? [];
    list.push({
      id: g.id,
      date: d,
      round: g.round,
      homeName: home?.name ?? g.homeTeamId,
      awayName: away?.name ?? g.awayTeamId,
      homeShort: home?.shortName ?? 'HOM',
      awayShort: away?.shortName ?? 'AWY',
      isUserGame: g.homeTeamId === career.userTeamId || g.awayTeamId === career.userTeamId,
      played: g.played,
      homeScore: g.homeScore,
      awayScore: g.awayScore,
    });
    gamesByDate.set(d, list);
  }

  // Partite Playoff / Playout con data registrata
  const allPlayoffSeries = [
    ...(career.playoffs ?? []),
    ...(career.lbaPlayout ? [career.lbaPlayout] : []),
  ];
  const playoffGamesById = new Map<
    string,
    { game: (typeof allPlayoffSeries)[number]['games'][number]; gameNum: number; date: string }
  >();
  for (const s of allPlayoffSeries) {
    s.games.forEach((g, idx) => {
      if (!g.date) return;
      const gId = g.id ?? `${s.id}_g${idx + 1}`;
      playoffGamesById.set(gId, { game: g, gameNum: idx + 1, date: g.date });
      const home = teamMap.get(g.homeTeamId);
      const away = teamMap.get(g.awayTeamId);
      const belongsToSelectedLeague =
        (home?.leagueId ?? 'ITA_LBA') === selectedLeagueId;
      if (belongsToSelectedLeague) {
        const list = gamesByDate.get(g.date) ?? [];
        list.push({
          id: gId,
          date: g.date,
          round: idx + 1,
          homeName: home?.name ?? g.homeTeamId,
          awayName: away?.name ?? g.awayTeamId,
          homeShort: home?.shortName ?? 'HOM',
          awayShort: away?.shortName ?? 'AWY',
          isUserGame:
            g.homeTeamId === career.userTeamId || g.awayTeamId === career.userTeamId,
          played: true,
          homeScore: g.homeScore,
          awayScore: g.awayScore,
        });
        gamesByDate.set(g.date, list);
      }
    });
  }

  // Mappa data -> partita della nostra squadra in Regular Season
  const userGameByDate = new Map<string, CalendarGameBadge>();
  for (const g of career.schedule) {
    if (g.homeTeamId === career.userTeamId || g.awayTeamId === career.userTeamId) {
      const isHome = g.homeTeamId === career.userTeamId;
      const oppId = isHome ? g.awayTeamId : g.homeTeamId;
      const d = getRoundDate(career.seasonYear, g.round, userLeagueCfg.totalRounds);
      userGameByDate.set(d, {
        gameId: g.id,
        round: g.round,
        oppShort: teamMap.get(oppId)?.shortName ?? 'OPP',
        isHome,
        played: g.played,
        score: g.played ? `${g.homeScore}-${g.awayScore}` : undefined,
      });
    }
  }

  // Partite EuroLega & EuroCup infrasettimanali (Martedì/Mercoledì/Giovedì)
  const euroMatchesById = new Map<
    string,
    {
      compId: 'EL' | 'EC';
      round: number;
      date: string;
      homeTeamId: string;
      awayTeamId: string;
      played: boolean;
      homeScore?: number;
      awayScore?: number;
      summary?: import('../types').GameSummaryBox;
    }
  >();
  for (const compId of ['EL', 'EC'] as const) {
    const comp = career.euroLeagues?.[compId];
    for (const m of comp?.matches ?? []) {
      if (!m.date) continue;
      euroMatchesById.set(m.id, {
        compId,
        round: m.round,
        date: m.date,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        played: m.played,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        summary: m.summary,
      });
      const home = teamMap.get(m.homeTeamId);
      const away = teamMap.get(m.awayTeamId);
      const involvesSelectedLeague =
        (home?.leagueId ?? 'ITA_LBA') === selectedLeagueId ||
        (away?.leagueId ?? 'ITA_LBA') === selectedLeagueId ||
        selectedLeagueId === 'EUR_REST';
      const isUserEuro =
        m.homeTeamId === career.userTeamId || m.awayTeamId === career.userTeamId;
      if (involvesSelectedLeague || isUserEuro) {
        const list = gamesByDate.get(m.date) ?? [];
        list.push({
          id: m.id,
          date: m.date,
          round: m.round,
          homeName: `[${compId}] ${home?.name ?? m.homeTeamName}`,
          awayName: away?.name ?? m.awayTeamName,
          homeShort: `${compId}:${home?.shortName ?? m.homeShort}`,
          awayShort: away?.shortName ?? m.awayShort,
          isUserGame: isUserEuro,
          played: m.played,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
        });
        gamesByDate.set(m.date, list);
      }
      if (isUserEuro) {
        const isHome = m.homeTeamId === career.userTeamId;
        const oppShort = isHome
          ? away?.shortName ?? m.awayShort
          : home?.shortName ?? m.homeShort;
        userGameByDate.set(m.date, {
          gameId: m.id,
          round: m.round,
          oppShort: `${compId} ${oppShort}`,
          isHome,
          played: m.played,
          score: m.played ? `${m.homeScore}-${m.awayScore}` : undefined,
        });
      }
    }
  }
  // Partite Coppe Nazionali Final Eight (Martedì Quarti / Giovedì Semifinali / Domenica Finale)
  const nationalCupMatchesById = new Map<
    string,
    {
      cupShort: string;
      round: number;
      date: string;
      homeTeamId: string;
      awayTeamId: string;
      played: boolean;
      homeScore?: number;
      awayScore?: number;
      summary?: import('../types').GameSummaryBox;
    }
  >();
  const selectedCupId = getNationalCupIdForLeague(selectedLeagueId);
  for (const cup of Object.values(career.nationalCups ?? {})) {
    if (!cup || !cup.started) continue;
    const belongsSelected = cup.id === selectedCupId;
    for (const m of cup.matches) {
      if (!m.date) continue;
      nationalCupMatchesById.set(m.id, {
        cupShort: cup.shortName,
        round: cup.halfwayRound,
        date: m.date,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        played: m.played,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        summary: m.summary,
      });
      const isUserCup =
        m.homeTeamId === career.userTeamId || m.awayTeamId === career.userTeamId;
      if (belongsSelected || isUserCup) {
        const home = teamMap.get(m.homeTeamId);
        const away = teamMap.get(m.awayTeamId);
        const list = gamesByDate.get(m.date) ?? [];
        list.push({
          id: m.id,
          date: m.date,
          round: cup.halfwayRound,
          homeName: `[${cup.shortName}] ${home?.name ?? m.homeTeamName}`,
          awayName: away?.name ?? m.awayTeamName,
          homeShort: `${cup.shortName}:${home?.shortName ?? m.homeShort}`,
          awayShort: away?.shortName ?? m.awayShort,
          isUserGame: isUserCup,
          played: m.played,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
        });
        gamesByDate.set(m.date, list);
      }
      if (isUserCup) {
        const isHome = m.homeTeamId === career.userTeamId;
        const home = teamMap.get(m.homeTeamId);
        const away = teamMap.get(m.awayTeamId);
        const oppShort = isHome
          ? away?.shortName ?? m.awayShort
          : home?.shortName ?? m.homeShort;
        userGameByDate.set(m.date, {
          gameId: m.id,
          round: cup.halfwayRound,
          oppShort: `${cup.shortName} ${oppShort}`,
          isHome,
          played: m.played,
          score: m.played ? `${m.homeScore}-${m.awayScore}` : undefined,
        });
      }
    }
  }

  for (const [gId, entry] of playoffGamesById.entries()) {
    const g = entry.game;
    if (g.homeTeamId === career.userTeamId || g.awayTeamId === career.userTeamId) {
      const isHome = g.homeTeamId === career.userTeamId;
      const oppId = isHome ? g.awayTeamId : g.homeTeamId;
      userGameByDate.set(entry.date, {
        gameId: gId,
        round: entry.gameNum,
        oppShort: teamMap.get(oppId)?.shortName ?? 'OPP',
        isHome,
        played: true,
        score: `${g.homeScore}-${g.awayScore}`,
      });
    }
  }

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Stagione & Risultati"
        title="Calendario & Competizioni"
        subtitle={`${selectedLeagueCfg.name} (${selectedLeagueCfg.totalRounds} giornate) • Playoff Top 8 al meglio delle 5 gare`}
        right={
          <>
            {(subTab === 'standings' ||
              subTab === 'schedule' ||
              subTab === 'monthly' ||
              subTab === 'leaders' ||
              subTab === 'playoffs') && (
              <LeagueDropdown
                size="sm"
                value={selectedLeagueId}
                onChange={(nextLid) => {
                  setSelectedLeagueId(nextLid);
                  const nextCfg = getLeagueConfig(nextLid);
                  setViewRound((r) => Math.min(r, nextCfg.totalRounds));
                }}
              />
            )}

            <div className="fm-tabs">
              {(
                [
                  ['standings', 'Classifica'],
                  ['schedule', 'Giornate'],
                  ['monthly', 'Mensile'],
                  ['leaders', 'Leader'],
                  ['playoffs', 'Playoff'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setSubTab(id)}
                  className={`fm-tab ${subTab === id ? 'fm-tab-active' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {career.phase === 'offseason' && (
              <button
                type="button"
                onClick={() => setFriendlyModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Organizza Amichevole
              </button>
            )}
          </>
        }
      />

      {career.phase === 'offseason' && (
        <CalendarOffseasonFriendliesCard
          friendlies={career.friendlies ?? []}
          teamMap={teamMap}
          userTeamId={career.userTeamId}
          onOpenScheduler={() => setFriendlyModalOpen(true)}
          onSelectBoxScore={setSelectedGameId}
          onStartFriendly={(friendlyId) => {
            const res = startFriendlyMatch(friendlyId);
            if (!res.ok && res.error) setToast(res.error);
          }}
          onCancelFriendly={cancelFriendlyMatch}
        />
      )}

      {subTab === 'standings' && (
        <CalendarStandingsPanel
          standings={standings}
          userTeamId={career.userTeamId}
          leagueCfg={selectedLeagueCfg}
          onOpenTeamProfile={openTeamProfile}
        />
      )}

      {subTab === 'schedule' && (
        <CalendarRoundSchedulePanel
          round={clampedViewRound}
          totalRounds={selectedLeagueCfg.totalRounds}
          roundGames={roundGames}
          teamMap={teamMap}
          userTeamId={career.userTeamId}
          onPrevRound={() => setViewRound((r) => Math.max(1, r - 1))}
          onNextRound={() =>
            setViewRound((r) => Math.min(selectedLeagueCfg.totalRounds, r + 1))
          }
          onSelectGame={setSelectedGameId}
        />
      )}

      {subTab === 'monthly' && (
        <MonthlyCalendarPanel
          calYear={calYear}
          calMonth={calMonth}
          currentDate={currentDate}
          phase={career.phase}
          userGameByDate={userGameByDate}
          gamesByDate={gamesByDate}
          onPrevMonth={prevMonth}
          onNextMonth={nextMonth}
          onRequestFastSim={requestFastSim}
          onSelectPlayedGame={setSelectedGameId}
        />
      )}

      {subTab === 'leaders' && (
        <LeagueLeadersPanel
          teams={leagueTeams}
          userTeamId={career.userTeamId}
          leaderCat={leaderCat}
          onSelectCategory={setLeaderCat}
          onOpenPlayerProfile={openPlayerProfile}
        />
      )}

      {subTab === 'playoffs' && (
        <PlayoffBracketPanel leagueId={selectedLeagueId} />
      )}

      {selectedGameId && (() => {
        const selectedGame = career.schedule.find((g) => g.id === selectedGameId);
        const selectedFriendly = (career.friendlies ?? []).find(
          (f) => f.id === selectedGameId
        );
        const selectedPlayoff = playoffGamesById.get(selectedGameId);
        const selectedEuro = euroMatchesById.get(selectedGameId);
        const selectedCupMatch = nationalCupMatchesById.get(selectedGameId);
        const game =
          selectedGame ??
          (selectedEuro
            ? {
                id: selectedGameId,
                round: selectedEuro.round,
                homeTeamId: selectedEuro.homeTeamId,
                awayTeamId: selectedEuro.awayTeamId,
                played: selectedEuro.played,
                homeScore: selectedEuro.homeScore,
                awayScore: selectedEuro.awayScore,
                summary: selectedEuro.summary,
              }
            : undefined) ??
          (selectedCupMatch
            ? {
                id: selectedGameId,
                round: selectedCupMatch.round,
                homeTeamId: selectedCupMatch.homeTeamId,
                awayTeamId: selectedCupMatch.awayTeamId,
                played: selectedCupMatch.played,
                homeScore: selectedCupMatch.homeScore,
                awayScore: selectedCupMatch.awayScore,
                summary: selectedCupMatch.summary,
              }
            : undefined) ??
          (selectedFriendly ? { ...selectedFriendly, round: 0 } : undefined) ??
          (selectedPlayoff
            ? {
                id: selectedGameId,
                round: selectedPlayoff.gameNum,
                homeTeamId: selectedPlayoff.game.homeTeamId,
                awayTeamId: selectedPlayoff.game.awayTeamId,
                played: true,
                homeScore: selectedPlayoff.game.homeScore,
                awayScore: selectedPlayoff.game.awayScore,
                summary: selectedPlayoff.game.summary,
              }
            : undefined);
        if (!game || !game.played) return null;
        const home = teamMap.get(game.homeTeamId);
        const away = teamMap.get(game.awayTeamId);
        if (!home || !away) return null;
        const gameLeagueCfg = getLeagueConfig(
          (selectedGame?.leagueId ?? userTeam?.leagueId ?? 'ITA_LBA')
        );
        const date = selectedEuro
          ? selectedEuro.date
          : selectedCupMatch
          ? selectedCupMatch.date
          : selectedFriendly
          ? selectedFriendly.date
          : selectedPlayoff
          ? selectedPlayoff.date
          : getRoundDate(career.seasonYear, game.round, gameLeagueCfg.totalRounds);
        return (
          <MatchBoxScoreModal
            game={game}
            date={date}
            homeTeam={home}
            awayTeam={away}
            onClose={() => setSelectedGameId(null)}
            onOpenPlayerProfile={(playerId) => {
              setSelectedGameId(null);
              openPlayerProfile(playerId);
            }}
          />
        );
      })()}

      {friendlyModalOpen && userTeam && (
        <FriendlySchedulerModal
          teams={career.teams}
          userTeam={userTeam}
          seasonYear={career.seasonYear}
          currentDate={currentDate}
          bookedDates={new Set((career.friendlies ?? []).map((f) => f.date))}
          onSchedule={scheduleFriendlyMatch}
          onClose={() => setFriendlyModalOpen(false)}
        />
      )}
    </div>
  );
};
