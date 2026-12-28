import {
  FinancialLedgerCategory,
  FinancialLedgerEntry,
  Team,
} from '../types';

const MAX_LEDGER_ENTRIES = 120;

export const LEDGER_CATEGORY_LABELS: Record<FinancialLedgerCategory, string> = {
  matchday: 'Botteghino & Arena',
  sponsor: 'Sponsor & Partner',
  prize: 'Premi & Diritti TV',
  buyout_in: 'Cessioni & Buyout Inc.',
  buyout_out: 'Buyout Acquisti',
  facility: 'Strutture Club',
  signing_bonus: 'Bonus Firma & Tagli',
  board_budget: 'Apporto Proprietà',
  payroll: 'Bilancio / Cap',
  other: 'Altre Operazioni',
};

export function appendTeamLedgerEntry(
  team: Team,
  entry: Omit<FinancialLedgerEntry, 'id' | 'cashAfter'>,
  cashAfter: number
): FinancialLedgerEntry[] {
  const existing = Array.isArray(team.financialLedger) ? team.financialLedger : [];
  const next: FinancialLedgerEntry = {
    ...entry,
    id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    amount: Math.round(entry.amount),
    cashAfter: Math.round(cashAfter),
  };
  const updated = [...existing, next];
  return updated.length > MAX_LEDGER_ENTRIES
    ? updated.slice(updated.length - MAX_LEDGER_ENTRIES)
    : updated;
}

export interface MonthlyCashflowBucket {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  net: number;
  closingCash: number;
}

export interface CashflowSummary {
  buckets: MonthlyCashflowBucket[];
  categoryTotals: {
    category: FinancialLedgerCategory;
    label: string;
    total: number;
  }[];
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
}

const MONTH_SHORT_IT: Record<string, string> = {
  '01': 'Gen',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'Mag',
  '06': 'Giu',
  '07': 'Lug',
  '08': 'Ago',
  '09': 'Set',
  '10': 'Ott',
  '11': 'Nov',
  '12': 'Dic',
};

function formatMonthLabel(monthKey: string): string {
  const [yr, mo] = monthKey.split('-');
  if (!yr || !mo) return monthKey;
  return `${MONTH_SHORT_IT[mo] ?? mo} ${yr.slice(-2)}`;
}

export function buildMonthlyCashflowSummary(
  ledger: FinancialLedgerEntry[] | undefined,
  fallbackCurrentCash: number,
  seasonYear = 2026
): CashflowSummary {
  const entries = Array.isArray(ledger) ? ledger : [];

  if (entries.length === 0) {
    const startMonth = `${seasonYear}-09`;
    return {
      buckets: [
        {
          monthKey: startMonth,
          label: formatMonthLabel(startMonth),
          income: Math.max(0, fallbackCurrentCash),
          expense: 0,
          net: fallbackCurrentCash,
          closingCash: Math.round(fallbackCurrentCash),
        },
      ],
      categoryTotals: [
        {
          category: 'board_budget',
          label: LEDGER_CATEGORY_LABELS.board_budget,
          total: Math.round(fallbackCurrentCash),
        },
      ],
      totalIncome: Math.max(0, Math.round(fallbackCurrentCash)),
      totalExpense: 0,
      netCashflow: Math.round(fallbackCurrentCash),
    };
  }

  const bucketMap = new Map<string, MonthlyCashflowBucket>();
  const catMap = new Map<FinancialLedgerCategory, number>();
  let totalIncome = 0;
  let totalExpense = 0;

  for (const item of entries) {
    const monthKey = (item.date || `${item.seasonYear}-09-01`).slice(0, 7);
    const existing = bucketMap.get(monthKey) ?? {
      monthKey,
      label: formatMonthLabel(monthKey),
      income: 0,
      expense: 0,
      net: 0,
      closingCash: item.cashAfter,
    };

    if (item.amount >= 0) {
      existing.income += item.amount;
      totalIncome += item.amount;
    } else {
      existing.expense += Math.abs(item.amount);
      totalExpense += Math.abs(item.amount);
    }
    existing.net += item.amount;
    existing.closingCash = item.cashAfter;
    bucketMap.set(monthKey, existing);

    catMap.set(item.category, (catMap.get(item.category) ?? 0) + item.amount);
  }

  const buckets = Array.from(bucketMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );
  const categoryTotals = Array.from(catMap.entries())
    .map(([category, total]) => ({
      category,
      label: LEDGER_CATEGORY_LABELS[category],
      total,
    }))
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));

  return {
    buckets,
    categoryTotals,
    totalIncome,
    totalExpense,
    netCashflow: totalIncome - totalExpense,
  };
}

export interface CashTimelinePoint {
  key: string;
  label: string;
  cash: number;
  /** Gare casalinghe attese nel periodo (solo mesi futuri) */
  homeGames: number;
  isProjected: boolean;
}

export interface CashProjection {
  /** Chiusure dei mesi passati, saldo di oggi e stima a fine mese fino a giugno */
  points: CashTimelinePoint[];
  homeGames: number;
  matchdayIncome: number;
  finalCash: number;
}

function nextMonthKey(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`;
}

/**
 * Stima la cassa fino a giugno contando solo gli incassi delle gare casalinghe di campionato
 * ancora in calendario. Premi finali, bonus e playoff restano fuori perché dipendono dai risultati.
 */
export function projectSeasonCash(params: {
  ledger: FinancialLedgerEntry[] | undefined;
  currentCash: number;
  currentDate: string;
  seasonYear: number;
  remainingHomeGameDates: string[];
  cashPerHomeGame: number;
}): CashProjection {
  const { ledger, currentCash, currentDate, seasonYear, remainingHomeGameDates, cashPerHomeGame } =
    params;
  const currentMonth = currentDate.slice(0, 7);
  const lastMonth = `${seasonYear + 1}-06`;

  const pastEntries = (ledger ?? []).filter((e) => {
    const month = e.date.slice(0, 7);
    return month >= `${seasonYear}-07` && month < currentMonth;
  });
  const points: CashTimelinePoint[] =
    pastEntries.length === 0
      ? []
      : buildMonthlyCashflowSummary(pastEntries, currentCash, seasonYear).buckets.map((b) => ({
          key: b.monthKey,
          label: b.label,
          cash: b.closingCash,
          homeGames: 0,
          isProjected: false,
        }));
  points.push({
    key: 'today',
    label: 'Oggi',
    cash: Math.round(currentCash),
    homeGames: 0,
    isProjected: false,
  });

  const gamesByMonth = new Map<string, number>();
  for (const date of remainingHomeGameDates) {
    // Una gara arretrata si gioca comunque da oggi in poi
    const month = date.slice(0, 7) < currentMonth ? currentMonth : date.slice(0, 7);
    if (month <= lastMonth) gamesByMonth.set(month, (gamesByMonth.get(month) ?? 0) + 1);
  }

  let cash = Math.round(currentCash);
  let homeGames = 0;
  for (let month = currentMonth; month <= lastMonth; month = nextMonthKey(month)) {
    const games = gamesByMonth.get(month) ?? 0;
    homeGames += games;
    cash += games * cashPerHomeGame;
    points.push({
      key: month,
      label: formatMonthLabel(month),
      cash,
      homeGames: games,
      isProjected: true,
    });
  }

  return { points, homeGames, matchdayIncome: homeGames * cashPerHomeGame, finalCash: cash };
}
