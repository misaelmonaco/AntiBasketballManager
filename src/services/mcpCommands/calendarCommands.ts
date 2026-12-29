import { useGameStore } from '../../store/gameStore';
import { McpCommandResult, McpContext, readLimit } from './mcpContext';

/** Avanza da 1 a 7 giorni, fermandosi al primo avviso. */
export function advanceDays({ args }: McpContext): McpCommandResult {
  const days = readLimit(args.days, 1, 7);
  const logs: unknown[] = [];
  let stoppedByAlert: unknown = null;

  for (let i = 0; i < days; i++) {
    const res = useGameStore.getState().advanceOneDay(false);
    logs.push({
      dayIndex: i + 1,
      advanced: res.advanced,
      newDate: res.newDate,
      userMatchPlayed: res.userMatchPlayed ?? null,
      phaseChangedTo: res.phaseChangedTo ?? null,
    });
    if (!res.advanced && res.alert) {
      stoppedByAlert = res.alert;
      break;
    }
  }

  return {
    ok: true,
    data: {
      steps: logs,
      stoppedByAlert,
      currentDate: useGameStore.getState().career?.currentDate ?? null,
      phase: useGameStore.getState().career?.phase ?? null,
    },
  };
}
