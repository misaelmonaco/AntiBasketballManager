import React, { useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { computeStandings } from '../engine/seasonEngine';
import { getIsoYearMonth, getRoundDate } from '../engine/calendarUtils';
import { ABA_LEAGUE_ID } from '../data/abaLeague';
import { getLeagueConfig } from '../data/teams';
import { LeagueId } from '../types';
import { LeagueDropdown } from './LeagueDropdown';
import { MonthlyCalendarPanel } from './calendar/MonthlyCalendarPanel';
import { collectCalendarGames, findPlayedGame } from './calendar/calendarGames';
import { CalendarOffseasonFriendliesCard } from './calendar/CalendarOffseasonFriendliesCard';
import { CalendarRoundSchedulePanel } from './calendar/CalendarRoundSchedulePanel';
import { AbaStandingsPanel } from './calendar/AbaStandingsPanel';
import { CalendarStandingsPanel } from './calendar/CalendarStandingsPanel';
import { FriendlySchedulerModal } from './calendar/FriendlySchedulerModal';
import { LeaderCategory, LeagueLeadersPanel } from './calendar/LeagueLeadersPanel';
import { PlayoffBracketPanel } from './calendar/PlayoffBracketPanel';
import { MatchBoxScoreModal } from './calendar/MatchBoxScoreModal';
import { PageHeader } from './PageHeader';
import { getLeaguePlayoffFormat } from '../engine/playoffFormats';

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
  const isAba = selectedLeagueId === ABA_LEAGUE_ID;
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

  const calendar = collectCalendarGames({
    career,
    teamMap,
    leagueSchedule,
    selectedLeagueId,
    selectedTotalRounds: selectedLeagueCfg.totalRounds,
    userTotalRounds: userLeagueCfg.totalRounds,
  });
  const { gamesByDate, userGameByDate } = calendar;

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

  const selectedGame = selectedGameId
    ? findPlayedGame({ career, teamMap, calendar, gameId: selectedGameId })
    : null;

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Stagione & Risultati"
        title="Calendario & Competizioni"
        subtitle={`${selectedLeagueCfg.name} (${selectedLeagueCfg.totalRounds} giornate) • ${
          getLeaguePlayoffFormat(selectedLeagueId)?.summary ?? 'Playoff Top 8 al meglio delle 5 gare'
        }`}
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

      {subTab === 'standings' && isAba && (
        <AbaStandingsPanel
          standings={standings}
          schedule={leagueSchedule}
          userTeamId={career.userTeamId}
          leagueCfg={selectedLeagueCfg}
          onOpenTeamProfile={openTeamProfile}
        />
      )}

      {subTab === 'standings' && !isAba && (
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

      {selectedGame && (
        <MatchBoxScoreModal
          game={selectedGame.game}
          date={selectedGame.date}
          homeTeam={selectedGame.home}
          awayTeam={selectedGame.away}
          onClose={() => setSelectedGameId(null)}
          onOpenPlayerProfile={(playerId) => {
            setSelectedGameId(null);
            openPlayerProfile(playerId);
          }}
        />
      )}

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
