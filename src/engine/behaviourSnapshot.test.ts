import { describe, expect, it } from 'vitest';
import { LEAGUES } from '../data/teams';
import {
  advanceDays,
  career,
  describeCareer,
  fingerprint,
  skipToRound,
  start,
  store,
  useFrozenGame,
} from './behaviourTestKit';
import { initMatchState } from './matchState';
import { buildSeasonRecap } from './seasonRecap';
import { advanceCareerToNextSeason } from './seasonTransition';

/**
 * Rete di sicurezza del refactoring: con gli stessi numeri casuali e lo stesso orologio il gioco
 * deve dare lo stesso identico risultato. Se fallisce dopo una modifica che NON doveva cambiare il
 * gioco, c'è un errore. Se il cambiamento è voluto (bilanciamento, nuove regole), aggiornare con
 * `npx vitest run src/engine/behaviourSnapshot.test.ts -u`.
 * Va eseguito per intero: con `-t` i contatori di id e nomi partono diversi e il confronto fallisce.
 */

describe('Il gioco dà lo stesso risultato a parità di numeri casuali', () => {
  useFrozenGame();

  it('prime settimane e partita live in LBA', async () => {
    await start('ITA_LBA', 11);
    advanceDays(10);
    const c = career();
    const game = c.schedule.find(
      (g) =>
        !g.played &&
        g.round === c.currentRound &&
        (g.homeTeamId === c.userTeamId || g.awayTeamId === c.userTeamId)
    )!;
    const home = c.teams.find((t) => t.id === game.homeTeamId)!;
    const away = c.teams.find((t) => t.id === game.awayTeamId)!;
    store.setState({ liveMatch: initMatchState(game.id, game.round, home, away) });
    store.getState().simulateLiveMatchToEnd();
    store.getState().completeLiveMatchAndAdvance();
    expect(career().schedule.find((g) => g.id === game.id)?.played).toBe(true);
    advanceDays(8);
    expect(describeCareer(career())).toMatchSnapshot();
  }, 60000);

  it.each([
    ['ITA_LBA', 21],
    ['ITA_B2_A', 22],
  ])('ultima giornata, playoff e stagione nuova in %s', async (leagueId, seed) => {
    await start(leagueId, seed);
    skipToRound();
    advanceDays(120);
    expect(career().phase).toBe('finished');
    expect(describeCareer(career())).toMatchSnapshot('fine stagione');
    const own = career().teams.find((t) => t.id === career().userTeamId)!;
    const transition = advanceCareerToNextSeason(career(), {
      userRetainPlayerIds: new Set(own.roster.map((p) => p.id)),
    });
    const { nextCareer, ...recap } = transition;
    // Il riepilogo mostra campione e premi del campionato dell'utente, non sempre quelli della LBA
    // (in B2 i playoff sono di conference: il campione può venire dal girone gemello)
    const champion = career().teams.find((t) => t.id === career().championTeamId)!;
    expect(buildSeasonRecap(career(), transition)).toMatchObject({
      userLeagueId: leagueId,
      leagueName: LEAGUES.find((l) => l.id === leagueId)!.name,
      championTeamName: champion.name,
    });
    expect(describeCareer(nextCareer)).toMatchSnapshot('stagione nuova');
    expect(fingerprint(recap)).toMatchSnapshot('riepilogo');
    store.setState({ career: nextCareer });
    advanceDays(100);
    expect(career().phase).toBe('regular');
    expect(describeCareer(career())).toMatchSnapshot('estate e prime giornate');
  }, 60000);
});
