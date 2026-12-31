import {
  Award,
  BarChart3,
  Binoculars,
  Building2,
  CalendarDays,
  Coins,
  Dumbbell,
  Globe2,
  LayoutDashboard,
  type LucideIcon,
  Mail,
  Shield,
  Sliders,
  UserCog,
  Users,
} from 'lucide-react';
import type { DashboardTab } from '../../store/storeTypes';

export interface NavTab {
  tab: DashboardTab;
  label: string;
}

/** Una voce del menu laterale. Con più schermate, diventano schede nel titolo della pagina. */
export interface NavSection {
  key: string;
  label: string;
  icon: LucideIcon;
  tabs: NavTab[];
}

export interface NavGroup {
  label: string;
  sections: NavSection[];
}

const single = (tab: DashboardTab, label: string, icon: LucideIcon): NavSection => ({
  key: tab,
  label,
  icon,
  tabs: [{ tab, label }],
});

const FREE_AGENTS: NavTab = { tab: 'free_agents', label: 'Svincolati' };
const SEARCH: NavTab = { tab: 'search', label: 'Ricerca' };

const LEAGUE_SECTIONS: NavSection[] = [
  {
    key: 'league',
    label: 'Campionato',
    icon: CalendarDays,
    tabs: [
      { tab: 'calendar', label: 'Calendario' },
      { tab: 'standings', label: 'Classifiche' },
      { tab: 'playoffs_hub', label: 'Playoff' },
    ],
  },
  single('euro_cups', 'Coppe', Globe2),
  single('stats_center', 'Statistiche', BarChart3),
  single('opponents', 'Squadre', Shield),
  single('awards', "Albo d'Oro", Award),
];

const COACH_GROUPS: NavGroup[] = [
  {
    label: 'Allenatore',
    sections: [
      single('office', 'Ufficio', LayoutDashboard),
      single('messages', 'Mail & Colloqui', Mail),
    ],
  },
  {
    label: 'Il tuo club',
    sections: [
      {
        key: 'roster',
        label: 'Roster',
        icon: Users,
        tabs: [
          { tab: 'roster', label: 'Giocatori' },
          { tab: 'rotations', label: 'Rotazioni' },
        ],
      },
      single('tactics', 'Tattiche', Sliders),
      single('training', 'Allenamento', Dumbbell),
      single('staff', 'Staff', UserCog),
      {
        key: 'market',
        label: 'Mercato',
        icon: Binoculars,
        tabs: [{ tab: 'market', label: 'Trattative' }, FREE_AGENTS, SEARCH],
      },
      single('finances', 'Finanze', Coins),
      single('facilities', 'Club', Building2),
    ],
  },
  { label: 'Competizioni', sections: LEAGUE_SECTIONS },
];

/** In simulazione non c'è un club da gestire: il Mercato mostra i movimenti di tutti. */
const OBSERVER_GROUPS: NavGroup[] = [
  { label: 'Competizioni', sections: LEAGUE_SECTIONS },
  {
    label: 'Giocatori',
    sections: [
      {
        key: 'market',
        label: 'Mercato',
        icon: Binoculars,
        tabs: [{ tab: 'transfers', label: 'Movimenti' }, FREE_AGENTS, SEARCH],
      },
    ],
  },
];

export function getNavGroups(isObserver: boolean): NavGroup[] {
  return isObserver ? OBSERVER_GROUPS : COACH_GROUPS;
}

/** Sezione a cui appartiene una schermata, con ripiego sull'altra modalità. */
export function getNavSection(tab: DashboardTab, isObserver: boolean): NavSection | undefined {
  return [...getNavGroups(isObserver), ...getNavGroups(!isObserver)]
    .flatMap((group) => group.sections)
    .find((section) => section.tabs.some((t) => t.tab === tab));
}
