import { getLeagueConfig } from '../data/teams';
import { LeagueId, Player, Team } from '../types';
import { calculateWageBill } from './ratings';
import { getPlayerBuyoutClause } from './transferEvaluationEngine';

export type MarketRumorType = 'unhappy' | 'expiring' | 'transfer_listed';

export interface MarketRumorItem {
  id: string;
  type: MarketRumorType;
  player: Player;
  team: Team;
  leagueId: LeagueId;
  leagueShort: string;
  headline: string;
  detail: string;
  buyoutEstimate: number;
  urgencyScore: number;
}

/**
 * Genera un feed di voci di mercato credibili individuando giocatori scontenti,
 * in scadenza di contratto o in esubero / fuori budget presso i club rivali.
 */
export function generateMarketRumors(params: {
  teams: Team[];
  userTeam: Team;
  seasonYear: number;
  currentRound: number;
}): MarketRumorItem[] {
  const { teams, userTeam, currentRound } = params;
  const userLeague = userTeam.leagueId ?? 'ITA_LBA';
  const userAvgOvr =
    userTeam.roster.length > 0
      ? Math.round(
          userTeam.roster.reduce((s, p) => s + p.overall, 0) / userTeam.roster.length
        )
      : 70;

  const items: MarketRumorItem[] = [];
  const seenPlayerIds = new Set<string>();

  for (const team of teams) {
    if (team.id === userTeam.id) continue;
    const leagueId = team.leagueId ?? 'ITA_LBA';
    const leagueCfg = getLeagueConfig(leagueId);
    const sameLeagueBoost = leagueId === userLeague ? 18 : team.euroCup ? 10 : 0;
    const wageBill = calculateWageBill(team.roster);
    const isOverCap = wageBill > team.budget * 1.02;
    const topEarnerIds = isOverCap
      ? new Set(
          [...team.roster]
            .sort((a, b) => b.salary - a.salary)
            .slice(0, 3)
            .map((p) => p.id)
        )
      : new Set<string>();

    for (const player of team.roster) {
      if (player.loanedFromTeamId || seenPlayerIds.has(player.id)) continue;
      if (player.overall < Math.max(54, userAvgOvr - 7)) continue;

      const gp = player.seasonStats.gamesPlayed;
      const mpg = gp > 0 ? player.seasonStats.minutes / gp : 0;
      const rawBuyout = getPlayerBuyoutClause(player);

      let type: MarketRumorType | null = null;
      let headline = '';
      let detail = '';
      let urgency = sameLeagueBoost + player.overall;
      let buyoutEstimate = rawBuyout;

      if (
        player.morale <= 60 ||
        (player.overall >= 70 && player.rosterSlot === 'reserve') ||
        (gp >= 3 && mpg < 11 && player.overall >= 72)
      ) {
        type = 'unhappy';
        buyoutEstimate = Math.round(rawBuyout * 0.85);
        headline = `${player.firstName} ${player.lastName} scontento a ${team.shortName}`;
        detail =
          player.morale <= 60
            ? `Morale basso (${player.morale}%): l’entourage valuta la cessione con margine di sconto (~15%) sul buyout.`
            : `Scarso impiego nelle rotazioni (${gp >= 3 ? `${mpg.toFixed(1)} min/g` : 'fuori dalle rotazioni'}): aperto a cambiare aria.`;
        urgency += 24 + Math.max(0, 70 - player.morale);
      } else if (player.onTransferList || player.onLoanList || topEarnerIds.has(player.id)) {
        type = 'transfer_listed';
        headline = player.onTransferList
          ? `${team.shortName} mette sul mercato ${player.lastName}`
          : player.onLoanList
          ? `${player.lastName} disponibile in prestito (${team.shortName})`
          : `${team.shortName} taglia il monte ingaggi: occhi su ${player.lastName}`;
        detail = isOverCap
          ? `Club oltre budget ingaggi (${Math.round((wageBill / Math.max(1, team.budget)) * 100)}%): possibile apertura a cessioni o scambi.`
          : `Il giocatore è inserito ufficialmente nelle liste in uscita del club.`;
        urgency += 16;
      } else if (player.contractYears === 1 && player.overall >= Math.max(62, userAvgOvr - 4)) {
        type = 'expiring';
        headline = `Contratto in scadenza: ${player.firstName} ${player.lastName} (${team.shortName})`;
        detail = `Ultimo anno di contratto (${player.contractYears}a, Giugno): club disposto a trattare prima di perderlo a zero a fine stagione.`;
        urgency += 8 + (currentRound >= 12 ? 8 : 0);
      }

      if (!type) continue;
      seenPlayerIds.add(player.id);

      items.push({
        id: `rumor_${player.id}_${type}`,
        type,
        player,
        team,
        leagueId,
        leagueShort: leagueCfg.shortName,
        headline,
        detail,
        buyoutEstimate,
        urgencyScore: urgency,
      });
    }
  }

  return items.sort((a, b) => b.urgencyScore - a.urgencyScore).slice(0, 18);
}
