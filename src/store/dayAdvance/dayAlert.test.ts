import { describe, expect, it } from 'vitest';
import { LeagueId } from '../../types';
import { ALL_TEAM_TEMPLATES } from '../../data/teams';
import { useGameStore } from '../gameStore';
import { buildDayAlert } from './dayAlert';
import { DayState } from './dayState';

const dayIn = (userLeagueId: LeagueId, phase: 'playoffs' | 'finished') =>
  ({
    nextDate: '2027-05-10',
    isFastSim: true,
    career: { phase: 'regular' },
    phase,
    userLeagueId,
    championTeamId: 'squadra',
    teams: [{ id: 'squadra', name: 'Pesaro Basket' }],
  }) as unknown as DayState;

describe('Avvisi sui playoff', () => {
  it('parla di Scudetto solo in LBA', () => {
    expect(buildDayAlert(dayIn('ITA_LBA', 'playoffs'), false)?.title).toBe(
      'Iniziano i Playoff Scudetto!'
    );
    expect(buildDayAlert(dayIn('ITA_LBA', 'finished'), false)?.message).toBe(
      "I Playoff Scudetto sono terminati. Campione d'Italia: Pesaro Basket."
    );
  });

  it('negli altri campionati usa il nome della lega o della conference', () => {
    expect(buildDayAlert(dayIn('ITA_A2', 'playoffs'), false)?.title).toBe(
      'Iniziano i Playoff Serie A2!'
    );
    expect(buildDayAlert(dayIn('ESP_ACB', 'finished'), false)?.message).toBe(
      'I Playoff Liga Endesa (ACB) sono terminati. Vincitrice: Pesaro Basket.'
    );
    expect(buildDayAlert(dayIn('ITA_B2_D', 'finished'), false)?.message).toBe(
      'I Playoff Serie B2 (Conference Centro) sono terminati. Vincitrice: Pesaro Basket.'
    );
  });
});

describe('Simulazione rapida senza squadra', () => {
  it('prosegue dopo le dimissioni con gli avvisi attivi', async () => {
    const store = useGameStore;
    await store.getState().startNewCareer(ALL_TEAM_TEMPLATES[0].id, 'Test', 'test-dimissioni');
    expect(store.getState().resignToObserver().ok).toBe(true);
    expect(store.getState().career?.ignoreFastSimAlerts).toBeFalsy();
    const start = store.getState().career!.currentDate!;
    for (let i = 0; i < 20; i++) {
      expect(store.getState().advanceOneDay(true).advanced).toBe(true);
    }
    expect(store.getState().career!.currentDate! > start).toBe(true);
  });
});
