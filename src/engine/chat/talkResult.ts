import { ChatTone, NewsItem } from '../../types';

/** Esito di un argomento di colloquio: gli effetti non indicati valgono zero. */
export interface TalkResult {
  coachLine: string;
  npcLine: string;
  effects: string[];
  playerMoraleDelta?: number;
  teamMoraleDelta?: number;
  chemistryDelta?: number;
  confidenceDelta?: number;
  budgetDelta?: number;
  reputationDelta?: number;
  newsItem?: NewsItem;
}

export function byTone(tone: ChatTone, lines: Record<ChatTone, string>): string {
  if (tone === 'encouraging') return lines.encouraging;
  return tone === 'diplomatic' ? lines.diplomatic : lines.demanding;
}

/** Cerca un argomento senza confondersi con le proprietà ereditate dagli oggetti. */
export function findTalk<T>(table: Record<string, T>, topicId: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, topicId) ? table[topicId] : undefined;
}
