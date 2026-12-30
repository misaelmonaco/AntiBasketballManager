import { CareerSave, GameSummaryBox, Player, PlayerGameLogEntry, Team } from '../types';

/**
 * Riduzione del peso dei salvataggi. Due passaggi distinti:
 * - `compactCareerMatchDetails` toglie cronaca e mappa tiri dalle gare che non riguardano
 *   il campionato o il club dell'utente (il tabellino completo resta sempre) e, con
 *   `compactTeamDetails`, registro partite e mappa tiri dei giocatori degli altri campionati;
 * - `packSaveData` / `unpackSaveData` riscrivono senza perdite le liste di oggetti uguali
 *   (tabellini, registri partita, tiri) indicando i nomi dei campi una volta sola.
 */

export function stripMatchDetails(summary: GameSummaryBox): GameSummaryBox {
  if (!summary.scoringPlays && !summary.shotLog) return summary;
  const light = { ...summary };
  delete light.scoringPlays;
  delete light.shotLog;
  return light;
}

/** Campionato di cui si conserva il dettaglio completo delle partite. */
export function getDetailLeagueId(
  teams: Team[],
  userTeamId: string | undefined,
  observerMode?: boolean
): string {
  if (observerMode) return 'ITA_LBA';
  return teams.find((t) => t.id === userTeamId)?.leagueId ?? 'ITA_LBA';
}

/** Partite recenti sempre conservate nel registro del giocatore. */
const RECENT_GAMES = 5;
/** Oltre questa lunghezza il registro si riduce: una volta ridotto resta sempre più corto. */
const MAX_LOG_GAMES = 20;

const percentage = (made: number, attempts: number) =>
  attempts > 0 ? Math.round((made / attempts) * 100) : -1;

/** Le voci di `computePlayerSeasonHighs`: per ognuna si tiene la partita del massimo stagionale. */
const SEASON_HIGHS: ((g: PlayerGameLogEntry) => number)[] = [
  (g) => g.points,
  (g) => g.minutes,
  (g) => g.dreb ?? 0,
  (g) => g.oreb ?? 0,
  (g) => g.rebounds,
  (g) => g.assists,
  (g) => g.steals,
  (g) => g.turnovers,
  (g) => g.blocks,
  (g) => g.pir,
  (g) => percentage(g.fgm, g.fga),
  (g) => percentage(g.tpm, g.tpa),
  (g) => percentage(g.ftm, g.fta),
];

/** Riduce il registro (dalla gara più recente) alle ultime partite e a quelle dei massimi stagionali. */
export function compactGameLog(log: PlayerGameLogEntry[]): PlayerGameLogEntry[] {
  if (log.length <= MAX_LOG_GAMES) return log;
  const keep = new Set(log.slice(0, RECENT_GAMES));
  for (const read of SEASON_HIGHS) {
    keep.add(log.reduce((best, g) => (read(g) > read(best) ? g : best)));
  }
  return log.filter((g) => keep.has(g));
}

function compactPlayer(player: Player): Player {
  const gameLog = player.gameLog && compactGameLog(player.gameLog);
  const dropShots = Boolean(player.seasonStats?.shotChart?.length);
  if (gameLog === player.gameLog && !dropShots) return player;
  return {
    ...player,
    gameLog,
    seasonStats: dropShots ? { ...player.seasonStats, shotChart: [] } : player.seasonStats,
  };
}

/** Alleggerisce le statistiche dei giocatori; restituisce gli stessi oggetti dove non cambia nulla. */
export function compactTeamDetails(
  teams: Team[],
  userTeamId: string | undefined,
  observerMode?: boolean
): Team[] {
  const detailLeagueId = getDetailLeagueId(teams, userTeamId, observerMode);
  return teams.map((team) => {
    if (!team.roster) return team;
    if (team.id === userTeamId || (team.leagueId ?? 'ITA_LBA') === detailLeagueId) return team;
    const roster = team.roster.map(compactPlayer);
    return roster.some((p, i) => p !== team.roster[i]) ? { ...team, roster } : team;
  });
}

export function compactCareerMatchDetails(career: CareerSave): CareerSave {
  const detailLeagueId = getDetailLeagueId(
    career.teams ?? [],
    career.userTeamId,
    career.observerMode
  );
  const userId = career.observerMode ? undefined : career.userTeamId;
  const isUserGame = (g: { homeTeamId: string; awayTeamId: string }) =>
    Boolean(userId) && (g.homeTeamId === userId || g.awayTeamId === userId);
  const lighten = <
    G extends { homeTeamId: string; awayTeamId: string; summary?: GameSummaryBox }
  >(
    g: G
  ): G =>
    !g.summary || isUserGame(g) || !(g.summary.scoringPlays || g.summary.shotLog)
      ? g
      : { ...g, summary: stripMatchDetails(g.summary) };

  const euro = career.euroLeagues;
  return {
    ...career,
    teams: career.teams && compactTeamDetails(career.teams, career.userTeamId, career.observerMode),
    schedule: (career.schedule ?? []).map((g) =>
      (g.leagueId ?? 'ITA_LBA') === detailLeagueId ? g : lighten(g)
    ),
    euroLeagues: euro
      ? {
          EL: {
            ...euro.EL,
            matches: euro.EL.matches?.map(lighten),
            knockout: euro.EL.knockout?.map(lighten),
          },
          EC: {
            ...euro.EC,
            matches: euro.EC.matches?.map(lighten),
            knockout: euro.EC.knockout?.map(lighten),
          },
        }
      : euro,
  };
}

const KEYS = '__k';
const ROWS = '__r';
const MIN_ROWS = 3;

type JsonObject = Record<string, unknown>;

function isPlainObject(v: unknown): v is JsonObject {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function definedKeys(o: JsonObject): string[] {
  return Object.keys(o).filter((k) => o[k] !== undefined);
}

export function packSaveData(value: unknown): unknown {
  if (Array.isArray(value)) {
    if (value.length >= MIN_ROWS && value.every(isPlainObject)) {
      const rows = value as JsonObject[];
      const keys = definedKeys(rows[0]);
      const uniform =
        keys.length > 0 &&
        rows.every((r) => {
          const own = definedKeys(r);
          return own.length === keys.length && keys.every((k) => r[k] !== undefined);
        });
      if (uniform) {
        return { [KEYS]: keys, [ROWS]: rows.map((r) => keys.map((k) => packSaveData(r[k]))) };
      }
    }
    return value.map(packSaveData);
  }
  if (isPlainObject(value)) {
    const out: JsonObject = {};
    for (const k of definedKeys(value)) out[k] = packSaveData(value[k]);
    return out;
  }
  return value;
}

/** Accetta anche i salvataggi precedenti, non impacchettati: li restituisce invariati. */
export function unpackSaveData(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(unpackSaveData);
  if (isPlainObject(value)) {
    const keys = value[KEYS];
    const rows = value[ROWS];
    if (Array.isArray(keys) && Array.isArray(rows)) {
      return rows.map((row: unknown[]) => {
        const o: JsonObject = {};
        keys.forEach((k: string, i) => {
          o[k] = unpackSaveData(row[i]);
        });
        return o;
      });
    }
    const out: JsonObject = {};
    for (const k of Object.keys(value)) out[k] = unpackSaveData(value[k]);
    return out;
  }
  return value;
}
