import type { Nationality } from '../types';
import type { RawTeamSeed } from './teams';

/** ABA League (Lega Adriatica) 2026/27: 20 club di 8 paesi più Dubai, divisi in due gironi. */
export const ABA_LEAGUE_ID = 'ADR_ABA';

/** Gironi ufficiali 2026/27; dalla seconda stagione si sorteggiano. */
export const ABA_OFFICIAL_GROUPS: Record<'A' | 'B', string[]> = {
  A: [
    'adr_borac_cacak',
    'eur_buducnost',
    'eur_cedevita_olimpija',
    'adr_cibona',
    'eur_crvena_zvezda',
    'adr_fmp',
    'adr_igokea',
    'adr_krka',
    'adr_siroki',
    'adr_slovan_bratislava',
  ],
  B: [
    'eur_bosna_sarajevo',
    'eur_dubai',
    'adr_mega',
    'eur_partizan',
    'adr_ilirija',
    'adr_sc_derby',
    'adr_spartak_subotica',
    'eur_cluj_napoca',
    'adr_vienna',
    'adr_zadar',
  ],
};

interface AbaClubInfo {
  /** Paese del club: decide chi è di formazione locale. Dubai non ha un vivaio nazionale nel gioco. */
  country?: Nationality;
  coach: { firstName: string; lastName: string; nationality: Nationality };
}

const coach = (firstName: string, lastName: string, nationality: Nationality) => ({
  firstName,
  lastName,
  nationality,
});

const ABA_CLUBS: Record<string, AbaClubInfo> = {
  adr_borac_cacak: { country: 'SRB', coach: coach('Saša', 'Ocokoljić', 'SRB') },
  eur_buducnost: { country: 'MNE', coach: coach('Andrej', 'Žakelj', 'SLO') },
  eur_cedevita_olimpija: { country: 'SLO', coach: coach('Zvezdan', 'Mitrović', 'MNE') },
  adr_cibona: { country: 'CRO', coach: coach('Ivan', 'Tomas', 'CRO') },
  eur_crvena_zvezda: { country: 'SRB', coach: coach('Ibon', 'Navarro', 'ESP') },
  adr_fmp: { country: 'SRB', coach: coach('Miloš', 'Obrenović', 'SRB') },
  adr_igokea: { country: 'BIH', coach: coach('Nenad', 'Stefanović', 'SRB') },
  adr_krka: { country: 'SLO', coach: coach('Domen', 'Zevnik', 'SLO') },
  adr_siroki: { country: 'BIH', coach: coach('Marijan', 'Bagarić', 'BIH') },
  adr_slovan_bratislava: { country: 'SVK', coach: coach('Dejan', 'Jakara', 'SLO') },
  eur_bosna_sarajevo: { country: 'BIH', coach: coach('Dario', 'Gjergja', 'CRO') },
  eur_dubai: { coach: coach('Xavi', 'Pascual', 'ESP') },
  adr_mega: { country: 'SRB', coach: coach('Vule', 'Avdalović', 'SRB') },
  eur_partizan: { country: 'SRB', coach: coach('Joan', 'Peñarroya', 'ESP') },
  adr_ilirija: { country: 'SLO', coach: coach('Gašper', 'Okorn', 'SLO') },
  adr_sc_derby: { country: 'MNE', coach: coach('Petar', 'Mijović', 'MNE') },
  adr_spartak_subotica: { country: 'SRB', coach: coach('Vladimir', 'Jovanović', 'SRB') },
  eur_cluj_napoca: { country: 'ROU', coach: coach('Mihai', 'Silvășan', 'ROU') },
  adr_vienna: { country: 'AUT', coach: coach('Dragan', 'Bajić', 'BIH') },
  adr_zadar: { country: 'CRO', coach: coach('Stipe', 'Modrić', 'CRO') },
};

/** Nel campionato è locale chi viene da uno dei paesi rappresentati. */
export const ABA_NATIONALITIES: ReadonlySet<Nationality> = new Set<Nationality>([
  'SRB',
  'CRO',
  'SLO',
  'BIH',
  'MNE',
  'ROU',
  'SVK',
  'AUT',
]);

export function getAbaClubCountry(teamId?: string): Nationality {
  return (teamId && ABA_CLUBS[teamId]?.country) || 'SRB';
}

export function getAbaClubCoach(teamId: string): AbaClubInfo['coach'] | undefined {
  return ABA_CLUBS[teamId]?.coach;
}

/** Club nuovi: palazzetti e capienze reali, budget e prestigio stimati sul livello della rosa. */
export const ABA_NEW_TEAMS: RawTeamSeed[] = [
  { id: 'adr_spartak_subotica', shortName: 'SPA', name: 'Spartak Office Shoes Subotica', city: 'Subotica', arena: 'Hala Dudova Šuma', arenaCapacity: 2000, budget: 3400000, prestige: 75, colors: ['#1D4ED8', '#FFFFFF'] },
  { id: 'adr_zadar', shortName: 'ZAD', name: 'KK Zadar', city: 'Zara', arena: 'Dvorana Krešimir Ćosić', arenaCapacity: 7997, budget: 3400000, prestige: 75, colors: ['#1E3A8A', '#FFFFFF'] },
  { id: 'adr_igokea', shortName: 'IGO', name: 'Igokea m:tel', city: 'Aleksandrovac', arena: 'Dvorana Laktaši', arenaCapacity: 3050, budget: 3200000, prestige: 74, colors: ['#1E40AF', '#DC2626'] },
  { id: 'adr_slovan_bratislava', shortName: 'SLB', name: 'Slovan Bratislava', city: 'Bratislava', arena: 'Gopass Arena', arenaCapacity: 3200, budget: 3000000, prestige: 72, colors: ['#38BDF8', '#FFFFFF'] },
  { id: 'adr_cibona', shortName: 'CIB', name: 'Cibona Zagabria', city: 'Zagabria', arena: 'Dvorana Dražen Petrović', arenaCapacity: 5400, budget: 2900000, prestige: 73, colors: ['#1E3A8A', '#DC2626'] },
  { id: 'adr_krka', shortName: 'KRK', name: 'Krka Novo Mesto', city: 'Novo Mesto', arena: 'Dvorana Leon Štukelj', arenaCapacity: 2500, budget: 2700000, prestige: 71, colors: ['#15803D', '#FFFFFF'] },
  { id: 'adr_vienna', shortName: 'VIE', name: 'BC Vienna', city: 'Vienna', arena: 'BC Vienna Arena', arenaCapacity: 1399, budget: 2700000, prestige: 70, colors: ['#111827', '#F59E0B'] },
  { id: 'adr_mega', shortName: 'MEG', name: 'Mega Superbet Belgrado', city: 'Belgrado', arena: 'Hala Ranko Žeravica', arenaCapacity: 5000, budget: 2500000, prestige: 70, colors: ['#DB2777', '#FFFFFF'] },
  { id: 'adr_siroki', shortName: 'SIR', name: 'HKK Široki TT Kabeli', city: 'Široki Brijeg', arena: 'Dvorana Pecara', arenaCapacity: 4500, budget: 2500000, prestige: 69, colors: ['#1D4ED8', '#FACC15'] },
  { id: 'adr_fmp', shortName: 'FMP', name: 'FMP MrBit Belgrado', city: 'Belgrado', arena: 'Hala Železnik', arenaCapacity: 3000, budget: 2500000, prestige: 69, colors: ['#1E40AF', '#FFFFFF'] },
  { id: 'adr_sc_derby', shortName: 'SCD', name: 'SC Derby Podgorica', city: 'Podgorica', arena: 'Morača Sports Center', arenaCapacity: 6000, budget: 2400000, prestige: 68, colors: ['#DC2626', '#111827'] },
  { id: 'adr_borac_cacak', shortName: 'BRC', name: 'Borac Mozzart Čačak', city: 'Čačak', arena: 'Dvorana Borac', arenaCapacity: 4000, budget: 2300000, prestige: 67, colors: ['#B91C1C', '#FFFFFF'] },
  { id: 'adr_ilirija', shortName: 'ILI', name: 'Perspektiva Ilirija Ljubljana', city: 'Lubiana', arena: 'Dvorana Tivoli', arenaCapacity: 6800, budget: 2300000, prestige: 67, colors: ['#15803D', '#FFFFFF'] },
];
