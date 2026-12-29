import {
  createPlayer,
  generateYouthIntakePlayers,
} from '../data/generator';
import { isSerieB2League } from '../data/teams';
import {
  LeagueId,
  Player,
  Position,
  Tactics,
  Team,
} from '../types';
import {
  computeInitialClubCash,
  normalizeClubFacilities,
} from './facilitiesEngine';
import {
  autoBalanceRotationMinutes,
  autoFixRosterLineup,
  calculateOverall,
  calculateWageBill,
} from './ratings';

export type RoadToGloryProfileId = 'startup' | 'balanced' | 'consortium';

export interface RoadToGloryProfileDef {
  id: RoadToGloryProfileId;
  label: string;
  subtitle: string;
  budget: number;
  cash: number;
  arenaCapacity: number;
  prestige: number;
  avgOverall: number;
  foreignSlots: 0 | 1;
}

export const ROAD_TO_GLORY_PROFILES: RoadToGloryProfileDef[] = [
  {
    id: 'startup',
    label: 'Start-up di Quartiere (Hardcore)',
    subtitle: 'Budget ridotto, palazzetto piccolo e rosa 100% italiana giovane da crescere.',
    budget: 260_000,
    cash: 45_000,
    arenaCapacity: 1200,
    prestige: 40,
    avgOverall: 50,
    foreignSlots: 0,
  },
  {
    id: 'balanced',
    label: 'Progetto Solido (Consigliato)',
    subtitle: 'Budget equilibrato da Serie B2, rosa solida di formazione italiana e buona cassa iniziale.',
    budget: 340_000,
    cash: 75_000,
    arenaCapacity: 1700,
    prestige: 45,
    avgOverall: 52,
    foreignSlots: 0,
  },
  {
    id: 'consortium',
    label: 'Consorzio Ambizioso',
    subtitle: 'Investimento iniziale importante e palazzetto capiente per puntare subito alla Serie B.',
    budget: 420_000,
    cash: 110_000,
    arenaCapacity: 2300,
    prestige: 50,
    avgOverall: 55,
    foreignSlots: 0,
  },
];

export interface RoadToGloryClubConfig {
  name: string;
  shortName: string;
  city: string;
  arena: string;
  primaryColor: string;
  secondaryColor: string;
  profileId: RoadToGloryProfileId;
  leagueId?: LeagueId;
  replaceTeamId?: string;
  roster: Player[];
  youthRoster: Player[];
}

/**
 * Applica una modifica del wizard tenendo coerenti i dati collegati:
 * data di nascita con l'età, overall e ruolo secondario con il ruolo principale.
 */
export function applyRoadToGloryPlayerEdit(
  player: Player,
  patch: Partial<Player>,
  seasonYear = 2026
): Player {
  const next = { ...player, ...patch };
  if (patch.age !== undefined && patch.age !== player.age) {
    next.birthDate = `${player.birthDate.slice(0, 6)}${seasonYear - patch.age}`;
  }
  if (patch.primaryPosition && patch.primaryPosition !== player.primaryPosition) {
    next.overall = calculateOverall(player.attributes, patch.primaryPosition);
    next.potential = Math.max(next.overall, player.potential ?? 0);
    if (next.secondaryPosition === patch.primaryPosition) {
      next.secondaryPosition = player.primaryPosition;
    }
  }
  return next;
}

/** Completa i nomi lasciati vuoti e assegna un numero libero alle maglie duplicate. */
function sanitizeCustomPlayers(players: Player[], usedNumbers: Set<number>): Player[] {
  return players.map((p) => {
    let jerseyNumber = p.jerseyNumber;
    while (usedNumbers.has(jerseyNumber)) jerseyNumber = (jerseyNumber + 1) % 100;
    usedNumbers.add(jerseyNumber);
    return {
      ...p,
      jerseyNumber,
      firstName: p.firstName.trim() || 'Nuovo',
      lastName: p.lastName.trim() || `Giocatore ${jerseyNumber}`,
    };
  });
}

const STARTER_POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const BENCH_POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'SG', 'PF'];

/**
 * Genera una rosa completa (12 giocatori conformi alle regole Serie B2 + 4 giovani U19)
 * pronta per essere personalizzata dal giocatore nel wizard Road to Glory.
 */
export function generateRoadToGloryStarterRoster(
  profileId: RoadToGloryProfileId,
  seasonYear = 2026
): { roster: Player[]; youthRoster: Player[] } {
  const profile =
    ROAD_TO_GLORY_PROFILES.find((p) => p.id === profileId) ??
    ROAD_TO_GLORY_PROFILES[1];

  const usedNumbers = new Set<number>();
  const pickJersey = (fallback: number) => {
    let n = fallback;
    while (usedNumbers.has(n) || n > 99) {
      n = (n % 99) + 1;
    }
    usedNumbers.add(n);
    return n;
  };

  // La Start-up punta davvero sui giovani: 19-25 anni
  const pickAge = () =>
    profile.id === 'startup' ? 19 + Math.floor(Math.random() * 7) : undefined;

  const roster: Player[] = [];
  const salaryScale = 0.095; // In linea con gli ingaggi dei club reali di Serie B2

  STARTER_POSITIONS.forEach((pos, idx) => {
    const isForeign = profile.foreignSlots === 1 && idx === 1;
    const p = createPlayer({
      position: pos,
      tier: profile.avgOverall + (isForeign ? 4 : 2),
      isItalian: !isForeign,
      nationality: isForeign ? 'USA' : 'ITA',
      rosterSlot: 'starter',
      minutePriority: idx < 2 ? 'Alta' : 'Media',
      salaryScale,
      age: pickAge(),
    });
    roster.push({
      ...p,
      jerseyNumber: pickJersey([4, 7, 11, 14, 21][idx]),
      contractYears: idx < 3 ? 2 : 1,
      isItalianFormation: !isForeign,
      formationCountry: !isForeign ? 'ITA' : undefined,
    });
  });

  BENCH_POSITIONS.forEach((pos, idx) => {
    const p = createPlayer({
      position: pos,
      tier: Math.max(44, profile.avgOverall - 2 - Math.floor(idx / 3)),
      isItalian: true,
      nationality: 'ITA',
      rosterSlot: 'bench',
      minutePriority: idx < 3 ? 'Media' : 'Bassa',
      salaryScale: salaryScale * 0.8,
      age: pickAge(),
    });
    roster.push({
      ...p,
      jerseyNumber: pickJersey([0, 5, 8, 12, 15, 23, 33][idx]),
      contractYears: idx % 2 === 0 ? 2 : 1,
      isItalianFormation: true,
      formationCountry: 'ITA',
    });
  });

  // Assicura che il monte ingaggi iniziale stia comodo dentro l'82% del budget
  const curWage = calculateWageBill(roster);
  const maxInitialWage = Math.round(profile.budget * 0.82);
  const normalizedRoster =
    curWage > maxInitialWage && curWage > 0
      ? roster.map((p) => {
          const scaled = Math.max(
            4_000,
            Math.round(((p.salary * maxInitialWage) / curWage) / 500) * 500
          );
          return {
            ...p,
            salary: scaled,
            buyoutClause: Math.round(scaled * p.contractYears * 0.65),
          };
        })
      : roster;

  const youthRoster = generateYouthIntakePlayers(
    profile.prestige,
    4,
    seasonYear,
    1,
    'ITA_B2_A'
  ).map((yp, idx) => ({
    ...yp,
    jerseyNumber: 40 + idx,
    contractYears: 2 as const,
  }));

  return {
    roster: autoBalanceRotationMinutes(
      autoFixRosterLineup(normalizedRoster, 'ITA_B2_A')
    ),
    youthRoster,
  };
}

/**
 * Costruisce il club personalizzato Road to Glory pronto per sostituire
 * una squadra di Serie B2 nel campionato italiano.
 */
export function buildCustomRoadToGloryTeam(params: {
  config: RoadToGloryClubConfig;
  templateB2Team: Team;
  tactics?: Tactics;
}): Team {
  const { config, templateB2Team, tactics } = params;
  const profile =
    ROAD_TO_GLORY_PROFILES.find((p) => p.id === config.profileId) ??
    ROAD_TO_GLORY_PROFILES[1];

  const cleanName = config.name.trim() || 'Nuova Pallacanestro';
  const cleanShort =
    config.shortName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4) || 'RTG';
  const cleanCity = config.city.trim() || 'Italia';
  const cleanArena = config.arena.trim() || `Pala${cleanCity}`;

  const targetLeagueId: LeagueId =
    config.leagueId && isSerieB2League(config.leagueId)
      ? config.leagueId
      : isSerieB2League(templateB2Team.leagueId)
      ? templateB2Team.leagueId
      : 'ITA_B2_A';

  const usedNumbers = new Set<number>();
  const fixedRoster = autoBalanceRotationMinutes(
    autoFixRosterLineup(
      sanitizeCustomPlayers(config.roster, usedNumbers),
      targetLeagueId
    )
  );
  const wageBill = calculateWageBill(fixedRoster);
  const finalBudget = Math.max(
    profile.budget,
    Math.round((wageBill * 1.15) / 5_000) * 5_000
  );
  const finalCash = Math.max(
    profile.cash,
    computeInitialClubCash(finalBudget, profile.prestige)
  );

  return {
    ...templateB2Team,
    id: `rtg_club_${Date.now()}`,
    name: cleanName,
    shortName: cleanShort,
    city: cleanCity,
    arena: cleanArena,
    arenaCapacity: profile.arenaCapacity,
    primaryColor: config.primaryColor || '#f97316',
    secondaryColor: config.secondaryColor || '#f8fafc',
    leagueId: targetLeagueId,
    lbaRosterFormat: undefined,
    euroCup: undefined,
    budget: finalBudget,
    cash: finalCash,
    prestige: profile.prestige,
    facilities: normalizeClubFacilities(
      { arenaLevel: 1, trainingLevel: 1, medicalLevel: 1, youthLevel: 1, hospitalityLevel: 1 },
      targetLeagueId,
      profile.prestige
    ),
    localSponsors: [],
    tactics: tactics ? { ...tactics } : { ...templateB2Team.tactics },
    roster: fixedRoster,
    youthRoster: sanitizeCustomPlayers(config.youthRoster, usedNumbers),
    chemistry: 72,
  };
}
