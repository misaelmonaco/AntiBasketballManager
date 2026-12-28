import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, CheckCircle2, X, XCircle } from 'lucide-react';
import { getLeagueConfig, LEAGUES } from '../data/teams';
import { getRoundDate } from '../engine/calendarUtils';
import { evaluateCoachJobApplication } from '../engine/managerEngine';
import { computeStandings } from '../engine/seasonEngine';
import { useGameStore } from '../store/gameStore';
import { LeagueId } from '../types';
import { ClubBadge } from './ClubBadge';
import { PageHeader } from './PageHeader';
import { MatchBoxScoreModal } from './calendar/MatchBoxScoreModal';
import {
  computeTeamFormMap,
  computeTeamSeasonOverview,
  getNextScheduledOpponentId,
} from './opponents/opponentAnalytics';
import { OpponentTeamListSidebar } from './opponents/OpponentTeamListSidebar';
import { OpponentClubHeader, OpponentSubTab } from './opponents/OpponentClubHeader';
import { OpponentOverviewTab } from './opponents/OpponentOverviewTab';
import { OpponentRosterTab } from './opponents/OpponentRosterTab';
import { OpponentStatsTab } from './opponents/OpponentStatsTab';
import { OpponentClubDetailsTab } from './opponents/OpponentClubDetailsTab';
import { OpponentScheduleTab } from './opponents/OpponentScheduleTab';

export const OpponentsView: React.FC = () => {
  const {
    career,
    liveMatch,
    inspectedTeamId,
    openPlayerProfile,
    startScoutingPlayer,
    toggleShortlistPlayer,
    applyForClubJob,
    takeOverTeamFromObserver,
    setActiveTab,
    setToast,
  } = useGameStore();

  const userTeam = career?.teams.find((t) => t.id === career.userTeamId) ?? null;
  const isSandboxObserver = Boolean(career?.observerMode && !career?.unemployedCoach);
  const userLeagueId: LeagueId = userTeam?.leagueId ?? 'ITA_LBA';

  const initialOpponentId = useMemo(() => {
    if (!career || !userTeam) return null;
    if (inspectedTeamId && inspectedTeamId !== userTeam.id) {
      return inspectedTeamId;
    }
    const nextOppId = getNextScheduledOpponentId(userTeam.id, career.schedule);
    if (nextOppId) return nextOppId;
    return career.teams.find((t) => t.id !== userTeam.id)?.id ?? null;
  }, [career, userTeam, inspectedTeamId]);

  const [selectedLeagueId, setSelectedLeagueId] = useState<LeagueId>(() => {
    if (career && initialOpponentId) {
      const target = career.teams.find((t) => t.id === initialOpponentId);
      if (target?.leagueId) return target.leagueId;
    }
    return userLeagueId;
  });

  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(initialOpponentId);
  const [activeSubTab, setActiveSubTab] = useState<OpponentSubTab>('overview');
  const [selectedBoxGameId, setSelectedBoxGameId] = useState<string | null>(null);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyFeedback, setApplyFeedback] = useState<{
    accepted: boolean;
    message: string;
  } | null>(null);

  // Sincronizza quando si apre un club da Classifiche o da altro link esterno
  useEffect(() => {
    if (!career || !inspectedTeamId || (userTeam && inspectedTeamId === userTeam.id)) return;
    const found = career.teams.find((t) => t.id === inspectedTeamId);
    if (!found) return;
    setSelectedLeagueId(found.leagueId ?? 'ITA_LBA');
    setSelectedTeamId(found.id);
    setSelectedBoxGameId(null);
  }, [career, userTeam, inspectedTeamId]);

  const leagueTeams = useMemo(() => {
    if (!career) return [];
    return career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === selectedLeagueId);
  }, [career, selectedLeagueId]);

  const leagueRivals = useMemo(() => {
    if (!career) return [];
    return leagueTeams.filter((t) => t.id !== career.userTeamId);
  }, [leagueTeams, career]);

  // Se la selezione corrente non appartiene al campionato selezionato, ripiega sul primo rivale del girone
  useEffect(() => {
    if (leagueRivals.length === 0) return;
    if (!selectedTeamId || !leagueRivals.some((t) => t.id === selectedTeamId)) {
      setSelectedTeamId(leagueRivals[0].id);
      setSelectedBoxGameId(null);
    }
  }, [leagueRivals, selectedTeamId]);

  const leagueSchedule = useMemo(() => {
    if (!career) return [];
    return career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === selectedLeagueId);
  }, [career, selectedLeagueId]);

  const userLeagueSchedule = useMemo(() => {
    if (!career) return [];
    return career.schedule.filter((g) => (g.leagueId ?? 'ITA_LBA') === userLeagueId);
  }, [career, userLeagueId]);

  const standingsMap = useMemo(() => {
    const map = new Map<string, { rank: number; wins: number; losses: number }>();
    const rows = computeStandings(leagueTeams, leagueSchedule);
    rows.forEach((row, idx) => {
      map.set(row.teamId, { rank: idx + 1, wins: row.wins, losses: row.losses });
    });
    return map;
  }, [leagueTeams, leagueSchedule]);

  const formMap = useMemo(
    () => computeTeamFormMap(leagueTeams, leagueSchedule),
    [leagueTeams, leagueSchedule]
  );

  const nextOpponentId = useMemo(() => {
    if (!career || !userTeam) return null;
    return getNextScheduledOpponentId(userTeam.id, career.schedule);
  }, [career, userTeam]);

  const selectedTeam = useMemo(() => {
    return leagueRivals.find((t) => t.id === selectedTeamId) ?? leagueRivals[0] ?? null;
  }, [leagueRivals, selectedTeamId]);

  const metrics = useMemo(() => {
    if (!career || !selectedTeam) return null;
    const refTeam = userTeam ?? selectedTeam;
    return computeTeamSeasonOverview(
      selectedTeam,
      refTeam,
      leagueTeams,
      leagueSchedule,
      career.teams,
      career.seasonYear,
      userLeagueSchedule
    );
  }, [
    career,
    userTeam,
    selectedTeam,
    leagueTeams,
    leagueSchedule,
    userLeagueSchedule,
  ]);

  if (!career) return null;

  const selectedLeagueCfg = getLeagueConfig(selectedLeagueId);
  const isObserver = Boolean(career.observerMode);
  const scoutRating = isObserver
    ? 99
    : userTeam?.staff?.scout?.rating ?? userTeam?.staff?.scout_director?.rating ?? 60;
  const scoutedSet = isObserver
    ? new Set((selectedTeam?.roster ?? []).map((p) => p.id))
    : new Set(career.scoutedPlayerIds);
  const activeScoutSet = new Set(career.activeScouting.map((s) => s.playerId));
  const shortlistSet = new Set(career.shortlistPlayerIds ?? []);

  const selectedBoxGame = selectedBoxGameId
    ? career.schedule.find((g) => g.id === selectedBoxGameId) ?? null
    : null;
  const boxHomeTeam = selectedBoxGame
    ? career.teams.find((t) => t.id === selectedBoxGame.homeTeamId) ?? null
    : null;
  const boxAwayTeam = selectedBoxGame
    ? career.teams.find((t) => t.id === selectedBoxGame.awayTeamId) ?? null
    : null;

  const handleSelectLeague = (leagueId: LeagueId) => {
    setSelectedLeagueId(leagueId);
    const rivalsInLeague = career.teams.filter(
      (t) => (t.leagueId ?? 'ITA_LBA') === leagueId && t.id !== career.userTeamId
    );
    if (nextOpponentId && rivalsInLeague.some((t) => t.id === nextOpponentId)) {
      setSelectedTeamId(nextOpponentId);
    } else if (rivalsInLeague[0]) {
      setSelectedTeamId(rivalsInLeague[0].id);
    }
    setSelectedBoxGameId(null);
  };

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Scouting & Analisi Leghe"
        title="Squadre Avversarie"
        subtitle="Esplora roster, statistiche collettive e individuali, assetto tattico, staff, strutture e calendario di ogni club avversario."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <OpponentTeamListSidebar
          leagues={LEAGUES}
          selectedLeagueId={selectedLeagueId}
          onChangeLeague={handleSelectLeague}
          teams={leagueRivals}
          selectedTeamId={selectedTeam?.id ?? null}
          onSelectTeam={(id) => {
            setSelectedTeamId(id);
            setSelectedBoxGameId(null);
          }}
          nextOpponentId={nextOpponentId}
          standingsMap={standingsMap}
          formMap={formMap}
        />

        <div className="xl:col-span-8 space-y-4">
          {!selectedTeam || !metrics ? (
            <div className="fm-card rounded-2xl p-10 text-center text-sm text-slate-400">
              Seleziona una squadra avversaria dalla lista a sinistra per visualizzarne il dossier completo.
            </div>
          ) : (
            <>
              <OpponentClubHeader
                team={selectedTeam}
                leagueName={`${selectedLeagueCfg.name} (${selectedLeagueCfg.tier})`}
                metrics={metrics}
                activeSubTab={activeSubTab}
                onChangeSubTab={setActiveSubTab}
                isSameLeague={
                  !career.observerMode &&
                  (selectedTeam.leagueId ?? 'ITA_LBA') === userLeagueId
                }
                isNextOpponent={
                  !career.observerMode && selectedTeam.id === nextOpponentId
                }
                onGoToTactics={() => {
                  setToast(
                    `Preparazione tattica vs ${selectedTeam.name}: imposta le istruzioni nella sezione Piano Avversario.`
                  );
                  setActiveTab('tactics');
                }}
                canApplyForJob={selectedTeam.id !== career.userTeamId}
                applyButtonLabel={
                  isSandboxObserver
                    ? 'Assumi il controllo'
                    : 'Candidati alla panchina'
                }
                onOpenApplyModal={() => {
                  setApplyFeedback(null);
                  setApplyModalOpen(true);
                }}
              />

              {activeSubTab === 'overview' && (
                <OpponentOverviewTab
                  team={selectedTeam}
                  userTeam={userTeam ?? selectedTeam}
                  metrics={metrics}
                  scoutRating={scoutRating}
                  scoutedSet={scoutedSet}
                  onOpenPlayerProfile={openPlayerProfile}
                />
              )}

              {activeSubTab === 'roster' && (
                <OpponentRosterTab
                  team={selectedTeam}
                  scoutRating={scoutRating}
                  scoutedSet={scoutedSet}
                  activeScoutSet={activeScoutSet}
                  shortlistSet={shortlistSet}
                  onOpenPlayerProfile={openPlayerProfile}
                  onStartScouting={startScoutingPlayer}
                  onToggleShortlist={toggleShortlistPlayer}
                />
              )}

              {activeSubTab === 'stats' && (
                <OpponentStatsTab
                  team={selectedTeam}
                  metrics={metrics}
                  onOpenPlayerProfile={openPlayerProfile}
                />
              )}

              {activeSubTab === 'club' && (
                <OpponentClubDetailsTab
                  team={selectedTeam}
                  metrics={metrics}
                  onOpenPlayerProfile={openPlayerProfile}
                />
              )}

              {activeSubTab === 'schedule' && (
                <OpponentScheduleTab
                  team={selectedTeam}
                  userTeam={userTeam ?? selectedTeam}
                  metrics={metrics}
                  onSelectTeam={(id) => {
                    const target = career.teams.find((t) => t.id === id);
                    if (!target || (userTeam && target.id === userTeam.id)) return;
                    setSelectedLeagueId(target.leagueId ?? 'ITA_LBA');
                    setSelectedTeamId(target.id);
                    setSelectedBoxGameId(null);
                  }}
                  onOpenBoxScore={(gameId) => setSelectedBoxGameId(gameId)}
                />
              )}
            </>
          )}
        </div>
      </div>

      {applyModalOpen && selectedTeam && metrics && (() => {
        const jobEval = evaluateCoachJobApplication({
          targetTeam: selectedTeam,
          profile: career.managerProfile,
          currentTeam: userTeam ?? undefined,
          boardConfidence: career.boardConfidence,
          isUnemployed: Boolean(career.observerMode),
          phase: career.phase,
          targetRank: metrics.rank,
          targetTotalInLeague: Math.max(1, metrics.totalInLeague),
          targetGamesPlayed: metrics.wins + metrics.losses,
          currentDate: career.currentDate,
          cooldownUntil: career.jobApplicationCooldowns?.[selectedTeam.id],
        });
        const fitColor =
          jobEval.fitLabel === 'Alta'
            ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40'
            : jobEval.fitLabel === 'Media'
            ? 'text-amber-300 bg-amber-500/15 border-amber-500/40'
            : jobEval.fitLabel === 'Bassa'
            ? 'text-orange-300 bg-orange-500/15 border-orange-500/40'
            : 'text-rose-300 bg-rose-500/15 border-rose-500/40';
        const barColor =
          jobEval.chancePct >= 65
            ? 'bg-emerald-500'
            : jobEval.chancePct >= 35
            ? 'bg-amber-500'
            : jobEval.chancePct >= 10
            ? 'bg-orange-500'
            : 'bg-rose-500';
        const submitDisabled =
          !isSandboxObserver && (Boolean(liveMatch) || jobEval.onCooldown || Boolean(applyFeedback));

        return (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setApplyModalOpen(false)}
          >
            <div
              className="fm-modal rounded-2xl max-w-lg w-full p-6 space-y-4 border border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ClubBadge
                    shortName={selectedTeam.shortName}
                    primaryColor={selectedTeam.primaryColor}
                    secondaryColor={selectedTeam.secondaryColor}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-extrabold text-white truncate">
                      {isSandboxObserver ? 'Assumi il controllo' : 'Candidatura alla Panchina'}
                    </h3>
                    <p className="text-xs text-slate-400 truncate">
                      {selectedTeam.name} • {selectedLeagueCfg.name} • #{metrics.rank}/{metrics.totalInLeague} ({metrics.wins}V-{metrics.losses}P)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setApplyModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isSandboxObserver ? (
                <p className="text-xs text-slate-300 leading-relaxed">
                  Sei in <strong>Modalità Simulazione</strong>: puoi prendere subito la guida tecnica di{' '}
                  <strong className="text-white">{selectedTeam.name}</strong> e gestire la squadra in prima persona.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-300">Probabilità di accettazione</span>
                      <span className={`px-2 py-0.5 rounded-md border text-[11px] font-black ${fitColor}`}>
                        {jobEval.fitLabel} • {jobEval.chancePct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all ${barColor}`}
                        style={{ width: `${Math.max(2, jobEval.chancePct)}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400 pt-0.5">
                      <span>Obiettivo club: <strong className="text-slate-200">{jobEval.targetObjective}</strong></span>
                      <span>
                        Fascia coach: <strong className="text-slate-200">≤{jobEval.coachMaxPrestige}</strong> vs Club{' '}
                        <strong className="text-slate-200">{jobEval.effectiveClubPrestige}</strong>
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {jobEval.reasons.map((r, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>

                  {applyFeedback ? (
                    <div
                      className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
                        applyFeedback.accepted
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                          : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      {applyFeedback.accepted ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{applyFeedback.message}</span>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-[11px] text-amber-200/90 leading-relaxed">
                      {career.observerMode
                        ? 'Sei svincolato: un eventuale rifiuto attiverà solo un periodo di attesa di 45 giorni per questo club.'
                        : `Se accettata, lascerai subito ${userTeam?.name ?? 'il tuo club attuale'} alla CPU (trattative e offerte pendenti azzerate). Un rifiuto comporta -4 Fiducia Dirigenza e 45 giorni di attesa per ricandidarti qui.`}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  {applyFeedback ? 'Chiudi' : 'Annulla'}
                </button>
                {!applyFeedback && (
                  <button
                    type="button"
                    disabled={submitDisabled}
                    onClick={() => {
                      if (isSandboxObserver) {
                        setApplyModalOpen(false);
                        takeOverTeamFromObserver(selectedTeam.id);
                        return;
                      }
                      const res = applyForClubJob(selectedTeam.id);
                      if (res.accepted) {
                        setApplyModalOpen(false);
                      } else {
                        setApplyFeedback({
                          accepted: false,
                          message: res.message,
                        });
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-colors ${
                      submitDisabled
                        ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer shadow-lg shadow-emerald-500/20'
                    }`}
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    {isSandboxObserver ? 'Conferma Subentro' : 'Invia Candidatura'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {selectedBoxGame && boxHomeTeam && boxAwayTeam && (
        <MatchBoxScoreModal
          game={selectedBoxGame}
          date={getRoundDate(
            career.seasonYear,
            selectedBoxGame.round,
            getLeagueConfig(selectedBoxGame.leagueId ?? selectedLeagueId).totalRounds
          )}
          homeTeam={boxHomeTeam}
          awayTeam={boxAwayTeam}
          onClose={() => setSelectedBoxGameId(null)}
          onOpenPlayerProfile={(pid) => {
            setSelectedBoxGameId(null);
            openPlayerProfile(pid);
          }}
        />
      )}
    </div>
  );
};
