import { Player, Team } from '../../types';

/** Medie stagionali di un giocatore per le classifiche individuali di lega. */
export interface LeaguePlayerRow {
  player: Player;
  team: Team;
  gp: number;
  mpg: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  pir: number;
  fgPct: number;
  tpPct: number;
  ftPct: number;
  fga: number;
  tpa: number;
}
