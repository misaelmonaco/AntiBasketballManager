import { getLeagueConfig, SERIE_B2_LEAGUE_IDS } from '../data/teams';
import { LeagueId, Player, Team } from '../types';

export interface YouthLoanDestination {
  team: Team;
  leagueName: string;
  leagueShort: string;
  guaranteedMinutes: number;
  salarySharePct: 50 | 75 | 100;
  roleLabel: string;
  growthRating: 'Ottima' | 'Buona' | 'Discreta';
}

const LOWER_TIER_MAP: Partial<Record<LeagueId, LeagueId[]>> = {
  ITA_LBA: ['ITA_A2', 'ITA_B', 'ITA_B2'],
  ITA_A2: ['ITA_B', 'ITA_B2', ...SERIE_B2_LEAGUE_IDS],
  ITA_B: [...SERIE_B2_LEAGUE_IDS, 'ITA_B2'],
  ITA_B2: [...SERIE_B2_LEAGUE_IDS, 'ITA_B'],
  ITA_B2_A: [...SERIE_B2_LEAGUE_IDS],
  ITA_B2_B: [...SERIE_B2_LEAGUE_IDS],
  ITA_B2_C: [...SERIE_B2_LEAGUE_IDS],
  ITA_B2_D: [...SERIE_B2_LEAGUE_IDS],
  ITA_B2_E: [...SERIE_B2_LEAGUE_IDS],
  ITA_B2_F: [...SERIE_B2_LEAGUE_IDS],
  ESP_ACB: ['ESP_FEB1'],
  ESP_FEB1: ['ESP_FEB1'],
  FRA_LNB: ['FRA_PROB'],
  FRA_PROB: ['FRA_PROB'],
  GRE_GBL: ['GRE_A2'],
  GRE_A2: ['GRE_A2'],
  TUR_BSL: ['TUR_TBL'],
  TUR_TBL: ['TUR_TBL'],
  GER_BBL: ['GER_PROA'],
  GER_PROA: ['GER_PROA'],
  ISR_WL: ['ISR_WL', 'ITA_A2', 'GER_PROA'],
  ADR_ABA: ['ITA_A2', 'ESP_FEB1', 'FRA_PROB'],
  EUR_REST: ['ITA_A2', 'ESP_FEB1', 'FRA_PROB'],
};

/**
 * Seleziona fino a 4 club di categoria inferiore (o minor prestigio) pronti ad accogliere
 * un giovane in prestito garantendogli minutaggio reale in campo e crescita accelerata.
 */
export function findYouthLoanDestinations(
  player: Player,
  userTeam: Team,
  allTeams: Team[]
): YouthLoanDestination[] {
  const userLeague = userTeam.leagueId ?? 'ITA_LBA';
  const targetLeagues = LOWER_TIER_MAP[userLeague] ?? ['ITA_A2', 'ITA_B', 'ITA_B2'];

  const primaryPool = allTeams.filter(
    (t) =>
      t.id !== userTeam.id &&
      targetLeagues.includes(t.leagueId ?? 'ITA_LBA') &&
      t.roster.length < 18
  );
  const fallbackPool =
    primaryPool.length >= 4
      ? primaryPool
      : allTeams.filter(
          (t) =>
            t.id !== userTeam.id &&
            t.prestige <= userTeam.prestige + 3 &&
            t.roster.length < 18
        );

  const scored = fallbackPool
    .map((candidate) => {
      const samePosPlayers = candidate.roster.filter(
        (p) => p.primaryPosition === player.primaryPosition && p.rosterSlot !== 'reserve'
      );
      const posAvgOvr =
        samePosPlayers.length > 0
          ? samePosPlayers.reduce((s, p) => s + p.overall, 0) / samePosPlayers.length
          : getLeagueConfig(candidate.leagueId).avgOverall;

      const ovrEdge = player.overall - posAvgOvr;
      const tierRank = targetLeagues.indexOf(candidate.leagueId ?? 'ITA_LBA');
      const tierBonus = tierRank === 0 ? 4 : tierRank === 1 ? 6 : 2;
      const needBonus = samePosPlayers.length <= 1 ? 6 : 0;

      const rawMinutes = Math.round(18 + ovrEdge * 0.9 + (needBonus > 0 ? 3 : 0));
      const guaranteedMinutes = Math.max(14, Math.min(28, rawMinutes));
      const salarySharePct: 50 | 75 | 100 =
        guaranteedMinutes >= 22 ? 100 : guaranteedMinutes >= 17 ? 75 : 50;
      const roleLabel =
        guaranteedMinutes >= 22
          ? 'Titolare nel Quintetto'
          : guaranteedMinutes >= 17
          ? 'Sesto Uomo / Rotazione Chiave'
          : 'Cambio di Rotazione';
      const growthRating: YouthLoanDestination['growthRating'] =
        guaranteedMinutes >= 21 ? 'Ottima' : guaranteedMinutes >= 16 ? 'Buona' : 'Discreta';

      const leagueCfg = getLeagueConfig(candidate.leagueId);
      const fitScore =
        tierBonus +
        needBonus +
        guaranteedMinutes * 0.8 +
        (candidate.facilities?.trainingLevel ?? 2) * 2 -
        Math.abs(ovrEdge) * 0.5;

      return {
        fitScore,
        dest: {
          team: candidate,
          leagueName: leagueCfg.name,
          leagueShort: leagueCfg.shortName,
          guaranteedMinutes,
          salarySharePct,
          roleLabel,
          growthRating,
        } satisfies YouthLoanDestination,
      };
    })
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, 4);

  return scored.map((x) => x.dest);
}
