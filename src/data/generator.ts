import {
  pickArchetype,
  rollFreeAgentKind,
  rollYouthGap,
  rollYouthTierShift,
} from './playerProfiles';
import {
  LeagueId,
  MinutePriority,
  Nationality,
  NewsItem,
  Player,
  PlayerAttributes,
  PlayerPersonality,
  PlayerShortTermGoal,
  Position,
  RosterSlot,
  ScheduledGame,
  StaffMember,
  StaffRole,
  Team,
} from '../types';
import {
  adaptAttributesToOverall,
  autoFixRosterLineup,
  calculateOverall,
  getNaturalizedNationalityForPlayer,
} from '../engine/ratings';
import { computeInitialClubCash, normalizeClubFacilities } from '../engine/facilitiesEngine';
import { generateOpponentCoachForTeam } from '../engine/opponentCoachesEngine';
import { generateInitialPotential } from '../engine/playerProgressionEngine';
import {
  computeAgeFromBirthDate,
  getSeasonAgeReferenceDate,
  parseBirthDateToItalian,
} from '../engine/calendarUtils';
import { NCAA_PROSPECTS } from './ncaaFreeAgents';
import { getLeagueConfig } from './teams';
import { autoBalanceRotationMinutes } from '../engine/ratings';
import {
  CustomEditorDatabase,
  getEffectiveRosterTemplatesForTeam,
  getEffectiveTeamTemplates,
  loadEditorDatabase,
} from '../services/editorDbService';
import type { TeamTemplate } from './teams';

const ITALIAN_FIRST_NAMES = [
  'Marco', 'Niccolò', 'Alessandro', 'Matteo', 'Simone', 'Lorenzo', 'Giordano', 'Davide',
  'Federico', 'Stefano', 'Riccardo', 'Gabriele', 'Tommaso', 'Luca', 'Michele', 'Andrea',
  'Amedeo', 'Diego', 'Leonardo', 'Guglielmo', 'Pietro', 'Filippo', 'Emanuele', 'Sasha',
  'Giacomo', 'Edoardo', 'Francesco', 'Antonio', 'Giovanni', 'Samuele', 'Mattia', 'Daniele',
  'Alberto', 'Enrico', 'Paolo', 'Fabio', 'Valerio', 'Christian', 'Mirko', 'Jacopo',
  'Nicola', 'Alessio', 'Ettore', 'Claudio', 'Giulio', 'Raffaele', 'Salvatore', 'Vincenzo',
  'Cesare', 'Ruggero', 'Damiano', 'Flavio', 'Manuel', 'Ivan', 'Tiziano', 'Corrado',
  'bruno', 'Carlo', 'Elia', 'Gennaro', 'Massimo', 'Sergio', 'Umberto', 'Vittorio',
].map((n) => n.charAt(0).toUpperCase() + n.slice(1));

const ITALIAN_LAST_NAMES = [
  'Bellini', 'Moretti', 'Conti', 'Ferraro', 'Maresca', 'Caruso', 'Visconti', 'Alviti',
  'Baldasso', 'Severini', 'Cappelletti', 'Zanelli', 'Casarin', 'Rossato', 'Marchetti',
  'Lombardi', 'Rinaldi', 'Galli', 'Barbieri', 'Fontana', 'Santoro', 'Mariani', 'Colombo',
  'Esposito', 'Riccardi', 'Bianchi', 'Romano', 'Greco', 'Bruno', 'Gallo', 'De Luca',
  'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Longo', 'Leone', 'Martinelli', 'Vitale',
  'Serra', 'Coppola', 'De Santis', 'D’Angelo', 'Marino', 'Amato', 'Silvestri', 'Fabbri',
  'Sartori', 'Pellegrini', 'Palumbo', 'Sorrentino', 'Farina', 'Monti', 'Ferri', 'Bianco',
  'Neri', 'Grassi', 'Carbone', 'Giuliani', 'Benedetti', 'Barone', 'Rossetti', 'Caputo',
  'Valentini', 'Messina', 'Sala', 'Gatti', 'Orlando', 'Piras', 'Donati', 'Cattaneo',
  'Pagano', 'Ruggiero', 'Testa', 'Bernardi', 'Fiore', 'Basile', 'Sanna', 'Palmieri',
  'De Angelis', 'Mazza', 'Villa', 'Ferretti', 'Riva', 'Piazza', 'Guerra', 'bellomo',
].map((n) => n.charAt(0).toUpperCase() + n.slice(1));

const FOREIGN_POOLS: Partial<Record<Exclude<Nationality, 'ITA'>, { first: string[]; last: string[] }>> = {
  USA: {
    first: [
      'Marcus', 'Devon', 'Keenan', 'Jordan', 'Jalen', 'Darius', 'Isaiah', 'Bryce',
      'Kaleb', 'Tyler', 'Caleb', 'Malik', 'Trevon', 'Kameron', 'Devin', 'Xavier',
      'Quentin', 'Kendall', 'Trey', 'Brandon', 'Austin', 'Grant', 'Spencer', 'Jared',
      'Nolan', 'Wesley', 'Trevor', 'Derrick', 'Corey', 'Lamar',
    ],
    last: [
      'Shields', 'Evans', 'Howard', 'Thompson', 'Taylor', 'Brooks', 'Tucker', 'Mitchell',
      'Jenkins', 'Crawford', 'Reynolds', 'Patterson', 'Coleman', 'Simmons', 'Foster',
      'Bryant', 'Griffin', 'Hayes', 'Wallace', 'Barnes', 'Henderson', 'Russell', 'Powell',
      'Sanders', 'Price', 'Bennett', 'Wood', 'Watson', 'Morgan', 'Cooper',
    ],
  },
  SRB: {
    first: ['Miloš', 'Nikola', 'Nemanja', 'Bogdan', 'Stefan', 'Marko', 'Aleksa', 'Ognjen', 'Vasilije', 'Uroš', 'Filip', 'Dušan', 'Luka', 'Branko'],
    last: ['Kovačević', 'Petrović', 'Jovanović', 'Stojanović', 'Ilić', 'Marković', 'Nikolić', 'Đorđević', 'Popović', 'Stanković', 'Pavlović', 'Mitrović', 'Todorović', 'Radić'],
  },
  ESP: {
    first: [
      'Sergio', 'Álex', 'Darío', 'Alberto', 'Jaime', 'Santi', 'Willy', 'Pablo', 'Carlos', 'Oriol',
      'Ferran', 'Marc', 'Iker', 'Víctor', 'Juancho', 'Rudy', 'Ricky', 'Usman', 'Xabi', 'Joel',
    ],
    last: [
      'Martínez', 'López', 'Sánchez', 'Gómez', 'Ruiz', 'Díaz', 'Moreno', 'Alonso', 'Torres', 'Vázquez',
      'Navarro', 'Romero', 'Serrano', 'Molina', 'Fernández', 'González', 'Jiménez', 'Rubio', 'Garuba', 'Pradilla',
    ],
  },
  LTU: {
    first: ['Rokas', 'Marius', 'Ignas', 'Donatas', 'Lukas', 'Edgaras', 'Mindaugas', 'Tadas', 'Gytis', 'Dovydas', 'Arnas', 'Paulius', 'Martynas', 'Jonas'],
    last: ['Kazlauskas', 'Jankauskas', 'Petrauskas', 'Stankevičius', 'Vasiliauskas', 'Butkus', 'Kavaliauskas', 'Žukauskas', 'Urbonas', 'Šimkus', 'Kairys', 'Normantas'],
  },
  FRA: {
    first: [
      'Élie', 'Nando', 'Isaïa', 'Mathias', 'Guerschon', 'Evan', 'Théo', 'Sylvain', 'Bastien', 'Killian',
      'Hugo', 'Clément', 'Lucas', 'Antoine', 'Nicolas', 'Rudy', 'Bilal', 'Zaccharie', 'Nolan', 'Matthew',
    ],
    last: [
      'Morel', 'Laurent', 'Simon', 'Michel', 'Lefebvre', 'Leroy', 'Roux', 'David', 'Bertrand', 'Fournier',
      'Girard', 'Bonnet', 'Dupont', 'Lambert', 'Mercier', 'Blanc', 'Garnier', 'Faure', 'Andre', 'Perrin',
    ],
  },
  GER: {
    first: [
      'Maodo', 'Andreas', 'Johannes', 'Isaac', 'Moritz', 'Niels', 'Justus', 'Lukas', 'Jonas', 'Tim',
      'David', 'Philipp', 'Leon', 'Jan', 'Dennis', 'Franz', 'Oscar', 'Christian', 'Daniel', 'Malte',
    ],
    last: [
      'Weber', 'Wagner', 'Becker', 'Schäfer', 'Koch', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann',
      'Schwarz', 'Braun', 'Zimmermann', 'Krüger', 'Hoffmann', 'Hartmann', 'Lange', 'Schmitt', 'Werner', 'Krause',
    ],
  },
  ARG: {
    first: ['Facundo', 'Gabriel', 'Nicolás', 'Luca', 'Leandro', 'Patricio', 'Mateo', 'Tomás', 'Santiago', 'Agustín', 'Franco', 'Juan'],
    last: ['González', 'Rodríguez', 'Fernández', 'Pérez', 'Gutiérrez', 'Sosa', 'Álvarez', 'Acosta', 'Benítez', 'Medina', 'Castro', 'Herrera'],
  },
  GRE: {
    first: [
      'Kostas', 'Nikos', 'Georgios', 'Ioannis', 'Dimitris', 'Vasilis', 'Panagiotis', 'Giannis', 'Alexandros', 'Michalis',
      'Christos', 'Lefteris', 'Kostantinos', 'Thanasis', 'Evangelos', 'Andreas', 'Spyridon', 'Antonios', 'Petros', 'Stavros',
    ],
    last: [
      'Papadopoulos', 'Georgiou', 'Oikonomou', 'Vasileiou', 'Nikolaou', 'Pappas', 'Athanasiou', 'Karagiannis', 'Dimitriou', 'Theodorou',
      'Larentzakis', 'Mantzoukas', 'Sloukas', 'Calathes', 'Papanikolaou', 'Mitoglou', 'Papagiannis', 'Printezis', 'Spanoulis', 'Diamantidis',
    ],
  },
  SLO: {
    first: ['Klemen', 'Jaka', 'Aleksej', 'Zoran', 'Gregor', 'Žiga', 'Rok', 'Miha', 'Luka', 'Nejc', 'Jan', 'Matic'],
    last: ['Kovač', 'Horvat', 'Krajnc', 'Zupančič', 'Potočnik', 'Mlakar', 'Vidmar', 'Kos', 'Golob', 'Turk', 'Kralj', 'Božič'],
  },
  CRO: {
    first: ['Mario', 'Dario', 'Ivica', 'Roko', 'Toni', 'Luka', 'Mateo', 'Lovro', 'Filip', 'Josip', 'Ivan', 'Borna'],
    last: ['Babić', 'Kovačić', 'Vuković', 'Knežević', 'Matić', 'Božić', 'Jurić', 'Tomić', 'Barišić', 'Perković', 'Šimić', 'Pavlović'],
  },
  LAT: {
    first: ['Artūrs', 'Rihards', 'Rolands', 'Dāvis', 'Kristers', 'Andrejs', 'Jānis', 'Mārtiņš', 'Edgars', 'Kārlis', 'Toms', 'Roberts'],
    last: ['Bērziņš', 'Kalniņš', 'Ozoliņš', 'Jansons', 'Ozols', 'Liepiņš', 'Krūmiņš', 'Balodis', 'Eglītis', 'Zariņš', 'Vītols', 'Kļaviņš'],
  },
  TUR: {
    first: [
      'Alperen', 'Furkan', 'Cedi', 'Sertaç', 'Melih', 'Onuralp', 'Kenan', 'Yigit', 'Emre', 'Kerem',
      'Burak', 'Doğuş', 'Ercan', 'Tarık', 'Şehmus', 'Tolga', 'Can', 'Buğrahan', 'Sadık', 'Berk',
    ],
    last: [
      'Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan',
      'Kılıç', 'Aslan', 'Koç', 'Yüksel', 'Erdoğan', 'Aksoy', 'Güneş', 'Karahan', 'Tuncer', 'Osmani',
    ],
  },
  CAN: {
    first: ['Shai', 'Jamal', 'Andrew', 'Luguentz', 'Dwight', 'Kelly', 'Nickeil', 'Oshae', 'Dylan', 'Liam', 'Ryan', 'Noah'],
    last: ['Murray', 'Barrett', 'Brooks', 'Alexander', 'Powell', 'Joseph', 'Nembhard', 'Boucher', 'Clarke', 'Wiggins', 'Campbell', 'Stewart'],
  },
  AUS: {
    first: ['Josh', 'Patty', 'Joe', 'Matthew', 'Dante', 'Jock', 'Matisse', 'Xavier', 'Lachlan', 'Will', 'Sam', 'Jack'],
    last: ['Giddey', 'Ingles', 'Mills', 'Green', 'Exum', 'Landale', 'White', 'Cooks', 'Kay', 'Goulding', 'McVeigh', 'Travers'],
  },
  BRA: {
    first: ['Bruno', 'Yago', 'Raul', 'Marcelinho', 'Gui', 'Lucas', 'Georginho', 'Leonardo', 'Rafael', 'Gabriel', 'Matheus', 'Caio'],
    last: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Lima', 'Araújo', 'Ferreira'],
  },
  BIH: {
    first: ['Džanan', 'Jusuf', 'Edin', 'Kenan', 'Amar', 'Adin', 'Emir', 'Tarik', 'Haris', 'Mirza'],
    last: ['Hodžić', 'Kovačević', 'Hadžić', 'Begić', 'Delić', 'Mujić', 'Karić', 'Halilović', 'Šehić', 'Avdić'],
  },
  MNE: {
    first: ['Nikola', 'Bojan', 'Marko', 'Petar', 'Vladimir', 'Nemanja', 'Igor', 'Luka', 'Stefan', 'Miloš'],
    last: ['Popović', 'Vukčević', 'Radović', 'Ivanović', 'Đukanović', 'Kovačević', 'Bajić', 'Milošević', 'Šehović', 'Nikolić'],
  },
};

const FOREIGN_NATIONALITIES: Exclude<Nationality, 'ITA'>[] = [
  'USA', 'USA', 'USA', 'USA', 'SRB', 'FRA', 'ESP', 'LTU', 'GER', 'ARG', 'GRE', 'SLO', 'CRO', 'LAT', 'TUR', 'CAN', 'AUS', 'BRA', 'BIH', 'MNE',
];

const usedGeneratedFullNames = new Set<string>();

function normalizeFullNameKey(firstName: string, lastName: string): string {
  return `${firstName.trim().toLowerCase()} ${lastName.trim().toLowerCase()}`;
}

export function resetUsedPlayerNames(): void {
  usedGeneratedFullNames.clear();
}

export function registerUsedPlayerNames(
  players: ReadonlyArray<{ firstName: string; lastName: string }>
): void {
  for (const p of players) {
    if (p.firstName && p.lastName) {
      usedGeneratedFullNames.add(normalizeFullNameKey(p.firstName, p.lastName));
    }
  }
}

function pickUniqueFullName(firstPool: string[], lastPool: string[]): { firstName: string; lastName: string } {
  for (let attempt = 0; attempt < 60; attempt++) {
    const firstName = pick(firstPool);
    const lastName = pick(lastPool);
    const key = normalizeFullNameKey(firstName, lastName);
    if (!usedGeneratedFullNames.has(key)) {
      usedGeneratedFullNames.add(key);
      return { firstName, lastName };
    }
  }

  // Fallback deterministico: cerca la prima combinazione non ancora usata
  const shuffledFirst = [...firstPool].sort(() => Math.random() - 0.5);
  const shuffledLast = [...lastPool].sort(() => Math.random() - 0.5);
  for (const firstName of shuffledFirst) {
    for (const lastName of shuffledLast) {
      const key = normalizeFullNameKey(firstName, lastName);
      if (!usedGeneratedFullNames.has(key)) {
        usedGeneratedFullNames.add(key);
        return { firstName, lastName };
      }
    }
  }

  const firstName = pick(firstPool);
  const lastName = pick(lastPool);
  usedGeneratedFullNames.add(normalizeFullNameKey(firstName, lastName));
  return { firstName, lastName };
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clampAttr(val: number): number {
  return Math.max(25, Math.min(98, Math.round(val)));
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

let idCounter = 1;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

function secondaryFor(pos: Position): Position | null {
  switch (pos) {
    case 'PG':
      return Math.random() < 0.65 ? 'SG' : null;
    case 'SG':
      return Math.random() < 0.5 ? 'PG' : 'SF';
    case 'SF':
      return Math.random() < 0.5 ? 'SG' : 'PF';
    case 'PF':
      return Math.random() < 0.55 ? 'C' : 'SF';
    case 'C':
      return Math.random() < 0.45 ? 'PF' : null;
  }
}

export function buildDefaultAttributesForTemplate(
  pos: Position,
  targetTier: number
): PlayerAttributes {
  const base: PlayerAttributes = {
    threePoint: clampAttr(targetTier),
    twoPoint: clampAttr(targetTier),
    freeThrow: clampAttr(targetTier + 3),
    passing: clampAttr(targetTier),
    ballHandling: clampAttr(targetTier),
    finishing: clampAttr(targetTier),
    perimeterDef: clampAttr(targetTier),
    postDef: clampAttr(targetTier),
    blocks: clampAttr(targetTier - 8),
    steals: clampAttr(targetTier - 4),
    athleticism: clampAttr(targetTier),
    rebounding: clampAttr(targetTier),
    stamina: clampAttr(targetTier + 5),
    basketballIQ: clampAttr(targetTier + 2),
  };

  if (pos === 'PG') {
    base.passing = clampAttr(targetTier + 10);
    base.ballHandling = clampAttr(targetTier + 11);
    base.threePoint = clampAttr(targetTier + 5);
    base.postDef = clampAttr(targetTier - 16);
    base.blocks = clampAttr(targetTier - 24);
    base.rebounding = clampAttr(targetTier - 18);
  } else if (pos === 'SG') {
    base.threePoint = clampAttr(targetTier + 9);
    base.twoPoint = clampAttr(targetTier + 6);
    base.perimeterDef = clampAttr(targetTier + 4);
    base.postDef = clampAttr(targetTier - 12);
    base.blocks = clampAttr(targetTier - 18);
    base.rebounding = clampAttr(targetTier - 12);
  } else if (pos === 'SF') {
    base.athleticism = clampAttr(targetTier + 6);
    base.perimeterDef = clampAttr(targetTier + 6);
    base.threePoint = clampAttr(targetTier + 4);
    base.blocks = clampAttr(targetTier - 8);
  } else if (pos === 'PF') {
    base.rebounding = clampAttr(targetTier + 8);
    base.postDef = clampAttr(targetTier + 6);
    base.finishing = clampAttr(targetTier + 6);
    base.ballHandling = clampAttr(targetTier - 14);
    base.passing = clampAttr(targetTier - 10);
  } else if (pos === 'C') {
    base.rebounding = clampAttr(targetTier + 12);
    base.postDef = clampAttr(targetTier + 11);
    base.blocks = clampAttr(targetTier + 10);
    base.finishing = clampAttr(targetTier + 8);
    base.threePoint = clampAttr(targetTier - 20);
    base.ballHandling = clampAttr(targetTier - 22);
    base.steals = clampAttr(targetTier - 12);
  }

  return adaptAttributesToOverall(base, pos, targetTier);
}

function generateAttributes(pos: Position, targetTier: number): PlayerAttributes {
  const jitter = () => randInt(-9, 9);

  const base: PlayerAttributes = {
    threePoint: clampAttr(targetTier + jitter()),
    twoPoint: clampAttr(targetTier + jitter()),
    freeThrow: clampAttr(targetTier + randInt(-6, 12)),
    passing: clampAttr(targetTier + jitter()),
    ballHandling: clampAttr(targetTier + jitter()),
    finishing: clampAttr(targetTier + jitter()),
    perimeterDef: clampAttr(targetTier + jitter()),
    postDef: clampAttr(targetTier + jitter()),
    blocks: clampAttr(targetTier - 8 + jitter()),
    steals: clampAttr(targetTier - 4 + jitter()),
    athleticism: clampAttr(targetTier + jitter()),
    rebounding: clampAttr(targetTier + jitter()),
    stamina: clampAttr(targetTier + randInt(0, 12)),
    basketballIQ: clampAttr(targetTier + randInt(-4, 10)),
  };

  if (pos === 'PG') {
    base.passing = clampAttr(targetTier + randInt(6, 15));
    base.ballHandling = clampAttr(targetTier + randInt(7, 15));
    base.threePoint = clampAttr(targetTier + randInt(1, 10));
    base.postDef = clampAttr(targetTier - 16 + randInt(-4, 4));
    base.blocks = clampAttr(targetTier - 24 + randInt(-5, 5));
    base.rebounding = clampAttr(targetTier - 18 + randInt(-5, 5));
  } else if (pos === 'SG') {
    base.threePoint = clampAttr(targetTier + randInt(5, 14));
    base.twoPoint = clampAttr(targetTier + randInt(3, 10));
    base.perimeterDef = clampAttr(targetTier + randInt(0, 9));
    base.postDef = clampAttr(targetTier - 12 + randInt(-4, 4));
    base.blocks = clampAttr(targetTier - 18 + randInt(-4, 4));
    base.rebounding = clampAttr(targetTier - 12 + randInt(-4, 4));
  } else if (pos === 'SF') {
    base.athleticism = clampAttr(targetTier + randInt(2, 10));
    base.perimeterDef = clampAttr(targetTier + randInt(2, 10));
    base.threePoint = clampAttr(targetTier + randInt(0, 8));
    base.blocks = clampAttr(targetTier - 8 + randInt(-4, 6));
  } else if (pos === 'PF') {
    base.rebounding = clampAttr(targetTier + randInt(4, 12));
    base.postDef = clampAttr(targetTier + randInt(3, 10));
    base.finishing = clampAttr(targetTier + randInt(3, 10));
    base.ballHandling = clampAttr(targetTier - 14 + randInt(-4, 4));
    base.passing = clampAttr(targetTier - 10 + randInt(-4, 4));
  } else if (pos === 'C') {
    base.rebounding = clampAttr(targetTier + randInt(8, 16));
    base.postDef = clampAttr(targetTier + randInt(7, 15));
    base.blocks = clampAttr(targetTier + randInt(6, 14));
    base.finishing = clampAttr(targetTier + randInt(5, 12));
    base.threePoint = clampAttr(targetTier - 22 + randInt(-8, 10));
    base.ballHandling = clampAttr(targetTier - 22 + randInt(-6, 4));
    base.steals = clampAttr(targetTier - 12 + randInt(-4, 4));
  }

  return adaptAttributesToOverall(base, pos, targetTier);
}

function generateSpecialistAttributes(pos: Position, targetTier: number): PlayerAttributes {
  const attrs = generateAttributes(pos, targetTier);
  for (const [key, shift] of Object.entries(pickArchetype(pos))) {
    const attr = key as keyof PlayerAttributes;
    attrs[attr] = clampAttr(attrs[attr] + shift);
  }
  return adaptAttributesToOverall(attrs, pos, targetTier);
}

export function createPlayer(params: {
  position: Position;
  tier: number;
  isItalian: boolean;
  rosterSlot: RosterSlot;
  minutePriority: MinutePriority;
  salaryScale?: number;
  firstName?: string;
  lastName?: string;
  jerseyNumber?: number;
  nationality?: Nationality;
  isItalianFormation?: boolean;
  secondaryPosition?: Position;
  heightCm?: number;
  weightKg?: number;
  age?: number;
  birthDate?: string;
  salary?: number;
  contractYears?: 1 | 2 | 3;
  personality?: PlayerPersonality;
  attributes?: Partial<PlayerAttributes>;
  potential?: number;
  /** Giocatore inventato con una specialità marcata (mai per i roster reali) */
  specialist?: boolean;
}): Player {
  const nationality: Nationality =
    params.nationality ?? (params.isItalian ? 'ITA' : pick(FOREIGN_NATIONALITIES));
  let firstName: string;
  let lastName: string;

  if (params.firstName && params.lastName) {
    firstName = params.firstName;
    lastName = params.lastName;
    usedGeneratedFullNames.add(normalizeFullNameKey(firstName, lastName));
  } else if (nationality === 'ITA') {
    const picked = pickUniqueFullName(ITALIAN_FIRST_NAMES, ITALIAN_LAST_NAMES);
    firstName = picked.firstName;
    lastName = picked.lastName;
  } else {
    const pool = FOREIGN_POOLS[nationality] ?? FOREIGN_POOLS.USA!;
    const picked = pickUniqueFullName(pool.first, pool.last);
    firstName = picked.firstName;
    lastName = picked.lastName;
  }

  const generatedAttrs = params.specialist
    ? generateSpecialistAttributes(params.position, params.tier)
    : generateAttributes(params.position, params.tier);
  const attributes: PlayerAttributes = params.attributes
    ? {
        threePoint: clampAttr(params.attributes.threePoint ?? generatedAttrs.threePoint),
        twoPoint: clampAttr(params.attributes.twoPoint ?? generatedAttrs.twoPoint),
        freeThrow: clampAttr(params.attributes.freeThrow ?? generatedAttrs.freeThrow),
        passing: clampAttr(params.attributes.passing ?? generatedAttrs.passing),
        ballHandling: clampAttr(params.attributes.ballHandling ?? generatedAttrs.ballHandling),
        finishing: clampAttr(params.attributes.finishing ?? generatedAttrs.finishing),
        perimeterDef: clampAttr(params.attributes.perimeterDef ?? generatedAttrs.perimeterDef),
        postDef: clampAttr(params.attributes.postDef ?? generatedAttrs.postDef),
        blocks: clampAttr(params.attributes.blocks ?? generatedAttrs.blocks),
        steals: clampAttr(params.attributes.steals ?? generatedAttrs.steals),
        athleticism: clampAttr(params.attributes.athleticism ?? generatedAttrs.athleticism),
        rebounding: clampAttr(params.attributes.rebounding ?? generatedAttrs.rebounding),
        stamina: clampAttr(params.attributes.stamina ?? generatedAttrs.stamina),
        basketballIQ: clampAttr(params.attributes.basketballIQ ?? generatedAttrs.basketballIQ),
      }
    : generatedAttrs;
  const overall = calculateOverall(attributes, params.position);

  // Stipendio realistico scalato per categoria (o valore personalizzato dall'editor)
  const scale = params.salaryScale ?? 1;
  const baseSalary = Math.round(
    (Math.pow(Math.max(1, overall - 36), 2.05) * 160 + 22000) * scale
  );
  const minFloor = scale < 0.15 ? 1500 : scale < 0.35 ? 10000 : 40000;
  const step = scale < 0.15 ? 500 : 5000;
  const roundedSalary =
    params.salary && params.salary > 0
      ? Math.round(params.salary)
      : Math.max(minFloor, Math.round(baseSalary / step) * step);

  const parsedBirthDate = parseBirthDateToItalian(params.birthDate);
  const ageFromBirthDate = parsedBirthDate
    ? computeAgeFromBirthDate(parsedBirthDate, getSeasonAgeReferenceDate(2026))
    : undefined;
  const isLbaYoung =
    params.tier <= 64 && params.salaryScale !== undefined && params.salaryScale >= 0.55;
  const isA2Young =
    params.tier <= 60 && params.salaryScale !== undefined && params.salaryScale >= 0.22;
  const fallbackAge =
    (params.tier <= 64 && params.rosterSlot === 'reserve') || isLbaYoung || isA2Young
      ? randInt(18, 20)
      : randInt(20, 34);
  const age = params.age ?? ageFromBirthDate ?? fallbackAge;
  const personalityPool: PlayerPersonality[] =
    age <= 22
      ? ['Giovane ambizioso', 'Giovane ambizioso', 'Professionista', 'Egocentrico']
      : age >= 30
      ? ['Leader', 'Professionista', 'Fedele alla maglia', 'Uomo spogliatoio', 'Mercenario']
      : [
          'Leader',
          'Professionista',
          'Professionista',
          'Egocentrico',
          'Mercenario',
          'Fedele alla maglia',
          'Uomo spogliatoio',
        ];
  const chosenPersonality = params.personality ?? pick(personalityPool);

  const shortTermGoal: PlayerShortTermGoal =
    chosenPersonality === 'Mercenario'
      ? 'massimizzare_ingaggio'
      : chosenPersonality === 'Giovane ambizioso' || age <= 22
      ? Math.random() < 0.65
        ? 'minutaggio_crescita'
        : 'salto_categoria'
      : chosenPersonality === 'Egocentrico'
      ? 'ruolo_centrale'
      : chosenPersonality === 'Fedele alla maglia' || age >= 31
      ? 'stabilita_familiare'
      : overall >= 76
      ? 'vincere_titolo'
      : pick(['salto_categoria', 'ruolo_centrale', 'vincere_titolo', 'stabilita_familiare']);

  const contractYears: 1 | 2 | 3 = params.contractYears ?? (Math.random() < 0.55 ? 1 : Math.random() < 0.78 ? 2 : 3);
  const promisedRole =
    params.rosterSlot === 'starter'
      ? overall >= 78
        ? 'Stella della squadra'
        : 'Titolare fisso'
      : params.minutePriority === 'Media'
      ? 'Sesto uomo'
      : 'Giocatore di rotazione';

  const birthYear = 2026 - age;
  const birthDay = randInt(1, 28).toString().padStart(2, '0');
  const birthMonth = randInt(1, 12).toString().padStart(2, '0');
  const birthDate = parsedBirthDate ?? `${birthDay}/${birthMonth}/${birthYear}`;

  const heightRanges: Record<Position, [number, number]> = {
    PG: [183, 194],
    SG: [191, 200],
    SF: [198, 205],
    PF: [202, 210],
    C: [208, 218],
  };
  const weightRanges: Record<Position, [number, number]> = {
    PG: [79, 91],
    SG: [86, 97],
    SF: [94, 105],
    PF: [102, 114],
    C: [110, 127],
  };
  const [hMin, hMax] = heightRanges[params.position];
  const [wMin, wMax] = weightRanges[params.position];

  return {
    id: nextId('ply'),
    firstName,
    lastName,
    jerseyNumber: params.jerseyNumber ?? randInt(0, 55),
    age,
    birthDate,
    heightCm: params.heightCm ?? randInt(hMin, hMax),
    weightKg: params.weightKg ?? randInt(wMin, wMax),
    nationality,
    naturalizedNationality: getNaturalizedNationalityForPlayer(firstName, lastName),
    isItalianFormation: params.isItalianFormation ?? nationality === 'ITA',
    primaryPosition: params.position,
    secondaryPosition: params.secondaryPosition ?? secondaryFor(params.position),
    salary: roundedSalary,
    contractYears,
    condition: randInt(91, 100),
    morale: randInt(72, 88),
    personality: chosenPersonality,
    shortTermGoal,
    injuryProneness: randInt(12, 68),
    promisedRole,
    buyoutClause: Math.round(roundedSalary * contractYears * 0.65),
    injuryWeeks: 0,
    attributes,
    overall,
    potential:
      typeof params.potential === 'number' && Number.isFinite(params.potential)
        ? Math.max(overall, Math.min(96, Math.round(params.potential)))
        : generateInitialPotential({ age, overall }),
    rosterSlot: params.rosterSlot,
    minutePriority: params.minutePriority,
    seasonStats: {
      gamesPlayed: 0,
      gamesStarted: 0,
      minutes: 0,
      points: 0,
      rebounds: 0,
      oreb: 0,
      dreb: 0,
      assists: 0,
      steals: 0,
      blocks: 0,
      turnovers: 0,
      fgm: 0,
      fga: 0,
      tpm: 0,
      tpa: 0,
      ftm: 0,
      fta: 0,
      pir: 0,
    },
    gameLog: [],
    careerHistory: [],
  };
}

const STAFF_SPECIALTIES: Record<StaffRole, string[]> = {
  assistant_coach: ['Matchup Difensivi', 'Pick & Roll Offense', 'Gestione Timeout'],
  fitness_coach: ['Prevenzione Infortuni', 'Recupero Rapido', 'Resistenza Aerobica'],
  scout_director: ['Sviluppo Giovani', 'Valutazione Talenti', 'Scouting Svincolati'],
  scout: ['Ricerca Perimetrale', 'Scouting Lunghi', 'Talenti Esteri'],
};

export function createStaffMember(role: StaffRole, targetRating: number): StaffMember {
  const rating = Math.max(52, Math.min(95, Math.round(targetRating)));
  const salary = Math.round((25000 + Math.pow(Math.max(1, rating - 50), 1.65) * 320) / 2500) * 2500;
  return {
    id: nextId('stf'),
    firstName: pick(ITALIAN_FIRST_NAMES),
    lastName: pick(ITALIAN_LAST_NAMES),
    role,
    rating,
    salary,
    specialty: pick(STAFF_SPECIALTIES[role]),
  };
}

export function generateStaffMarket(countPerRole = 4): StaffMember[] {
  const roles: StaffRole[] = ['assistant_coach', 'fitness_coach', 'scout_director', 'scout'];
  const list: StaffMember[] = [];
  for (const role of roles) {
    for (let i = 0; i < countPerRole; i++) {
      list.push(createStaffMember(role, randInt(60, 91)));
    }
  }
  return list.sort((a, b) => b.rating - a.rating);
}

export function getLocalNationalityForLeague(leagueId?: LeagueId): Nationality {
  switch (leagueId) {
    case 'GRE_GBL':
    case 'GRE_A2':
      return 'GRE';
    case 'FRA_LNB':
    case 'FRA_PROB':
      return 'FRA';
    case 'TUR_BSL':
    case 'TUR_TBL':
      return 'TUR';
    case 'ESP_ACB':
    case 'ESP_FEB1':
      return 'ESP';
    case 'GER_BBL':
      return 'GER';
    default:
      return 'ITA';
  }
}

function pickYouthNationality(leagueId: LeagueId | undefined, isLocal: boolean): Nationality {
  const localNat = getLocalNationalityForLeague(leagueId);
  if (isLocal) return localNat;
  const foreignPool = FOREIGN_NATIONALITIES.filter((n) => n !== localNat);
  return pick(foreignPool.length > 0 ? foreignPool : FOREIGN_NATIONALITIES);
}

/** Nei campionati minori anche il vivaio parte più in basso, altrimenti la categoria si gonfia di anno in anno. */
function youthTierLeagueOffset(leagueId?: LeagueId): number {
  const avg = getLeagueConfig(leagueId ?? 'ITA_LBA').avgOverall;
  return Math.max(0, Math.round((72 - avg) * 0.55));
}

export function generateYouthIntakePlayers(
  prestige: number,
  count = 2,
  seasonYear = 2026,
  youthLevel = 1,
  leagueId?: LeagueId
): Player[] {
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const result: Player[] = [];
  const usedPositions = new Set<Position>();

  for (let idx = 0; idx < count; idx++) {
    const availablePositions = positions.filter((pos) => !usedPositions.has(pos));
    const position = pick(availablePositions.length > 0 ? availablePositions : positions);
    usedPositions.add(position);
    const isLocal = idx === 0 ? true : Math.random() < 0.8;
    const nationality = pickYouthNationality(leagueId, isLocal);
    const age = randInt(17, 18);
    const tier = Math.round(
      52 +
        prestige * 0.1 +
        (youthLevel - 1) * 1.5 +
        1 +
        rollYouthTierShift() -
        youthTierLeagueOffset(leagueId)
    );
    const p = createPlayer({
      position,
      tier,
      isItalian: isLocal,
      nationality,
      isItalianFormation: isLocal,
      rosterSlot: 'reserve',
      minutePriority: 'Bassa',
      specialist: Math.random() < 0.6,
    });
    const salary = randInt(18, 26) * 1000;
    const youthUpsideBonus =
      (prestige >= 78 ? 3 : prestige >= 62 ? 2 : 1) + (youthLevel >= 4 ? 1 : 0);
    const potential = Math.min(95, p.overall + rollYouthGap() + youthUpsideBonus);
    result.push({
      ...p,
      id: `u19_${seasonYear}_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      age,
      potential,
      formationCountry: isLocal ? getLocalNationalityForLeague(leagueId) : undefined,
      birthDate: `${String(randInt(1, 28)).padStart(2, '0')}/${String(randInt(1, 12)).padStart(2, '0')}/${seasonYear - age}`,
      salary,
      contractYears: 2,
      buyoutClause: Math.round(salary * 1.2),
      personality: idx % 2 === 0 ? 'Giovane ambizioso' : 'Professionista',
      promisedRole: 'Giocatore di rotazione',
      targetMinutes: 0,
    });
  }

  return result;
}

export function generateYouthRoster(prestige: number, leagueId?: LeagueId): Player[] {
  const specs: { position: Position; isLocal: boolean }[] = [
    { position: 'PG', isLocal: true },
    { position: 'SG', isLocal: true },
    { position: 'SF', isLocal: true },
    { position: 'PF', isLocal: true },
    { position: 'C', isLocal: true },
    { position: pick(['PG', 'SG', 'SF', 'PF']), isLocal: true },
    { position: pick(['PG', 'SG', 'SF']), isLocal: false },
    { position: pick(['PF', 'C']), isLocal: false },
  ];

  return specs.map(({ position, isLocal }, idx) => {
    const nationality = pickYouthNationality(leagueId, isLocal);
    const tier = Math.round(
      53 +
        prestige * 0.1 +
        (idx === 0 || !isLocal ? 3 : 1) +
        rollYouthTierShift() -
        youthTierLeagueOffset(leagueId)
    );
    const p = createPlayer({
      position,
      tier,
      isItalian: isLocal,
      nationality,
      isItalianFormation: isLocal,
      rosterSlot: 'reserve',
      minutePriority: 'Bassa',
      specialist: Math.random() < 0.6,
    });
    const age = randInt(17, 19);
    const salary = randInt(18, 28) * 1000;
    const youthUpsideBonus = prestige >= 78 ? 3 : prestige >= 62 ? 2 : 1;
    const potential = Math.min(95, p.overall + rollYouthGap() + youthUpsideBonus);
    return {
      ...p,
      id: `u19_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      age,
      potential,
      formationCountry: isLocal ? getLocalNationalityForLeague(leagueId) : undefined,
      birthDate: `${String(randInt(1, 28)).padStart(2, '0')}/${String(randInt(1, 12)).padStart(2, '0')}/${2026 - age}`,
      salary,
      contractYears: 2,
      buyoutClause: Math.round(salary * 1.2),
      personality: idx % 2 === 0 ? 'Giovane ambizioso' : 'Professionista',
      promisedRole: 'Giocatore di rotazione',
      targetMinutes: 0,
    };
  });
}

function buildTeamFromTemplate(tpl: TeamTemplate, editorDb: CustomEditorDatabase): Team {
  const salaryScale = tpl.budget / 3200000;
  const customRoster = getEffectiveRosterTemplatesForTeam(tpl.id, editorDb);

  // Se la rosa ha più di 12 giocatori (es. LBA/GBL reale), autoFixRosterLineup seleziona
  // i migliori 12 attivi e il quintetto base posizionale PG-SG-SF-PF-C rispettando le quote.
  const leagueFormationCountry = getLocalNationalityForLeague(tpl.leagueId);
  const rawRoster = customRoster.map((spec) => ({
    ...createPlayer({
      position: spec.primaryPosition,
      tier: spec.overall,
      isItalian: spec.isItalianFormation,
      rosterSlot: 'bench',
      minutePriority: 'Media',
      salaryScale: Math.max(0.02, Math.min(1.45, salaryScale)),
      firstName: spec.firstName,
      lastName: spec.lastName,
      jerseyNumber: spec.jerseyNumber,
      nationality: spec.nationality,
      isItalianFormation: spec.isItalianFormation,
      secondaryPosition: spec.secondaryPosition,
      heightCm: spec.heightCm,
      weightKg: spec.weightKg,
      age: spec.age,
      birthDate: spec.birthDate,
      salary: spec.salary,
      contractYears: spec.contractYears,
      personality: spec.personality,
      attributes: spec.attributes,
      potential: spec.potential,
    }),
    formationCountry: spec.isItalianFormation ? leagueFormationCountry : undefined,
  }));
  const roster = autoFixRosterLineup(rawRoster, tpl.leagueId);

  // Scala leggermente gli stipendi se il totale supera l'88% del budget iniziale
  const totalWage = roster.reduce((s, p) => s + p.salary, 0);
  const maxInitialWage = tpl.budget * 0.88;
  if (totalWage > maxInitialWage) {
    const ratio = maxInitialWage / totalWage;
    const minFloor = tpl.budget < 200000 ? 1500 : tpl.budget < 600000 ? 10000 : 35000;
    const step = tpl.budget < 200000 ? 500 : 5000;
    roster.forEach((p) => {
      p.salary = Math.max(minFloor, Math.round((p.salary * ratio) / step) * step);
    });
  }

  const rosterWageBill = roster.reduce((s, p) => s + p.salary, 0);
  const calibratedBudget = Math.max(
    tpl.budget,
    Math.round((rosterWageBill * 1.08) / 5000) * 5000
  );

  return {
    id: tpl.id,
    name: tpl.name,
    shortName: tpl.shortName,
    city: tpl.city,
    arena: tpl.arena,
    arenaCapacity: tpl.arenaCapacity,
    primaryColor: tpl.primaryColor,
    secondaryColor: tpl.secondaryColor,
    leagueId: tpl.leagueId,
    euroCup: tpl.euroCup,
    budget: calibratedBudget,
    cash: computeInitialClubCash(calibratedBudget, tpl.prestige, tpl.euroCup),
    prestige: tpl.prestige,
    headCoach: generateOpponentCoachForTeam({
      teamId: tpl.id,
      prestige: tpl.prestige,
      leagueId: tpl.leagueId,
      tactics: tpl.defaultTactics,
    }),
    facilities: normalizeClubFacilities(undefined, tpl.leagueId, tpl.prestige),
    tactics: { ...tpl.defaultTactics },
    roster,
    youthRoster: generateYouthRoster(tpl.prestige, tpl.leagueId),
    staff: {
      assistant_coach: createStaffMember('assistant_coach', Math.round(45 + tpl.prestige * 0.4)),
      fitness_coach: createStaffMember('fitness_coach', Math.round(44 + tpl.prestige * 0.4)),
      scout_director: createStaffMember('scout_director', Math.round(44 + tpl.prestige * 0.4)),
      scout: createStaffMember('scout', Math.round(44 + tpl.prestige * 0.4)),
    },
    training: {
      focus: 'Tattica Pre-Partita',
      intensity: 'Moderata',
    },
    chemistry: randInt(64, 76),
  };
}

export function generateSingleTeamById(teamId: string): Team | null {
  const editorDb = loadEditorDatabase();
  const effectiveTemplates = getEffectiveTeamTemplates(editorDb);
  const tpl = effectiveTemplates.find((t) => t.id === teamId);
  if (!tpl) return null;
  const team = buildTeamFromTemplate(tpl, editorDb);
  return {
    ...team,
    roster: autoBalanceRotationMinutes(team.roster),
  };
}

export function generateLeagueTeams(): Team[] {
  const editorDb = loadEditorDatabase();
  const effectiveTemplates = getEffectiveTeamTemplates(editorDb);
  resetUsedPlayerNames();
  for (const tpl of effectiveTemplates) {
    const customRoster = getEffectiveRosterTemplatesForTeam(tpl.id, editorDb);
    registerUsedPlayerNames(customRoster);
  }

  return effectiveTemplates.map((tpl) => buildTeamFromTemplate(tpl, editorDb));
}

const OTHER_FOREIGN_NATS: Exclude<Nationality, 'ITA' | 'USA'>[] = [
  'SRB',
  'ESP',
  'LTU',
  'FRA',
  'GER',
  'ARG',
  'GRE',
  'SLO',
  'CRO',
  'LAT',
];

function inferGeneratedFreeAgentLeague(
  tier: number,
  isItalian: boolean,
  idx: number
): string {
  if (tier < 58) {
    return isItalian || idx % 3 !== 0 ? 'ITA_B' : 'ITA_A2';
  }
  if (tier < 68) {
    if (isItalian) {
      return idx % 4 === 0 ? 'ITA_LBA' : 'ITA_A2';
    }
    return ['ITA_A2', 'FRA_LNB', 'GRE_GBL', 'ESP_ACB'][idx % 4];
  }
  if (isItalian) {
    return 'ITA_LBA';
  }
  return ['ITA_LBA', 'ESP_ACB', 'FRA_LNB', 'GRE_GBL'][idx % 4];
}

/** Svincolato con una storia propria: veterano in calo, scommessa, fisico fragile o talento raro. */
function createVariedFreeAgent(params: {
  position: Position;
  tier: number;
  isItalian: boolean;
  nationality: Nationality;
}): Player {
  const kind = rollFreeAgentKind();
  const age =
    kind === 'veteran'
      ? randInt(32, 35)
      : kind === 'gamble'
      ? randInt(19, 23)
      : kind === 'gem'
      ? randInt(18, 20)
      : randInt(22, 31);
  const tier = kind === 'gem' ? Math.min(68, params.tier) : params.tier;
  const player = createPlayer({
    ...params,
    tier,
    age,
    isItalianFormation: params.isItalian,
    rosterSlot: 'bench',
    minutePriority: 'Media',
    salaryScale: tier < 54 ? 0.1 : tier < 65 ? 0.32 : 0.85,
    specialist: Math.random() < 0.6,
  });
  const withSalary = (factor: number): Pick<Player, 'salary' | 'buyoutClause'> => {
    const salary = Math.max(1500, Math.round((player.salary * factor) / 500) * 500);
    return { salary, buyoutClause: Math.round(salary * player.contractYears * 0.65) };
  };

  if (kind === 'veteran') {
    // Esperienza e mano restano, le gambe no: costa poco ma calerà in fretta
    const { attributes } = player;
    const aged = adaptAttributesToOverall(
      {
        ...attributes,
        basketballIQ: clampAttr(attributes.basketballIQ + 12),
        freeThrow: clampAttr(attributes.freeThrow + 6),
        athleticism: clampAttr(attributes.athleticism - 12),
        stamina: clampAttr(attributes.stamina - 12),
      },
      player.primaryPosition,
      tier
    );
    const overall = calculateOverall(aged, player.primaryPosition);
    return { ...player, ...withSalary(0.75), attributes: aged, overall, potential: overall };
  }
  if (kind === 'gamble') {
    return {
      ...player,
      ...withSalary(0.85),
      potential: Math.min(92, player.overall + randInt(0, 16)),
    };
  }
  if (kind === 'fragile') {
    return { ...player, ...withSalary(0.65), injuryProneness: randInt(78, 95) };
  }
  if (kind === 'gem') {
    return { ...player, potential: Math.min(95, Math.max(84, player.overall + randInt(18, 26))) };
  }
  return player;
}

export function generateFreeAgents(count = 140): Player[] {
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const list: Player[] = [];

  for (let i = 0; i < count; i++) {
    const pos = positions[i % positions.length];
    const mod = i % 10;
    let nationality: Nationality;
    let isItalian: boolean;
    if (mod < 5) {
      // ~50% ITA
      nationality = 'ITA';
      isItalian = true;
    } else if (mod < 8) {
      // ~30% USA
      nationality = 'USA';
      isItalian = false;
    } else {
      // ~20% Resto del mondo
      nationality = OTHER_FOREIGN_NATS[i % OTHER_FOREIGN_NATS.length];
      isItalian = false;
    }

    const ratio = i / Math.max(1, count);
    // Copri tutte le fasce di OVR in proporzione al numero richiesto
    const tier =
      ratio < 0.32
        ? randInt(44, 57)
        : ratio < 0.72
        ? randInt(57, 68)
        : randInt(68, 79);
    list.push({
      ...createVariedFreeAgent({ position: pos, tier, isItalian, nationality }),
      lastLeague: inferGeneratedFreeAgentLeague(tier, isItalian, i),
    });
  }

  // Aggiungi eventuali Free Agent creati dall'utente nell'Editor Database
  const db = loadEditorDatabase();
  for (const [idx, tpl] of (db.freeAgents ?? []).entries()) {
    const scale = tpl.overall < 54 ? 0.1 : tpl.overall < 65 ? 0.32 : 0.85;
    list.push({
      ...createPlayer({
        position: tpl.primaryPosition,
        tier: tpl.overall,
        isItalian: tpl.isItalianFormation,
        firstName: tpl.firstName,
        lastName: tpl.lastName,
        jerseyNumber: tpl.jerseyNumber,
        nationality: tpl.nationality,
        isItalianFormation: tpl.isItalianFormation,
        secondaryPosition: tpl.secondaryPosition,
        heightCm: tpl.heightCm,
        weightKg: tpl.weightKg,
        age: tpl.age,
        salary: tpl.salary,
        contractYears: tpl.contractYears,
        personality: tpl.personality,
        attributes: tpl.attributes,
        rosterSlot: 'bench',
        minutePriority: 'Media',
        salaryScale: scale,
      }),
      lastLeague: inferGeneratedFreeAgentLeague(tpl.overall, tpl.isItalianFormation, idx),
    });
  }

  return list.sort((a, b) => b.overall - a.overall);
}

export function generateNcaaFreeAgents(seasonYear: number): Player[] {
  const simulationYear = seasonYear - 2026 + 1;
  if (simulationYear < 2 || simulationYear > 5) {
    return [];
  }

  const refDate = getSeasonAgeReferenceDate(seasonYear);
  return NCAA_PROSPECTS.filter((seed) => seed.unlockYear === simulationYear)
    .map((seed, idx) => {
      const age = computeAgeFromBirthDate(seed.birthDate, refDate);
      const base = createPlayer({
        position: seed.primaryPosition,
        tier: seed.overall,
        isItalian: seed.isItalianFormation,
        firstName: seed.firstName,
        lastName: seed.lastName,
        jerseyNumber: seed.jerseyNumber,
        nationality: seed.nationality,
        isItalianFormation: seed.isItalianFormation,
        secondaryPosition: seed.secondaryPosition,
        heightCm: seed.heightCm,
        weightKg: seed.weightKg,
        age,
        birthDate: seed.birthDate,
        salary: seed.salary,
        contractYears: 1,
        potential: seed.potential,
        rosterSlot: 'bench',
        minutePriority: 'Media',
        personality: idx % 2 === 0 ? 'Giovane ambizioso' : 'Professionista',
      });
      return {
        ...base,
        id: seed.id,
        overall: seed.overall,
        potential: seed.potential,
        lastLeague: 'NCAA',
        promisedRole:
          seed.overall >= 70
            ? ('Sesto uomo' as const)
            : ('Giocatore di rotazione' as const),
      };
    })
    .sort((a, b) => b.overall - a.overall);
}

/**
 * Genera calendario Girone all'italiana (Andata + Ritorno) con tabelle di Berger canoniche:
 * - Alternanza stretta Casa / Trasferta per tutto il campionato (al massimo 1 singolo break per girone, mai 3 di fila).
 * - Se `priorityAlternatingTeamId` è specificato, quel club viene collocato nello slot pivot a 0 break
 *   (alternanza perfetta 100% Casa–Trasferta–Casa–Trasferta dall'inizio alla fine della stagione).
 */
export function generateSchedule(
  teams: Team[],
  priorityAlternatingTeamId?: string
): ScheduledGame[] {
  const byLeague = new Map<string, Team[]>();
  for (const t of teams) {
    const lid = t.leagueId ?? 'ITA_LBA';
    const arr = byLeague.get(lid) ?? [];
    arr.push(t);
    byLeague.set(lid, arr);
  }

  const allGames: ScheduledGame[] = [];

  for (const [leagueId, leagueTeams] of byLeague.entries()) {
    if (leagueId === 'EUR_REST') continue;
    const teamIds = leagueTeams.map((t) => t.id);
    if (teamIds.length < 2) continue;

    // Colloca l'eventuale squadra prioritaria (utente) in ultima posizione (slot pivot a 0 break)
    if (priorityAlternatingTeamId) {
      const pIdx = teamIds.indexOf(priorityAlternatingTeamId);
      if (pIdx >= 0 && pIdx !== teamIds.length - 1) {
        teamIds.splice(pIdx, 1);
        teamIds.push(priorityAlternatingTeamId);
      }
    }

    if (teamIds.length % 2 === 1) {
      // Se dispari, inserisci BYE prima del pivot così il pivot resta fisso in coda
      teamIds.splice(teamIds.length - 1, 0, 'BYE');
    }

    const n = teamIds.length;
    const m = n - 1;
    const half = n / 2;
    const fixed = teamIds[n - 1];
    const rawRounds: ScheduledGame[][] = [];

    for (let r = 0; r < m; r++) {
      const startIdx = (r * half) % m;
      const roundGames: ScheduledGame[] = [];
      let matchSlot = 1;

      // Coppia pivot (i = 0): il pivot alterna rigorosamente C/T ad ogni giornata
      const pivotOpp = teamIds[startIdx];
      if (pivotOpp !== 'BYE' && fixed !== 'BYE') {
        const fixedIsHome = r % 2 === 0;
        roundGames.push({
          id: `g_${leagueId}_r${r + 1}_${matchSlot++}`,
          leagueId: leagueId as Team['leagueId'],
          round: r + 1,
          homeTeamId: fixedIsHome ? fixed : pivotOpp,
          awayTeamId: fixedIsHome ? pivotOpp : fixed,
          played: false,
        });
      }

      // Altre coppie canoniche di Berger (i = 1 .. half - 1)
      for (let i = 1; i < half; i++) {
        const homeId = teamIds[(startIdx + i) % m];
        const awayId = teamIds[(startIdx - i + m) % m];
        if (homeId === 'BYE' || awayId === 'BYE') continue;
        roundGames.push({
          id: `g_${leagueId}_r${r + 1}_${matchSlot++}`,
          leagueId: leagueId as Team['leagueId'],
          round: r + 1,
          homeTeamId: homeId,
          awayTeamId: awayId,
          played: false,
        });
      }

      rawRounds.push(roundGames);
    }

    // Andata in ordine canonico di Berger (0..m-1) e Ritorno speculare inverso (m-1..0) a campi invertiti:
    // al giro di boa OGNI squadra inverte casa/trasferta -> 0 break totali per il pivot (squadra utente)
    // su tutto il campionato e nessuna squadra ha mai 3 gare consecutive in casa o in trasferta.
    const firstOrder = Array.from({ length: m }, (_, idx) => idx);
    const secondOrder = Array.from({ length: m }, (_, idx) => m - 1 - idx);

    const firstHalfGames: ScheduledGame[] = [];
    firstOrder.forEach((srcIdx, pos) => {
      const roundNum = pos + 1;
      rawRounds[srcIdx].forEach((g, gIdx) => {
        firstHalfGames.push({
          ...g,
          id: `g_${leagueId}_r${roundNum}_${gIdx + 1}`,
          round: roundNum,
        });
      });
    });

    const secondHalfGames: ScheduledGame[] = [];
    secondOrder.forEach((srcIdx, pos) => {
      const roundNum = m + pos + 1;
      rawRounds[srcIdx].forEach((g, gIdx) => {
        secondHalfGames.push({
          ...g,
          id: `g_${leagueId}_r${roundNum}_${gIdx + 1}`,
          round: roundNum,
          homeTeamId: g.awayTeamId,
          awayTeamId: g.homeTeamId,
          played: false,
        });
      });
    });

    allGames.push(...firstHalfGames, ...secondHalfGames);
  }

  return allGames;
}

export function generateInitialNews(userTeam: Team): NewsItem[] {
  const leagueCfg = getLeagueConfig(userTeam.leagueId);
  return [
    {
      id: nextId('news'),
      round: 1,
      category: 'Lega',
      title: `Al via la nuova stagione di ${leagueCfg.name}!`,
      body: `Tutto pronto per la palla a due inaugurale (${leagueCfg.tier}). ${userTeam.name} punta a stupire davanti al pubblico di ${userTeam.arena}.`,
    },
    {
      id: nextId('news'),
      round: 1,
      category: 'Lega',
      title: 'Confermata la formula 6+6 a referto',
      body: 'La Federazione ribadisce il vincolo: obbligatori almeno 6 giocatori di formazione italiana e massimo 6 stranieri tra i 12 a referto.',
    },
    {
      id: nextId('news'),
      round: 1,
      category: 'Mercato',
      title: 'Lista svincolati aperta: 60 Free Agent disponibili',
      body: 'Giocatori di ogni fascia tecnica sono senza contratto e pronti a firmare per rinforzare i roster.',
    },
  ];
}

/**
 * Determina se un giocatore si ritira a fine stagione (35–36 anni fascia principale,
 * rare eccezioni d'élite a 37, ritiro automatico a 38+).
 */
export function shouldPlayerRetire(
  player: Pick<Player, 'age' | 'overall'>,
  rng: () => number = Math.random
): boolean {
  if (player.age < 35) return false;
  if (player.age >= 38) return true;
  if (player.age === 37) {
    return rng() < (player.overall >= 75 ? 0.75 : 0.92);
  }
  if (player.age === 36) {
    if (player.overall >= 74) return rng() < 0.35;
    if (player.overall >= 65) return rng() < 0.7;
    return rng() < 0.85;
  }
  // age === 35
  if (player.overall >= 75) return rng() < 0.15;
  if (player.overall >= 65) return rng() < 0.45;
  return rng() < 0.65;
}

/**
 * Decide se un giocatore ritirato lascia un regen (100% stelle >=75, ~65% fascia 60-74, 0% sotto 60)
 * per mantenere una commistione naturale tra regen e giovani/FA casuali.
 */
export function shouldSpawnRegenForRetiredPlayer(
  player: Pick<Player, 'overall' | 'potential'>,
  rng: () => number = Math.random
): boolean {
  const peak = Math.max(player.overall, player.potential ?? player.overall);
  if (peak < 60) return false;
  if (peak >= 75) return true;
  return rng() < 0.65;
}

/**
 * Genera un regen 17–19enne che eredita nazionalità, formazione, ruolo e fascia di potenziale
 * del giocatore ritirato, partendo con OVR da giovane prospetto.
 */
export function createRegenFromRetiredPlayer(
  retired: Player,
  options: {
    seasonYear: number;
    leagueId?: string;
    isYouthTarget?: boolean;
  }
): Player {
  const age = randInt(17, 19);
  const peak = Math.max(retired.overall + 3, retired.potential ?? retired.overall);
  const targetPotential = Math.max(62, Math.min(94, Math.round(peak + randInt(-2, 3))));
  const startingOvr = Math.max(
    46,
    Math.min(64, Math.round(targetPotential - randInt(16, 23)))
  );
  const isYouth = Boolean(options.isYouthTarget);

  const base = createPlayer({
    position: retired.primaryPosition,
    secondaryPosition: retired.secondaryPosition ?? undefined,
    tier: startingOvr,
    isItalian: retired.isItalianFormation,
    nationality: retired.nationality,
    isItalianFormation: retired.isItalianFormation,
    age,
    potential: targetPotential,
    rosterSlot: isYouth ? 'reserve' : 'bench',
    minutePriority: isYouth ? 'Bassa' : 'Media',
    salaryScale: isYouth ? 0.08 : 0.16,
    specialist: Math.random() < 0.6,
  });

  const salary = randInt(18, 34) * 1000;
  return {
    ...base,
    id: nextId('regen'),
    age,
    potential: Math.max(base.overall + 4, targetPotential),
    formationCountry: retired.formationCountry,
    lastLeague: options.leagueId ?? retired.lastLeague,
    birthDate: `${String(randInt(1, 28)).padStart(2, '0')}/${String(randInt(1, 12)).padStart(2, '0')}/${options.seasonYear - age}`,
    salary,
    contractYears: isYouth ? 2 : 1,
    buyoutClause: Math.round(salary * (isYouth ? 1.5 : 0.65)),
    personality: Math.random() < 0.6 ? 'Giovane ambizioso' : 'Professionista',
    promisedRole: 'Giocatore di rotazione',
    targetMinutes: isYouth ? 0 : base.targetMinutes,
  };
}
