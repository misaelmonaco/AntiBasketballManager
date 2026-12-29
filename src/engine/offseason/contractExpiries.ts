import { getLeagueConfig } from '../../data/teams';
import { Player } from '../../types';
import { getClubLadder, getPlayerMobility, getSummerTurnoverTarget } from '../clubIdentityEngine';
import {
  getForeignLimitForLeague,
  isPlayerForeignForLeague,
  isPlayerLocalForLeague,
} from '../ratings';
import { SeasonDepartures, shortPlayerName } from './seasonContext';
import { resetPlayerForNewSeason } from './playerSeasonReset';
import { TeamSeason } from './teamSeason';

/** Club dell'utente: valgono le conferme scelte nella finestra dei contratti, o i 9 migliori. */
function chooseUserRetainedIds({ team, ctx }: TeamSeason): Set<string> {
  if (ctx.options?.userRetainPlayerIds) return ctx.options.userRetainPlayerIds;
  const sortedByOvr = [...team.roster].sort((a, b) => b.overall - a.overall);
  return new Set(sortedByOvr.slice(0, 9).map((p) => p.id));
}

/**
 * Club CPU: i giocatori in scadenza generano un ricambio di 3-7 elementi a estate secondo lo stile
 * del club. Partono prima i girovaghi, chi non è più al livello della categoria e gli anziani.
 */
function chooseCpuRetainedIds(
  { team, nextLeagueId, nextLbaFormat, nextPrestige, isPromoted, isRelegated }: TeamSeason,
  retiringIds: Set<string>,
  returningLoans: Player[]
): Set<string> {
  const { maxForeign, minIta } = getForeignLimitForLeague(nextLeagueId, nextLbaFormat ?? '6+6');
  const eligible = team.roster.filter((p) => !p.loanedFromTeamId && !retiringIds.has(p.id));
  // Gli stranieri più girovaghi possono liberarsi anche con un altro anno di contratto
  const canLeave = (p: Player) =>
    p.contractYears <= 1 ||
    (p.contractYears === 2 &&
      !isPlayerLocalForLeague(p, nextLeagueId) &&
      getPlayerMobility(p, nextLeagueId) >= 60);
  const expiring = eligible.filter(canLeave);
  const multiYear = eligible.filter((p) => !canLeave(p));

  const targetDepartures = getSummerTurnoverTarget(team, isPromoted || isRelegated);
  const maxSafeReleases = Math.max(0, eligible.length + returningLoans.length - 7);
  const desiredReleases = Math.min(
    expiring.length,
    maxSafeReleases,
    Math.max(0, targetDepartures - retiringIds.size)
  );

  const ladder = getClubLadder({ leagueId: nextLeagueId, prestige: nextPrestige });
  const scoredExpiring = expiring
    .map((p) => {
      const isForeign = isPlayerForeignForLeague(p, nextLeagueId);
      let score = Math.random() * 24 + getPlayerMobility(p, nextLeagueId);
      if (p.shortTermGoal === 'vincere_titolo' && nextPrestige < 72) score += 8;

      if (p.age >= 32) score += 10;
      else if (p.age <= 22) score -= 10;

      if (p.overall < ladder[10]) score += 14;
      else if (p.overall > ladder[0] + 2) score += 18; // Troppo forte per la categoria
      else if (p.overall >= ladder[2]) score -= 10;

      if (isPromoted && p.overall < getLeagueConfig(nextLeagueId).avgOverall - 6) score += 16;

      return { player: p, score, isForeign };
    })
    .sort((a, b) => b.score - a.score);

  const releaseIds = new Set<string>();
  const totalLocalCount = eligible.filter((p) => isPlayerLocalForLeague(p, nextLeagueId)).length;
  let remainingLocals = totalLocalCount;
  const minKeepLocals = Math.min(totalLocalCount, Math.max(3, minIta - 2));

  for (const item of scoredExpiring) {
    if (releaseIds.size >= desiredReleases) break;
    if (!item.isForeign && remainingLocals <= minKeepLocals) continue;
    releaseIds.add(item.player.id);
    if (!item.isForeign) remainingLocals -= 1;
  }

  // Se restano comunque troppi stranieri in scadenza rispetto al nuovo tetto di lega, rilasciali
  const keptForeignMulti = multiYear.filter((p) =>
    isPlayerForeignForLeague(p, nextLeagueId)
  ).length;
  const keptForeignExpiring = expiring
    .filter((p) => !releaseIds.has(p.id) && isPlayerForeignForLeague(p, nextLeagueId))
    .sort((a, b) => a.overall - b.overall);
  let excessForeign = keptForeignMulti + keptForeignExpiring.length - maxForeign;
  for (const fp of keptForeignExpiring) {
    if (excessForeign <= 0) break;
    releaseIds.add(fp.id);
    excessForeign -= 1;
  }

  return new Set(eligible.filter((p) => !releaseIds.has(p.id)).map((p) => p.id));
}

/** Svincola un giocatore: perde clausole e programmi legati al vecchio club. */
function releaseToFreeAgency(season: TeamSeason, departures: SeasonDepartures, p: Player): void {
  const { team, nextLeagueId, archiveMeta, development, isUser } = season;
  departures.freeAgents.push({
    ...resetPlayerForNewSeason(p, 1, archiveMeta, development),
    lastLeague: team.leagueId ?? nextLeagueId,
    individualFocus: 'Nessuno',
    trainingProgram: null,
    sixMonthExitClause: undefined,
    contractOption: undefined,
    promotionBonus: undefined,
    titleBonus: undefined,
    extendedSeasonYear: undefined,
    contractSignedDate: undefined,
    rosterSlot: 'reserve',
    targetMinutes: 0,
  });
  if (isUser) departures.releasedUserPlayers.push(shortPlayerName(p));
}

/** Risolve player e team option sull'ultimo anno di contratto (da 2 a 1 anno). */
function resolveContractOption(
  { ctx, isUser, isRelegated }: TeamSeason,
  departures: SeasonDepartures,
  p: Player
): { leaves: boolean; nextOption: Player['contractOption'] } {
  if (p.contractYears !== 2 || !p.contractOption || p.contractOption === 'none') {
    return { leaves: false, nextOption: p.contractOption };
  }
  const report = (text: string) => {
    if (isUser) departures.userOptionEvents.push(text);
  };

  if (p.contractOption === 'player_option') {
    const staysIn = p.morale >= 58 && !isRelegated;
    report(
      staysIn
        ? `${shortPlayerName(p)} ha esercitato la Player Option restando al club per l'ultimo anno.`
        : `${shortPlayerName(p)} ha esercitato l'opt-out dalla Player Option ed è diventato Free Agent.`
    );
    return { leaves: !staysIn, nextOption: 'none' };
  }
  if (p.contractOption === 'team_option') {
    const retained = ctx.options?.userRetainPlayerIds;
    if (!isUser || !retained) return { leaves: false, nextOption: 'none' };
    const exercised = retained.has(p.id);
    report(
      exercised
        ? `Esercitata la Team Option (+1 anno) su ${shortPlayerName(p)}.`
        : `Il club non ha esercitato la Team Option su ${shortPlayerName(p)} (svincolato).`
    );
    return { leaves: !exercised, nextOption: 'none' };
  }
  return { leaves: false, nextOption: p.contractOption };
}

/** Prima squadra: ritiri, scadenze e opzioni. Restituisce chi resta, registra chi parte. */
export function settleSeniorContracts(
  season: TeamSeason,
  departures: SeasonDepartures,
  retiringIds: Set<string>,
  returningLoans: Player[]
): Player[] {
  const { results, team, nextLeagueId, isUser, isPromoted, archiveMeta, development } = season;
  // I giocatori con 2-3 anni restano sotto contratto
  const keepIds = isUser
    ? chooseUserRetainedIds(season)
    : chooseCpuRetainedIds(season, retiringIds, returningLoans);

  const kept: Player[] = [];
  for (const p of team.roster) {
    if (p.loanedFromTeamId) continue; // Rientra al club proprietario
    if (retiringIds.has(p.id)) {
      // Ritiro a fine carriera (35-38 anni)
      departures.retired.push({
        player: p,
        leagueId: nextLeagueId,
        teamName: team.name,
        isUserTeam: isUser,
      });
      continue;
    }
    if ((p.contractYears <= 1 || !isUser) && !keepIds.has(p.id)) {
      releaseToFreeAgency(season, departures, p);
      if (!isUser) {
        const teamReleased = departures.releasedByTeam.get(team.id) ?? new Set<string>();
        teamReleased.add(p.id);
        departures.releasedByTeam.set(team.id, teamReleased);
      }
      continue;
    }

    const { leaves, nextOption } = resolveContractOption(season, departures, p);
    if (leaves) {
      releaseToFreeAgency(season, departures, p);
      continue;
    }
    const nextYears: 1 | 2 | 3 = p.contractYears === 3 ? 2 : 1;
    const resetP = resetPlayerForNewSeason(p, nextYears, archiveMeta, development);
    kept.push({
      ...resetP,
      contractOption: nextOption,
      promotionBonus: isPromoted ? undefined : p.promotionBonus,
      titleBonus: results.userWonLeague ? undefined : p.titleBonus,
      buyoutClause: Math.round(resetP.salary * nextYears * 0.65),
    });
  }
  return kept;
}
