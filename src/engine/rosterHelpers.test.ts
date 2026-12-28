import { describe, expect, it } from 'vitest';
import { estimatePositionMinutes, isContractExpiring } from './ratings';

describe('Contratti in scadenza', () => {
  it("segnala solo chi è all'ultimo anno", () => {
    expect(isContractExpiring({ contractYears: 1 })).toBe(true);
    expect(isContractExpiring({ contractYears: 2 })).toBe(false);
  });

  it('esclude i giocatori in prestito, che rientrano al loro club', () => {
    expect(isContractExpiring({ contractYears: 1, loanedFromTeamId: 'x' })).toBe(false);
  });
});

describe('Copertura dei ruoli', () => {
  it('conta i titolari nello slot assegnato e divide la panchina tra due ruoli', () => {
    const minutes = estimatePositionMinutes(
      [
        { pos: 'SF', player: { targetMinutes: 28 } },
        { pos: 'C', player: null },
      ],
      [
        { targetMinutes: 10, primaryPosition: 'SG', secondaryPosition: 'SF' },
        { targetMinutes: 12, primaryPosition: 'C', secondaryPosition: null },
      ]
    );
    expect(minutes).toEqual({ PG: 0, SG: 7, SF: 31, PF: 0, C: 12 });
    expect(Object.values(minutes).reduce((a, b) => a + b, 0)).toBe(50);
  });
});
