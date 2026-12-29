import { describe, expect, it } from 'vitest';
import { CareerSave, IncomingTradeProposal, Player, Team } from '../types';
import {
  career,
  describeCareer,
  fingerprint,
  skipToRound,
  start,
  store,
  useFrozenGame,
} from './behaviourTestKit';

/**
 * Stessa rete di sicurezza di `behaviourSnapshot.test.ts`, per le partite giocate dal vivo e per
 * tutte le azioni di mercato dell'utente. Anche questo file va eseguito per intero.
 */

const game = () => store.getState();
const userTeam = () => career().teams.find((t) => t.id === career().userTeamId)!;
const patchCareer = (patch: Partial<CareerSave>) =>
  store.setState({ career: { ...career(), ...patch } });
const patchUserTeam = (patch: (team: Team) => Partial<Team>) =>
  patchCareer({
    teams: career().teams.map((t) => (t.id === career().userTeamId ? { ...t, ...patch(t) } : t)),
  });
const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

/** Gioca dal vivo la prossima partita dell'utente. Restituisce la competizione, o undefined. */
function playLive(): string | undefined {
  game().autoFixUserRoster();
  if (!game().startUserMatch().ok) return undefined;
  const match = game().liveMatch!;
  const kind = match.nationalCupId
    ? 'coppa'
    : match.euroCupId
    ? 'europa'
    : match.isPlayoff
    ? 'playoff'
    : 'campionato';
  const plays = userTeam().tactics.customPlays ?? [];
  if (plays[0]) game().callLiveSidelinePlay(plays[0].id);
  game().stepLiveMatch();
  game().userCallTimeout();
  game().updateLiveClutchSettings({ useClock: true });
  game().simulateNextQuarter();
  game().simulateLiveMatchToEnd();
  game().completeLiveMatchAndAdvance();
  return kind;
}

const screenState = () => {
  const { toast, screen, activeTab, firingContext, liveMatch } = game();
  return [toast, screen, activeTab, firingContext, liveMatch];
};

describe('Partite live e mercato danno lo stesso risultato a parità di numeri casuali', () => {
  useFrozenGame();

  it('stagione giocata dal vivo: campionato, Europa, coppa, playoff, riepilogo e amichevole', async () => {
    await start('ITA_LBA', 101, (t) => t.euroCup === 'EL');
    patchUserTeam((t) => ({ tactics: { ...t.tactics, delegateToAssistant: true } }));
    const played: string[] = [];
    const log: unknown[] = [];
    const play = (times: number) => {
      for (let i = 0; i < times; i++) {
        const kind = playLive();
        if (!kind) break;
        played.push(kind);
        log.push(screenState());
      }
    };
    play(5);
    expect(describeCareer(career())).toMatchSnapshot('prime partite');

    skipToRound(15, true);
    play(9);
    expect(describeCareer(career())).toMatchSnapshot('metà stagione');

    skipToRound(undefined, true);
    for (let i = 0; i < 90 && career().phase !== 'finished'; i++) {
      const kind = playLive();
      if (kind) {
        played.push(kind);
        log.push(screenState());
      } else game().advanceOneDay();
    }
    expect(career().phase).toBe('finished');
    expect(new Set(played)).toEqual(new Set(['campionato', 'europa', 'coppa', 'playoff']));
    expect(describeCareer(career())).toMatchSnapshot('fine stagione');
    expect(fingerprint(log)).toMatchSnapshot('schermate');

    await game().startNextSeason({ retainFirstTeamIds: userTeam().roster.map((p) => p.id) });
    expect(game().seasonRecapModalData).toMatchSnapshot('riepilogo');
    const rival = career().teams.find((t) => t.leagueId === 'ITA_LBA' && t.id !== userTeam().id)!;
    expect(game().scheduleFriendlyMatch(rival.id, '2027-08-20', true).ok).toBe(true);
    expect(game().startFriendlyMatch(career().friendlies![0].id).ok).toBe(true);
    game().simulateLiveMatchToEnd();
    game().completeLiveMatchAndAdvance();
    expect(screenState()).toMatchSnapshot('amichevole');
    expect(describeCareer(career())).toMatchSnapshot('dopo l’amichevole');
  }, 90000);

  it('esonero dopo una partita live in Serie A2', async () => {
    await start('ITA_A2', 102);
    for (let i = 0; i < 6 && !game().firingContext; i++) {
      patchCareer({ boardConfidence: 5 });
      if (!playLive()) game().advanceOneDay();
    }
    expect(game().firingContext).not.toBeNull();
    expect(screenState()).toMatchSnapshot();
    expect(describeCareer(career())).toMatchSnapshot();
  }, 60000);

  it('tutte le azioni di mercato, in stagione e in estate', async () => {
    await start('ITA_LBA', 103);
    skipToRound(8);
    const done: Record<string, number> = {};
    const log: unknown[] = [];

    const rivals = () => career().teams.filter((t) => t.id !== career().userTeamId);
    const own = () => pick(userTeam().roster);
    const role = () => pick(['Stella della squadra', 'Titolare fisso', 'Sesto uomo'] as const);
    const years = () => pick([1, 2, 3] as const);
    const generous = (p: Player) => Math.round(p.salary * (0.7 + Math.random() * 1.6));
    const clauses = () => ({
      contractOption: pick(['none', 'player_option', 'team_option'] as const),
      promotionBonus: pick([0, 10000.4]),
      titleBonus: pick([0, 20000]),
    });
    const bonus = () => pick([0, 15000]);
    const clause6 = () => pick([true, false]);

    const actions: Record<string, () => unknown> = {
      taglio: () => game().cutPlayer(own().id),
      svincolato: () => {
        const p = pick(career().freeAgents);
        return game().negotiateFreeAgent(
          p.id, generous(p), years(), role(), bonus(), clause6(), clauses()
        );
      },
      rilancio: () => {
        const offer = pick(career().pendingFreeAgentOffers ?? []);
        if (!offer) return undefined;
        return game().negotiateFreeAgent(offer.playerId, offer.offeredSalary + 9000, 2, role());
      },
      ritiro: () => {
        const offer = pick(career().pendingFreeAgentOffers ?? []);
        if (!offer) return undefined;
        game().withdrawFreeAgentOffer(offer.playerId);
        return { ok: true };
      },
      rinnovo: () => {
        const p = own();
        return game().renewPlayerContract(
          p.id, generous(p), years(), role(), bonus(), clause6(), clauses()
        );
      },
      buyout: () => {
        const team = pick(rivals());
        const p = pick([...team.roster, ...(team.youthRoster ?? [])]);
        return game().buyoutRivalPlayer(
          team.id, p.id, generous(p), years(), role(), bonus(), clause6(), clauses()
        );
      },
      uscita: () => {
        const p = pick(userTeam().roster.filter((x) => x.sixMonthExitClause));
        if (!p) return undefined;
        if (Math.random() < 0.6) {
          patchUserTeam((t) => ({
            roster: t.roster.map((x) =>
              x.id === p.id ? { ...x, contractSignedDate: '2026-01-05' } : x
            ),
          }));
        }
        return game().exerciseSixMonthExitClause(p.id);
      },
      prestito: () => {
        const team = pick(rivals());
        const p = [...team.roster].sort((a, b) => a.overall - b.overall)[0];
        return game().requestPlayerLoan(team.id, p.id, 100, pick([0, 40000]));
      },
      riscatto: () => {
        const p = pick(userTeam().roster.filter((x) => x.loanBuyoutOption));
        return p && game().exerciseLoanBuyout(p.id);
      },
      listaCessioni: () => {
        game().togglePlayerTransferList(own().id);
        return { ok: true };
      },
      listaPrestiti: () => {
        game().togglePlayerLoanList(own().id);
        return { ok: true };
      },
      rispostaOfferta: () => {
        const offer = pick(career().incomingOffers);
        if (!offer) return undefined;
        game().respondToIncomingOffer(offer.id, Math.random() < 0.6);
        return { ok: true };
      },
      controfferta: () => {
        const offer = pick(career().incomingOffers);
        return (
          offer &&
          game().counterIncomingOffer(offer.id, offer.buyoutAmount * (1 + Math.random() * 0.8))
        );
      },
      scambio: () => {
        const team = pick(rivals().filter((t) => t.leagueId === 'ITA_LBA'));
        return game().proposePlayerTrade(
          team.id, own().id, pick(team.roster).id, pick([0, 150000, -5000])
        );
      },
      propostaScambio: () => {
        const team = pick(rivals().filter((t) => t.leagueId === 'ITA_LBA'));
        const [offered, requested] = [pick(team.roster), own()];
        const proposal: IncomingTradeProposal = {
          id: `prop_${log.length}`,
          fromTeamId: team.id,
          fromTeamName: team.name,
          fromTeamShort: team.shortName,
          offeredPlayerId: offered.id,
          offeredPlayerName: offered.lastName,
          offeredPlayerPosition: offered.primaryPosition,
          offeredPlayerOverall: offered.overall,
          offeredPlayerAge: offered.age,
          offeredPlayerSalary: offered.salary,
          requestedPlayerId: requested.id,
          requestedPlayerName: requested.lastName,
          requestedPlayerOverall: requested.overall,
          cashAdjustment: pick([0, 30000, -30000]),
          reason: '',
          createdDate: career().currentDate!,
        };
        patchCareer({ incomingTradeProposals: [proposal] });
        return game().respondToIncomingTradeProposal(proposal.id, Math.random() < 0.8);
      },
    };

    const trade = (rounds: number) => {
      for (let i = 0; i < rounds; i++) {
        for (const [name, act] of Object.entries(actions)) {
          patchUserTeam((t) => ({ budget: Math.max(t.budget, 9_000_000) }));
          const before = career();
          const result = act() as { ok?: boolean; accepted?: boolean } | undefined;
          if (career() !== before && result?.ok !== false && result?.accepted !== false) {
            done[name] = (done[name] ?? 0) + 1;
          }
          log.push([name, result, game().toast]);
        }
      }
    };
    trade(25);
    expect(describeCareer(career())).toMatchSnapshot('in stagione');
    patchCareer({ phase: 'offseason', currentDate: '2027-07-10' });
    trade(15);
    expect(describeCareer(career())).toMatchSnapshot('in estate');
    expect(fingerprint(log)).toMatchSnapshot('risposte');
    // Ogni azione deve essere riuscita almeno una volta, altrimenti non sarebbe controllata
    expect(Object.keys(actions).filter((name) => !done[name])).toEqual([]);
  }, 60000);
});
