import { LEAGUES } from '../../data/teams';
import { LeagueId, NationalCupId, Player, SeasonAwardRecord, StandingRow, Team } from '../../types';
import { getCombinedSeasonStats, getLeaderMinGames } from '../careerStatsUtils';
import { getNationalCupIdForLeague } from '../nationalCupEngine';
import { computeLeagueStandings } from '../seasonEngine';
import { SeasonContext, shortPlayerName } from './seasonContext';
import { SeasonResults } from './seasonResults';

interface AwardCandidate {
  player: Player;
  team: Team;
  gp: number;
  pirAvg: number;
  ppg: number;
  spg: number;
  bpg: number;
  defScore: number;
}

/** Medie dei giocatori in corsa per i premi: stesse presenze minime delle classifiche individuali. */
function collectCandidates(teams: Team[]): AwardCandidate[] {
  const players = teams.flatMap((t) =>
    t.roster.map((p) => {
      const comb = getCombinedSeasonStats(p);
      const gp = comb.gamesPlayed;
      return {
        player: p,
        team: t,
        gp,
        pirAvg: gp > 0 ? comb.pir / gp : 0,
        ppg: gp > 0 ? comb.points / gp : 0,
        spg: gp > 0 ? comb.steals / gp : 0,
        bpg: gp > 0 ? comb.blocks / gp : 0,
        defScore: gp > 0 ? (comb.steals * 1.4 + comb.blocks * 1.6) / gp : 0,
      };
    })
  );
  const minGames = getLeaderMinGames(players.map((e) => e.player));
  return players.filter((e) => e.gp >= minGames);
}

function pickLeagueWinners(teams: Team[]) {
  const candidates = collectCandidates(teams);
  const byPir = [...candidates].sort((a, b) => b.pirAvg - a.pirAvg || b.ppg - a.ppg);
  const byPpg = [...candidates].sort((a, b) => b.ppg - a.ppg || b.pirAvg - a.pirAvg);
  const byDef = [...candidates].sort((a, b) => b.defScore - a.defScore || b.pirAvg - a.pirAvg);
  return {
    mvp: byPir.at(0),
    topScorer: byPpg.at(0),
    young: byPir.find((e) => e.player.age <= 22),
    sixthMan: byPir.find((e) => e.player.rosterSlot !== 'starter'),
    defender: byDef.at(0),
  };
}

/** Campione e finalista: solo il campionato dell'utente gioca davvero i playoff. */
function findFinalists(
  { career, userLeagueId }: SeasonContext,
  leagueId: LeagueId,
  standings: StandingRow[]
): { champion?: Team; runnerUp?: Team } {
  const teamById = (id: string | undefined) => career.teams.find((t) => t.id === id);
  const isUserLeague = leagueId === userLeagueId;
  const champion =
    (isUserLeague && career.championTeamId ? teamById(career.championTeamId) : undefined) ??
    teamById(standings[0]?.teamId);

  const final = isUserLeague ? career.playoffs.find((s) => s.stage === 'Finale') : undefined;
  const finalLoser =
    final && champion
      ? teamById(final.higherSeedId === champion.id ? final.lowerSeedId : final.higherSeedId)
      : undefined;
  return {
    champion,
    runnerUp: finalLoser ?? teamById(standings.find((r) => r.teamId !== champion?.id)?.teamId),
  };
}

function describeCoachOfTheYear({ career }: SeasonContext, team: Team | undefined): string {
  if (!team) return '-';
  if (team.id === career.userTeamId && !career.observerMode) {
    return `${career.managerName} (${team.shortName})`;
  }
  return team.headCoach
    ? `${shortPlayerName(team.headCoach)} (${team.shortName})`
    : `Coach ${team.shortName}`;
}

const describePlayer = (entry: AwardCandidate | undefined) =>
  entry ? `${shortPlayerName(entry.player)} (${entry.team.shortName})` : '-';
const describePirAndPoints = (entry: AwardCandidate | undefined) =>
  entry ? `${entry.pirAvg.toFixed(1)} PIR • ${entry.ppg.toFixed(1)} PPG` : undefined;

function getNationalCupWinnerNames(
  nationalCups: SeasonResults['nationalCups']
): Partial<Record<NationalCupId, string>> {
  const names: Partial<Record<NationalCupId, string>> = {};
  for (const cup of Object.values(nationalCups)) {
    if (cup?.winnerName) names[cup.id] = cup.winnerName;
  }
  return names;
}

/** Albo d'oro della stagione finita, un record per campionato. */
export function buildSeasonAwards(
  ctx: SeasonContext,
  { nationalCups, euro }: SeasonResults
): { awards: SeasonAwardRecord[]; userLeagueStandings: StandingRow[] } {
  const { career, userLeagueId, finishedSeasonLabel } = ctx;
  const cupWinnerNames = getNationalCupWinnerNames(nationalCups);
  let userLeagueStandings: StandingRow[] = [];
  const awards: SeasonAwardRecord[] = [];

  for (const league of LEAGUES) {
    if (league.id === 'EUR_REST') continue;
    const teams = career.teams.filter((t) => (t.leagueId ?? 'ITA_LBA') === league.id);
    if (teams.length === 0) continue;

    const standings = computeLeagueStandings(career.teams, career.schedule, league.id);
    if (league.id === userLeagueId) userLeagueStandings = standings;

    const { mvp, topScorer, young, sixthMan, defender } = pickLeagueWinners(teams);
    const { champion, runnerUp } = findFinalists(ctx, league.id, standings);
    const cupId = getNationalCupIdForLeague(league.id);
    const cupWinner = cupId ? cupWinnerNames[cupId] : undefined;

    awards.push({
      seasonLabel: finishedSeasonLabel,
      leagueId: league.id,
      leagueName: league.name,
      championTeamId: champion?.id,
      championTeamName: champion?.name ?? '-',
      runnerUpTeamName: runnerUp?.name,
      mvpName: describePlayer(mvp),
      mvpPlayerId: mvp?.player.id,
      mvpStats: describePirAndPoints(mvp),
      topScorerName: describePlayer(topScorer),
      topScorerPlayerId: topScorer?.player.id,
      topScorerStats: topScorer ? `${topScorer.ppg.toFixed(1)} PPG` : undefined,
      bestYoungName: describePlayer(young),
      bestYoungPlayerId: young?.player.id,
      bestYoungStats: describePirAndPoints(young),
      sixthManName: describePlayer(sixthMan),
      sixthManPlayerId: sixthMan?.player.id,
      sixthManStats: describePirAndPoints(sixthMan),
      bestDefenderName: describePlayer(defender),
      bestDefenderPlayerId: defender?.player.id,
      bestDefenderStats: defender
        ? `${defender.spg.toFixed(1)} STL • ${defender.bpg.toFixed(1)} BLK`
        : undefined,
      coachOfTheYearName: describeCoachOfTheYear(
        ctx,
        career.teams.find((t) => t.id === standings[0]?.teamId)
      ),
      ...(league.id === 'ITA_LBA'
        ? {
            coppaItaliaWinnerName:
              cupWinnerNames.ITA_LBA_CUP ?? career.coppaItalia?.winnerName,
            nationalCupWinnerNames: cupWinnerNames,
            euroleagueChampionName: euro.EL.championName,
            eurocupChampionName: euro.EC.championName,
          }
        : cupWinner
        ? { coppaItaliaWinnerName: cupWinner }
        : {}),
    });
  }
  return { awards, userLeagueStandings };
}
