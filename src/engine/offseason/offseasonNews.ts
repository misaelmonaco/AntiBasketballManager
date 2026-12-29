import { getLeagueConfig } from '../../data/teams';
import { LeagueId, NewsItem, Player } from '../../types';
import { findReplacedEuroLeagueClub } from './europeanSpots';
import { RetiredPlayer, SeasonContext } from './seasonContext';
import { SeasonResults } from './seasonResults';

export function createRetirementNews(
  { nextSeasonYear }: SeasonContext,
  retired: RetiredPlayer[]
): NewsItem[] {
  const notableRetirements = retired
    .filter((r) => r.isUserTeam || r.player.overall >= 72)
    .sort((a, b) => Number(b.isUserTeam) - Number(a.isUserTeam) || b.player.overall - a.player.overall)
    .slice(0, 5);
  if (notableRetirements.length === 0) return [];
  return [
    {
      id: `news_retirements_${nextSeasonYear}_${Date.now()}`,
      round: 1,
      category: 'Lega',
      title: `Ritiri di fine stagione (${retired.length} veterani lasciano il parquet)`,
      body: `Appendono le scarpe al chiodo ${notableRetirements
        .map(
          (r) =>
            `${r.player.firstName} ${r.player.lastName} (${r.player.age} anni, ${r.teamName})`
        )
        .join(', ')}. Nuovi giovani talenti sono già pronti a raccoglierne l'eredità tra vivai e Free Agency.`,
    },
  ];
}

export function createNcaaNews(
  { nextSeasonYear }: SeasonContext,
  ncaaGraduates: Player[]
): NewsItem[] {
  if (ncaaGraduates.length === 0) return [];
  return [
    {
      id: `news_ncaa_${nextSeasonYear}_${Date.now()}`,
      round: 1,
      category: 'Mercato',
      title: `Classe NCAA ${nextSeasonYear}: ${ncaaGraduates.length} nuovi prospetti tra i Free Agent`,
      body: `Nuovi giocatori in uscita dal college sono ora ingaggiabili tra gli Svincolati, tra cui ${ncaaGraduates
        .slice(0, 4)
        .map((p) => `${p.firstName} ${p.lastName} (${p.primaryPosition}, OVR ${p.overall})`)
        .join(', ')}.`,
    },
  ];
}

export function createRegulationNews(
  { nextSeasonYear }: SeasonContext,
  nextUserLeagueId: LeagueId,
  regulationNotice: string | undefined
): NewsItem[] {
  if (!regulationNotice) return [];
  return [
    {
      id: `news_reg_change_${nextSeasonYear}_${Date.now()}`,
      round: 1,
      category: 'Lega',
      title: `Adeguamento Roster — ${getLeagueConfig(nextUserLeagueId).name}`,
      body: regulationNotice,
    },
  ];
}

export function createEuroRecapNews(
  { nextSeasonYear, finishedSeasonLabel }: SeasonContext,
  results: SeasonResults
): NewsItem[] {
  const { EL, EC } = results.euro;
  if (!EL.championName && !EC.championName) return [];
  const replaced = findReplacedEuroLeagueClub(results);
  const mvpNote = EL.mvpName ? ` (MVP: ${EL.mvpName})` : '';
  const promotionNote = replaced
    ? ` — qualificata in EuroLega al posto di ${replaced.teamName}!`
    : '.';
  return [
    {
      id: `news_euro_recap_${nextSeasonYear}_${Date.now()}`,
      round: 1,
      category: 'Lega',
      title: `Coppe Europee ${finishedSeasonLabel}: trionfano ${EL.championName ?? '-'} (EL) e ${EC.championName ?? '-'} (EC)`,
      body: `EuroLega: ${EL.championName ?? '-'}${mvpNote}. EuroCup: ${EC.championName ?? '-'}${promotionNote}`,
    },
  ];
}

export function createNewSeasonNews(
  { nextSeasonYear, movements }: SeasonContext,
  startDate: string,
  releasedUserPlayers: string[]
): NewsItem {
  const promoLbaText =
    movements.promotedToLba.map((t) => t.shortName).join(', ') || 'nessuna';
  const relLbaText =
    movements.relegatedFromLba.map((t) => t.shortName).join(', ') || 'nessuna';
  return {
    id: `news_new_season_${nextSeasonYear}_${Date.now()}`,
    round: 1,
    category: 'Lega',
    title: `Al via la Stagione ${nextSeasonYear}/${String(nextSeasonYear + 1).slice(-2)}!`,
    body: `Promosse in LBA: ${promoLbaText}. Retrocesse in A2: ${relLbaText}. Inizio Regular Season nella 3ª settimana di settembre (${startDate}).${
      releasedUserPlayers.length > 0
        ? ` Svincolati a fine contratto: ${releasedUserPlayers.join(', ')}.`
        : ''
    }`,
  };
}
