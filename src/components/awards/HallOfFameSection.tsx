import React, { useMemo, useState } from 'react';
import {
  Award,
  Crown,
  Flame,
  Globe2,
  Medal,
  Shield,
  Sparkles,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { LEAGUES } from '../../data/teams';
import { LeagueId, SeasonAwardRecord } from '../../types';
import { TROPHY_META } from '../TrophyShowcase';

interface HallOfFameSectionProps {
  awards: SeasonAwardRecord[];
  selectedLeagueId: LeagueId;
  activeLeagueName: string;
  activePlayerIds: Set<string>;
  onOpenPlayer: (playerId: string) => void;
}

type HofMode = 'league' | 'all';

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
      <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Trophy className="w-4 h-4 text-amber-400" />
          Albo d&apos;Oro &amp; Premi Storici
          <span className="text-[11px] font-semibold text-slate-400">
            ({availableSeasons.length}{' '}
            {availableSeasons.length === 1 ? 'stagione' : 'stagioni'})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-0.5 text-[11px] font-bold">
            <button
              onClick={() => setMode('league')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                mode === 'league'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {activeLeagueName}
            </button>
            <button
              onClick={() => setMode('all')}
              className={`px-3 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer ${
                mode === 'all'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              Tutti i Campionati &amp; Coppe
            </button>
          </div>

          {availableSeasons.length > 1 && (
            <select
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-[11px] font-bold text-white focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">Tutte le Stagioni</option>
              {availableSeasons.map((s) => (
                <option key={s} value={s}>
                  Stagione {s}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {awards.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">
          Nessuna stagione ancora conclusa. Completa una stagione per registrare Campioni,
          Coppe, MVP, Capocannonieri, Miglior Giovane e tutti i premi nell&apos;Albo d&apos;Oro.
        </div>
      ) : mode === 'league' ? (
        <div className="divide-y divide-slate-800/60">
          {/* Riepilogo Plurivincitori Lega */}
          {allLeagueRecords.length > 0 && (
            <div className="p-4 bg-slate-950/40 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="fm-subcard rounded-xl p-3.5 space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  Palmarès Campioni — {activeLeagueName}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {championTallies.map(([club, count]) => (
                    <span
                      key={club}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs font-bold text-amber-200"
                    >
                      {club}
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-[10px] font-black text-amber-300">
                        ×{count}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="fm-subcard rounded-xl p-3.5 space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                  <Medal className="w-3.5 h-3.5" />
                  Albo MVP — {activeLeagueName}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {mvpTallies.map((item) => (
                    <span
                      key={`${item.label}_${item.playerId ?? ''}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-500/10 border border-orange-500/25 text-xs font-bold text-orange-200"
                    >
                      {item.playerId && activePlayerIds.has(item.playerId) ? (
                        <button
                          onClick={() => onOpenPlayer(item.playerId!)}
                          className="hover:underline cursor-pointer"
                        >
                          {item.label}
                        </button>
                      ) : (
                        item.label
                      )}
                      {item.count > 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-orange-500/25 text-[10px] font-black text-orange-300">
                          ×{item.count}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {leagueAwards.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Nessun record registrato per {activeLeagueName}. Prova a passare a &ldquo;Tutti i
              Campionati &amp; Coppe&rdquo; o completa la stagione in corso.
            </div>
          ) : (
            leagueAwards.map((rec, idx) => (
              <div key={`${rec.seasonLabel}_${rec.leagueName}_${idx}`} className="p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        rec.leagueId === 'ITA_LBA' || rec.leagueName.includes('LBA')
                          ? TROPHY_META.scudetto.imgSrc
                          : TROPHY_META.promozione.imgSrc
                      }
                      alt="Trofeo"
                      className="w-10 h-10 rounded-xl object-cover border border-amber-500/35 shrink-0"
                    />
                    <div>
                      <div className="text-sm font-black text-white">
                        Stagione {rec.seasonLabel} —{' '}
                        <span className="text-orange-400">{rec.leagueName}</span>
                      </div>
                      {rec.runnerUpTeamName && (
                        <div className="text-[11px] text-slate-400">
                          Finalista / 2ª classificata:{' '}
                          <span className="text-slate-200 font-semibold">
                            {rec.runnerUpTeamName}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                    <Crown className="w-3.5 h-3.5" />
                    Campione: {rec.championTeamName}
                  </span>
                </div>

                {/* Coppe vinte nella stessa stagione (se allegate) */}
                {(rec.coppaItaliaWinnerName ||
                  rec.euroleagueChampionName ||
                  rec.eurocupChampionName ||
                  rec.bclChampionName) && (
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    {rec.coppaItaliaWinnerName && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-300 font-semibold">
                        <Trophy className="w-3 h-3" /> Coppa Italia:{' '}
                        <strong className="text-white">{rec.coppaItaliaWinnerName}</strong>
                      </span>
                    )}
                    {rec.euroleagueChampionName && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 font-semibold">
                        <Globe2 className="w-3 h-3" /> Eurolega:{' '}
                        <strong className="text-white">{rec.euroleagueChampionName}</strong>
                      </span>
                    )}
                    {rec.eurocupChampionName && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-semibold">
                        <Globe2 className="w-3 h-3" /> EuroCup:{' '}
                        <strong className="text-white">{rec.eurocupChampionName}</strong>
                      </span>
                    )}
                    {rec.bclChampionName && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/25 text-purple-300 font-semibold">
                        <Globe2 className="w-3 h-3" /> BCL:{' '}
                        <strong className="text-white">{rec.bclChampionName}</strong>
                      </span>
                    )}
                  </div>
                )}

                {/* 6 Premi Individuali */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5 text-xs">
                  <div className="fm-subcard rounded-xl p-3">
                    <div className="text-[10px] font-bold uppercase text-orange-400 flex items-center gap-1">
                      <Award className="w-3 h-3" /> MVP Stagione
                    </div>
                    <div className="mt-1 truncate">
                      {renderPlayerName(rec.mvpName, rec.mvpPlayerId)}
                    </div>
                    {rec.mvpStats && (
                      <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                        {rec.mvpStats}
                      </div>
                    )}
                  </div>

                  <div className="fm-subcard rounded-xl p-3">
                    <div className="text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1">
                      <Flame className="w-3 h-3" /> Capocannoniere
                    </div>
                    <div className="mt-1 truncate">
                      {renderPlayerName(rec.topScorerName, rec.topScorerPlayerId)}
                    </div>
                    {rec.topScorerStats && (
                      <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                        {rec.topScorerStats}
                      </div>
                    )}
                  </div>

                  <div className="fm-subcard rounded-xl p-3">
                    <div className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Miglior Giovane
                    </div>
                    <div className="mt-1 truncate">
                      {renderPlayerName(rec.bestYoungName, rec.bestYoungPlayerId)}
                    </div>
                    {rec.bestYoungStats && (
                      <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                        {rec.bestYoungStats}
                      </div>
                    )}
                  </div>

                  <div className="fm-subcard rounded-xl p-3">
                    <div className="text-[10px] font-bold uppercase text-sky-400">
                      Sesto Uomo
                    </div>
                    <div className="mt-1 truncate">
                      {renderPlayerName(rec.sixthManName, rec.sixthManPlayerId)}
                    </div>
                    {rec.sixthManStats && (
                      <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                        {rec.sixthManStats}
                      </div>
                    )}
                  </div>

                  <div className="fm-subcard rounded-xl p-3">
                    <div className="text-[10px] font-bold uppercase text-rose-400 flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Miglior Difensore
                    </div>
                    <div className="mt-1 truncate">
                      {renderPlayerName(rec.bestDefenderName, rec.bestDefenderPlayerId)}
                    </div>
                    {rec.bestDefenderStats && (
                      <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                        {rec.bestDefenderStats}
                      </div>
                    )}
                  </div>

                  <div className="fm-subcard rounded-xl p-3">
                    <div className="text-[10px] font-bold uppercase text-purple-400 flex items-center gap-1">
                      <UserCheck className="w-3 h-3" /> Coach dell&apos;Anno
                    </div>
                    <div className="font-bold text-white mt-1 truncate">
                      {rec.coachOfTheYearName}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        /* Vista Tutti i Campionati & Coppe raggruppata per stagione */
        <div className="divide-y divide-slate-800/70">
          {groupedBySeason.map(({ seasonLabel, records, cupsSource }) => (
            <div key={seasonLabel} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-black text-white flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-400" />
                  Stagione {seasonLabel} — Campioni &amp; Premi Europei
                </div>
                {cupsSource && (
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {cupsSource.euroleagueChampionName && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
                        Eurolega: {cupsSource.euroleagueChampionName}
                      </span>
                    )}
                    {cupsSource.eurocupChampionName && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                        EuroCup: {cupsSource.eurocupChampionName}
                      </span>
                    )}
                    {cupsSource.bclChampionName && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 font-bold">
                        BCL: {cupsSource.bclChampionName}
                      </span>
                    )}
                    {cupsSource.coppaItaliaWinnerName && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold">
                        Coppa Italia: {cupsSource.coppaItaliaWinnerName}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800/80">
                <table className="w-full text-xs text-left">
                  <thead className="fm-table-head">
                    <tr>
                      <th className="py-2.5 px-3">Campionato</th>
                      <th className="py-2.5 px-3">Campione</th>
                      <th className="py-2.5 px-3">MVP</th>
                      <th className="py-2.5 px-3">Capocannoniere</th>
                      <th className="py-2.5 px-3">Miglior Giovane</th>
                      <th className="py-2.5 px-3">Difensore</th>
                      <th className="py-2.5 px-3">Coach</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {records.map((rec, rIdx) => (
                      <tr
                        key={`${seasonLabel}_${rec.leagueId ?? rec.leagueName}_${rIdx}`}
                        className="hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-3 font-bold text-orange-400 whitespace-nowrap">
                          {rec.leagueName}
                        </td>
                        <td className="py-2.5 px-3 font-extrabold text-amber-300 whitespace-nowrap">
                          {rec.championTeamName}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div>{renderPlayerName(rec.mvpName, rec.mvpPlayerId)}</div>
                          {rec.mvpStats && (
                            <div className="text-[10px] text-slate-400 tabular-nums">
                              {rec.mvpStats}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div>{renderPlayerName(rec.topScorerName, rec.topScorerPlayerId)}</div>
                          {rec.topScorerStats && (
                            <div className="text-[10px] text-slate-400 tabular-nums">
                              {rec.topScorerStats}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div>{renderPlayerName(rec.bestYoungName, rec.bestYoungPlayerId)}</div>
                          {rec.bestYoungStats && (
                            <div className="text-[10px] text-slate-400 tabular-nums">
                              {rec.bestYoungStats}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div>
                            {renderPlayerName(rec.bestDefenderName, rec.bestDefenderPlayerId)}
                          </div>
                          {rec.bestDefenderStats && (
                            <div className="text-[10px] text-slate-400 tabular-nums">
                              {rec.bestDefenderStats}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-200 whitespace-nowrap">
                          {rec.coachOfTheYearName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
