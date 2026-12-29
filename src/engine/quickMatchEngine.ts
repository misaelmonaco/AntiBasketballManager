import { generateSingleTeamById } from '../data/generator';
import { getEffectiveTeamTemplates } from '../services/editorDbService';
import { Player, RosterSlot, Team } from '../types';
import { clamp } from '../utils/math';
import {
  AssistantRotationDepth,
  computeAssistantRotation,
} from './assistantRotationEngine';
import { assignJerseyNumbers } from './jerseyNumbers';
import { autoBalanceRotationMinutes } from './ratings';

export interface QuickMatchTeamSummary {
  startersCount: number;
  benchCount: number;
  activeCount: number;
  totalMinutes: number;
  avgActiveOvr: number;
}

/**
 * Costruisce una singola squadra pronta per la modalità Partita Rapida (Esibizione):
 * tutti i giocatori sono sani (`injuryWeeks: 0`) e al 100% di condizione.
 */
export function buildQuickMatchTeam(teamId: string): Team {
  const templates = getEffectiveTeamTemplates();
  const fallbackId = templates[0]?.id ?? teamId;
  const raw = generateSingleTeamById(teamId) ?? generateSingleTeamById(fallbackId);
  if (!raw) {
    throw new Error(`Impossibile generare la squadra ${teamId} per la Partita Rapida.`);
  }

  const healthyRoster = raw.roster.map((p) => ({
    ...p,
    injuryWeeks: 0,
    condition: 100,
  }));

  return assignJerseyNumbers({
    ...raw,
    roster: autoBalanceRotationMinutes(healthyRoster),
  });
}

/**
 * Cambia lo slot di un giocatore (`starter` / `bench` / `reserve`) garantendo
 * al massimo 5 titolari e al massimo 12 giocatori attivi a referto.
 */
export function updateQuickMatchPlayerSlot(
  team: Team,
  playerId: string,
  nextSlot: RosterSlot
): Team {
  const target = team.roster.find((p) => p.id === playerId);
  if (!target || target.rosterSlot === nextSlot) return team;

  let nextRoster: Player[] = team.roster.map((p) =>
    p.id === playerId
      ? {
          ...p,
          rosterSlot: nextSlot,
          targetMinutes:
            nextSlot === 'reserve'
              ? 0
              : p.targetMinutes && p.targetMinutes > 0
              ? p.targetMinutes
              : nextSlot === 'starter'
              ? 24
              : 12,
        }
      : { ...p }
  );

  // Limite 5 titolari: retrocede in panchina il titolare con overall più basso (escluso il giocatore appena promosso)
  if (nextSlot === 'starter') {
    const otherStarters = nextRoster
      .filter((p) => p.id !== playerId && p.rosterSlot === 'starter')
      .sort((a, b) => a.overall - b.overall);
    let excess = otherStarters.length + 1 - 5;
    let idx = 0;
    while (excess > 0 && idx < otherStarters.length) {
      const demoteId = otherStarters[idx].id;
      nextRoster = nextRoster.map((p) =>
        p.id === demoteId ? { ...p, rosterSlot: 'bench' } : p
      );
      excess -= 1;
      idx += 1;
    }
  }

  // Limite 12 giocatori attivi a referto: manda fuori referto il panchinaro con overall più basso
  if (nextSlot === 'starter' || nextSlot === 'bench') {
    const activeCount = nextRoster.filter((p) => p.rosterSlot !== 'reserve').length;
    if (activeCount > 12) {
      const benchCandidates = nextRoster
        .filter((p) => p.id !== playerId && p.rosterSlot === 'bench')
        .sort((a, b) => a.overall - b.overall);
      let excess = activeCount - 12;
      let idx = 0;
      while (excess > 0 && idx < benchCandidates.length) {
        const dropId = benchCandidates[idx].id;
        nextRoster = nextRoster.map((p) =>
          p.id === dropId ? { ...p, rosterSlot: 'reserve', targetMinutes: 0 } : p
        );
        excess -= 1;
        idx += 1;
      }
    }
  }

  return {
    ...team,
    roster: nextRoster,
  };
}

export function setQuickMatchPlayerMinutes(
  team: Team,
  playerId: string,
  minutes: number
): Team {
  const safeMin = clamp(Math.round(minutes), 0, 40);
  return {
    ...team,
    roster: team.roster.map((p) =>
      p.id === playerId ? { ...p, targetMinutes: safeMin } : p
    ),
  };
}

export function rebalanceQuickMatchMinutes(team: Team): Team {
  return {
    ...team,
    roster: autoBalanceRotationMinutes(team.roster),
  };
}

export function applyViceRotationToQuickMatchTeam(
  team: Team,
  rotationSize: AssistantRotationDepth
): Team {
  const res = computeAssistantRotation({
    team,
    rotationSize,
    assistantRating: team.staff?.assistant_coach?.rating ?? 78,
  });
  return {
    ...team,
    roster: res.roster,
  };
}

export function getQuickMatchSummary(team: Team): QuickMatchTeamSummary {
  const starters = team.roster.filter((p) => p.rosterSlot === 'starter');
  const bench = team.roster.filter((p) => p.rosterSlot === 'bench');
  const active = [...starters, ...bench];
  const totalMinutes = active.reduce((sum, p) => sum + (p.targetMinutes ?? 0), 0);
  const avgActiveOvr =
    active.length > 0
      ? Math.round(active.reduce((sum, p) => sum + p.overall, 0) / active.length)
      : 0;
  return {
    startersCount: starters.length,
    benchCount: bench.length,
    activeCount: active.length,
    totalMinutes,
    avgActiveOvr,
  };
}
