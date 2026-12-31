import { getTimeoutStaminaBonus } from './coachSkills';
import {
  DefenseType,
  DefensiveIntensity,
  MatchState,
  MatchTeamState,
  OffensiveAggression,
  OffensiveFocus,
  OpponentDefensiveFocus,
  OpponentPlayerRule,
  PaceType,
  PickAndRollCoverage,
  Player,
  ReboundPolicy,
} from '../types';
import { clamp } from '../utils/math';

let pbpId = 1;
export function nextPbpId(): string {
  pbpId += 1;
  return `pbp_${pbpId}_${Math.random().toString(36).slice(2, 6)}`;
}

export function performAutoSubstitutions(
  teamState: MatchTeamState,
  rosterMap: Map<string, Player>,
  quarter: number,
  clockRemaining: number
): string[] {
  const events: string[] = [];
  const onCourt = teamState.players.filter((p) => p.onCourt);
  const bench = teamState.players.filter((p) => !p.onCourt && !p.fouledOut);

  if (bench.length === 0) return events;

  const elapsedMinutes = Math.min(
    40,
    Math.max(0, (Math.min(quarter, 4) - 1) * 10 + (600 - clockRemaining) / 60)
  );
  const progressRatio = elapsedMinutes / 40;
  const isCrunchTime = quarter >= 4 && clockRemaining <= 300;

  // 1. Sostituisci chi ha commesso 5 falli, è in crisi di falli, stanco o oltre il proprio minutaggio target
  for (const p of onCourt) {
    const foulTrouble =
      p.fouledOut ||
      (quarter === 1 && p.fouls >= 2) ||
      (quarter === 2 && p.fouls >= 3) ||
      (quarter === 3 && p.fouls >= 4);
    const lowStamina = p.stamina < 46;
    const targetMins = p.targetMinutes ?? (p.isStarter ? 28 : 10);
    const playedMins = p.secondsPlayed / 60;
    const expectedNow = targetMins * progressRatio;
    const overMinutes =
      !isCrunchTime &&
      elapsedMinutes >= 3.5 &&
      targetMins < 38 &&
      playedMins > expectedNow + 2.2;

    if (foulTrouble || lowStamina || overMinutes) {
      const candidates = bench
        .filter(
          (b) =>
            !b.onCourt &&
            !b.fouledOut &&
            b.stamina > (lowStamina ? p.stamina + 8 : 35)
        )
        .sort((a, b) => {
          const targetA = a.targetMinutes ?? (a.isStarter ? 28 : 10);
          const targetB = b.targetMinutes ?? (b.isStarter ? 28 : 10);
          const deficitA = targetA * progressRatio - a.secondsPlayed / 60;
          const deficitB = targetB * progressRatio - b.secondsPlayed / 60;
          const samePosA = a.position === p.position ? 3.5 : 0;
          const samePosB = b.position === p.position ? 3.5 : 0;
          const orderBonusA = a.isStarter
            ? 1.5
            : Math.max(0, 2 - (a.benchOrder ?? 6) * 0.3);
          const orderBonusB = b.isStarter
            ? 1.5
            : Math.max(0, 2 - (b.benchOrder ?? 6) * 0.3);
          const ovrA = ((rosterMap.get(a.playerId)?.overall ?? 65) - 65) * 0.05;
          const ovrB = ((rosterMap.get(b.playerId)?.overall ?? 65) - 65) * 0.05;
          return (
            deficitB +
            samePosB +
            orderBonusB +
            ovrB -
            (deficitA + samePosA + orderBonusA + ovrA)
          );
        });

      if (candidates.length > 0) {
        const subIn = candidates[0];
        const subInTarget = subIn.targetMinutes ?? (subIn.isStarter ? 28 : 10);
        if (foulTrouble || lowStamina || subInTarget > 0) {
          p.onCourt = false;
          subIn.onCourt = true;
          events.push(
            `Cambio ${teamState.shortName}: esce ${p.name}, entra ${subIn.name}.`
          );
        }
      }
    }
  }

  // 2. Nei momenti decisivi (Q4 <= 5 min), rimetti i titolari riposati con target >= 18m
  if (isCrunchTime) {
    const nonStartersOnCourt = teamState.players.filter(
      (p) => p.onCourt && !p.isStarter
    );
    const restedStarters = teamState.players
      .filter(
        (p) =>
          !p.onCourt &&
          !p.fouledOut &&
          p.isStarter &&
          p.stamina >= 32 &&
          (p.targetMinutes ?? 28) >= 18
      )
      .sort((a, b) => (b.targetMinutes ?? 28) - (a.targetMinutes ?? 28));
    for (
      let i = 0;
      i < Math.min(nonStartersOnCourt.length, restedStarters.length);
      i++
    ) {
      const outP = nonStartersOnCourt[i];
      const inP = restedStarters[i];
      outP.onCourt = false;
      inP.onCourt = true;
      events.push(
        `Cambio ${teamState.shortName}: rientra il titolare ${inP.name} per ${outP.name}.`
      );
    }
  }

  // Garantisci sempre 5 giocatori in campo se possibile
  const currentOnCourt = teamState.players.filter(
    (p) => p.onCourt && !p.fouledOut
  );
  if (currentOnCourt.length < 5) {
    const needed = 5 - currentOnCourt.length;
    const fill = teamState.players
      .filter((p) => !p.onCourt && !p.fouledOut)
      .sort((a, b) => b.stamina - a.stamina)
      .slice(0, needed);
    for (const f of fill) {
      f.onCourt = true;
    }
  }

  return events;
}

/**
 * Con i cambi manuali rimpiazza solo chi è uscito per 5 falli: la squadra non può restare in
 * inferiorità numerica finché ha giocatori disponibili in panchina.
 */
export function replaceFouledOutPlayers(teamState: MatchTeamState): string[] {
  const events: string[] = [];
  const onCourt = teamState.players.filter((p) => p.onCourt && !p.fouledOut);
  const coveredRoles = new Set(onCourt.map((p) => p.position));
  const bench = teamState.players
    .filter((p) => !p.onCourt && !p.fouledOut)
    .sort(
      (a, b) =>
        Number(coveredRoles.has(a.position)) - Number(coveredRoles.has(b.position)) ||
        (a.benchOrder ?? 99) - (b.benchOrder ?? 99)
    );
  for (const p of bench.slice(0, Math.max(0, 5 - onCourt.length))) {
    p.onCourt = true;
    events.push(`Cambio obbligato ${teamState.shortName}: entra ${p.name}.`);
  }
  return events;
}

export function callTimeout(state: MatchState, side: 'home' | 'away'): MatchState {
  if (state.finished) return state;
  const team = side === 'home' ? state.home : state.away;
  const opp = side === 'home' ? state.away : state.home;

  if (team.timeoutsRemaining <= 0) return state;

  team.timeoutsRemaining -= 1;
  opp.momentum = Math.max(0, opp.momentum - 5);
  team.momentum = Math.min(4, team.momentum + 2);
  if (team.coachSkills?.timeoutShotPct) team.afterTimeout = true;

  const recovery = 11 + getTimeoutStaminaBonus(team.coachSkills);
  for (const p of team.players) {
    if (!p.fouledOut) {
      p.stamina = clamp(p.stamina + recovery, 0, 100);
    }
  }
  for (const p of opp.players) {
    if (!p.fouledOut) {
      p.stamina = clamp(p.stamina + 4, 0, 100);
    }
  }

  state.playByPlay.unshift({
    id: nextPbpId(),
    quarter: state.quarter,
    clockRemaining: state.clockRemaining,
    teamId: team.teamId,
    type: 'timeout',
    text: `TIMEOUT chiamato da ${team.name}! La squadra recupera energie e spezza il ritmo avversario.`,
    homeScore: state.home.score,
    awayScore: state.away.score,
  });

  state.visual = {
    possessionTeamId: team.teamId,
    attackSide: state.possession,
    actionType: 'timeout',
    ballX: 50,
    ballY: 88,
  };

  return { ...state };
}

export interface TimeoutTacticalPlan {
  pace: PaceType;
  offensiveFocus: OffensiveFocus;
  defense: DefenseType;
  offensiveAggression: OffensiveAggression;
  reboundPolicy?: ReboundPolicy;
  pnrCoverage?: PickAndRollCoverage;
  defensiveIntensity?: DefensiveIntensity;
  opponentFocus?: OpponentDefensiveFocus;
  goToPlayerId: string | null;
  secondaryOptionPlayerId?: string | null;
  defensiveFocusPlayerId: string | null;
  defensiveMatchups: Record<string, string>;
  opponentPlayerRules?: Record<string, OpponentPlayerRule>;
  nextAtoPlayId?: string | null;
}

export function applyTimeoutTactics(
  state: MatchState,
  side: 'home' | 'away',
  plan: TimeoutTacticalPlan
): MatchState {
  const team = side === 'home' ? state.home : state.away;
  const opp = side === 'home' ? state.away : state.home;

  team.tactics = {
    ...team.tactics,
    pace: plan.pace,
    offensiveFocus: plan.offensiveFocus,
    defense: plan.defense,
    offensiveAggression: plan.offensiveAggression,
    ...(plan.reboundPolicy ? { reboundPolicy: plan.reboundPolicy } : {}),
    ...(plan.pnrCoverage ? { pnrCoverage: plan.pnrCoverage } : {}),
    ...(plan.defensiveIntensity
      ? { defensiveIntensity: plan.defensiveIntensity }
      : {}),
    ...(plan.opponentFocus ? { opponentFocus: plan.opponentFocus } : {}),
  };
  team.goToPlayerId = plan.goToPlayerId;
  if (plan.secondaryOptionPlayerId !== undefined) {
    team.secondaryOptionPlayerId = plan.secondaryOptionPlayerId;
  }
  team.defensiveFocusPlayerId = plan.defensiveFocusPlayerId;
  team.defensiveMatchups = { ...plan.defensiveMatchups };
  if (plan.opponentPlayerRules) {
    team.opponentPlayerRules = { ...plan.opponentPlayerRules };
  }
  if (plan.nextAtoPlayId !== undefined) {
    team.nextAtoPlayId = plan.nextAtoPlayId;
  }

  const parts: string[] = [
    `${plan.pace}`,
    `${plan.offensiveFocus}`,
    `Difesa ${plan.defense}`,
  ];
  if (plan.offensiveAggression !== 'Normale') {
    parts.push(plan.offensiveAggression);
  }
  if (plan.pnrCoverage && plan.pnrCoverage !== 'Hedge & Recover') {
    parts.push(`P&R ${plan.pnrCoverage}`);
  }
  if (plan.defensiveIntensity && plan.defensiveIntensity !== 'Standard') {
    parts.push(`Intensità ${plan.defensiveIntensity}`);
  }
  if (plan.nextAtoPlayId) {
    const atoPlay = team.tactics.customPlays?.find(
      (cp) => cp.id === plan.nextAtoPlayId
    );
    if (atoPlay) parts.push(`Schema ATO: "${atoPlay.name}"`);
  }
  if (plan.goToPlayerId) {
    const goTo = team.players.find((p) => p.playerId === plan.goToPlayerId);
    if (goTo) parts.push(`+Tiri: ${goTo.name}`);
  }
  if (plan.defensiveFocusPlayerId) {
    const target = opp.players.find(
      (p) => p.playerId === plan.defensiveFocusPlayerId
    );
    if (target) parts.push(`Marcatura stretta su ${target.name}`);
  }

  state.playByPlay.unshift({
    id: nextPbpId(),
    quarter: state.quarter,
    clockRemaining: state.clockRemaining,
    teamId: team.teamId,
    type: 'timeout',
    text: `Indicazioni tattiche ${team.shortName}: ${parts.join(' • ')}.`,
    homeScore: state.home.score,
    awayScore: state.away.score,
  });

  return { ...state };
}

export function substitutePlayer(
  state: MatchState,
  side: 'home' | 'away',
  outPlayerId: string,
  inPlayerId: string
): MatchState {
  const team = side === 'home' ? state.home : state.away;
  const outP = team.players.find((p) => p.playerId === outPlayerId);
  const inP = team.players.find((p) => p.playerId === inPlayerId);

  if (!outP || !inP || inP.fouledOut || outP.playerId === inP.playerId) {
    return state;
  }

  outP.onCourt = false;
  inP.onCourt = true;

  state.playByPlay.unshift({
    id: nextPbpId(),
    quarter: state.quarter,
    clockRemaining: state.clockRemaining,
    teamId: team.teamId,
    type: 'sub',
    text: `Sostituzione ${team.shortName}: esce ${outP.name}, entra ${inP.name}.`,
    homeScore: state.home.score,
    awayScore: state.away.score,
  });

  return { ...state };
}
