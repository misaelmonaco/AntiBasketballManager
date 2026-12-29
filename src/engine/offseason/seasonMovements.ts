import {
  getSerieB2ConferenceForLeague,
  isSerieB2League,
  SERIE_B2_CONFERENCES,
  SerieB2LeagueId,
} from '../../data/teams';
import { CareerSave, LeagueId, PlayoffSeries, Team } from '../../types';
import { computeLeagueStandings } from '../seasonEngine';

export interface SeasonMovementSummary {
  leagueChanges: Map<string, LeagueId>;
  promotedToLba: Team[];
  relegatedFromLba: Team[];
  promotedToA2: Team[];
  relegatedFromA2: Team[];
  promotedToB: Team[];
  relegatedFromB: Team[];
}

/**
 * Calcola tutte le promozioni e retrocessioni al termine della stagione:
 * - LBA -> Serie A2: ultima (16ª) + perdente Playout (14ª vs 15ª)
 * - Serie A2 -> LBA: 1ª diretta + vincente Playoff (posti 2–9)
 * - Serie A2 -> Serie B (B-A e B-B): ultime 2 classificate (19ª e 20ª)
 * - B-A & B-B -> Serie A2: vincenti Playoff (posti 1–8) di ciascun girone
 * - B-A & B-B -> Serie B2: ultime 2 classificate di ciascun girone (4 totali)
 * - Serie B2 (3 Conference, 6 gironi A–F) -> B-A & B-B: 3 vincenti di Conference + miglior finalista perdente (4 totali)
 */
export function computeSeasonMovements(
  teams: Team[],
  schedule: CareerSave['schedule'],
  userLeagueId: LeagueId,
  championTeamId?: string,
  lbaPlayout?: PlayoffSeries,
  playoffs?: PlayoffSeries[]
): SeasonMovementSummary {
  const byLeague = (lid: LeagueId) => computeLeagueStandings(teams, schedule, lid);

  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const leagueChanges = new Map<string, LeagueId>();

  const lbaStandings = byLeague('ITA_LBA');
  const a2Standings = byLeague('ITA_A2');
  const b1Standings = byLeague('ITA_B');
  const b2Standings = byLeague('ITA_B2');

  // 1. LBA -> Serie A2: ultima diretta + perdente Playout (14ª vs 15ª)
  const relegatedFromLba: Team[] = [];
  const lbaLastRow = lbaStandings[lbaStandings.length - 1];
  const lbaLastTeam = lbaLastRow ? teamMap.get(lbaLastRow.teamId) : undefined;
  if (lbaLastTeam) {
    leagueChanges.set(lbaLastTeam.id, 'ITA_A2');
    relegatedFromLba.push(lbaLastTeam);
  }

  let lbaPlayoutLoser: Team | undefined;
  if (lbaPlayout?.winnerId) {
    const loserId =
      lbaPlayout.winnerId === lbaPlayout.higherSeedId
        ? lbaPlayout.lowerSeedId
        : lbaPlayout.higherSeedId;
    lbaPlayoutLoser = teamMap.get(loserId);
  }
  if (!lbaPlayoutLoser) {
    const penultimaRow = lbaStandings[lbaStandings.length - 2];
    if (penultimaRow) lbaPlayoutLoser = teamMap.get(penultimaRow.teamId);
  }
  if (lbaPlayoutLoser && !leagueChanges.has(lbaPlayoutLoser.id)) {
    leagueChanges.set(lbaPlayoutLoser.id, 'ITA_A2');
    relegatedFromLba.push(lbaPlayoutLoser);
  }

  // 2. Serie A2 -> LBA (1ª diretta + vincente playoff 2-9)
  const promotedToLba: Team[] = [];
  const a2First = a2Standings[0] ? teamMap.get(a2Standings[0].teamId) : undefined;
  if (a2First) {
    leagueChanges.set(a2First.id, 'ITA_LBA');
    promotedToLba.push(a2First);
  }

  let a2PlayoffWinner: Team | undefined;
  if (userLeagueId === 'ITA_A2' && championTeamId && championTeamId !== a2First?.id) {
    a2PlayoffWinner = teamMap.get(championTeamId);
  }
  if (!a2PlayoffWinner) {
    const poPool = a2Standings.slice(1, 9);
    const chosenRow = poPool[0] ?? a2Standings[1];
    if (chosenRow) a2PlayoffWinner = teamMap.get(chosenRow.teamId);
  }
  if (a2PlayoffWinner && a2PlayoffWinner.id !== a2First?.id) {
    leagueChanges.set(a2PlayoffWinner.id, 'ITA_LBA');
    promotedToLba.push(a2PlayoffWinner);
  }

  // 3. Serie A2 -> Serie B (ultime 2 classificate: 19ª in B-A, 20ª in B-B)
  const relegatedFromA2: Team[] = [];
  const bTargets: LeagueId[] = ['ITA_B', 'ITA_B2'];
  a2Standings.slice(-2).forEach((row, idx) => {
    const t = teamMap.get(row.teamId);
    if (t && !leagueChanges.has(t.id)) {
      leagueChanges.set(t.id, bTargets[idx % bTargets.length]);
      relegatedFromA2.push(t);
    }
  });

  // 4. B-A e B-B -> Serie A2 (vincenti Playoff 1–8 di ciascun girone)
  const promotedToA2: Team[] = [];
  const resolveBPlayoffWinner = (lid: 'ITA_B' | 'ITA_B2', st: typeof b1Standings) => {
    let winner: Team | undefined;
    if (userLeagueId === lid && championTeamId) {
      winner = teamMap.get(championTeamId);
    }
    if (!winner && st[0]) {
      winner = teamMap.get(st[0].teamId);
    }
    if (winner && !leagueChanges.has(winner.id)) {
      leagueChanges.set(winner.id, 'ITA_A2');
      promotedToA2.push(winner);
    }
  };
  resolveBPlayoffWinner('ITA_B', b1Standings);
  resolveBPlayoffWinner('ITA_B2', b2Standings);

  // 5. Serie B2 (3 Conference: Nord, Centro, Sud) -> 3 vincenti di Conference + 1 migliore finalista perdente
  const standingRowByTeam = new Map<string, (typeof b1Standings)[number]>();
  const rankScore = (teamId: string): number => {
    const r = standingRowByTeam.get(teamId);
    if (!r) return 0;
    const pct = r.wins / Math.max(1, r.played);
    const diff = (r.pointsFor - r.pointsAgainst) / Math.max(1, r.played);
    return pct * 1000 + diff;
  };

  const userConf = getSerieB2ConferenceForLeague(userLeagueId);
  const b2FinalSerie = playoffs?.find((s) => s.stage === 'Finale');
  const promotedToB: Team[] = [];
  const confChampions: Array<{ confId: 'NORD' | 'CENTRO' | 'SUD'; team: Team }> = [];
  const confRunnersUp: Team[] = [];

  for (const conf of SERIE_B2_CONFERENCES) {
    const st1 = byLeague(conf.divisions[0]);
    const st2 = byLeague(conf.divisions[1]);
    for (const r of [...st1, ...st2]) standingRowByTeam.set(r.teamId, r);

    const combinedTop = [...st1.slice(0, 2), ...st2.slice(0, 2)].sort(
      (a, b) => rankScore(b.teamId) - rankScore(a.teamId)
    );

    let champ: Team | undefined;
    let runnerUp: Team | undefined;
    if (userConf?.id === conf.id && championTeamId) {
      champ = teamMap.get(championTeamId);
      if (b2FinalSerie?.winnerId) {
        const loserId =
          b2FinalSerie.winnerId === b2FinalSerie.higherSeedId
            ? b2FinalSerie.lowerSeedId
            : b2FinalSerie.higherSeedId;
        runnerUp = teamMap.get(loserId);
      }
    }
    if (!champ && combinedTop[0]) {
      champ = teamMap.get(combinedTop[0].teamId);
    }
    if (!runnerUp) {
      const altRow = combinedTop.find((r) => r.teamId !== champ?.id);
      if (altRow) runnerUp = teamMap.get(altRow.teamId);
    }

    if (champ) confChampions.push({ confId: conf.id, team: champ });
    if (runnerUp && runnerUp.id !== champ?.id) confRunnersUp.push(runnerUp);
  }

  // 4ª promozione: spareggio tra le 3 finaliste perdenti di Conference
  const bestRunnerUp = [...confRunnersUp]
    .filter((t) => !confChampions.some((c) => c.team.id === t.id))
    .sort((a, b) => rankScore(b.id) - rankScore(a.id))[0];

  const nordChamp = confChampions.find((c) => c.confId === 'NORD')?.team;
  const centroChamp = confChampions.find((c) => c.confId === 'CENTRO')?.team;
  const sudChamp = confChampions.find((c) => c.confId === 'SUD')?.team;

  const assignBPromo = (team: Team | undefined, target: 'ITA_B' | 'ITA_B2') => {
    if (team && !leagueChanges.has(team.id)) {
      leagueChanges.set(team.id, target);
      promotedToB.push(team);
    }
  };
  assignBPromo(nordChamp, 'ITA_B');
  assignBPromo(centroChamp, 'ITA_B');
  assignBPromo(sudChamp, 'ITA_B2');
  assignBPromo(bestRunnerUp, 'ITA_B2');

  // 6. B-A e B-B -> Serie B2: ultime 2 classificate di ciascun girone (4 totali),
  // inserite esattamente nei 4 slot girone liberati dalle 4 promosse per mantenere invariate le capienze (15/15/15/15/16/14)
  const vacatedSlots: SerieB2LeagueId[] = [];
  for (const pt of promotedToB) {
    if (isSerieB2League(pt.leagueId)) vacatedSlots.push(pt.leagueId);
  }

  const relegatedFromB: Team[] = [];
  const relFromBA = b1Standings
    .slice(-2)
    .map((r) => teamMap.get(r.teamId))
    .filter((t): t is Team => Boolean(t && !leagueChanges.has(t.id)));
  const relFromBB = b2Standings
    .slice(-2)
    .map((r) => teamMap.get(r.teamId))
    .filter((t): t is Team => Boolean(t && !leagueChanges.has(t.id)));

  const remainingSlots = [...vacatedSlots];
  const pickSlotFor = (fromLeague: 'ITA_B' | 'ITA_B2'): SerieB2LeagueId => {
    const prefs: SerieB2LeagueId[] =
      fromLeague === 'ITA_B'
        ? ['ITA_B2_A', 'ITA_B2_B', 'ITA_B2_C', 'ITA_B2_D', 'ITA_B2_E', 'ITA_B2_F']
        : ['ITA_B2_E', 'ITA_B2_F', 'ITA_B2_D', 'ITA_B2_C', 'ITA_B2_B', 'ITA_B2_A'];
    for (const p of prefs) {
      const idx = remainingSlots.indexOf(p);
      if (idx >= 0) {
        remainingSlots.splice(idx, 1);
        return p;
      }
    }
    return remainingSlots.shift() ?? (fromLeague === 'ITA_B' ? 'ITA_B2_A' : 'ITA_B2_E');
  };

  for (const t of relFromBA) {
    leagueChanges.set(t.id, pickSlotFor('ITA_B'));
    relegatedFromB.push(t);
  }
  for (const t of relFromBB) {
    leagueChanges.set(t.id, pickSlotFor('ITA_B2'));
    relegatedFromB.push(t);
  }

  return {
    leagueChanges,
    promotedToLba,
    relegatedFromLba,
    promotedToA2,
    relegatedFromA2,
    promotedToB,
    relegatedFromB,
  };
}
