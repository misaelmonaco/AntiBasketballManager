import { daysBetween } from './calendarUtils';
import { getLeagueConfig } from '../data/teams';
import { resolveBoardTalk } from './chat/boardTalks';
import { resolveMediaTalk } from './chat/mediaTalks';
import { resolvePlayerTalk } from './chat/playerTalks';
import { TalkResult } from './chat/talkResult';
import {
  CareerSave,
  ChatChannel,
  ChatMessageBubble,
  ChatThreadLog,
  ChatTone,
  NewsItem,
  Player,
  Team,
} from '../types';

export { getChatTopicsForChannel } from './chat/chatTopics';
export type { ChatTopicOption } from './chat/chatTopics';

export const CHAT_COOLDOWN_DAYS: Record<ChatChannel, number> = {
  player: 7,
  board: 14,
  media: 7,
};

export interface ChatOutcomeResult {
  coachLine: string;
  npcLine: string;
  npcName: string;
  effects: string[];
  playerMoraleDelta: number;
  teamMoraleDelta: number;
  chemistryDelta: number;
  confidenceDelta: number;
  budgetDelta: number;
  reputationDelta: number;
  newsItem?: NewsItem;
}

export function getChatChannelKey(channel: ChatChannel, playerId?: string): string {
  if (channel === 'player' && playerId) {
    return `player:${playerId}`;
  }
  return channel;
}

export function getChatCooldownRemaining(
  chatHistory: Record<string, ChatThreadLog> | undefined,
  channel: ChatChannel,
  currentDate: string,
  playerId?: string
): number {
  const key = getChatChannelKey(channel, playerId);
  const thread = chatHistory?.[key];
  if (!thread?.lastInteractionDate) return 0;
  const elapsed = daysBetween(thread.lastInteractionDate, currentDate);
  if (elapsed < 0) return 0;
  return Math.max(0, CHAT_COOLDOWN_DAYS[channel] - elapsed);
}

function targetMaxRankForObjective(career: CareerSave, userTeam: Team): number {
  const obj = career.boardObjective ?? 'Qualificazione Playoff';
  if (obj === 'Vincere lo Scudetto') return 3;
  if (obj === 'Semifinale Playoff') return 5;
  if (obj === 'Qualificazione Playoff') return 8;
  return Math.max(10, Math.round(userTeam.prestige >= 55 ? 12 : 14));
}

function completeOutcome(npcName: string, talk: TalkResult): ChatOutcomeResult {
  return {
    coachLine: talk.coachLine,
    npcLine: talk.npcLine,
    npcName,
    effects: talk.effects,
    playerMoraleDelta: talk.playerMoraleDelta ?? 0,
    teamMoraleDelta: talk.teamMoraleDelta ?? 0,
    chemistryDelta: talk.chemistryDelta ?? 0,
    confidenceDelta: talk.confidenceDelta ?? 0,
    budgetDelta: talk.budgetDelta ?? 0,
    reputationDelta: talk.reputationDelta ?? 0,
    ...(talk.newsItem ? { newsItem: talk.newsItem } : {}),
  };
}

/** Esito di un colloquio: gli argomenti stanno in `chat/`, uno per funzione. */
export function resolveChatInteraction(params: {
  career: CareerSave;
  userTeam: Team;
  channel: ChatChannel;
  topicId: string;
  tone: ChatTone;
  currentDate: string;
  player?: Player;
  userRank?: number;
}): ChatOutcomeResult {
  const { career, userTeam, channel, topicId, tone, currentDate, player, userRank = 6 } = params;
  const lockerSkill = career.managerProfile?.attributes.lockerRoom ?? 10;
  const reputation = career.managerProfile?.reputation ?? 58;

  if (channel === 'player' && player) {
    const talk = resolvePlayerTalk(topicId, {
      player,
      tone,
      userTeam,
      lockerBonus: lockerSkill >= 14 ? 2 : lockerSkill >= 11 ? 1 : 0,
      isEgocentric: player.personality === 'Egocentrico',
      isLeader: player.personality === 'Leader' || player.personality === 'Professionista',
    });
    return completeOutcome(`${player.firstName} ${player.lastName}`, talk);
  }

  if (channel === 'board') {
    const talk = resolveBoardTalk(topicId, {
      career,
      userTeam,
      tone,
      userRank,
      reputation,
      conf: career.boardConfidence ?? 75,
      onTarget: userRank <= targetMaxRankForObjective(career, userTeam),
    });
    return completeOutcome(`Presidenza ${userTeam.shortName}`, talk);
  }

  const talk = resolveMediaTalk(topicId, {
    career,
    userTeam,
    tone,
    currentDate,
    userRank,
    reputation,
    lockerSkill,
    leagueCfg: getLeagueConfig(userTeam.leagueId),
  });
  return completeOutcome('Sala Stampa', talk);
}

export function appendChatBubbles(
  existing: ChatThreadLog | undefined,
  channelKey: string,
  currentDate: string,
  coachName: string,
  outcome: ChatOutcomeResult
): ChatThreadLog {
  const nowId = Date.now();
  const coachBubble: ChatMessageBubble = {
    id: `chat_${nowId}_c`,
    sender: 'coach',
    senderName: coachName,
    text: outcome.coachLine,
    timestamp: currentDate,
  };
  const npcBubble: ChatMessageBubble = {
    id: `chat_${nowId}_n`,
    sender: 'npc',
    senderName: outcome.npcName,
    text: outcome.npcLine,
    timestamp: currentDate,
    effects: outcome.effects,
  };

  return {
    channelKey,
    lastInteractionDate: currentDate,
    messages: [...(existing?.messages ?? []), coachBubble, npcBubble].slice(-12),
  };
}
