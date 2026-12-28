import type { RawTeamSeed } from './teams';
import type { LeagueId } from '../types';

export type SerieB2LeagueId =
  | 'ITA_B2_A'
  | 'ITA_B2_B'
  | 'ITA_B2_C'
  | 'ITA_B2_D'
  | 'ITA_B2_E'
  | 'ITA_B2_F';

export type SerieB2ConferenceId = 'NORD' | 'CENTRO' | 'SUD';

export const SERIE_B2_LEAGUE_IDS: readonly SerieB2LeagueId[] = [
  'ITA_B2_A',
  'ITA_B2_B',
  'ITA_B2_C',
  'ITA_B2_D',
  'ITA_B2_E',
  'ITA_B2_F',
];

export interface SerieB2ConferenceConfig {
  id: SerieB2ConferenceId;
  label: string;
  divisions: [SerieB2LeagueId, SerieB2LeagueId];
}

export const SERIE_B2_CONFERENCES: readonly SerieB2ConferenceConfig[] = [
  { id: 'NORD', label: 'Conference Nord', divisions: ['ITA_B2_A', 'ITA_B2_B'] },
  { id: 'CENTRO', label: 'Conference Centro', divisions: ['ITA_B2_C', 'ITA_B2_D'] },
  { id: 'SUD', label: 'Conference Sud', divisions: ['ITA_B2_E', 'ITA_B2_F'] },
];

const SERIE_B2_SET = new Set<string>(SERIE_B2_LEAGUE_IDS);

export function isSerieB2League(leagueId?: string): leagueId is SerieB2LeagueId {
  return Boolean(leagueId && SERIE_B2_SET.has(leagueId));
}

export function getSerieB2ConferenceForLeague(leagueId?: LeagueId):
  | {
      id: SerieB2ConferenceId;
      label: string;
      divisions: [SerieB2LeagueId, SerieB2LeagueId];
      partnerLeagueId: SerieB2LeagueId;
      divisionLetter: string;
    }
  | undefined {
  if (!isSerieB2League(leagueId)) return undefined;
  const conf = SERIE_B2_CONFERENCES.find((c) => c.divisions.includes(leagueId));
  if (!conf) return undefined;
  const partnerLeagueId = conf.divisions[0] === leagueId ? conf.divisions[1] : conf.divisions[0];
  return {
    ...conf,
    partnerLeagueId,
    divisionLetter: leagueId.slice(-1),
  };
}

export const SERIE_B2_RAW_TEAMS: Record<SerieB2LeagueId, RawTeamSeed[]> = {
  "ITA_B2_A": [
    {
      "id": "basket_7_laghi_gazzada",
      "shortName": "GAZ",
      "name": "Basket 7 Laghi Gazzada",
      "city": "Gazzada Schianno",
      "colors": [
        "#003366",
        "#FFD700"
      ]
    },
    {
      "id": "basketball_gallarate",
      "shortName": "GAL",
      "name": "BasketBall Gallarate",
      "city": "Gallarate",
      "colors": [
        "#003B73",
        "#FFFFFF"
      ]
    },
    {
      "id": "bocconi_team_milano",
      "shortName": "BOC",
      "name": "Bocconi Team Milano",
      "city": "Milano",
      "colors": [
        "#002B5C",
        "#00A3E0"
      ]
    },
    {
      "id": "campus_varese",
      "shortName": "CVA",
      "name": "Campus Varese",
      "city": "Varese",
      "colors": [
        "#D52B1E",
        "#FFFFFF"
      ]
    },
    {
      "id": "college_basket_borgomanero",
      "shortName": "BOR",
      "name": "College Basket Borgomanero",
      "city": "Borgomanero",
      "colors": [
        "#003399",
        "#FFD200"
      ]
    },
    {
      "id": "don_bosco_crocetta",
      "shortName": "CRO",
      "name": "Don Bosco Crocetta",
      "city": "Torino",
      "colors": [
        "#006633",
        "#FFD700"
      ]
    },
    {
      "id": "esperia_cagliari",
      "shortName": "ESP",
      "name": "Esperia Cagliari",
      "city": "Cagliari",
      "colors": [
        "#1B365D",
        "#FFFFFF"
      ]
    },
    {
      "id": "monferrato_basket",
      "shortName": "MON",
      "name": "Monferrato Basket",
      "city": "Casale Monferrato",
      "colors": [
        "#002F6C",
        "#C8102E"
      ]
    },
    {
      "id": "oleggio_magic_basket",
      "shortName": "OLE",
      "name": "Oleggio Magic Basket",
      "city": "Oleggio",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "pallacanestro_nervianese_191",
      "shortName": "NER",
      "name": "Pallacanestro Nervianese 1919",
      "city": "Nerviano",
      "colors": [
        "#004B87",
        "#FFFFFF"
      ]
    },
    {
      "id": "pallacanestro_pavia",
      "shortName": "PAV",
      "name": "Pallacanestro Pavia 1933",
      "city": "Pavia",
      "colors": [
        "#003366",
        "#FFFFFF"
      ]
    },
    {
      "id": "pallacanestro_sennori",
      "shortName": "SEN",
      "name": "Pallacanestro Sennori",
      "city": "Sennori",
      "colors": [
        "#0047AB",
        "#FFFFFF"
      ]
    },
    {
      "id": "robur_saronno",
      "shortName": "SAR",
      "name": "Robur Saronno",
      "city": "Saronno",
      "colors": [
        "#005EB8",
        "#FFFFFF"
      ]
    },
    {
      "id": "varese_academy",
      "shortName": "VAC",
      "name": "Varese Academy",
      "city": "Varese",
      "colors": [
        "#D52B1E",
        "#000000"
      ]
    },
    {
      "id": "virtus_cermenate",
      "shortName": "CER",
      "name": "Virtus Cermenate",
      "city": "Cermenate",
      "colors": [
        "#FFD100",
        "#003366"
      ]
    }
  ],
  "ITA_B2_B": [
    {
      "id": "basket_iseo",
      "shortName": "ISE",
      "name": "Basket Iseo",
      "city": "Iseo",
      "colors": [
        "#003399",
        "#FFCC00"
      ]
    },
    {
      "id": "bottanuco_basket",
      "shortName": "BOT",
      "name": "Bottanuco Basket",
      "city": "Bottanuco",
      "colors": [
        "#002B5C",
        "#D52B1E"
      ]
    },
    {
      "id": "bt1995_pizzighettone",
      "shortName": "PIZ",
      "name": "BT1995 Pizzighettone",
      "city": "Pizzighettone",
      "colors": [
        "#003DA5",
        "#FFFFFF"
      ]
    },
    {
      "id": "dinamo_gorizia",
      "shortName": "DGO",
      "name": "Dinamo Gorizia",
      "city": "Gorizia",
      "colors": [
        "#003366",
        "#FFFFFF"
      ]
    },
    {
      "id": "falconstar_monfalcone",
      "shortName": "MON",
      "name": "Falconstar Monfalcone",
      "city": "Monfalcone",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "jadran_trieste",
      "shortName": "JAD",
      "name": "Jadran Trieste",
      "city": "Trieste",
      "colors": [
        "#006633",
        "#FFFFFF"
      ]
    },
    {
      "id": "jbr_rovereto",
      "shortName": "ROV",
      "name": "JBR Rovereto",
      "city": "Rovereto",
      "colors": [
        "#002F6C",
        "#FF6600"
      ]
    },
    {
      "id": "montebelluna_basket",
      "shortName": "MTB",
      "name": "Montebelluna Basket",
      "city": "Montebelluna",
      "colors": [
        "#002B5C",
        "#FFFFFF"
      ]
    },
    {
      "id": "oderzo_basket",
      "shortName": "ODE",
      "name": "Oderzo Basket",
      "city": "Oderzo",
      "colors": [
        "#C8102E",
        "#003366"
      ]
    },
    {
      "id": "ospitaletto_basket",
      "shortName": "OSP",
      "name": "Ospitaletto Basket",
      "city": "Ospitaletto",
      "colors": [
        "#D52B1E",
        "#FFFFFF"
      ]
    },
    {
      "id": "playbasket_carre",
      "shortName": "CAR",
      "name": "Playbasket Carrè",
      "city": "Carrè",
      "colors": [
        "#003366",
        "#00A3E0"
      ]
    },
    {
      "id": "romano_lombardo_basket",
      "shortName": "ROM",
      "name": "Romano Lombardo Basket",
      "city": "Romano di Lombardia",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "sistema_basket_pordenone",
      "shortName": "SBP",
      "name": "Sistema Basket Pordenone",
      "city": "Pordenone",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "stings_mantova",
      "shortName": "MN",
      "name": "Stings Mantova",
      "city": "Mantova",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "virtus_padova",
      "shortName": "VPD",
      "name": "Virtus Padova",
      "city": "Padova",
      "colors": [
        "#006633",
        "#000000"
      ]
    }
  ],
  "ITA_B2_C": [
    {
      "id": "aurora_basket_chiavari",
      "shortName": "CHI",
      "name": "Aurora Basket Chiavari",
      "city": "Chiavari",
      "colors": [
        "#003366",
        "#FFD700"
      ]
    },
    {
      "id": "basket_cecina",
      "shortName": "CEC",
      "name": "Basket Cecina",
      "city": "Cecina",
      "colors": [
        "#C8102E",
        "#003366"
      ]
    },
    {
      "id": "basket_roma",
      "shortName": "BRO",
      "name": "Basket Roma",
      "city": "Roma",
      "colors": [
        "#C8102E",
        "#000000"
      ]
    },
    {
      "id": "carver_cinecitta",
      "shortName": "CRV",
      "name": "Carver Cinecittà",
      "city": "Roma",
      "colors": [
        "#006633",
        "#FFFFFF"
      ]
    },
    {
      "id": "costone_siena",
      "shortName": "COS",
      "name": "Costone Siena",
      "city": "Siena",
      "colors": [
        "#FFD100",
        "#006633"
      ]
    },
    {
      "id": "etrusca_san_miniato",
      "shortName": "SMI",
      "name": "Etrusca San Miniato",
      "city": "San Miniato",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "maxima_roma_academy",
      "shortName": "MRA",
      "name": "Maxima Roma Academy",
      "city": "Roma",
      "colors": [
        "#002B5C",
        "#D4AF37"
      ]
    },
    {
      "id": "olimpia_legnaia",
      "shortName": "LEG",
      "name": "Olimpia Legnaia",
      "city": "Firenze",
      "colors": [
        "#FFD100",
        "#003366"
      ]
    },
    {
      "id": "s_paolo_ostiense_roma",
      "shortName": "SPO",
      "name": "S. Paolo Ostiense Roma",
      "city": "Roma",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "spezia_basket_club",
      "shortName": "SPZ",
      "name": "Spezia Basket Club",
      "city": "La Spezia",
      "colors": [
        "#000000",
        "#FFFFFF"
      ]
    },
    {
      "id": "stella_azzurra_viterbo",
      "shortName": "VIT",
      "name": "Stella Azzurra Viterbo",
      "city": "Viterbo",
      "colors": [
        "#003399",
        "#FFD700"
      ]
    },
    {
      "id": "tiber_basket_roma",
      "shortName": "TIB",
      "name": "Tiber Basket Roma",
      "city": "Roma",
      "colors": [
        "#002F6C",
        "#FFFFFF"
      ]
    },
    {
      "id": "u_s_empolese",
      "shortName": "EMP",
      "name": "U.S. Empolese",
      "city": "Empoli",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "union_basket_prato",
      "shortName": "PRA",
      "name": "Union Basket Prato",
      "city": "Prato",
      "colors": [
        "#003399",
        "#FFD100"
      ]
    },
    {
      "id": "virtus_siena",
      "shortName": "VSI",
      "name": "Virtus Siena",
      "city": "Siena",
      "colors": [
        "#C8102E",
        "#003366"
      ]
    }
  ],
  "ITA_B2_D": [
    {
      "id": "bakery_piacenza",
      "shortName": "BAK",
      "name": "Bakery Piacenza",
      "city": "Piacenza",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "baskers_forlimpopoli",
      "shortName": "FOR",
      "name": "Baskers Forlimpopoli",
      "city": "Forlimpopoli",
      "colors": [
        "#003399",
        "#FF6600"
      ]
    },
    {
      "id": "bramante_basket_pesaro",
      "shortName": "BRM",
      "name": "Bramante Basket Pesaro",
      "city": "Pesaro",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "grypho_basket_perugia",
      "shortName": "PER",
      "name": "Grypho Basket Perugia",
      "city": "Perugia",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "lg_castelnovo",
      "shortName": "CAS",
      "name": "LG Castelnovo",
      "city": "Castelnovo ne' Monti",
      "colors": [
        "#006633",
        "#FFFFFF"
      ]
    },
    {
      "id": "new_flying_balls_ozzano",
      "shortName": "OZZ",
      "name": "New Flying Balls Ozzano",
      "city": "Ozzano dell'Emilia",
      "colors": [
        "#C8102E",
        "#003366"
      ]
    },
    {
      "id": "olimpia_castello",
      "shortName": "CST",
      "name": "Olimpia Castello",
      "city": "Castel San Pietro Terme",
      "colors": [
        "#006633",
        "#FFFFFF"
      ]
    },
    {
      "id": "pall2014_fulgor_fidenza",
      "shortName": "FID",
      "name": "Pall2014 Fulgor Fidenza",
      "city": "Fidenza",
      "colors": [
        "#003366",
        "#FFD700"
      ]
    },
    {
      "id": "pallacanestro_fossombrone",
      "shortName": "FOS",
      "name": "Pallacanestro Fossombrone",
      "city": "Fossombrone",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "pallacanestro_jesi",
      "shortName": "PJE",
      "name": "Pallacanestro Jesi",
      "city": "Jesi",
      "colors": [
        "#FF6600",
        "#003366"
      ]
    },
    {
      "id": "pallacanestro_senigallia",
      "shortName": "SEN",
      "name": "Pallacanestro Senigallia",
      "city": "Senigallia",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "re_basket_2000",
      "shortName": "RE2",
      "name": "RE Basket 2000",
      "city": "Reggio Emilia",
      "colors": [
        "#C8102E",
        "#003366"
      ]
    },
    {
      "id": "taurus_jesi",
      "shortName": "TAU",
      "name": "Taurus Jesi",
      "city": "Jesi",
      "colors": [
        "#000000",
        "#FFD700"
      ]
    },
    {
      "id": "virtus_imola",
      "shortName": "VIM",
      "name": "Virtus Imola",
      "city": "Imola",
      "colors": [
        "#FFD100",
        "#000000"
      ]
    },
    {
      "id": "virtus_terni",
      "shortName": "TER",
      "name": "Virtus Terni",
      "city": "Terni",
      "colors": [
        "#006633",
        "#C8102E"
      ]
    }
  ],
  "ITA_B2_E": [
    {
      "id": "adria_bari",
      "shortName": "BAR",
      "name": "Adria Bari",
      "city": "Bari",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "amatori_pescara",
      "shortName": "PES",
      "name": "Amatori Pescara",
      "city": "Pescara",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "attila_jr_porto_recanati",
      "shortName": "ATT",
      "name": "Attila Jr Porto Recanati",
      "city": "Porto Recanati",
      "colors": [
        "#003366",
        "#FFD700"
      ]
    },
    {
      "id": "basket_corato",
      "shortName": "COR",
      "name": "Basket Corato",
      "city": "Corato",
      "colors": [
        "#006633",
        "#FFFFFF"
      ]
    },
    {
      "id": "basket_monopoli_2019",
      "shortName": "MNP",
      "name": "Basket Monopoli 2019",
      "city": "Monopoli",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "dinamo_brindisi",
      "shortName": "DBR",
      "name": "Dinamo Brindisi",
      "city": "Brindisi",
      "colors": [
        "#003399",
        "#FFD700"
      ]
    },
    {
      "id": "lions_bisceglie",
      "shortName": "BIS",
      "name": "Lions Bisceglie",
      "city": "Bisceglie",
      "colors": [
        "#003399",
        "#FF6600"
      ]
    },
    {
      "id": "new_virtus_mesagne",
      "shortName": "MES",
      "name": "New Virtus Mesagne",
      "city": "Mesagne",
      "colors": [
        "#FFD100",
        "#003366"
      ]
    },
    {
      "id": "nuovo_basket_aquilano",
      "shortName": "LAQ",
      "name": "Nuovo Basket Aquilano",
      "city": "L'Aquila",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "palla9_nardo",
      "shortName": "NAR",
      "name": "PallA9 Nardò",
      "city": "Nardò",
      "colors": [
        "#800020",
        "#FFFFFF"
      ]
    },
    {
      "id": "pallacanestro_recanati",
      "shortName": "REC",
      "name": "Pallacanestro Recanati",
      "city": "Recanati",
      "colors": [
        "#FFD100",
        "#003366"
      ]
    },
    {
      "id": "valentino_castellaneta",
      "shortName": "CST",
      "name": "Valentino Castellaneta",
      "city": "Castellaneta",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "vigor_matelica",
      "shortName": "MAT",
      "name": "Vigor Matelica",
      "city": "Matelica",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "virtus_civitanova",
      "shortName": "CIV",
      "name": "Virtus Civitanova",
      "city": "Civitanova Marche",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "virtus_matera",
      "shortName": "MTR",
      "name": "Virtus Matera",
      "city": "Matera",
      "colors": [
        "#003399",
        "#FFD700"
      ]
    },
    {
      "id": "virtus_molfetta",
      "shortName": "MOL",
      "name": "Virtus Molfetta",
      "city": "Molfetta",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    }
  ],
  "ITA_B2_F": [
    {
      "id": "air_basket_termoli",
      "shortName": "TRM",
      "name": "Air Basket Termoli",
      "city": "Termoli",
      "colors": [
        "#006633",
        "#FFFFFF"
      ]
    },
    {
      "id": "angri_pallacanestro",
      "shortName": "ANG",
      "name": "Angri Pallacanestro",
      "city": "Angri",
      "colors": [
        "#003399",
        "#FFD700"
      ]
    },
    {
      "id": "basket_academy_catanzaro",
      "shortName": "CAT",
      "name": "Basket Academy Catanzaro",
      "city": "Catanzaro",
      "colors": [
        "#FFD100",
        "#C8102E"
      ]
    },
    {
      "id": "basket_benevento_2017",
      "shortName": "BEN",
      "name": "Basket Benevento 2017",
      "city": "Benevento",
      "colors": [
        "#FFD100",
        "#C8102E"
      ]
    },
    {
      "id": "basket_school_messina",
      "shortName": "BSM",
      "name": "Basket School Messina",
      "city": "Messina",
      "colors": [
        "#FFD100",
        "#C8102E"
      ]
    },
    {
      "id": "bim_bum_basket_rende",
      "shortName": "REN",
      "name": "Bim Bum Basket Rende",
      "city": "Rende",
      "colors": [
        "#C8102E",
        "#FFFFFF"
      ]
    },
    {
      "id": "bk4_0_barcellona",
      "shortName": "BRC",
      "name": "Bk4.0 Barcellona",
      "city": "Barcellona Pozzo di Gotto",
      "colors": [
        "#FFD100",
        "#C8102E"
      ]
    },
    {
      "id": "pallacanestro_piedimonte_mat",
      "shortName": "PDM",
      "name": "Pallacanestro Piedimonte Matese",
      "city": "Piedimonte Matese",
      "colors": [
        "#006633",
        "#FFFFFF"
      ]
    },
    {
      "id": "pallacanestro_sora",
      "shortName": "SRA",
      "name": "Pallacanestro Sora",
      "city": "Sora",
      "colors": [
        "#000000",
        "#FFFFFF"
      ]
    },
    {
      "id": "promobasket_2003_marigliano",
      "shortName": "MAR",
      "name": "Promobasket 2003 Marigliano",
      "city": "Marigliano",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "sb_basket_school_gela",
      "shortName": "GEL",
      "name": "SB Basket School Gela",
      "city": "Gela",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "svincolati_milazzo",
      "shortName": "MIL",
      "name": "Svincolati Milazzo",
      "city": "Milazzo",
      "colors": [
        "#003366",
        "#FF6600"
      ]
    },
    {
      "id": "virtus_ragusa",
      "shortName": "RAG",
      "name": "Virtus Ragusa",
      "city": "Ragusa",
      "colors": [
        "#003399",
        "#FFFFFF"
      ]
    },
    {
      "id": "virtus_sarno",
      "shortName": "SRN",
      "name": "Virtus Sarno",
      "city": "Sarno",
      "colors": [
        "#006633",
        "#FFFFFF"
      ]
    }
  ]
};
