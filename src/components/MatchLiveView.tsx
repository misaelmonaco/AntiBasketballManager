import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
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
} from '../services/soundEffectsService';
import { BasketballCourtCanvas } from './BasketballCourtCanvas';
import { MatchTeamShootingCard } from './match/MatchTeamShootingCard';
import { MatchScoreboardHeader } from './match/MatchScoreboardHeader';
import { MatchPlayByPlayFeed } from './match/MatchPlayByPlayFeed';
import { MatchBoxScoreTable } from './match/MatchBoxScoreTable';
import { MatchSubstitutionsModal } from './match/MatchSubstitutionsModal';
import { MatchClutchControlBar } from './match/MatchClutchControlBar';
import { TimeoutModal } from './TimeoutModal';
import { createDefaultManagerProfile } from '../engine/managerEngine';
import { computeAssistantTimeoutPlan } from '../engine/assistantCoachTactics';
import { LiveSpeedControls } from './match/LiveSpeedControls';
import { LiveBenchControls } from './match/LiveBenchControls';
import { LiveSidelinePlays } from './match/LiveSidelinePlays';

export const MatchLiveView: React.FC = () => {
  const {
    career,
    liveMatch,
    stepLiveMatch,
    simulateNextQuarter,
    simulateLiveMatchToEnd,
    userCallTimeout,
    userApplyTimeoutTactics,
    callLiveSidelinePlay,
    userSubstitute,
    updateLiveClutchSettings,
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
        <LiveSpeedControls
          liveMatch={liveMatch}
          setPlaying={setPlaying}
          playing={playing}
          setSpeed={setSpeed}
          speed={speed}
          simulateNextQuarter={simulateNextQuarter}
          simulateLiveMatchToEnd={simulateLiveMatchToEnd}
          completeLiveMatchAndAdvance={completeLiveMatchAndAdvance}
        />

        <LiveBenchControls
          delegateTactics={delegateTactics}
          managerProfile={managerProfile}
          userClub={userClub}
          pauseOnQuarterEnd={pauseOnQuarterEnd}
          setPauseOnQuarterEnd={setPauseOnQuarterEnd}
          userTeamState={userTeamState}
          opponentTeamState={opponentTeamState}
          liveMatch={liveMatch}
          assistantLabel={assistantLabel}
          assistantStaff={assistantStaff}
          soundEnabled={soundEnabled}
          setPlaying={setPlaying}
          setShowTimeoutModal={setShowTimeoutModal}
          setSubOutId={setSubOutId}
          setShowSubModal={setShowSubModal}
        />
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
          <LiveSidelinePlays
            userTeamState={userTeamState}
            callLiveSidelinePlay={callLiveSidelinePlay}
          />

          {userTeamState.nextAtoPlayId && (
            <button
              aria-label="Annulla lo schema chiamato"
              type="button"
              onClick={() => callLiveSidelinePlay(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[11px] font-extrabold text-amber-300 hover:text-white cursor-pointer"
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
