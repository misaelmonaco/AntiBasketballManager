import { generateYouthIntakePlayers } from '../../data/generator';
import { getLeagueConfig } from '../../data/teams';
import { Player } from '../../types';
import { getLocalNationalityCodeForLeague } from '../ratings';
import { resetPlayerForNewSeason } from './playerSeasonReset';
import { SeasonDepartures, shortPlayerName } from './seasonContext';
import { TeamSeason } from './teamSeason';

/** Settore giovanile: crescita, scadenze e uscite per età. Restituisce chi resta. */
export function settleYouthContracts(season: TeamSeason, departures: SeasonDepartures): Player[] {
  const { ctx, team, nextLeagueId, isUser, archiveMeta, development } = season;
  const clubFormationCountry =
    nextLeagueId === 'EUR_REST'
      ? undefined
      : getLocalNationalityCodeForLeague(nextLeagueId, team.id);
  const agedYouth: Player[] = [];
  let cpuExpiringYouthKept = 0;

  for (const yp of team.youthRoster ?? []) {
    const isExpiring = yp.contractYears <= 1;
    const nextYears: 1 | 2 | 3 =
      yp.contractYears === 3 ? 2 : yp.contractYears === 2 ? 1 : 1;

    const agedBase = resetPlayerForNewSeason(yp, nextYears, archiveMeta, {
      ...development,
      youthLevel: team.facilities?.youthLevel ?? 1,
      isYouthSquad: true,
    });
    // Dopo 1 stagione nelle giovanili del club, il giocatore diventa "formato" nel paese del club
    const agedWithFormation: Player = {
      ...agedBase,
      formationCountry: clubFormationCountry ?? agedBase.formationCountry,
      isItalianFormation:
        agedBase.isItalianFormation || clubFormationCountry === 'ITA',
    };

    let keepInYouth = !isExpiring;
    if (isExpiring) {
      if (isUser) {
        if (ctx.options?.userRetainYouthIds) {
          keepInYouth = ctx.options.userRetainYouthIds.has(yp.id);
        } else {
          // Retrocompatibilità quando chiamato senza modale: non rinnova automaticamente
          keepInYouth = false;
        }
      } else {
        // CPU: tiene al massimo 2 prospetti U20 con buon potenziale, gli altri vanno in Free Agency
        const highUpside =
          yp.age <= 19 &&
          (yp.potential ?? yp.overall) >= getLeagueConfig(nextLeagueId).avgOverall - 2 &&
          cpuExpiringYouthKept < 2;
        if (highUpside) {
          keepInYouth = true;
          cpuExpiringYouthKept += 1;
        } else {
          keepInYouth = false;
        }
      }
    }

    // Per le CPU, chi supera i 21 anni esce comunque dal settore giovanile verso la Free Agency
    if (!isUser && agedWithFormation.age >= 22) {
      keepInYouth = false;
    }

    if (keepInYouth) {
      agedYouth.push({
        ...agedWithFormation,
        buyoutClause: Math.round(agedWithFormation.salary * nextYears * 0.65),
      });
    } else {
      departures.freeAgents.push({
        ...agedWithFormation,
        contractYears: 1,
        lastLeague: team.leagueId ?? nextLeagueId,
        individualFocus: 'Nessuno',
        trainingProgram: null,
        sixMonthExitClause: undefined,
        contractSignedDate: undefined,
        rosterSlot: 'reserve',
        targetMinutes: 0,
      });
      if (isUser) {
        departures.releasedUserPlayers.push(`${shortPlayerName(yp)} (U19)`);
      }
    }
  }
  return agedYouth;
}

/** Leva annuale di nuovi giovani, con il bonus dell'albero abilità per il club dell'utente. */
export function createYouthIntake(season: TeamSeason): Player[] {
  const { ctx, team, nextLeagueId, nextPrestige, treeBonuses } = season;
  const intake = generateYouthIntakePlayers(
    nextPrestige,
    2,
    ctx.nextSeasonYear,
    team.facilities?.youthLevel ?? 1,
    nextLeagueId,
    team.id
  );
  const ovrBonus = treeBonuses?.youthIntakeOvrBonus ?? 0;
  if (ovrBonus <= 0) return intake;
  return intake.map((yp) => {
    const nextOvr = Math.min(78, yp.overall + ovrBonus);
    return {
      ...yp,
      overall: nextOvr,
      potential: Math.max(nextOvr, yp.potential ?? nextOvr),
    };
  });
}
