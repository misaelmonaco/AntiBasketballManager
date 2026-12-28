import { describe, expect, it } from 'vitest';
import { FinancialLedgerEntry } from '../types';
import { projectSeasonCash } from './financialLedgerEngine';

const entry = (date: string, amount: number, cashAfter: number): FinancialLedgerEntry => ({
  id: date,
  date,
  seasonYear: 2026,
  category: 'matchday',
  label: 'Test',
  amount,
  cashAfter,
});

const project = (overrides: Partial<Parameters<typeof projectSeasonCash>[0]> = {}) =>
  projectSeasonCash({
    ledger: [],
    currentCash: 1_000_000,
    currentDate: '2026-11-10',
    seasonYear: 2026,
    remainingHomeGameDates: ['2026-11-22', '2026-12-06', '2026-12-20', '2027-04-18'],
    cashPerHomeGame: 50_000,
    ...overrides,
  });

describe('Proiezione di cassa', () => {
  it('somma le gare casalinghe rimaste mese per mese fino a giugno', () => {
    const p = project();
    expect(p.points.map((x) => x.label)).toEqual([
      'Oggi', 'Nov 26', 'Dic 26', 'Gen 27', 'Feb 27', 'Mar 27', 'Apr 27', 'Mag 27', 'Giu 27',
    ]);
    expect(p.points.find((x) => x.key === '2026-12')).toMatchObject({ cash: 1_150_000, homeGames: 2 });
    expect(p.matchdayIncome).toBe(200_000);
    expect(p.finalCash).toBe(1_200_000);
  });

  it('mostra lo storico della sola stagione in corso', () => {
    const p = project({
      ledger: [
        entry('2026-06-30', 10_000, 700_000),
        entry('2026-10-04', 50_000, 900_000),
        entry('2026-11-08', 100_000, 1_000_000),
      ],
    });
    expect(p.points.slice(0, 2).map((x) => [x.key, x.cash])).toEqual([
      ['2026-10', 900_000],
      ['today', 1_000_000],
    ]);
  });

  it('sposta le gare arretrate al mese corrente e si ferma a giugno', () => {
    const p = project({ currentDate: '2027-06-12', remainingHomeGameDates: ['2027-05-02'] });
    expect(p.points.map((x) => x.key)).toEqual(['today', '2027-06']);
    expect(p.finalCash).toBe(1_050_000);
  });

  it('a stagione finita resta il solo saldo di oggi', () => {
    const p = project({ currentDate: '2027-07-05', remainingHomeGameDates: [] });
    expect(p.points).toHaveLength(1);
    expect(p.finalCash).toBe(1_000_000);
  });
});
