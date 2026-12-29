import { getLeagueConfig } from '../data/teams';
import { LeagueId, Player, SeasonPhase, Team } from '../types';
import { getPlayerMobility, stableUnit } from './clubIdentityEngine';
import { calculateWageBill } from './ratings';

export type MarketRumorType = 'linked' | 'unhappy' | 'transfer_listed' | 'expiring';

export interface MarketRumorItem {
  id: string;
  type: MarketRumorType;
  player: Player;
  team: Team;
  leagueId: LeagueId;
  leagueShort: string;
  headline: string;
  detail: string;
  urgencyScore: number;
}

const MAX_RUMORS = 18;
const MAX_PER_CLUB = 2;
const MAX_PER_TYPE = 8;
/** Posti riservati a ogni tipo; quelli non usati passano alle altre voci più interessanti. */
const RESERVED: Record<MarketRumorType, number> = {
  linked: 5,
  unhappy: 5,
  transfer_listed: 4,
  expiring: 4,
};
/** Prima di queste gare è presto per dire che un giocatore gioca poco. */
const MIN_GAMES_FOR_MINUTES = 5;

/**
 * Voci di mercato credibili sui giocatori dei rivali: seguiti da altri club, scontenti,
 * in uscita o in scadenza. Ogni tipo ha il suo spazio e nessun club monopolizza la lista.
 */
export function generateMarketRumors(params: {
  teams: Team[];
  userTeam: Team;
  seasonYear: number;
  currentRound: number;
  /** Le trattative tra club CPU si chiudono solo durante la stagione regolare */
  phase?: SeasonPhase;
}): MarketRumorItem[] {
  const { teams, userTeam, seasonYear, currentRound, phase = 'regular' } = params;
  const userLeague = userTeam.leagueId ?? 'ITA_LBA';
  const userAvgOvr =
    userTeam.roster.length > 0
      ? Math.round(
          userTeam.roster.reduce((s, p) => s + p.overall, 0) / userTeam.roster.length
        )
      : 70;

  const suitors = new Map<string, Team>();
  for (const team of phase === 'regular' ? teams : []) {
    if (team.marketTargetId && team.id !== userTeam.id) suitors.set(team.marketTargetId, team);
  }

  const items: MarketRumorItem[] = [];

  for (const team of teams) {
    if (team.id === userTeam.id) continue;
    const leagueId = team.leagueId ?? 'ITA_LBA';
    const leagueShort = getLeagueConfig(leagueId).shortName;
    const leagueBoost = leagueId === userLeague ? 18 : team.euroCup ? 10 : 0;
    const wageBill = calculateWageBill(team.roster);
    const isOverCap = wageBill > team.budget * 1.02;
    const topEarnerIds = new Set(
      isOverCap
        ? [...team.roster]
            .sort((a, b) => b.salary - a.salary)
            .slice(0, 3)
            .map((p) => p.id)
        : []
    );

    // Ruoli affollati: dal terzo in poi nelle gerarchie il giocatore è cedibile
    const surplus = new Map<string, number>();
    for (const position of new Set(team.roster.map((p) => p.primaryPosition))) {
      const sameRole = team.roster
        .filter((p) => p.primaryPosition === position)
        .sort((a, b) => b.overall - a.overall);
      if (sameRole.length < 4) continue;
      for (const p of sameRole.slice(2)) surplus.set(p.id, sameRole.length);
    }

    for (const player of team.roster) {
      if (player.loanedFromTeamId || player.overall < Math.max(50, userAvgOvr - 7)) continue;

      const gp = player.seasonStats.gamesPlayed;
      const mpg = gp > 0 ? player.seasonStats.minutes / gp : 0;
      const suitor = suitors.get(player.id);
      const name = `${player.firstName} ${player.lastName}`;
      const jitter = stableUnit(`${player.id}_${seasonYear}_${currentRound}`);
      const playsLittle =
        gp >= MIN_GAMES_FOR_MINUTES && mpg < 12 && player.overall >= userAvgOvr - 3;

      let type: MarketRumorType;
      let headline: string;
      let detail: string;
      let urgency =
        leagueBoost +
        player.overall -
        Math.max(0, player.overall - (userAvgOvr + 8)) * 2.5 +
        getPlayerMobility(player, leagueId) * 0.15 +
        jitter * 16;

      if (suitor && suitor.id !== team.id) {
        type = 'linked';
        headline = `${suitor.shortName} segue ${name}`;
        detail = `${suitor.name} vuole acquistarlo: l’affare può chiudersi già nelle prossime giornate.`;
      } else if (player.morale <= 60 || playsLittle) {
        type = 'unhappy';
        headline = `${name} scontento a ${team.shortName}`;
        detail =
          player.morale <= 60
            ? `Morale basso (${player.morale}%): l’entourage valuta la cessione.`
            : `Gioca solo ${mpg.toFixed(1).replace('.', ',')} minuti a partita e vorrebbe più spazio.`;
        urgency += 24 + Math.max(0, 70 - player.morale);
      } else if (player.onTransferList || player.onLoanList || topEarnerIds.has(player.id) || surplus.has(player.id)) {
        type = 'transfer_listed';
        headline = `${team.shortName} apre alla cessione di ${name}`;
        detail = player.onTransferList
          ? 'Il club lo ha messo in vendita.'
          : player.onLoanList
          ? 'Il club lo cede in prestito.'
          : !topEarnerIds.has(player.id)
          ? `Il club ha ${surplus.get(player.id)} giocatori nel suo ruolo e può lasciarlo partire.`
          : `Il club supera il budget ingaggi (${Math.round(
              (wageBill / Math.max(1, team.budget)) * 100
            )}%) e lui è tra i più pagati.`;
      } else if (player.contractYears === 1 && player.overall >= userAvgOvr - 4) {
        type = 'expiring';
        headline = `Contratto in scadenza: ${name} (${team.shortName})`;
        detail =
          player.personality === 'Fedele alla maglia'
            ? 'Scade a giugno, ma è legato al club: convincerlo sarà difficile.'
            : player.personality === 'Mercenario' ||
              player.shortTermGoal === 'massimizzare_ingaggio'
            ? 'Scade a giugno e ascolterà chi offre di più.'
            : player.shortTermGoal === 'salto_categoria'
            ? 'Scade a giugno e punta a un campionato di livello più alto.'
            : 'Scade a giugno: il club può perderlo a zero.';
      } else {
        continue;
      }

      items.push({
        id: `rumor_${player.id}_${type}`,
        type,
        player,
        team,
        leagueId,
        leagueShort,
        headline,
        detail,
        urgencyScore: urgency,
      });
    }
  }

  items.sort((a, b) => b.urgencyScore - a.urgencyScore);

  const chosen = new Set<MarketRumorItem>();
  const perClub = new Map<string, number>();
  const pick = (item: MarketRumorItem) => {
    const used = perClub.get(item.team.id) ?? 0;
    const sameType = [...chosen].filter((c) => c.type === item.type).length;
    if (chosen.has(item) || used >= MAX_PER_CLUB || sameType >= MAX_PER_TYPE) return false;
    chosen.add(item);
    perClub.set(item.team.id, used + 1);
    return true;
  };
  for (const type of Object.keys(RESERVED) as MarketRumorType[]) {
    let left = RESERVED[type];
    for (const item of items) {
      if (left <= 0) break;
      if (item.type === type && pick(item)) left -= 1;
    }
  }
  for (const item of items) {
    if (chosen.size >= MAX_RUMORS) break;
    pick(item);
  }

  return items.filter((item) => chosen.has(item));
}
