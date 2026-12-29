import { useGameStore } from '../../store/gameStore';
import {
  CompetitionScoutFocus,
  CompetitionScoutTarget,
  IndividualTrainingDuration,
  IndividualTrainingFocus,
  Position,
  StaffRole,
  Team,
  TrainingFocus,
  TrainingIntensity,
} from '../../types';
import { fail, McpCommandResult, McpContext } from './mcpContext';
import { findPlayerAnywhere } from './playerSummaries';

/** Allenamento settimanale e programmi individuali. */
export function manageTraining({ state, userTeam, args }: McpContext): McpCommandResult {
  const action = String(args.action || 'get');
  if (action === 'set_weekly_plan') {
    const patch: Partial<Team['training']> = {};
    if (args.focus) patch.focus = args.focus as TrainingFocus;
    if (args.intensity) patch.intensity = args.intensity as TrainingIntensity;
    if (Object.keys(patch).length === 0) {
      return fail('Specifica focus e/o intensity per aggiornare il piano.');
    }
    state.updateTrainingPlan(patch);
  } else if (action === 'start_individual_program') {
    const playerId = String(args.playerId || '');
    const focus = args.individualFocus as Exclude<IndividualTrainingFocus, 'Nessuno'>;
    const intensity = (args.intensity as TrainingIntensity) ?? 'Moderata';
    const duration = (args.duration as IndividualTrainingDuration) ?? '2_weeks';
    const targetPosition = args.targetPosition as Position | undefined;
    if (!playerId || !focus) {
      return fail('Specifica playerId e individualFocus.');
    }
    const res = state.startPlayerTrainingProgram({
      playerId,
      focus,
      intensity,
      duration,
      targetPosition,
    });
    if (!res.ok) return fail(res.message);
  } else if (action === 'cancel_individual_program') {
    const playerId = String(args.playerId || '');
    if (!playerId) return fail('Specifica playerId.');
    state.cancelPlayerTrainingProgram(playerId);
  } else if (action !== 'get') {
    return fail(`Azione manage_training non valida: ${action}`);
  }

  const freshTeam = useGameStore.getState().getUserTeam() ?? userTeam;
  const activePrograms = [...freshTeam.roster, ...(freshTeam.youthRoster ?? [])]
    .filter((p) => Boolean(p.trainingProgram))
    .map((p) => ({
      playerId: p.id,
      name: `${p.firstName} ${p.lastName}`,
      focus: p.trainingProgram!.focus,
      intensity: p.trainingProgram!.intensity,
      daysRemaining: Math.max(
        0,
        p.trainingProgram!.totalDays - p.trainingProgram!.daysCompleted
      ),
      targetPosition: p.trainingProgram!.targetPosition ?? null,
    }));

  return {
    ok: true,
    data: {
      weeklyPlan: freshTeam.training,
      activePrograms,
      toast: useGameStore.getState().toast,
    },
  };
}

/** Assunzioni e licenziamenti nello staff. */
export function manageStaff({ state, career, userTeam, args }: McpContext): McpCommandResult {
  const action = String(args.action || 'get');
  const roleFilter = args.role as StaffRole | undefined;
  if (action === 'hire') {
    const staffId = String(args.staffId || '');
    if (!staffId) return fail('Specifica staffId da assumere.');
    if (!career.staffMarket.some((s) => s.id === staffId)) {
      return fail(`Membro staff ${staffId} non trovato nel mercato.`);
    }
    state.hireStaffMember(staffId);
  } else if (action === 'fire') {
    if (!roleFilter) return fail('Specifica role da licenziare.');
    if (!userTeam.staff[roleFilter]) {
      return fail(`Nessuno staff presente nel ruolo ${roleFilter}.`);
    }
    state.fireStaffMember(roleFilter);
  } else if (action !== 'get') {
    return fail(`Azione manage_staff non valida: ${action}`);
  }

  const freshState = useGameStore.getState();
  const freshTeam = freshState.getUserTeam() ?? userTeam;
  const market = (freshState.career?.staffMarket ?? [])
    .filter((s) => (roleFilter ? s.role === roleFilter : true))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 20);

  return {
    ok: true,
    data: {
      currentStaff: freshTeam.staff,
      market,
      toast: freshState.toast,
    },
  };
}

/** Osservatori e lista dei preferiti. */
export function manageScouting({ state, career, args }: McpContext): McpCommandResult {
  const action = String(args.action || 'get');
  if (action === 'scout_player') {
    const playerId = String(args.playerId || '');
    if (!playerId) return fail('Specifica playerId.');
    const found = findPlayerAnywhere(career, playerId);
    if (!found) return fail(`Giocatore ${playerId} non trovato.`);
    const playerName = `${found.player.firstName} ${found.player.lastName}`;
    const originLabel = found.team?.name ?? 'Free Agent';
    state.startScoutingPlayer(playerId, playerName, originLabel);
  } else if (action === 'assign_competition') {
    const target = args.target as CompetitionScoutTarget;
    const focus = (args.focus as CompetitionScoutFocus) ?? 'all';
    if (!target) return fail('Specifica target competizione.');
    state.assignCompetitionScout(target, focus);
  } else if (action === 'remove_competition') {
    const assignmentId = String(args.assignmentId || '');
    if (!assignmentId) return fail('Specifica assignmentId.');
    state.removeCompetitionScout(assignmentId);
  } else if (action === 'toggle_shortlist') {
    const playerId = String(args.playerId || '');
    if (!playerId) return fail('Specifica playerId.');
    state.toggleShortlistPlayer(playerId);
  } else if (action !== 'get') {
    return fail(`Azione manage_scouting non valida: ${action}`);
  }

  const freshCareer = useGameStore.getState().career ?? career;
  const shortlist = (freshCareer.shortlistPlayerIds ?? [])
    .map((id) => {
      const f = findPlayerAnywhere(freshCareer, id);
      if (!f) return null;
      return {
        id: f.player.id,
        name: `${f.player.firstName} ${f.player.lastName}`,
        position: f.player.primaryPosition,
        overall: f.player.overall,
        teamName: f.team?.name ?? 'Free Agent',
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return {
    ok: true,
    data: {
      activeScouting: freshCareer.activeScouting,
      competitionScouting: freshCareer.competitionScouting ?? [],
      scoutedCount: freshCareer.scoutedPlayerIds.length,
      shortlist,
      toast: useGameStore.getState().toast,
    },
  };
}
