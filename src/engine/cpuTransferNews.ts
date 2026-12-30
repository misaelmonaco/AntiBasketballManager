import { LeagueId, NewsItem, Player } from '../types';
import type { CpuTransferMove } from './cpuTransferEngine';
import { formatEuro } from './ratings';

const shortName = (p: Player) => `${p.firstName[0]}. ${p.lastName}`;

function describeMove({ kind, buyer, seller, player, swappedPlayer, fee }: CpuTransferMove): string {
  if (kind === 'buyout') {
    return `${buyer.name} acquista ${shortName(player)} da ${seller.name} per ${formatEuro(fee)}`;
  }
  if (kind === 'loan') {
    return `${seller.name} presta ${shortName(player)} a ${buyer.name}`;
  }
  return `${buyer.name} e ${seller.name} si scambiano ${shortName(swappedPlayer!)} e ${shortName(player)}`;
}

/** Una notizia per i movimenti nella lega dell'utente, un solo riepilogo per tutti gli altri. */
export function buildTransferNews(
  moves: CpuTransferMove[],
  userLeagueId: LeagueId | undefined,
  round: number
): NewsItem[] {
  const isNearby = (m: CpuTransferMove) =>
    m.buyer.leagueId === userLeagueId || m.seller.leagueId === userLeagueId;
  const nearby = moves.filter(isNearby);
  const others = moves
    .filter((m) => !isNearby(m))
    .sort((a, b) => b.player.overall - a.player.overall)
    .slice(0, 5);
  const news: NewsItem[] = nearby.map((m) => ({
    id: `news_cpu_move_${round}_${m.player.id}`,
    round,
    category: 'Mercato',
    title: describeMove(m),
    body: `${m.player.firstName} ${m.player.lastName} (${m.player.primaryPosition}, ${m.player.age} anni, OVR ${m.player.overall}) lascia ${m.seller.name} e va a ${m.buyer.name}.${
      m.released ? ` Per fargli posto il club svincola ${shortName(m.released)}.` : ''
    }${m.replacement ? ` ${m.seller.name} lo sostituisce con ${shortName(m.replacement)}.` : ''}`,
  }));
  if (others.length > 0) {
    news.push({
      id: `news_cpu_moves_${round}_${others[0].player.id}`,
      round,
      category: 'Mercato',
      title: 'Mercato: i movimenti negli altri campionati',
      body: `${others.map(describeMove).join(' • ')}.`,
    });
  }
  return news;
}
