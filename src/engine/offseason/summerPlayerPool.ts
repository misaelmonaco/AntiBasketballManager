import {
  createRegenFromRetiredPlayer,
  generateFreeAgents,
  shouldPlayerRetire,
  shouldSpawnRegenForRetiredPlayer,
} from '../../data/generator';
import { LeagueId, Player, Team } from '../../types';
import { resetPlayerForNewSeason } from './playerSeasonReset';
import { RetiredPlayer, SeasonContext } from './seasonContext';

/**
 * Eredi dei ritirati: metà nel vivaio di un club della stessa lega (massimo 12 giovani),
 * metà tra gli svincolati.
 */
export function spawnRegens(
  { nextSeasonYear }: SeasonContext,
  teams: Team[],
  retired: RetiredPlayer[]
): { teams: Team[]; freeAgents: Player[] } {
  const freeAgents: Player[] = [];
  const youthRegensByTeamId = new Map<string, Player[]>();
  const teamsByLeagueId = new Map<LeagueId, Team[]>();
  for (const t of teams) {
    const lid = t.leagueId ?? 'ITA_LBA';
    const arr = teamsByLeagueId.get(lid) ?? [];
    arr.push(t);
    teamsByLeagueId.set(lid, arr);
  }

  for (const item of retired) {
    if (!shouldSpawnRegenForRetiredPlayer(item.player)) continue;
    const sameLeagueClubs = (teamsByLeagueId.get(item.leagueId) ?? []).filter(
      (t) =>
        (t.youthRoster?.length ?? 0) + (youthRegensByTeamId.get(t.id)?.length ?? 0) < 12
    );
    const sendToYouth = sameLeagueClubs.length > 0 && Math.random() < 0.5;
    if (sendToYouth) {
      const targetClub =
        sameLeagueClubs[Math.floor(Math.random() * sameLeagueClubs.length)];
      const regen = createRegenFromRetiredPlayer(item.player, {
        seasonYear: nextSeasonYear,
        leagueId: item.leagueId,
        isYouthTarget: true,
      });
      const bucket = youthRegensByTeamId.get(targetClub.id) ?? [];
      bucket.push(regen);
      youthRegensByTeamId.set(targetClub.id, bucket);
    } else {
      freeAgents.push(
        createRegenFromRetiredPlayer(item.player, {
          seasonYear: nextSeasonYear,
          leagueId: item.leagueId,
          isYouthTarget: false,
        })
      );
    }
  }

  if (youthRegensByTeamId.size === 0) return { teams, freeAgents };
  return {
    teams: teams.map((t) => {
      const extraYouth = youthRegensByTeamId.get(t.id);
      return extraYouth ? { ...t, youthRoster: [...(t.youthRoster ?? []), ...extraYouth] } : t;
    }),
    freeAgents,
  };
}

/** Svincolati della stagione nuova: laureati NCAA, eredi, chi è stato liberato, vecchi e volti nuovi. */
export function buildFreeAgentPool(
  { career, finishedSeasonLabel, nextSeasonYear }: SeasonContext,
  arrivals: { ncaaGraduates: Player[]; regens: Player[]; released: Player[] }
): Player[] {
  const regens = [...arrivals.regens];
  const survivingFA: Player[] = [];
  for (const p of career.freeAgents) {
    if (shouldPlayerRetire(p)) {
      if (shouldSpawnRegenForRetiredPlayer(p)) {
        regens.push(
          createRegenFromRetiredPlayer(p, {
            seasonYear: nextSeasonYear,
            leagueId: p.lastLeague,
            isYouthTarget: false,
          })
        );
      }
      continue;
    }
    survivingFA.push(p);
  }

  const agedFA = survivingFA.map((p) =>
    resetPlayerForNewSeason(p, 1, {
      seasonLabel: finishedSeasonLabel,
      teamName: 'Free Agent',
      league: '-',
    })
  );
  const known = [...arrivals.ncaaGraduates, ...regens, ...arrivals.released, ...agedFA];
  // Ogni estate arrivano volti nuovi di ogni livello, non solo quando il mercato è vuoto
  return [...known, ...generateFreeAgents(Math.max(60, 120 - known.length))];
}
