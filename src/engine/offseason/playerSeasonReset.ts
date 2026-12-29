import { Player } from '../../types';
import { buildCareerHistoryEntry, filterRealCareerHistory } from '../careerStatsUtils';
import { applySeasonAgeAndDevelopment } from '../playerProgressionEngine';

export interface SeasonArchiveMeta {
  seasonLabel: string;
  teamName: string;
  league: string;
}

/** Archivia la stagione del giocatore, lo invecchia di un anno e ne applica crescita o calo. */
export function resetPlayerForNewSeason(
  p: Player,
  nextContractYears: 1 | 2 | 3,
  archiveMeta: SeasonArchiveMeta,
  devCtx?: {
    trainingLevel?: number;
    medicalLevel?: number;
    youthLevel?: number;
    fitnessRating?: number;
    scoutRating?: number;
    managerYouthDev?: number;
    isUserTeam?: boolean;
    isYouthSquad?: boolean;
  }
): Player {
  const cleanedHistory = filterRealCareerHistory(p.careerHistory);
  const closingSeasonEntries = [
    ...(p.seasonStats.gamesPlayed > 0
      ? [buildCareerHistoryEntry(p.seasonStats, archiveMeta)]
      : []),
    ...[...(p.seasonStints ?? [])]
      .reverse()
      .filter((stint) => stint.stats.gamesPlayed > 0)
      .map((stint) =>
        buildCareerHistoryEntry(stint.stats, {
          seasonLabel: archiveMeta.seasonLabel,
          teamName: stint.teamName,
          league: stint.league,
        })
      ),
  ];
  const newHistory =
    closingSeasonEntries.length > 0
      ? [...closingSeasonEntries, ...cleanedHistory].slice(0, 25)
      : cleanedHistory;

  const { player: progressed } = applySeasonAgeAndDevelopment({
    player: p,
    trainingLevel: devCtx?.trainingLevel,
    medicalLevel: devCtx?.medicalLevel,
    youthLevel: devCtx?.youthLevel,
    fitnessRating: devCtx?.fitnessRating,
    scoutRating: devCtx?.scoutRating,
    managerYouthDev: devCtx?.managerYouthDev,
    isUserTeam: devCtx?.isUserTeam,
    isYouthSquad: devCtx?.isYouthSquad,
  });

  return {
    ...progressed,
    age: progressed.age + 1,
    contractYears: nextContractYears,
    condition: 96,
    injuryWeeks: 0,
    injuryDescription: undefined,
    gameLog: [],
    seasonStints: undefined,
    lastLeague:
      archiveMeta.league && archiveMeta.league !== '-'
        ? archiveMeta.league
        : progressed.lastLeague,
    careerHistory: newHistory,
    seasonStats: {
      gamesPlayed: 0,
      gamesStarted: 0,
      minutes: 0,
      points: 0,
      rebounds: 0,
      oreb: 0,
      dreb: 0,
      assists: 0,
      steals: 0,
      blocks: 0,
      turnovers: 0,
      fgm: 0,
      fga: 0,
      tpm: 0,
      tpa: 0,
      ftm: 0,
      fta: 0,
      pir: 0,
      shotChart: [],
    },
  };
}
