import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyTimeoutTactics,
  callTimeout,
  simulateNextPossession,
  substitutePlayer,
  TimeoutTacticalPlan,
} from '../../engine/matchSimulator';
import { formatClock } from '../../engine/ratings';
import {
  getSoundSettings,
  playBuzzer,
  playCrowdRoar,
  playSwish,
  playTimeoutHorn,
  playWhistle,
  subscribeSoundSettings,
} from '../../services/soundEffectsService';
import { ClutchSettings, MatchState, Nationality, Team } from '../../types';
import { BasketballCourtCanvas } from '../BasketballCourtCanvas';
import { MatchBoxScoreTable } from '../match/MatchBoxScoreTable';
import { MatchClutchControlBar } from '../match/MatchClutchControlBar';
import { MatchPlayByPlayFeed } from '../match/MatchPlayByPlayFeed';
import { MatchScoreboardHeader } from '../match/MatchScoreboardHeader';
import { MatchSubstitutionsModal } from '../match/MatchSubstitutionsModal';
import { MatchTeamShootingCard } from '../match/MatchTeamShootingCard';
import { TimeoutModal } from '../TimeoutModal';
import { QuickMatchFlowControls } from './QuickMatchFlowControls';
import { QuickMatchBenchControls } from './QuickMatchBenchControls';

export type QuickMatchControlSide = 'home' | 'away' | 'spectator';

interface QuickMatchLiveArenaProps {
  homeTeam: Team;
  awayTeam: Team;
  controlSide: QuickMatchControlSide;
  initialMatch: MatchState;
  onRematch: () => void;
  onBackToSetup: () => void;
  onExitToMenu: () => void;
}

function cloneMatch(ms: MatchState): MatchState {
  return {
    ...ms,
    home: {
      ...ms.home,
      quarterScores: [...ms.home.quarterScores],
      players: ms.home.players.map((p) => ({ ...p })),
      tactics: { ...ms.home.tactics },
      clutchSettings: ms.home.clutchSettings ? { ...ms.home.clutchSettings } : undefined,
    },
    away: {
      ...ms.away,
      quarterScores: [...ms.away.quarterScores],
      players: ms.away.players.map((p) => ({ ...p })),
      tactics: { ...ms.away.tactics },
      clutchSettings: ms.away.clutchSettings ? { ...ms.away.clutchSettings } : undefined,
    },
    playByPlay: [...ms.playByPlay],
    shotLog: ms.shotLog ? [...ms.shotLog] : [],
    visual: { ...ms.visual },
  };
}

export const QuickMatchLiveArena: React.FC<QuickMatchLiveArenaProps> = ({
  homeTeam,
  awayTeam,
  controlSide,
  initialMatch,
  onRematch,
  onBackToSetup,
  onExitToMenu,
}) => {
  const [match, setMatch] = useState<MatchState>(() => cloneMatch(initialMatch));
  const [playing, setPlaying] = useState<boolean>(!initialMatch.finished);
  const [speed, setSpeed] = useState<1 | 2 | 5>(1);
  const [autoSubs, setAutoSubs] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(
    () => getSoundSettings().enabled
  );
  const [boxTab, setBoxTab] = useState<'home' | 'away'>(
    controlSide === 'away' ? 'away' : 'home'
  );
  const [showSubModal, setShowSubModal] = useState<boolean>(false);
  const [showTimeoutModal, setShowTimeoutModal] = useState<boolean>(false);
  const [subOutId, setSubOutId] = useState<string>('');

  const prevQuarterRef = useRef<number>(initialMatch.quarter);
  const lastSoundEventIdRef = useRef<string>(initialMatch.playByPlay[0]?.id ?? '');

  useEffect(() => {
    setMatch(cloneMatch(initialMatch));
    setPlaying(!initialMatch.finished);
    prevQuarterRef.current = initialMatch.quarter;
    lastSoundEventIdRef.current = initialMatch.playByPlay[0]?.id ?? '';
  }, [initialMatch]);

  useEffect(
    () => subscribeSoundSettings((snap) => setSoundEnabledState(snap.enabled)),
    []
  );

  const isSpectator = controlSide === 'spectator';
  const managedSide: 'home' | 'away' = controlSide === 'away' ? 'away' : 'home';
  const autoSubHome = controlSide === 'home' ? autoSubs : true;
  const autoSubAway = controlSide === 'away' ? autoSubs : true;
  // Le scelte tattiche del lato controllato restano sempre del giocatore
  const aiCoach = useMemo(
    () => ({ home: controlSide !== 'home', away: controlSide !== 'away' }),
    [controlSide]
  );

  const stepOnePossession = () => {
    setMatch((prev) => {
      if (prev.finished) return prev;
      const next = cloneMatch(prev);
      simulateNextPossession(next, homeTeam, awayTeam, autoSubHome, autoSubAway, aiCoach);
      return next;
    });
  };

  useEffect(() => {
    if (!playing || match.finished) return;
    const intervalMs = speed === 1 ? 900 : speed === 2 ? 420 : 130;
    const timer = setInterval(stepOnePossession, intervalMs);
    return () => clearInterval(timer);
  }, [playing, speed, match.finished, homeTeam, awayTeam, autoSubHome, autoSubAway, aiCoach]);

  useEffect(() => {
    if (match.quarter > prevQuarterRef.current) {
      prevQuarterRef.current = match.quarter;
      playBuzzer();
    }
    const latest = match.playByPlay[0];
    if (!latest || latest.id === lastSoundEventIdRef.current) return;
    lastSoundEventIdRef.current = latest.id;
    if (speed === 5 && latest.type !== 'period') return;

    if (match.finished || latest.type === 'period') {
      if (match.possessionCount > 0) playBuzzer();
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
  }, [match, speed]);

  const nationalityByPlayerId = useMemo(() => {
    const map = new Map<string, Nationality>();
    for (const p of homeTeam.roster) map.set(p.id, p.nationality);
    for (const p of awayTeam.roster) map.set(p.id, p.nationality);
    return map;
  }, [homeTeam, awayTeam]);

  const handleSimQuarter = () => {
    setMatch((prev) => {
      if (prev.finished) return prev;
      const next = cloneMatch(prev);
      const startQ = next.quarter;
      let safety = 0;
      while (!next.finished && next.quarter === startQ && safety < 220) {
        simulateNextPossession(next, homeTeam, awayTeam, autoSubHome, autoSubAway, aiCoach);
        safety += 1;
      }
      return next;
    });
  };

  const handleSimToEnd = () => {
    setPlaying(false);
    setMatch((prev) => {
      if (prev.finished) return prev;
      const next = cloneMatch(prev);
      let safety = 0;
      while (!next.finished && safety < 600) {
        simulateNextPossession(next, homeTeam, awayTeam, autoSubHome, autoSubAway, aiCoach);
        safety += 1;
      }
      return next;
    });
  };

  const handleSubstitute = (outId: string, inId: string) => {
    setMatch((prev) => {
      const next = cloneMatch(prev);
      substitutePlayer(next, managedSide, outId, inId);
      return next;
    });
  };

  const handleOpenTimeout = () => {
    setPlaying(false);
    setMatch((prev) => {
      const next = cloneMatch(prev);
      callTimeout(next, managedSide);
      return next;
    });
    setShowTimeoutModal(true);
  };

  const handleApplyTimeout = (plan: TimeoutTacticalPlan, resumePlay: boolean) => {
    setMatch((prev) => {
      const next = cloneMatch(prev);
      applyTimeoutTactics(next, managedSide, plan);
      return next;
    });
    setShowTimeoutModal(false);
    if (resumePlay) setPlaying(true);
  };

  const handleToggleClutch = (patch: Partial<ClutchSettings>) => {
    setMatch((prev) => {
      const next = cloneMatch(prev);
      const sideState = managedSide === 'home' ? next.home : next.away;
      sideState.clutchSettings = {
        intentionalFoul: false,
        defendThree: false,
        useClock: false,
        ...(sideState.clutchSettings ?? {}),
        ...patch,
      };
      return next;
    });
  };

  const managedState = managedSide === 'home' ? match.home : match.away;
  const oppState = managedSide === 'home' ? match.away : match.home;
  const managedClub = managedSide === 'home' ? homeTeam : awayTeam;
  const assistantStaff = managedClub.staff?.assistant_coach;
  const assistantLabel = assistantStaff
    ? `${assistantStaff.firstName} ${assistantStaff.lastName}`
    : 'Vice Allenatore';

  const quarterLabel =
    match.quarter <= 4 ? `${match.quarter}° Quarto` : `${match.quarter - 4}° OT`;
  const clockFormatted = formatClock(match.clockRemaining);

  const homeCoachLabel =
    controlSide === 'home'
      ? 'Panchina Utente'
      : homeTeam.headCoach
      ? `Coach ${homeTeam.headCoach.lastName}`
      : undefined;
  const awayCoachLabel =
    controlSide === 'away'
      ? 'Panchina Utente'
      : awayTeam.headCoach
      ? `Coach ${awayTeam.headCoach.lastName}`
      : undefined;

  return (
    <div className="flex-1 w-full h-full tactical-grid-bg flex flex-col overflow-hidden">
      <MatchScoreboardHeader
        home={match.home}
        away={match.away}
        finished={match.finished}
        quarterLabel={quarterLabel}
        clockFormatted={clockFormatted}
        homeCoachLabel={homeCoachLabel}
        awayCoachLabel={awayCoachLabel}
      />

      {/* Control Strip */}
      <div className="bg-[#090f1f]/95 border-b border-white/10 px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <QuickMatchFlowControls
          onBackToSetup={onBackToSetup}
          match={match}
          setPlaying={setPlaying}
          playing={playing}
          setSpeed={setSpeed}
          speed={speed}
          handleSimQuarter={handleSimQuarter}
          handleSimToEnd={handleSimToEnd}
          onRematch={onRematch}
          onExitToMenu={onExitToMenu}
        />

        <QuickMatchBenchControls
          isSpectator={isSpectator}
          match={match}
          setAutoSubs={setAutoSubs}
          autoSubs={autoSubs}
          managedState={managedState}
          setSubOutId={setSubOutId}
          setShowSubModal={setShowSubModal}
          handleOpenTimeout={handleOpenTimeout}
          soundEnabled={soundEnabled}
        />
      </div>

      {/* Clutch Bar when user coaches a side in Q4 / OT */}
      {!isSpectator && !match.finished && match.quarter >= 4 && (
        <MatchClutchControlBar
          quarter={match.quarter}
          clockRemaining={match.clockRemaining}
          scoreDiff={managedState.score - oppState.score}
          settings={
            managedState.clutchSettings ?? {
              intentionalFoul: false,
              defendThree: false,
              useClock: false,
            }
          }
          onToggle={handleToggleClutch}
        />
      )}

      {/* Main Match Area */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-y-auto lg:overflow-hidden">
        <div className="lg:col-span-5 flex flex-col gap-3 min-h-0 lg:overflow-y-auto pr-0.5">
          <BasketballCourtCanvas match={match} speed={speed} playing={playing} />
          <MatchTeamShootingCard home={match.home} away={match.away} />
        </div>

        <div className="lg:col-span-7 flex flex-col gap-3 min-h-0 overflow-hidden">
          <MatchBoxScoreTable
            home={match.home}
            away={match.away}
            boxTab={boxTab}
            onChangeTab={setBoxTab}
          />
          <MatchPlayByPlayFeed
            events={match.playByPlay}
            homeTeamId={match.home.teamId}
            homeShort={match.home.shortName}
            awayShort={match.away.shortName}
          />
        </div>
      </div>

      {showSubModal && (
        <MatchSubstitutionsModal
          teamName={managedState.name}
          players={managedState.players}
          nationalityByPlayerId={nationalityByPlayerId}
          subOutId={subOutId}
          onSelectSubOut={setSubOutId}
          onSubstitute={handleSubstitute}
          onClose={() => setShowSubModal(false)}
        />
      )}

      {showTimeoutModal && (
        <TimeoutModal
          userTeam={managedState}
          opponentTeam={oppState}
          quarter={match.quarter}
          clockRemaining={match.clockRemaining}
          assistantName={assistantLabel}
          assistantRating={assistantStaff?.rating ?? 75}
          quarterLabel={quarterLabel}
          clockFormatted={clockFormatted}
          onSubstitute={handleSubstitute}
          onApply={handleApplyTimeout}
          onClose={() => setShowTimeoutModal(false)}
        />
      )}
    </div>
  );
};
