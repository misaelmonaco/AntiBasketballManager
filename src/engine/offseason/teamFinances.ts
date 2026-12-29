import { getLeagueConfig, isSerieB2League } from '../../data/teams';
import { FinancialLedgerEntry, LeagueId, Team } from '../../types';
import { computeInitialClubCash, getTeamCash } from '../facilitiesEngine';
import { appendTeamLedgerEntry } from '../financialLedgerEngine';
import { evaluateLocalSponsorEndOfSeasonBonuses, getPromotionTvCashPrize } from '../localSponsorsEngine';
import { TeamSeason } from './teamSeason';

function computeNextSeasonBudget(
  team: Team,
  nextLeagueId: LeagueId,
  isPromoted: boolean,
  isRelegated: boolean,
  perfBonusPct = 0
): number {
  if (isPromoted) {
    if (nextLeagueId === 'ITA_LBA') {
      return Math.round(Math.max(team.budget * 1.9, 2_100_000));
    }
    if (nextLeagueId === 'ITA_A2') {
      return Math.round(Math.max(team.budget * 1.75, 860_000));
    }
    return Math.round(
      Math.max(team.budget * 1.35, getLeagueConfig(nextLeagueId).avgOverall * 14000)
    );
  }
  if (isRelegated) {
    if (nextLeagueId === 'ITA_A2') {
      return Math.round(Math.max(950_000, Math.min(1_550_000, team.budget * 0.62)));
    }
    if (nextLeagueId === 'ITA_B' || nextLeagueId === 'ITA_B2') {
      return Math.round(Math.max(420_000, Math.min(680_000, team.budget * 0.62)));
    }
    if (isSerieB2League(nextLeagueId)) {
      return Math.round(Math.max(240_000, Math.min(380_000, team.budget * 0.55)));
    }
    return Math.round(team.budget * 0.78);
  }
  // Variazione dinamica basata su piazzamento, trofei e coppe europee (-4% .. +10%)
  const clampedPct = Math.max(-0.04, Math.min(0.1, perfBonusPct));
  return Math.max(
    180_000,
    Math.round((team.budget * (1 + clampedPct)) / 5000) * 5000
  );
}

export interface TeamFinances {
  budget: number;
  cash: number;
  /** Premi sportivi più diritti TV della promozione */
  prizeCash: number;
  sponsorBonus: number;
  /** Bonus promozione e titolo dovuti ai giocatori dell'utente */
  clausesBonusOut: number;
}

/** Budget e Cassa con cui il club riparte. */
export function computeTeamFinances(season: TeamSeason): TeamFinances {
  const { results, team, nextLeagueId, nextPrestige, isUser, isPromoted, isRelegated, treeBonuses } =
    season;
  const baseNextBudget = computeNextSeasonBudget(
    team,
    nextLeagueId,
    isPromoted,
    isRelegated,
    results.budgetPctByTeam.get(team.id) ?? 0
  );
  const nextBudget = treeBonuses
    ? Math.round(baseNextBudget * (1 + treeBonuses.seasonBudgetBonusPct / 100))
    : baseNextBudget;
  const prizeCash =
    (results.prizeCashByTeam.get(team.id) ?? 0) +
    (isPromoted ? getPromotionTvCashPrize(nextLeagueId) : 0);
  const rankInfo = results.finalRankByTeam.get(team.id) ?? { rank: 8, total: 16 };
  const localSpBonuses = evaluateLocalSponsorEndOfSeasonBonuses({
    team,
    finalRank: rankInfo.rank,
    totalTeams: rankInfo.total,
    isPromoted,
  });
  const clausesBonusOut = isUser
    ? team.roster.reduce((sum, p) => {
        if (p.loanedFromTeamId) return sum;
        const promoB = isPromoted ? p.promotionBonus ?? 0 : 0;
        const titleB = results.userWonLeague ? p.titleBonus ?? 0 : 0;
        return sum + promoB + titleB;
      }, 0)
    : 0;
  const cash = Math.max(
    computeInitialClubCash(nextBudget, nextPrestige, team.euroCup) * 0.5,
    Math.round(
      (getTeamCash(team) + prizeCash + localSpBonuses.totalBonus - clausesBonusOut) / 1000
    ) * 1000
  );

  return {
    budget: nextBudget,
    cash: Math.round(cash),
    prizeCash,
    sponsorBonus: localSpBonuses.totalBonus,
    clausesBonusOut,
  };
}

/** Registra nei movimenti dell'utente premi, sponsor e bonus contrattuali di fine stagione. */
export function closeUserLedger(
  { ctx, team, isPromoted }: TeamSeason,
  { prizeCash, sponsorBonus, clausesBonusOut }: TeamFinances
): Team['financialLedger'] {
  const { seasonYear } = ctx.career;
  let ledger = team.financialLedger;
  let runningCash = getTeamCash(team);
  const record = (
    category: FinancialLedgerEntry['category'],
    label: string,
    amount: number
  ) => {
    runningCash = amount < 0 ? Math.max(0, runningCash + amount) : runningCash + amount;
    ledger = appendTeamLedgerEntry(
      { ...team, financialLedger: ledger },
      { date: `${seasonYear + 1}-06-30`, seasonYear, category, label, amount },
      runningCash
    );
  };

  if (prizeCash > 0) {
    record(
      'prize',
      isPromoted
        ? 'Premi piazzamento, coppe e diritti TV promozione'
        : 'Premi sportivi e piazzamento stagionale',
      prizeCash
    );
  }
  if (sponsorBonus > 0) record('sponsor', 'Bonus obiettivi sponsor locali', sponsorBonus);
  if (clausesBonusOut > 0) {
    record('signing_bonus', 'Premi promozione/titolo contrattuali giocatori', -clausesBonusOut);
  }
  return ledger;
}
