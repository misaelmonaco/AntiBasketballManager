import { describe, expect, it } from 'vitest';
import type { DashboardTab } from '../../store/storeTypes';
import { getNavGroups, getNavSection } from './sections';

/** Record: una schermata nuova che non è qui non compila. */
const EVERY_TAB: Record<DashboardTab, 'both' | 'coach' | 'observer'> = {
  office: 'coach',
  messages: 'coach',
  roster: 'coach',
  rotations: 'coach',
  tactics: 'coach',
  training: 'coach',
  staff: 'coach',
  market: 'coach',
  finances: 'coach',
  facilities: 'coach',
  transfers: 'observer',
  free_agents: 'both',
  search: 'both',
  opponents: 'both',
  calendar: 'both',
  standings: 'both',
  stats_center: 'both',
  playoffs_hub: 'both',
  euro_cups: 'both',
  awards: 'both',
};

describe('Menu laterale', () => {
  it('raggiunge ogni schermata, una volta sola, in entrambe le modalità', () => {
    for (const isObserver of [false, true]) {
      const reachable = getNavGroups(isObserver)
        .flatMap((g) => g.sections)
        .flatMap((s) => s.tabs.map((t) => t.tab));
      const expected = (Object.keys(EVERY_TAB) as DashboardTab[]).filter(
        (tab) => EVERY_TAB[tab] === 'both' || EVERY_TAB[tab] === (isObserver ? 'observer' : 'coach')
      );
      expect([...reachable].sort()).toEqual(expected.sort());
    }
  });

  it('ogni schermata trova la propria sezione', () => {
    for (const tab of Object.keys(EVERY_TAB) as DashboardTab[]) {
      expect(getNavSection(tab, false)).toBeDefined();
      expect(getNavSection(tab, true)).toBeDefined();
    }
    expect(getNavSection('search', true)?.tabs[0].tab).toBe('transfers');
  });
});
