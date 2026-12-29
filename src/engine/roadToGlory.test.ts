import { describe, expect, it } from 'vitest';
import { generateLeagueTeams } from '../data/generator';
import { useGameStore } from '../store/gameStore';
import { computeNextSeasonPrestige } from './clubPrestigeEngine';
import { createInitialEuroCompetitions, reassignItalianEuroCupSpots } from './competitionsEngine';
import {
  applyRoadToGloryPlayerEdit,
  buildCustomRoadToGloryTeam,
  generateRoadToGloryStarterRoster,
} from './customClubEngine';
import { getArenaExpansionOffer, rescaleTicketPriceForLeague } from './facilitiesEngine';
import { calculateOverall } from './ratings';

const teams = generateLeagueTeams();

describe('Road to Glory: creazione del club', () => {
  it('tiene coerenti data di nascita, overall e ruoli quando si modifica un giocatore', () => {
    const player = generateRoadToGloryStarterRoster('balanced').roster[0];
    const older = applyRoadToGloryPlayerEdit(player, { age: 31 });
    expect(older.birthDate.endsWith(`/${2026 - 31}`)).toBe(true);
    expect(older.birthDate).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);

    const target = player.primaryPosition === 'C' ? 'PG' : 'C';
    const moved = applyRoadToGloryPlayerEdit(player, { primaryPosition: target });
    expect(moved.overall).toBe(calculateOverall(player.attributes, target));
    expect(moved.secondaryPosition).not.toBe(target);
  });

  it('corregge nomi vuoti e numeri doppi, e la Start-up nasce giovane', () => {
    const generated = generateRoadToGloryStarterRoster('startup');
    expect(generated.roster.every((p) => p.age >= 19 && p.age <= 25)).toBe(true);

    const club = buildCustomRoadToGloryTeam({
      config: {
        name: 'Test',
        shortName: 'TST',
        city: 'Bologna',
        arena: 'PalaTest',
        primaryColor: '#000000',
        secondaryColor: '#ffffff',
        profileId: 'startup',
        roster: generated.roster.map((p) => ({ ...p, jerseyNumber: 99, firstName: ' ', lastName: '' })),
        youthRoster: generated.youthRoster,
      },
      templateB2Team: teams.find((t) => t.leagueId === 'ITA_B2_A')!,
    });
    const everyone = [...club.roster, ...club.youthRoster!];
    expect(new Set(everyone.map((p) => p.jerseyNumber)).size).toBe(everyone.length);
    expect(everyone.every((p) => p.firstName.trim() && p.lastName.trim())).toBe(true);
  });
});

describe('Road to Glory: salita fino all’Europa', () => {
  it('qualifica in EuroCup chi arriva in alto in LBA senza cambiare il numero di posti', () => {
    const lba = teams.filter((t) => t.leagueId === 'ITA_LBA');
    const newcomer = lba.find((t) => !t.euroCup)!;
    const lastEc = lba.filter((t) => t.euroCup === 'EC').at(-1)!;
    const order = [
      newcomer.id,
      ...lba.filter((t) => t !== newcomer && t !== lastEc).map((t) => t.id),
      lastEc.id,
    ];
    const next = reassignItalianEuroCupSpots(teams, order);
    const count = (list: typeof teams, cup: 'EL' | 'EC') =>
      list.filter((t) => t.euroCup === cup).length;

    expect(next.find((t) => t.id === newcomer.id)!.euroCup).toBe('EC');
    expect(next.find((t) => t.id === lastEc.id)!.euroCup).toBeUndefined();
    expect(count(next, 'EC')).toBe(count(teams, 'EC'));
    expect(count(next, 'EL')).toBe(count(teams, 'EL'));
    const euro = createInitialEuroCompetitions(next, 2027);
    expect(euro.EC.standings.some((r) => r.teamId === newcomer.id)).toBe(true);
    expect(euro.EC.standings).toHaveLength(32);
    expect(euro.EL.standings).toHaveLength(20);
  });

  it('toglie il posto europeo a chi retrocede dalla LBA', () => {
    const relegated = teams.find((t) => t.leagueId === 'ITA_LBA' && t.euroCup === 'EC')!;
    const order = teams.filter((t) => t.leagueId === 'ITA_LBA').map((t) => t.id);
    const next = reassignItalianEuroCupSpots(
      teams.map((t) => (t.id === relegated.id ? { ...t, leagueId: 'ITA_A2' as const } : t)),
      order
    );
    expect(next.find((t) => t.id === relegated.id)!.euroCup).toBeUndefined();
  });

  it('adegua il prezzo del biglietto alla nuova categoria', () => {
    expect(rescaleTicketPriceForLeague(8, 'ITA_B2_F', 'ITA_B')).toBe(11);
    expect(rescaleTicketPriceForLeague(15, 'ITA_A2', 'ITA_LBA')).toBe(24);
    expect(rescaleTicketPriceForLeague(9, 'ITA_B2_A', 'ITA_B2_C')).toBe(9);
  });
});

describe('Prestigio legato ai risultati', () => {
  const base = {
    prestige: 60,
    isPromoted: false,
    isRelegated: false,
    finalRank: 16,
    expectedRank: 16,
    totalTeams: 16,
    wonLeague: false,
    nationalCupsWon: 0,
    wonEuroLeague: false,
    wonEuroCup: false,
  };

  it('premia chi supera le attese e punisce chi le delude', () => {
    expect(computeNextSeasonPrestige(base)).toBe(60);
    expect(computeNextSeasonPrestige({ ...base, finalRank: 1, wonLeague: true })).toBe(66);
    expect(computeNextSeasonPrestige({ ...base, expectedRank: 1 })).toBe(56);
    expect(computeNextSeasonPrestige({ ...base, isPromoted: true, finalRank: 1 })).toBe(65);
    expect(computeNextSeasonPrestige({ ...base, isRelegated: true })).toBe(56);
  });

  it('resta tra 35 e 98', () => {
    const top = { ...base, prestige: 97, finalRank: 1, expectedRank: 1, wonEuroLeague: true };
    expect(computeNextSeasonPrestige(top)).toBe(98);
    expect(computeNextSeasonPrestige({ ...base, prestige: 36, isRelegated: true })).toBe(35);
  });
});

describe('Ampliamento del palazzetto', () => {
  const club = { arenaCapacity: 1700, leagueId: 'ITA_A2' as const, facilities: undefined };

  it('porta il palazzetto allo standard della categoria', () => {
    const offer = getArenaExpansionOffer(club)!;
    expect(offer.newCapacity).toBe(3250);
    expect(offer.cost).toBeGreaterThan(0);
    expect(getArenaExpansionOffer(club, 10)!.cost).toBeLessThan(offer.cost);
    expect(getArenaExpansionOffer({ ...club, arenaCapacity: 3250 })).toBeUndefined();
  });

  it('scala il costo dalla Cassa e aumenta i posti', async () => {
    const state = () => useGameStore.getState();
    const team = teams.find((t) => t.leagueId === 'ITA_A2')!;
    await state().startNewCareer(team.id, 'Coach Test', 'arena');
    const setClub = (cash: number) => {
      const career = state().career!;
      useGameStore.setState({
        career: {
          ...career,
          teams: career.teams.map((t) =>
            t.id === team.id ? { ...t, arenaCapacity: 1700, cash } : t
          ),
        },
      });
    };
    const club = () => state().career!.teams.find((t) => t.id === team.id)!;

    setClub(1_000);
    expect(state().expandArena().ok).toBe(false);
    expect(club().arenaCapacity).toBe(1700);

    setClub(1_000_000);
    const cost = getArenaExpansionOffer(club())!.cost;
    expect(state().expandArena().ok).toBe(true);
    expect(club().arenaCapacity).toBe(3250);
    expect(club().cash).toBe(1_000_000 - cost);
    expect(state().expandArena().ok).toBe(false);
  });
});
