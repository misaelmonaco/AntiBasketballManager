import { getMatchBoxscore } from './boxScoreCommands';
import { advanceDays } from './calendarCommands';
import { manageClubAndSave } from './clubCommands';
import { manageFinances } from './financeCommands';
import { getInboxMessages, handleInboxAndTalks } from './inboxCommands';
import { controlLiveMatch } from './liveMatchCommands';
import {
  buyoutRivalPlayer,
  getPendingOffers,
  manageLoans,
  negotiateFreeAgent,
  proposeTrade,
  renewPlayerContract,
  respondIncomingOffer,
  withdrawFreeAgentOffer,
} from './marketCommands';
import {
  getCareerOverview,
  getFinances,
  getRoster,
  getStandings,
  setActiveView,
} from './overviewCommands';
import { getPlayerDetails, searchFreeAgents, searchPlayers } from './playerSearchCommands';
import { manageRosterAndYouth } from './rosterCommands';
import { manageRotations, setTactics } from './rotationCommands';
import { getSchedule } from './scheduleCommands';
import { manageScouting, manageStaff, manageTraining } from './staffCommands';
import { McpCommand } from './mcpContext';

/** Tutti i comandi MCP: il nome è quello usato dal server in `mcp-server/`. */
export const MCP_COMMANDS: Record<string, McpCommand> = {
  get_career_overview: getCareerOverview,
  get_roster: getRoster,
  get_standings: getStandings,
  get_finances: getFinances,
  search_free_agents: searchFreeAgents,
  get_inbox_messages: getInboxMessages,
  get_pending_offers: getPendingOffers,
  advance_days: advanceDays,
  set_tactics: setTactics,
  negotiate_free_agent: negotiateFreeAgent,
  withdraw_free_agent_offer: withdrawFreeAgentOffer,
  respond_incoming_offer: respondIncomingOffer,
  manage_finances: manageFinances,
  set_active_view: setActiveView,
  manage_rotations: manageRotations,
  manage_roster_and_youth: manageRosterAndYouth,
  search_players: searchPlayers,
  get_player_details: getPlayerDetails,
  renew_player_contract: renewPlayerContract,
  buyout_rival_player: buyoutRivalPlayer,
  propose_trade: proposeTrade,
  manage_loans: manageLoans,
  get_schedule: getSchedule,
  get_match_boxscore: getMatchBoxscore,
  control_live_match: controlLiveMatch,
  manage_training: manageTraining,
  manage_staff: manageStaff,
  manage_scouting: manageScouting,
  handle_inbox_and_talks: handleInboxAndTalks,
  manage_club_and_save: manageClubAndSave,
};
