import { GameStore, StepDayResult } from '../storeTypes';

/** Cosa scrivere nello store e cosa rispondere a chi ha chiesto di avanzare. */
export interface DayOutcome {
  patch: Partial<GameStore>;
  result: StepDayResult;
}
