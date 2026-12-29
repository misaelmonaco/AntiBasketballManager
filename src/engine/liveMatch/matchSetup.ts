import { CareerSave, MatchState, Team } from '../../types';
import { computeAssistantTactics } from '../assistantCoachTactics';
import { buildUnrestrictedEuroTeam, getNextUserEuroMatch } from '../competitionsEngine';
import { initMatchState } from '../matchSimulator';
import { getNextUserNationalCupMatch } from '../nationalCupEngine';
import { validateRoster6Plus6 } from '../ratings';
import { getNextPlayoffGameTeams } from '../seasonEngine';

export type MatchSetup =
  | {
      ok: true;
      career: CareerSave;
      match: MatchState;
      /** Riepilogo del vice, se ha preparato lui la partita */
      assistantSummary?: string;
    }
  | { ok: false; error: string; needsRosterFix?: boolean };

const fail = (error: string, needsRosterFix?: boolean): MatchSetup => ({
  ok: false,
  error,
  needsRosterFix,
});

function checkRoster(...args: Parameters<typeof validateRoster6Plus6>): MatchSetup | undefined {
  const validation = validateRoster6Plus6(...args);
  return validation.valid ? undefined : fail(validation.errors[0], true);
}

const checkDomesticRoster = (team: Team) =>
  checkRoster(team.roster, team.leagueId, team.lbaRosterFormat);

/**
 * Trova le due squadre, fa preparare le tattiche al vice se l'utente le ha delegate e crea la
 * partita.
 */
function setUpMatch(
  career: CareerSave,
  userTeam: Team,
  { homeTeamId, awayTeamId }: { homeTeamId: string; awayTeamId: string },
  createMatch: (home: Team, away: Team) => MatchState
): MatchSetup | undefined {
  const opponentId = homeTeamId === userTeam.id ? awayTeamId : homeTeamId;
  const opponent = career.teams.find((t) => t.id === opponentId);
  if (!opponent) return undefined;

  let ready = userTeam;
  let nextCareer = career;
  let assistantSummary: string | undefined;
  if (userTeam.tactics.delegateToAssistant) {
    const { tactics, summary } = computeAssistantTactics(userTeam, opponent);
    ready = { ...userTeam, tactics };
    assistantSummary = summary;
    nextCareer = {
      ...career,
      teams: career.teams.map((t) => (t.id === userTeam.id ? ready : t)),
    };
  }
  const match =
    homeTeamId === userTeam.id ? createMatch(ready, opponent) : createMatch(opponent, ready);
  return { ok: true, career: nextCareer, match, assistantSummary };
}

/** Le Coppe Nazionali usano le stesse regole di referto del campionato domestico. */
function setUpNationalCupMatch(
  career: CareerSave,
  userTeam: Team,
  next: NonNullable<ReturnType<typeof getNextUserNationalCupMatch>>
): MatchSetup {
  return (
    checkDomesticRoster(userTeam) ??
    setUpMatch(career, userTeam, next.match, (home, away) => ({
      ...initMatchState(next.match.id, career.currentRound, home, away, false),
      nationalCupId: next.cupId,
      nationalCupMatchId: next.match.id,
      nationalCupMatchDate: next.match.date,
      nationalCupName: next.cupName,
      nationalCupStage: next.match.stage,
    })) ??
    fail('Squadre della partita di Coppa Nazionale non trovate.')
  );
}

function setUpEuroMatch(
  career: CareerSave,
  userTeam: Team,
  next: NonNullable<ReturnType<typeof getNextUserEuroMatch>>
): MatchSetup {
  const forEurope = (team: Team) =>
    team.id === userTeam.id ? team : buildUnrestrictedEuroTeam(team);
  return (
    checkRoster(userTeam.roster, 'EUR_REST', '6+6') ??
    setUpMatch(career, userTeam, next.match, (home, away) => ({
      ...initMatchState(next.match.id, next.match.round, forEurope(home), forEurope(away), false),
      euroCupId: next.compId,
      euroMatchId: next.match.id,
      euroMatchDate: next.match.date,
    })) ??
    fail('Squadre della partita europea non trovate.')
  );
}

function setUpRegularMatch(career: CareerSave, userTeam: Team): MatchSetup {
  const game = career.schedule.find(
    (g) =>
      g.round === career.currentRound &&
      !g.played &&
      (g.homeTeamId === userTeam.id || g.awayTeamId === userTeam.id)
  );
  return (
    (game &&
      setUpMatch(career, userTeam, game, (home, away) =>
        initMatchState(game.id, game.round, home, away, false)
      )) ??
    fail('Nessuna partita trovata per questa giornata.')
  );
}

function setUpPlayoffMatch(career: CareerSave, userTeam: Team): MatchSetup {
  const allSeries = career.lbaPlayout
    ? [...career.playoffs, career.lbaPlayout]
    : career.playoffs;
  const series = allSeries.find(
    (s) => !s.winnerId && (s.higherSeedId === userTeam.id || s.lowerSeedId === userTeam.id)
  );
  return (
    (series &&
      setUpMatch(career, userTeam, getNextPlayoffGameTeams(series), (home, away) =>
        initMatchState(
          `${series.id}_g${series.games.length + 1}`,
          career.currentRound,
          home,
          away,
          true,
          series.id
        )
      )) ??
    fail('La tua squadra non ha serie playoff/playout attive.')
  );
}

/**
 * Prepara la prossima partita dell'utente: prima Coppa Nazionale o Europa se in programma (la più
 * vicina, a parità di data la coppa), altrimenti campionato o playoff.
 */
export function prepareUserMatch(career: CareerSave): MatchSetup {
  if (career.phase === 'offseason') {
    return fail(
      'Sei in Offseason: completa il mercato e avvia la Regular Season prima di giocare.',
      true
    );
  }
  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  if (!userTeam) return fail('Squadra utente non trovata.');

  const nextCup = getNextUserNationalCupMatch(career);
  const nextEuro = getNextUserEuroMatch(career);
  if (nextCup && (!nextEuro || (nextCup.match.date ?? '') <= (nextEuro.match.date ?? ''))) {
    return setUpNationalCupMatch(career, userTeam, nextCup);
  }
  if (nextEuro) return setUpEuroMatch(career, userTeam, nextEuro);

  const rosterIssue = checkDomesticRoster(userTeam);
  if (rosterIssue) return rosterIssue;
  if (career.phase === 'regular') return setUpRegularMatch(career, userTeam);
  if (career.phase === 'playoffs') return setUpPlayoffMatch(career, userTeam);
  return fail('La stagione è conclusa.');
}

export function prepareFriendlyMatch(career: CareerSave, friendlyId: string): MatchSetup {
  if (career.phase !== 'offseason') {
    return fail('Le amichevoli si giocano solo in pre-stagione.');
  }
  const friendly = (career.friendlies ?? []).find((f) => f.id === friendlyId && !f.played);
  if (!friendly) return fail('Amichevole non trovata o già disputata.');
  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  if (!userTeam) return fail('Squadra utente non trovata.');
  if (userTeam.roster.filter((p) => p.injuryWeeks === 0).length < 5) {
    return fail('Servono almeno 5 giocatori sani per disputare un’amichevole.');
  }
  const home = career.teams.find((t) => t.id === friendly.homeTeamId)!;
  const away = career.teams.find((t) => t.id === friendly.awayTeamId)!;
  const match = initMatchState(friendly.id, 0, home, away, false);
  return { ok: true, career, match: { ...match, isFriendly: true } };
}
