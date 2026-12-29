import { getChatTopicsForChannel } from '../../engine/interactionChatEngine';
import { useGameStore } from '../../store/gameStore';
import { ChatChannel, ChatTone } from '../../types';
import {
  fail,
  findAction,
  fromOutcome,
  McpCommand,
  McpCommandResult,
  McpContext,
  readLimit,
} from './mcpContext';

/** Messaggi del Centro Mail. */
export function getInboxMessages({ career, args }: McpContext): McpCommandResult {
  const onlyUnread = Boolean(args.onlyUnread);
  const limit = readLimit(args.limit, 15, 30);
  const list = (career.messages ?? [])
    .filter((m) => (onlyUnread ? !m.read : true))
    .slice(0, limit)
    .map((m) => ({
      id: m.id,
      category: m.category,
      senderName: m.senderName,
      subject: m.subject,
      body: m.body,
      date: m.date,
      read: m.read,
      urgent: Boolean(m.urgent),
      choices: m.choices?.map((c) => ({ id: c.id, label: c.label })) ?? [],
      resolvedChoiceId: m.resolvedChoiceId ?? null,
    }));

  return { ok: true, data: { messages: list } };
}

/** Azione su un messaggio indicato per id. */
function onMessage(apply: (ctx: McpContext, messageId: string) => McpCommandResult): McpCommand {
  return (ctx) => {
    const messageId = String(ctx.args.messageId || '');
    return messageId ? apply(ctx, messageId) : fail('Specifica messageId.');
  };
}

function resolveChoice({ state, career, args }: McpContext): McpCommandResult {
  const messageId = String(args.messageId || '');
  const choiceId = String(args.choiceId || '');
  if (!messageId || !choiceId) return fail('Specifica messageId e choiceId.');
  const msg = (career.messages ?? []).find((m) => m.id === messageId);
  if (!msg) return fail('Messaggio non trovato.');
  if (msg.resolvedChoiceId) return fail('Messaggio già risolto in precedenza.');

  state.resolveMessageChoice(messageId, choiceId);
  const after = useGameStore.getState();
  const resolved = (after.career?.messages ?? []).find((m) => m.id === messageId);
  return {
    ok: true,
    data: {
      messageId,
      resolvedChoiceId: resolved?.resolvedChoiceId ?? choiceId,
      resolutionNote: resolved?.resolutionNote ?? after.toast,
    },
  };
}

const CHAT_CHANNELS: readonly ChatChannel[] = ['player', 'board', 'media'];

function listTalkTopics({ args }: McpContext): McpCommandResult {
  const channel = (args.channel as ChatChannel) ?? 'player';
  if (!CHAT_CHANNELS.includes(channel)) {
    return fail("channel deve essere 'player', 'board' o 'media'.");
  }
  return { ok: true, data: { channel, topics: getChatTopicsForChannel(channel) } };
}

function talk({ state, args }: McpContext): McpCommandResult {
  const channel = args.channel as ChatChannel;
  const topicId = String(args.topicId || '');
  if (!CHAT_CHANNELS.includes(channel) || !topicId) {
    return fail("Specifica channel ('player'|'board'|'media') e topicId.");
  }
  const res = state.sendChatInteraction({
    channel,
    playerId: args.playerId ? String(args.playerId) : undefined,
    topicId,
    tone: (args.tone as ChatTone) ?? 'diplomatic',
  });
  return fromOutcome(res.ok, res);
}

const INBOX_ACTIONS: Record<string, McpCommand> = {
  mark_all_read: ({ state }) => {
    state.markAllMessagesRead();
    return { ok: true, data: { message: 'Tutti i messaggi segnati come letti.' } };
  },
  mark_read: onMessage(({ state }, messageId) => {
    state.markMessageRead(messageId);
    return { ok: true, data: { messageId, read: true } };
  }),
  delete_message: onMessage(({ state }, messageId) => {
    state.deleteMessage(messageId);
    return { ok: true, data: { deletedMessageId: messageId } };
  }),
  resolve_choice: resolveChoice,
  list_talk_topics: listTalkTopics,
  talk,
};

/** Gestione dei messaggi e colloqui con giocatori, dirigenza e stampa. */
export const handleInboxAndTalks: McpCommand = (ctx) => {
  const action = String(ctx.args.action || '');
  const run = findAction(INBOX_ACTIONS, action);
  return run ? run(ctx) : fail(`Azione handle_inbox_and_talks non valida: ${action}`);
};
