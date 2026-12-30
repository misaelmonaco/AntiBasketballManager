import { getIsrProaClubCoach } from '../data/israelAndProATeams';
import {
  Nationality,
  OpponentCoachProfile,
  Tactics,
  Team,
} from '../types';
import { clamp } from '../utils/math';
import { ABA_LEAGUE_ID, getAbaClubCoach } from '../data/abaLeague';

const ITALIAN_COACH_FIRST = [
  'Ettore',
  'Luca',
  'Walter',
  'Paolo',
  'Alessandro',
  'Marco',
  'Cesare',
  'Andrea',
  'Piero',
  'Massimo',
  'Stefano',
  'Matteo',
  'Nicola',
  'Giuseppe',
  'Francesco',
  'Demis',
  'Meo',
  'Gianmarco',
  'Attilio',
  'Daniele',
];

const ITALIAN_COACH_LAST = [
  'Moretti',
  'Bianchi',
  'De Raffaele',
  'Galbiati',
  'Magro',
  'Ramondino',
  'Pancotto',
  'Bucchi',
  'Brienza',
  'Cancellieri',
  'Diana',
  'Caja',
  'Vertemati',
  'Cavina',
  'Sacripanti',
  'Poeta',
  'Trinchieri',
  ' Menetti',
  'Vitucci',
  'Boniciolli',
];

const GREEK_COACHES: {
  firstName: string;
  lastName: string;
  nationality: Nationality;
}[] = [
  { firstName: 'Georgios', lastName: 'Bartzokas', nationality: 'GRE' },
  { firstName: 'Ergin', lastName: 'Ataman', nationality: 'TUR' },
  { firstName: 'Dragan', lastName: 'Šakota', nationality: 'SRB' },
  { firstName: 'Massimo', lastName: 'Cancellieri', nationality: 'ITA' },
  { firstName: 'Ioannis', lastName: 'Kastritis', nationality: 'GRE' },
  { firstName: 'Georgios', lastName: 'Limniatis', nationality: 'GRE' },
  { firstName: 'Ilias', lastName: 'Papatheodorou', nationality: 'GRE' },
  { firstName: 'Makis', lastName: 'Giatras', nationality: 'GRE' },
  { firstName: 'Nikos', lastName: 'Papanikolopoulos', nationality: 'GRE' },
  { firstName: 'Kostas', lastName: 'Mexas', nationality: 'GRE' },
  { firstName: 'Aris', lastName: 'Lykogiannis', nationality: 'GRE' },
  { firstName: 'Vassilis', lastName: 'Spanoulis', nationality: 'GRE' },
];

const FOREIGN_COACHES: {
  firstName: string;
  lastName: string;
  nationality: Nationality;
}[] = [
  { firstName: 'Željko', lastName: 'Kovačević', nationality: 'SRB' },
  { firstName: 'Jasmin', lastName: 'Repeša', nationality: 'CRO' },
  { firstName: 'Sašo', lastName: 'Filipovski', nationality: 'SLO' },
  { firstName: 'Dimitris', lastName: 'Papadopoulos', nationality: 'GRE' },
  { firstName: 'Ioannis', lastName: 'Sfairopoulos', nationality: 'GRE' },
  { firstName: 'Šarūnas', lastName: 'Kazlauskas', nationality: 'LTU' },
  { firstName: 'Pablo', lastName: 'Navarro', nationality: 'ESP' },
  { firstName: 'Dan', lastName: 'Peterson', nationality: 'USA' },
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function resolvePhilosophyFromTactics(
  tactics: Tactics
): OpponentCoachProfile['philosophy'] {
  if (
    tactics.pace === 'Run & Gun' ||
    tactics.pace === 'Ritmo Alto' ||
    tactics.offensiveFocus === 'Tiro da 3' ||
    tactics.offensiveFocus === 'Transizione'
  ) {
    return 'pace_and_space';
  }
  if (tactics.offensiveFocus === 'Pick & Roll') {
    return 'pick_and_roll_master';
  }
  if (
    tactics.defense === 'Pressing' ||
    tactics.pace === 'Controllo' ||
    tactics.defensiveIntensity === 'Fisica'
  ) {
    return 'balkan_sergeant';
  }
  return 'player_motivator';
}

const PHILOSOPHY_META: Record<
  OpponentCoachProfile['philosophy'],
  { styleLabel: string; traits: string[] }
> = {
  pace_and_space: {
    styleLabel: 'Pace & Space Moderno',
    traits: [
      'Volume altissimo dall’arco nei primi 8 secondi',
      'Spaziature a 4 tiratori e transizione continua',
      'Cambi difensivi aggressivi sulle guardie',
    ],
  },
  pick_and_roll_master: {
    styleLabel: 'Maestro del Pick & Roll',
    traits: [
      'Esecuzioni chirurgiche a metà campo sui blocchi centrali',
      'Ottima gestione dei timeout nei finali punto a punto',
      'Punisce sistematicamente i cambi sui lunghi',
    ],
  },
  balkan_sergeant: {
    styleLabel: 'Scuola Difensiva & Rigore',
    traits: [
      'Difesa fisica feroce e controllo totale del ritmo',
      'Toglie aria alle stelle avversarie con raddoppi mirati',
      'Rotazioni corte e altissima disciplina tattica',
    ],
  },
  player_motivator: {
    styleLabel: 'Gestore & Motivatore',
    traits: [
      'Massimizza morale e chimica nei momenti caldi',
      'Attacco Motion fluido con coinvolgimento della panchina',
      'Adattamenti difensivi zona/uomo durante la gara',
    ],
  },
};

export function generateOpponentCoachForTeam(params: {
  teamId: string;
  prestige: number;
  leagueId?: Team['leagueId'];
  tactics: Tactics;
}): OpponentCoachProfile {
  const { teamId, prestige, leagueId = 'ITA_LBA', tactics } = params;
  const h = hashSeed(`coach_${teamId}`);
  const isForeign =
    leagueId === 'ITA_LBA' && prestige >= 74 && h % 10 < 3;

  let firstName: string;
  let lastName: string;
  let nationality: Nationality = 'ITA';

  const realCoach =
    leagueId === ABA_LEAGUE_ID ? getAbaClubCoach(teamId) : getIsrProaClubCoach(teamId);

  if (realCoach) {
    ({ firstName, lastName, nationality } = realCoach);
  } else if (leagueId === 'GRE_GBL' || leagueId === 'GRE_A2') {
    const pick = GREEK_COACHES[h % GREEK_COACHES.length];
    firstName = pick.firstName;
    lastName = pick.lastName;
    nationality = pick.nationality;
  } else if (leagueId === 'FRA_LNB' || leagueId === 'FRA_PROB') {
    const frenchPool: Array<{ firstName: string; lastName: string; nationality: Nationality }> = [
      { firstName: 'Vincent', lastName: 'Collet', nationality: 'FRA' },
      { firstName: 'Frédéric', lastName: 'Fauthoux', nationality: 'FRA' },
      { firstName: 'Laurent', lastName: 'Legname', nationality: 'FRA' },
      { firstName: 'Pascal', lastName: 'Donnadieu', nationality: 'FRA' },
      { firstName: 'Tuomas', lastName: 'Iisalo', nationality: 'FIN' },
      { firstName: 'Vassilis', lastName: 'Spanoulis', nationality: 'GRE' },
      { firstName: 'Pierric', lastName: 'Poupet', nationality: 'FRA' },
      { firstName: 'Fabrice', lastName: 'Lefrançois', nationality: 'FRA' },
    ];
    const pick = frenchPool[h % frenchPool.length];
    firstName = pick.firstName;
    lastName = pick.lastName;
    nationality = pick.nationality;
  } else if (leagueId === 'TUR_BSL' || leagueId === 'TUR_TBL') {
    const turkishPool: Array<{ firstName: string; lastName: string; nationality: Nationality }> = [
      { firstName: 'Šarūnas', lastName: 'Jasikevičius', nationality: 'LTU' },
      { firstName: 'Erdem', lastName: 'Can', nationality: 'TUR' },
      { firstName: 'Dušan', lastName: 'Alimpijević', nationality: 'SRB' },
      { firstName: 'Yakup', lastName: 'Sekizkök', nationality: 'TUR' },
      { firstName: 'Orhun', lastName: 'Ene', nationality: 'TUR' },
      { firstName: 'Ahmet', lastName: 'Çakı', nationality: 'TUR' },
      { firstName: 'Selçuk', lastName: 'Ernak', nationality: 'TUR' },
      { firstName: 'Hakan', lastName: 'Demir', nationality: 'TUR' },
    ];
    const pick = turkishPool[h % turkishPool.length];
    firstName = pick.firstName;
    lastName = pick.lastName;
    nationality = pick.nationality;
  } else if (leagueId === 'ESP_ACB' || leagueId === 'ESP_FEB1') {
    const spanishPool: Array<{ firstName: string; lastName: string; nationality: Nationality }> = [
      { firstName: 'Chus', lastName: 'Mateo', nationality: 'ESP' },
      { firstName: 'Joan', lastName: 'Peñarroya', nationality: 'ESP' },
      { firstName: 'Pedro', lastName: 'Martínez', nationality: 'ESP' },
      { firstName: 'Ibon', lastName: 'Navarro', nationality: 'ESP' },
      { firstName: 'Txus', lastName: 'Vidorreta', nationality: 'ESP' },
      { firstName: 'Sito', lastName: 'Alonso', nationality: 'ESP' },
      { firstName: 'Pablo', lastName: 'Laso', nationality: 'ESP' },
      { firstName: 'Jaume', lastName: 'Ponsarnau', nationality: 'ESP' },
    ];
    const pick = spanishPool[h % spanishPool.length];
    firstName = pick.firstName;
    lastName = pick.lastName;
    nationality = pick.nationality;
  } else if (leagueId === 'GER_BBL' || leagueId === 'GER_PROA') {
    const germanPool: Array<{ firstName: string; lastName: string; nationality: Nationality }> = [
      { firstName: 'Gordon', lastName: 'Herbert', nationality: 'CAN' },
      { firstName: 'Álex', lastName: 'Mumbrú', nationality: 'ESP' },
      { firstName: 'Israel', lastName: 'González', nationality: 'ESP' },
      { firstName: 'Pedro', lastName: 'Calles', nationality: 'ESP' },
      { firstName: 'Rodrigo', lastName: 'Pastore', nationality: 'ARG' },
      { firstName: 'Ty', lastName: 'Harrelson', nationality: 'USA' },
      { firstName: 'Anton', lastName: 'Gavel', nationality: 'GER' },
      { firstName: 'Denis', lastName: 'Wucherer', nationality: 'GER' },
    ];
    const pick = germanPool[h % germanPool.length];
    firstName = pick.firstName;
    lastName = pick.lastName;
    nationality = pick.nationality;
  } else if (isForeign) {
    const pick = FOREIGN_COACHES[h % FOREIGN_COACHES.length];
    firstName = pick.firstName;
    lastName = pick.lastName;
    nationality = pick.nationality;
  } else {
    firstName = ITALIAN_COACH_FIRST[h % ITALIAN_COACH_FIRST.length];
    lastName =
      ITALIAN_COACH_LAST[(Math.floor(h / 17) + 3) % ITALIAN_COACH_LAST.length].trim();
  }

  const philosophy = resolvePhilosophyFromTactics(tactics);
  const pMeta = PHILOSOPHY_META[philosophy];
  const portraitIdx = (h % 6) + 1;
  const age = 39 + (h % 25); // 39..63

  const baseRating = clamp(
    Math.round(46 + prestige * 0.46 + ((h % 9) - 4)),
    55,
    93
  );
  const scale20 = (delta: number) =>
    clamp(Math.round((baseRating - 40) * 0.31 + delta), 7, 20);

  const offenseRating = scale20(
    philosophy === 'pace_and_space' || philosophy === 'pick_and_roll_master'
      ? 2
      : 0
  );
  const defenseRating = scale20(philosophy === 'balkan_sergeant' ? 2 : 0);
  const clutchRating = scale20(
    philosophy === 'pick_and_roll_master' || philosophy === 'player_motivator'
      ? 1
      : (h % 3) - 1
  );

  return {
    id: `opp_coach_${teamId}`,
    firstName,
    lastName,
    age,
    nationality,
    portraitId: `coach-${portraitIdx}`,
    philosophy,
    styleLabel: pMeta.styleLabel,
    signatureTrait: pMeta.traits[h % pMeta.traits.length],
    rating: baseRating,
    offenseRating,
    defenseRating,
    clutchRating,
  };
}

export function getCoachPortraitUrl(portraitId?: string, thumb = false): string {
  const clean = portraitId && /^coach-[1-6]$/.test(portraitId) ? portraitId : 'coach-1';
  return thumb
    ? `/images/coaches/${clean}-thumb.jpg`
    : `/images/coaches/${clean}.png`;
}

export function getOpponentCoachTacticalAdvice(
  coach: OpponentCoachProfile,
  teamName: string
): string {
  switch (coach.philosophy) {
    case 'pace_and_space':
      return `Coach ${coach.lastName} (${teamName}) spinge sull'acceleratore e cerca triple rapide: rientro difensivo prioritario e "Chiudi Arco 3PT" consigliati.`;
    case 'pick_and_roll_master':
      return `Coach ${coach.lastName} costruisce ogni vantaggio sul Pick & Roll centrale: valuta coperture Hedge/Switch e attenzione ai suoi schemi post-timeout.`;
    case 'balkan_sergeant':
      return `Le squadre di Coach ${coach.lastName} alzano la pressione fisica e sporcano le linee di passaggio: tieni in campo un playmaker sicuro per limitare le palle perse.`;
    case 'player_motivator':
      return `Coach ${coach.lastName} muove molto la palla e alterna difese miste: pazienza nel giro palla (Motion) per punire le rotazioni della sua panchina.`;
  }
}
