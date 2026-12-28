import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, FastForward, Pause, Play, SkipForward, Timer, Users, Volume2, VolumeX, X } from 'lucide-react';
import { Nationality } from '../types';
import { useGameStore } from '../store/gameStore';
import { formatClock } from '../engine/ratings';
import {
  getSoundSettings,
  playBuzzer,
  playCrowdRoar,
  playSwish,
  playTimeoutHorn,
  playWhistle,
  subscribeSoundSettings,
  toggleSoundEnabled,
} from '../services/soundEffectsService';
import { BasketballCourtCanvas } from './BasketballCourtCanvas';
import { MatchTeamShootingCard } from './match/MatchTeamShootingCard';
import { MatchScoreboardHeader } from './match/MatchScoreboardHeader';
import { MatchPlayByPlayFeed } from './match/MatchPlayByPlayFeed';
import { MatchBoxScoreTable } from './match/MatchBoxScoreTable';
import { MatchSubstitutionsModal } from './match/MatchSubstitutionsModal';
import { MatchClutchControlBar } from './match/MatchClutchControlBar';
import { ManagerAvatar } from './ManagerAvatar';
import { TimeoutModal } from './TimeoutModal';
import { createDefaultManagerProfile } from '../engine/managerEngine';
import { computeAssistantTimeoutPlan } from '../engine/assistantCoachTactics';

export const MatchLiveView: React.FC = () => {
  const {
    career,
    liveMatch,
    autoSubUser,
    setAutoSubUser,
    stepLiveMatch,
    simulateNextQuarter,
    simulateLiveMatchToEnd,
    userCallTimeout,
    userApplyTimeoutTactics,
    callLiveSidelinePlay,
    userSubstitute,
    updateLiveClutchSettings,
    setDelegateTacticsToAssistant,
    setToast,
    completeLiveMatchAndAdvance,
  } = useGameStore();

  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<1 | 2 | 5>(1);
  const [pauseOnQuarterEnd, setPauseOnQuarterEnd] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(
    () => getSoundSettings().enabled
  );
  const [boxTab, setBoxTab] = useState<'home' | 'away'>('home');
  const [showSubModal, setShowSubModal] = useState<boolean>(false);
  const [showTimeoutModal, setShowTimeoutModal] = useState<boolean>(false);
  const [subOutId, setSubOutId] = useState<string>('');
  const lastAutoTimeoutPossRef = useRef<number>(-99);
  const prevQuarterRef = useRef<number>(liveMatch?.quarter ?? 1);
  const lastSoundEventIdRef = useRef<string>('');

  useEffect(
    () => subscribeSoundSettings((snap) => setSoundEnabledState(snap.enabled)),
    []
  );

  useEffect(() => {
    if (!liveMatch) return;
    if (liveMatch.quarter > prevQuarterRef.current) {
      const endedQuarter = prevQuarterRef.current;
      prevQuarterRef.current = liveMatch.quarter;
      playBuzzer();
      if (pauseOnQuarterEnd && playing && !liveMatch.finished) {
        setPlaying(false);
        const endedLabel =
          endedQuarter <= 4 ? `${endedQuarter}° Quarto` : `${endedQuarter - 4}° OT`;
        setToast(`Fine ${endedLabel} — partita in pausa per cambi e tattica.`);
      }
    } else if (liveMatch.quarter < prevQuarterRef.current) {
      prevQuarterRef.current = liveMatch.quarter;
    }
  }, [liveMatch?.quarter, liveMatch?.finished, pauseOnQuarterEnd, playing, setToast]);

  useEffect(() => {
    const latest = liveMatch?.playByPlay[0];
    if (!liveMatch || !latest || latest.id === lastSoundEventIdRef.current) return;
    lastSoundEventIdRef.current = latest.id;
    if (speed === 5 && latest.type !== 'period') return;

    if (liveMatch.finished || latest.type === 'period') {
      if (liveMatch.possessionCount > 0) playBuzzer();
    } else if (latest.type === 'score3') {
      playSwish();
      playCrowdRoar();
    } else if (latest.type === 'score2' || latest.type === 'freethrow') {
      playSwish();
    } else if (latest.type === 'foul' || latest.type === 'turnover') {
      playWhistle();
    } else if (latest.type === 'timeout') {
      playTimeoutHorn();
    }
  }, [liveMatch, speed]);

  const nationalityByPlayerId = useMemo(() => {
    const map = new Map<string, Nationality>();
    if (!career) return map;
    for (const team of career.teams) {
      for (const player of team.roster) {
        map.set(player.id, player.nationality);
      }
    }
    return map;
  }, [career]);

  useEffect(() => {
    if (!playing || !liveMatch || liveMatch.finished) return;
    const intervalMs = speed === 1 ? 950 : speed === 2 ? 450 : 140;
    const timer = setInterval(() => {
      stepLiveMatch();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [playing, speed, liveMatch, stepLiveMatch]);

  useEffect(() => {
    if (!liveMatch || !career || liveMatch.finished) return;
    const club = career.teams.find((t) => t.id === career.userTeamId);
    if (!club?.tactics.delegateToAssistant) return;

    const isHome = liveMatch.home.teamId === career.userTeamId;
    const myTeam = isHome ? liveMatch.home : liveMatch.away;
    const oppTeam = isHome ? liveMatch.away : liveMatch.home;
    if (
      myTeam.momentum <= -6 &&
      myTeam.timeoutsRemaining > 0 &&
      liveMatch.possessionCount - lastAutoTimeoutPossRef.current >= 10
    ) {
      lastAutoTimeoutPossRef.current = liveMatch.possessionCount;
      const ast = club.staff?.assistant_coach;
      const astLabel = ast ? `${ast.firstName} ${ast.lastName}` : 'Vice Allenatore';
      userCallTimeout();
      const { plan, summary } = computeAssistantTimeoutPlan(
        myTeam,
        oppTeam,
        liveMatch.quarter,
        liveMatch.clockRemaining,
        astLabel,
        ast?.rating ?? 58
      );
      userApplyTimeoutTactics(plan);
      setToast(`Timeout automatico del Vice! ${summary}`);
    }
  }, [
    liveMatch,
    career,
    userCallTimeout,
    userApplyTimeoutTactics,
    setToast,
  ]);

  if (!liveMatch || !career) return null;

  const userIsHome = liveMatch.home.teamId === career.userTeamId;
  const userTeamState = userIsHome ? liveMatch.home : liveMatch.away;
  const opponentTeamState = userIsHome ? liveMatch.away : liveMatch.home;
  const userClub = career.teams.find((t) => t.id === career.userTeamId);
  const assistantStaff = userClub?.staff?.assistant_coach;
  const assistantLabel = assistantStaff
    ? `${assistantStaff.firstName} ${assistantStaff.lastName}`
    : 'Vice Allenatore';
  const delegateTactics = Boolean(userClub?.tactics.delegateToAssistant);

  const quarterLabel =
    liveMatch.quarter <= 4 ? `${liveMatch.quarter}° Quarto` : `${liveMatch.quarter - 4}° OT`;
  const clockFormatted = formatClock(liveMatch.clockRemaining);
  const managerProfile = career.managerProfile ?? createDefaultManagerProfile(career.managerName);

  const homeClub = career.teams.find((t) => t.id === liveMatch.home.teamId);
  const awayClub = career.teams.find((t) => t.id === liveMatch.away.teamId);
  const homeCoachLabel = userIsHome
    ? `Coach ${career.managerName}`
    : homeClub?.headCoach
    ? `Coach ${homeClub.headCoach.lastName} (${homeClub.headCoach.styleLabel})`
    : undefined;
  const awayCoachLabel = !userIsHome
    ? `Coach ${career.managerName}`
    : awayClub?.headCoach
    ? `Coach ${awayClub.headCoach.lastName} (${awayClub.headCoach.styleLabel})`
    : undefined;

  return (
    <div className="flex-1 tactical-grid-bg flex flex-col overflow-hidden">
      <MatchScoreboardHeader
        home={liveMatch.home}
        away={liveMatch.away}
        finished={liveMatch.finished}
        quarterLabel={quarterLabel}
        clockFormatted={clockFormatted}
        homeCoachLabel={homeCoachLabel}
        awayCoachLabel={awayCoachLabel}
      />

      {/* Broadcast Controls Bar */}
      <div className="bg-[#080d1a]/90 backdrop-blur-md border-b border-white/[0.08] px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          {!liveMatch.finished ? (
            <>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="fm-btn-primary flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pausa' : 'Riprendi'}
              </button>

              <div className="flex items-center bg-slate-950/90 border border-white/10 rounded-xl p-0.5">
                {([1, 2, 5] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer ${
                      speed === s ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  simulateNextQuarter();
                }}
                title="Simula fino alla sirena del quarto corrente e metti in pausa"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5 text-sky-400" />
                {liveMatch.quarter <= 4
                  ? `Simula ${liveMatch.quarter}° Q`
                  : `Simula ${liveMatch.quarter - 4}° OT`}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  simulateLiveMatchToEnd();
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5 text-amber-400" />
                Simula al 40&apos;
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={completeLiveMatchAndAdvance}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/25 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Conferma Referto e Avanza Giornata
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-2 mr-3 pr-3 border-r border-slate-800">
            <ManagerAvatar
              avatar={managerProfile.avatar}
              clubColor={userClub?.primaryColor}
              size="sm"
            />
            <span className="text-xs font-bold text-slate-200">
              {managerProfile.firstName} {managerProfile.lastName}
            </span>
          </div>

          <label className="flex items-center gap-1.5 text-xs text-slate-400 mr-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pauseOnQuarterEnd}
              onChange={(e) => setPauseOnQuarterEnd(e.target.checked)}
              className="accent-sky-500"
            />
            Pausa fine quarto
          </label>

          <label className="flex items-center gap-1.5 text-xs text-slate-400 mr-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSubUser}
              onChange={(e) => setAutoSubUser(e.target.checked)}
              className="accent-orange-500"
            />
            Cambi automatici
          </label>

          <label className="flex items-center gap-1.5 text-xs text-amber-300 mr-2 cursor-pointer">
            <input
              type="checkbox"
              checked={delegateTactics}
              onChange={(e) => {
                const enabled = e.target.checked;
                setDelegateTacticsToAssistant(enabled);
                if (enabled) {
                  const { plan, summary } = computeAssistantTimeoutPlan(
                    userTeamState,
                    opponentTeamState,
                    liveMatch.quarter,
                    liveMatch.clockRemaining,
                    assistantLabel,
                    assistantStaff?.rating ?? 58
                  );
                  userApplyTimeoutTactics(plan);
                  setToast(summary);
                }
              }}
              className="accent-amber-500"
            />
            Tattica al Vice
          </label>

          <button
            type="button"
            onClick={() => toggleSoundEnabled()}
            title={soundEnabled ? 'Disattiva Audio Partita' : 'Attiva Audio Partita'}
            className={`p-2 rounded-lg border transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-500 hover:text-slate-300'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              userCallTimeout();
              playTimeoutHorn();
              setShowTimeoutModal(true);
            }}
            disabled={liveMatch.finished || userTeamState.timeoutsRemaining <= 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-amber-300 text-xs font-bold border border-slate-700 cursor-pointer"
          >
            <Timer className="w-3.5 h-3.5" />
            Timeout ({userTeamState.timeoutsRemaining})
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              const firstOnCourt = userTeamState.players.find((p) => p.onCourt);
              setSubOutId(firstOnCourt?.playerId ?? '');
              setShowSubModal(true);
            }}
            disabled={liveMatch.finished}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-sky-300 text-xs font-bold border border-slate-700 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            Sostituzioni
          </button>
        </div>
      </div>

      {/* Clutch Time Control Bar negli ultimi 3 minuti di Q4/OT */}
      {!liveMatch.finished && liveMatch.quarter >= 4 && liveMatch.clockRemaining <= 180 && (
        <MatchClutchControlBar
          quarter={liveMatch.quarter}
          clockRemaining={liveMatch.clockRemaining}
          scoreDiff={userTeamState.score - opponentTeamState.score}
          settings={
            userTeamState.clutchSettings ?? {
              intentionalFoul: false,
              defendThree: false,
              useClock: false,
            }
          }
          onToggle={updateLiveClutchSettings}
        />
      )}

      {/* Live Sideline Play-Call Bar (Chiama Schema dalla Panchina senza Timeout) */}
      {!liveMatch.finished && (userTeamState.tactics.customPlays ?? []).length > 0 && (
        <div className="bg-[#060913]/95 border-b border-white/[0.07] px-5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-amber-400 mr-1">
              <BookOpen className="w-3.5 h-3.5" />
              Chiama Schema Live:
            </span>
            {(userTeamState.tactics.customPlays ?? []).map((cp) => {
              const isQueued = userTeamState.nextAtoPlayId === cp.id;
              const liveStat = userTeamState.customPlayUsage?.[cp.id];
              return (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => callLiveSidelinePlay(isQueued ? null : cp.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                    isQueued
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                      : 'bg-slate-900/90 hover:bg-slate-800 border-white/10 text-slate-200 hover:border-amber-400/50'
                  }`}
                >
                  <span>★ {cp.name}</span>
                  <span
                    className={`font-mono text-[9.5px] px-1 rounded ${
                      isQueued ? 'bg-black/20 text-slate-950' : 'bg-white/5 text-slate-400'
                    }`}
                  >
                    {cp.shooterRole}
                    {liveStat ? ` • ${liveStat.points}pt/${liveStat.possessions}` : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {userTeamState.nextAtoPlayId && (
            <button
              type="button"
              onClick={() => callLiveSidelinePlay(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[10.5px] font-extrabold text-amber-300 hover:text-white cursor-pointer"
            >
              <span>Prenotato per il prossimo attacco</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Main Content: Left (Canvas + Statistiche al Tiro), Right (Tabellino Compatto + Play-by-Play) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-y-auto lg:overflow-hidden">
        <div className="lg:col-span-5 flex flex-col gap-3 min-h-0 lg:overflow-y-auto pr-0.5">
          <BasketballCourtCanvas match={liveMatch} speed={speed} playing={playing} />
          <MatchTeamShootingCard home={liveMatch.home} away={liveMatch.away} />
        </div>

        <div className="lg:col-span-7 flex flex-col gap-3 min-h-0 overflow-hidden">
          <MatchBoxScoreTable
            home={liveMatch.home}
            away={liveMatch.away}
            boxTab={boxTab}
            onChangeTab={setBoxTab}
          />
          <MatchPlayByPlayFeed
            events={liveMatch.playByPlay}
            homeTeamId={liveMatch.home.teamId}
            homeShort={liveMatch.home.shortName}
            awayShort={liveMatch.away.shortName}
          />
        </div>
      </div>

      {showSubModal && (
        <MatchSubstitutionsModal
          teamName={userTeamState.name}
          players={userTeamState.players}
          nationalityByPlayerId={nationalityByPlayerId}
          subOutId={subOutId}
          onSelectSubOut={setSubOutId}
          onSubstitute={userSubstitute}
          onClose={() => setShowSubModal(false)}
        />
      )}

      {showTimeoutModal && (
        <TimeoutModal
          userTeam={userTeamState}
          opponentTeam={opponentTeamState}
          quarter={liveMatch.quarter}
          clockRemaining={liveMatch.clockRemaining}
          assistantName={assistantLabel}
          assistantRating={assistantStaff?.rating ?? 58}
          quarterLabel={quarterLabel}
          clockFormatted={clockFormatted}
          onSubstitute={userSubstitute}
          onApply={(plan, resumePlay) => {
            userApplyTimeoutTactics(plan);
            setShowTimeoutModal(false);
            if (resumePlay) setPlaying(true);
          }}
          onClose={() => setShowTimeoutModal(false)}
        />
      )}
    </div>
  );
};
