import React, { useMemo, useState } from 'react';
import { Award, BarChart3, CalendarDays, Crown, Flame, Globe2, Trophy } from 'lucide-react';
import { formatItalianDate } from '../engine/calendarUtils';
import { getNationalCupIdForLeague } from '../engine/nationalCupEngine';
import { useGameStore } from '../store/gameStore';
import {
  EuroCompetitionState,
  GameSummaryBox,
  NationalCupId,
  ScheduledGame,
} from '../types';
import { MatchBoxScoreModal } from './calendar/MatchBoxScoreModal';
import { EuroKnockoutBracketPanel } from './cups/EuroKnockoutBracketPanel';
import { EuroStandingsTable } from './cups/EuroStandingsTable';
import { NationalCupsPanel } from './cups/NationalCupsPanel';
import { PageHeader } from './PageHeader';

type CupTab = 'EL' | 'EC' | 'COPPA';

interface SelectedEuroBox {
  game: ScheduledGame;
  date?: string;
}

export const EuroCupsView: React.FC = () => {
  const { career, openPlayerProfile } = useGameStore();
  const [cupTab, setCupTab] = useState<CupTab>('EL');
  const [selectedRound, setSelectedRound] = useState<number>(1);
  const userTeam = career?.teams.find((t) => t.id === career.userTeamId);
  const defaultCupId: NationalCupId =
    getNationalCupIdForLeague(userTeam?.leagueId) ?? 'ITA_LBA_CUP';
  const [selectedCupId, setSelectedCupId] = useState<NationalCupId>(defaultCupId);
  const [selectedBox, setSelectedBox] = useState<SelectedEuroBox | null>(null);

  const teamMap = useMemo(
    () => new Map((career?.teams ?? []).map((t) => [t.id, t])),
    [career?.teams]
  );

  if (!career) return null;

  const euroEL = career.euroLeagues?.EL;
  const euroEC = career.euroLeagues?.EC;
  const nationalCups = career.nationalCups;
  const coppa = career.coppaItalia;

  const activeComp: EuroCompetitionState | undefined =
    cupTab === 'EL' ? euroEL : cupTab === 'EC' ? euroEC : undefined;

  const isEL = cupTab === 'EL';
  const maxRound = Math.max(1, activeComp?.totalRounds ?? 1);
  const clampedRound = Math.min(Math.max(1, selectedRound), maxRound);
  const roundMatches = (activeComp?.matches ?? []).filter(
    (m) => m.round === clampedRound
  );

  const openBoxScore = (params: {
    id: string;
    round: number;
    homeTeamId: string;
    awayTeamId: string;
    homeScore?: number;
    awayScore?: number;
    date?: string;
    summary?: GameSummaryBox;
  }) => {
    if (!params.summary) return;
    setSelectedBox({
      date: params.date,
      game: {
        id: params.id,
        round: params.round,
        homeTeamId: params.homeTeamId,
        awayTeamId: params.awayTeamId,
        played: true,
        homeScore: params.homeScore,
        awayScore: params.awayScore,
        summary: params.summary,
      },
    });
  };

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Coppe Europee & Coppe Nazionali"
        title="EuroLega, BKT EuroCup & Coppe Nazionali"
        subtitle={`Stagione ${career.seasonYear}/${String(career.seasonYear + 1).slice(-2)} — 52 club europei (EuroLega 20 • EuroCup 32) & Coppe Nazionali con Final Eight`}
        right={
          <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1 text-xs font-bold">
            <button
              onClick={() => {
                setCupTab('EL');
                setSelectedRound(Math.max(1, euroEL?.roundsPlayed ?? 1));
              }}
              className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                cupTab === 'EL'
                  ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              EuroLega (20)
            </button>
            <button
              onClick={() => {
                setCupTab('EC');
                setSelectedRound(Math.max(1, euroEC?.roundsPlayed ?? 1));
              }}
              className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                cupTab === 'EC'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              EuroCup (32)
            </button>
            <button
              onClick={() => setCupTab('COPPA')}
              className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                cupTab === 'COPPA'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Coppe Nazionali
            </button>
          </div>
        }
      />

      {cupTab !== 'COPPA' && activeComp && (
        <>
          <div
            className={`rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border ${
              isEL
                ? 'bg-gradient-to-r from-orange-950/60 via-slate-900/90 to-amber-950/40 border-orange-500/35'
                : 'bg-gradient-to-r from-emerald-950/60 via-slate-900/90 to-teal-950/40 border-emerald-500/35'
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border ${
                    isEL
                      ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  {isEL ? 'TIER 1 • ELITE EUROPEA' : 'TIER 2 • PROMOZIONE IN EUROLEGA'}
                </span>
                <span className="text-[11px] font-mono text-slate-300">
                  Regular Season: {activeComp.roundsPlayed} / {activeComp.totalRounds} giornate
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  Rosa libera: nessun vincolo stranieri/formati
                </span>
              </div>
              <div className="text-base font-black text-white flex items-center gap-2">
                {isEL ? (
                  <Flame className="w-4 h-4 text-orange-400" />
                ) : (
                  <Globe2 className="w-4 h-4 text-emerald-400" />
                )}
                {isEL
                  ? 'EuroLega — Girone Unico 20 Club'
                  : 'BKT EuroCup — 4 Gironi da 8 Club (32 Squadre)'}
              </div>
              <div className="text-xs text-slate-300">
                {isEL
                  ? '38 giornate A/R (Martedì/Mercoledì/Giovedì) • Top 6 ai Quarti Bo5, 7ª–10ª al Play-In, poi Final Four.'
                  : '14 giornate A/R (Gironi A–B Mercoledì, Gironi C–D Giovedì) • Top 4 di ogni girone agli Ottavi (16 squadre) • La vincente sale in EuroLega!'}
              </div>
            </div>

            {activeComp.championName && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-extrabold">
                  <Crown className="w-4 h-4" />
                  Campione: {activeComp.championName}
                </span>
                {activeComp.mvpName && (
                  <button
                    type="button"
                    onClick={() =>
                      activeComp.mvpPlayerId && openPlayerProfile(activeComp.mvpPlayerId)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/15 border border-orange-500/35 text-orange-200 text-xs font-bold hover:bg-orange-500/25 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-orange-400" />
                    MVP: {activeComp.mvpName}
                    {activeComp.mvpStats ? ` (${activeComp.mvpStats})` : ''}
                  </button>
                )}
              </div>
            )}
          </div>

          {isEL ? (
            <EuroStandingsTable
              rows={activeComp.standings}
              title="Classifica Girone Unico EuroLega (20 Squadre)"
              directPlayoffCutoff={6}
              playInCutoff={10}
              accent="orange"
              userTeamId={career.userTeamId}
              teamMap={teamMap}
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {(
                [
                  { label: 'Girone A (Mercoledì)', ids: activeComp.groupAIds },
                  { label: 'Girone B (Mercoledì)', ids: activeComp.groupBIds },
                  { label: 'Girone C (Giovedì)', ids: activeComp.groupCIds },
                  { label: 'Girone D (Giovedì)', ids: activeComp.groupDIds },
                ] as const
              ).map((grp) => (
                <EuroStandingsTable
                  key={grp.label}
                  rows={activeComp.standings.filter((r) =>
                    (grp.ids ?? []).includes(r.teamId)
                  )}
                  title={`EuroCup — ${grp.label}`}
                  directPlayoffCutoff={4}
                  playInCutoff={4}
                  accent="emerald"
                  userTeamId={career.userTeamId}
                  teamMap={teamMap}
                />
              ))}
            </div>
          )}

          <EuroKnockoutBracketPanel
            knockout={activeComp.knockout ?? []}
            isEL={isEL}
            onOpenBoxScore={openBoxScore}
          />

          <div className="fm-card rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-sky-400" />
                Giornata {clampedRound} / {maxRound} — Clicca una gara conclusa per il tabellino
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={clampedRound <= 1}
                  onClick={() => setSelectedRound((r) => Math.max(1, r - 1))}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  Prec
                </button>
                <select
                  value={clampedRound}
                  onChange={(e) => setSelectedRound(Number(e.target.value))}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white"
                >
                  {Array.from({ length: maxRound }, (_, i) => i + 1).map((r) => (
                    <option key={r} value={r}>
                      Giornata {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={clampedRound >= maxRound}
                  onClick={() => setSelectedRound((r) => Math.min(maxRound, r + 1))}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  Succ
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {roundMatches.map((m) => {
                const clickable = m.played && Boolean(m.summary);
                return (
                  <div
                    key={m.id}
                    onClick={() =>
                      clickable &&
                      openBoxScore({
                        id: m.id,
                        round: m.round,
                        homeTeamId: m.homeTeamId,
                        awayTeamId: m.awayTeamId,
                        homeScore: m.homeScore,
                        awayScore: m.awayScore,
                        date: m.date,
                        summary: m.summary,
                      })
                    }
                    className={`fm-subcard rounded-xl px-3.5 py-2.5 space-y-1 ${
                      clickable
                        ? 'hover:border-orange-500/45 cursor-pointer transition-colors'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1.5">
                        {m.group && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                            Gir. {m.group}
                          </span>
                        )}
                        {m.date ? formatItalianDate(m.date) : 'Infrasettimanale'}
                      </span>
                      {clickable && (
                        <span className="inline-flex items-center gap-1 text-sky-400 font-semibold">
                          <BarChart3 className="w-3 h-3" />
                          Tabellino
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate font-bold flex-1 ${
                          m.winnerId === m.homeTeamId ? 'text-white' : 'text-slate-300'
                        }`}
                      >
                        {m.homeTeamName}
                      </span>
                      <div
                        className={`font-mono font-black px-2.5 py-0.5 rounded bg-slate-950 border border-white/10 shrink-0 ${
                          isEL ? 'text-orange-300' : 'text-emerald-300'
                        }`}
                      >
                        {m.played ? `${m.homeScore} - ${m.awayScore}` : 'vs'}
                      </div>
                      <span
                        className={`truncate font-bold flex-1 text-right ${
                          m.winnerId === m.awayTeamId ? 'text-white' : 'text-slate-300'
                        }`}
                      >
                        {m.awayTeamName}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {cupTab === 'COPPA' && (
        <NationalCupsPanel
          seasonYear={career.seasonYear}
          userTeamId={career.userTeamId}
          defaultCupId={defaultCupId}
          selectedCupId={selectedCupId}
          onSelectCup={setSelectedCupId}
          nationalCups={nationalCups}
          legacyCoppa={coppa}
          leagueIds={new Set(career.teams.map((t) => t.leagueId ?? 'ITA_LBA'))}
          onOpenBoxScore={openBoxScore}
        />
      )}

      {selectedBox && (() => {
        const home = teamMap.get(selectedBox.game.homeTeamId);
        const away = teamMap.get(selectedBox.game.awayTeamId);
        if (!home || !away) return null;
        return (
          <MatchBoxScoreModal
            game={selectedBox.game}
            date={selectedBox.date}
            homeTeam={home}
            awayTeam={away}
            onClose={() => setSelectedBox(null)}
            onOpenPlayerProfile={(playerId) => {
              setSelectedBox(null);
              openPlayerProfile(playerId);
            }}
          />
        );
      })()}
    </div>
  );
};
