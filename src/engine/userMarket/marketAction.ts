import {
  CareerSave,
  ContractClausesInput,
  ContractOptionType,
  ContractRole,
  FinancialLedgerCategory,
  NewsItem,
  Player,
  RosterSlot,
  Team,
} from '../../types';
import { getRoundDate, isTradeWindowOpen } from '../calendarUtils';
import { archiveCurrentSeasonStint } from '../careerStatsUtils';
import { applyCashExpense } from '../facilitiesEngine';
import { appendTeamLedgerEntry } from '../financialLedgerEngine';
import { computeLeagueStandings } from '../seasonEngine';

/** Esito di un'azione di mercato: risposta per l'interfaccia ed eventuale carriera aggiornata. */
export interface MarketAction<Result> {
  result: Result;
  career?: CareerSave;
  toast?: string;
}

export interface ActionReply {
  ok: boolean;
  message: string;
}

export interface OfferReply {
  accepted: boolean;
  message: string;
}

export const euro = (amount: number) => `€${amount.toLocaleString('it-IT')}`;
export const fullName = (p: Player) => `${p.firstName} ${p.lastName}`;

/** Rifiuti: con `toast` il motivo appare anche come notifica. */
export const refuse = (message: string): MarketAction<ActionReply> => ({
  result: { ok: false, message },
});
export const refuseWithToast = (message: string): MarketAction<ActionReply> => ({
  result: { ok: false, message },
  toast: message,
});
export const declineOffer = (message: string): MarketAction<OfferReply> => ({
  result: { accepted: false, message },
});

export function getUserTeam(career: CareerSave): Team | undefined {
  return career.teams.find((t) => t.id === career.userTeamId);
}

export function getToday(career: CareerSave): string {
  return career.currentDate ?? getRoundDate(career.seasonYear, career.currentRound);
}

export function isMarketOpen(career: CareerSave): boolean {
  return isTradeWindowOpen(
    career.phase,
    career.currentDate,
    career.seasonYear,
    getUserTeam(career)?.leagueId
  );
}

/** Aggiorna solo le squadre indicate, per id. */
export function updateTeams(
  career: CareerSave,
  updates: Record<string, (team: Team) => Team>
): Team[] {
  return career.teams.map((t) => updates[t.id]?.(t) ?? t);
}

export function updatePlayer(
  team: Team,
  playerId: string,
  update: (player: Player) => Player
): Team {
  return { ...team, roster: team.roster.map((p) => (p.id === playerId ? update(p) : p)) };
}

export function withoutPlayer(team: Team, playerId: string): Player[] {
  return team.roster.filter((p) => p.id !== playerId);
}

export function addNews(career: CareerSave, items: NewsItem[]): NewsItem[] {
  return [...items, ...career.news].slice(0, 40);
}

export function createMarketNews(
  career: CareerSave,
  kind: string,
  title: string,
  body: string
): NewsItem {
  return {
    id: `news_${kind}_${Date.now()}`,
    round: career.currentRound,
    category: 'Mercato',
    title,
    body,
  };
}

export function markAsScouted(career: CareerSave, playerId: string): string[] {
  return Array.from(new Set([...career.scoutedPlayerIds, playerId]));
}

/** Chi cambia squadra porta con sé le statistiche raccolte fin qui. */
export function leaveTeam(player: Player, team: Team): Player {
  return archiveCurrentSeasonStint(player, {
    id: team.id,
    name: team.name,
    league: team.leagueId ?? 'ITA_LBA',
  });
}

/** Registra nel libro dei movimenti una voce con data di oggi. */
export function recordMovement(
  career: CareerSave,
  team: Team,
  entry: { category: FinancialLedgerCategory; label: string; amount: number },
  cashAfter: number
): Team['financialLedger'] {
  return appendTeamLedgerEntry(
    team,
    {
      date: career.currentDate ?? `${career.seasonYear}-10-01`,
      seasonYear: career.seasonYear,
      ...entry,
    },
    cashAfter
  );
}

/** Spesa una tantum dalla Cassa (poi dal budget, mai sotto `minBudget`), con voce nel registro. */
export function payExpense(
  career: CareerSave,
  team: Team,
  expense: { category: FinancialLedgerCategory; label: string; amount: number },
  minBudget: number
): Team {
  const { category, label, amount } = expense;
  const spent = applyCashExpense(team, amount);
  return {
    ...team,
    cash: spent.cash,
    budget: Math.max(minBudget, spent.budget),
    financialLedger:
      amount > 0
        ? recordMovement(career, team, { category, label, amount: -amount }, spent.cash)
        : team.financialLedger,
  };
}

/** Posto a referto per un nuovo arrivo: in panchina finché ci sono 12 posti. */
export function getArrivalSlot(team: Team): RosterSlot {
  return team.roster.filter((p) => p.rosterSlot !== 'reserve').length < 12 ? 'bench' : 'reserve';
}

/** Classifica del club e reputazione del coach: contano in ogni trattativa. */
export function getClubAppeal(career: CareerSave, team: Team) {
  const leagueId = team.leagueId ?? 'ITA_LBA';
  const standings = computeLeagueStandings(career.teams, career.schedule, leagueId);
  return {
    clubRank: Math.max(1, standings.findIndex((s) => s.teamId === team.id) + 1),
    totalTeams: career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === leagueId).length,
    coachReputation: career.managerProfile?.reputation ?? 60,
    coachYouthDev: career.managerProfile?.attributes.youthDev ?? 10,
  };
}

/** Proposta di contratto dell'utente, come arriva dalle schermate. */
export interface ContractProposal {
  offeredSalary: number;
  contractYears: 1 | 2 | 3;
  promisedRole: ContractRole;
  signingBonus: number;
  sixMonthExitClause: boolean;
  contractOption: ContractOptionType;
  promotionBonus: number;
  titleBonus: number;
}

/** Ripulisce le clausole: opzioni solo dai 2 anni in su, bonus interi e mai negativi. */
export function createProposal(
  offeredSalary: number,
  contractYears: 1 | 2 | 3,
  promisedRole: ContractRole,
  signingBonus = 0,
  sixMonthExitClause = false,
  clauses?: ContractClausesInput
): ContractProposal {
  const cleanBonus = (bonus?: number) => (bonus && bonus > 0 ? Math.round(bonus) : 0);
  return {
    offeredSalary,
    contractYears,
    promisedRole,
    signingBonus,
    sixMonthExitClause,
    contractOption: (contractYears >= 2 && clauses?.contractOption) || 'none',
    promotionBonus: cleanBonus(clauses?.promotionBonus),
    titleBonus: cleanBonus(clauses?.titleBonus),
  };
}

/** Giocatore con il nuovo contratto firmato oggi; i rinnovi indicano la stagione dell'estensione. */
export function signContract(
  player: Player,
  proposal: ContractProposal,
  today: string,
  extension?: Pick<Player, 'extendedSeasonYear'>
): Player {
  const { offeredSalary, contractYears, contractOption } = proposal;
  return {
    ...player,
    salary: offeredSalary,
    contractYears,
    sixMonthExitClause: proposal.sixMonthExitClause || undefined,
    contractOption: contractOption !== 'none' ? contractOption : undefined,
    promotionBonus: proposal.promotionBonus || undefined,
    titleBonus: proposal.titleBonus || undefined,
    ...extension,
    contractSignedDate: today,
    promisedRole: proposal.promisedRole,
    buyoutClause: Math.round(offeredSalary * contractYears * 0.65),
  };
}
