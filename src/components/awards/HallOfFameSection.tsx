import React, { useMemo, useState } from 'react';
import { LEAGUES } from '../../data/teams';
import { LeagueId, SeasonAwardRecord } from '../../types';
import { HallOfFameHeader, HofMode } from './HallOfFameHeader';
import { LeagueTitlesSummary } from './LeagueTitlesSummary';
import { SeasonAwardsCard } from './SeasonAwardsCard';
import { AllLeaguesHonours } from './AllLeaguesHonours';

interface HallOfFameSectionProps {
  awards: SeasonAwardRecord[];
  selectedLeagueId: LeagueId;
  activeLeagueName: string;
  activePlayerIds: Set<string>;
  onOpenPlayer: (playerId: string) => void;
}

function matchesSelectedLeague(
  rec: SeasonAwardRecord,
  selectedLeagueId: LeagueId,
  activeLeagueName: string
): boolean {
  if (rec.leagueId) return rec.leagueId === selectedLeagueId;
  return rec.leagueName === activeLeagueName;
}

function getLeagueOrder(leagueId?: LeagueId): number {
  if (!leagueId) return 999;
  const idx = LEAGUES.findIndex((l) => l.id === leagueId);
  return idx === -1 ? 999 : idx;
}

export const HallOfFameSection: React.FC<HallOfFameSectionProps> = ({
  awards,
  selectedLeagueId,
  activeLeagueName,
  activePlayerIds,
  onOpenPlayer,
}) => {
  const [mode, setMode] = useState<HofMode>('league');
  const [selectedSeason, setSelectedSeason] = useState<string>('ALL');

  const availableSeasons = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const rec of awards) {
      if (!seen.has(rec.seasonLabel)) {
        seen.add(rec.seasonLabel);
        list.push(rec.seasonLabel);
      }
    }
    return list;
  }, [awards]);

  const leagueAwards = useMemo(
    () =>
      awards.filter(
        (rec) =>
          matchesSelectedLeague(rec, selectedLeagueId, activeLeagueName) &&
          (selectedSeason === 'ALL' || rec.seasonLabel === selectedSeason)
      ),
    [awards, selectedLeagueId, activeLeagueName, selectedSeason]
  );

  // Plurivincitori (campionati e MVP) per la lega selezionata su tutto lo storico
  const allLeagueRecords = useMemo(
    () =>
      awards.filter((rec) =>
        matchesSelectedLeague(rec, selectedLeagueId, activeLeagueName)
      ),
    [awards, selectedLeagueId, activeLeagueName]
  );

  const championTallies = useMemo(() => {
    const map = new Map<string, number>();
    for (const rec of allLeagueRecords) {
      if (!rec.championTeamName || rec.championTeamName === '-') continue;
      map.set(rec.championTeamName, (map.get(rec.championTeamName) ?? 0) + 1);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6);
  }, [allLeagueRecords]);

  const mvpTallies = useMemo(() => {
    const map = new Map<string, { label: string; count: number; playerId?: string }>();
    for (const rec of allLeagueRecords) {
      if (!rec.mvpName || rec.mvpName === '-') continue;
      const baseName = rec.mvpName.replace(/\s*\([^)]*\)\s*$/, '').trim();
      const key = rec.mvpPlayerId ?? baseName;
      const prev = map.get(key);
      map.set(key, {
        label: baseName,
        count: (prev?.count ?? 0) + 1,
        playerId: rec.mvpPlayerId ?? prev?.playerId,
      });
    }
    return [...map.values()]
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 6);
  }, [allLeagueRecords]);

  // Raggruppamento per stagione in modalità "Tutti i Campionati & Coppe"
  const groupedBySeason = useMemo(() => {
    const seasonsToShow =
      selectedSeason === 'ALL'
        ? availableSeasons
        : availableSeasons.filter((s) => s === selectedSeason);

    return seasonsToShow.map((seasonLabel) => {
      const records = awards
        .filter((r) => r.seasonLabel === seasonLabel)
        .sort((a, b) => getLeagueOrder(a.leagueId) - getLeagueOrder(b.leagueId));
      const cupsSource = records.find(
        (r) =>
          r.coppaItaliaWinnerName ||
          r.euroleagueChampionName ||
          r.eurocupChampionName ||
          r.bclChampionName
      );
      return { seasonLabel, records, cupsSource };
    });
  }, [awards, availableSeasons, selectedSeason]);

  const renderPlayerName = (name: string | undefined, playerId?: string) => {
    const label = name && name.trim().length > 0 ? name : '-';
    if (playerId && activePlayerIds.has(playerId)) {
      return (
        <button
          onClick={() => onOpenPlayer(playerId)}
          className="font-bold text-white hover:text-orange-400 hover:underline text-left cursor-pointer"
        >
          {label}
        </button>
      );
    }
    return <span className="font-bold text-white">{label}</span>;
  };

  return (
    <div className="fm-card rounded-2xl overflow-hidden">
      {/* Header con switcher vista e filtro stagione */}
      <HallOfFameHeader
        availableSeasons={availableSeasons}
        setMode={setMode}
        mode={mode}
        activeLeagueName={activeLeagueName}
        selectedSeason={selectedSeason}
        setSelectedSeason={setSelectedSeason}
      />

      {awards.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">
          Nessuna stagione ancora conclusa. Completa una stagione per registrare Campioni,
          Coppe, MVP, Capocannonieri, Miglior Giovane e tutti i premi nell&apos;Albo d&apos;Oro.
        </div>
      ) : mode === 'league' ? (
        <div className="divide-y divide-slate-800/60">
          {/* Riepilogo Plurivincitori Lega */}
          {allLeagueRecords.length > 0 && (
            <LeagueTitlesSummary
              activeLeagueName={activeLeagueName}
              championTallies={championTallies}
              mvpTallies={mvpTallies}
              activePlayerIds={activePlayerIds}
              onOpenPlayer={onOpenPlayer}
            />
          )}

          {leagueAwards.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Nessun record registrato per {activeLeagueName}. Prova a passare a &ldquo;Tutti i
              Campionati &amp; Coppe&rdquo; o completa la stagione in corso.
            </div>
          ) : (
            leagueAwards.map((rec, idx) => (
              <SeasonAwardsCard
                key={`${rec.seasonLabel}_${rec.leagueName}_${idx}`}
                rec={rec}
                renderPlayerName={renderPlayerName}
              />
            ))
          )}
        </div>
      ) : (
        /* Vista Tutti i Campionati & Coppe raggruppata per stagione */
        <AllLeaguesHonours groupedBySeason={groupedBySeason} renderPlayerName={renderPlayerName} />
      )}
    </div>
  );
};
