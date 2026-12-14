import React, { useMemo, useState } from 'react';
import { Award, BarChart3, CalendarDays, Crown, Flame, Globe2, Shield, Trophy } from 'lucide-react';
import { formatItalianDate } from '../engine/calendarUtils';
import { useGameStore } from '../store/gameStore';
import {
  EuroCompetitionState,
  EuroKnockoutMatch,
  EuroStandingRow,
  GameSummaryBox,
  ScheduledGame,
} from '../types';
import { MatchBoxScoreModal } from './calendar/MatchBoxScoreModal';
import { ClubBadge } from './ClubBadge';
import { CountryFlag } from './CountryFlag';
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
  const [selectedBox, setSelectedBox] = useState<SelectedEuroBox | null>(null);

  const teamMap = useMemo(
    () => new Map((career?.teams ?? []).map((t) => [t.id, t])),
    [career?.teams]
  );

  if (!career) return null;

  const euroEL = career.euroLeagues?.EL;
  const euroEC = career.euroLeagues?.EC;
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

  const renderStandingsTable = (
    rows: EuroStandingRow[],
    title: string,
    directPlayoffCutoff: number,
    playInCutoff: number,
    accent: 'orange' | 'emerald'
  ) => (
    <div
      className={`fm-card rounded-2xl overflow-hidden border ${
        accent === 'orange' ? 'border-orange-500/25' : 'border-emerald-500/25'
      }`}
    >
      <div
        className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
          accent === 'orange'
            ? 'bg-orange-950/25 border-orange-500/20'
            : 'bg-emerald-950/25 border-emerald-500/20'
        }`}
      >
        <div
          className={`text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 ${
            accent === 'orange' ? 'text-orange-300' : 'text-emerald-300'
          }`}
        >
          {accent === 'orange' ? <Flame className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
          {title}
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Top {directPlayoffCutoff} Playoff
          </span>
          {playInCutoff > directPlayoffCutoff && (
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              {directPlayoffCutoff + 1}–{playInCutoff}{' '}
              {accent === 'orange' ? 'Play-In' : 'Ottavi'}
            </span>
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="fm-table-head">
            <tr>
              <th className="py-2.5 px-3 text-center">#</th>
              <th className="py-2.5 px-3">Club</th>
              <th className="py-2.5 px-2 text-center">PG</th>
              <th className="py-2.5 px-2 text-center">V</th>
              <th className="py-2.5 px-2 text-center">P</th>
              <th className="py-2.5 px-2 text-center">PF</th>
              <th className="py-2.5 px-2 text-center">PS</th>
              <th className="py-2.5 px-3 text-center">Diff</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 tabular-nums">
            {rows.map((row, idx) => {
              const rank = idx + 1;
              const club = teamMap.get(row.teamId);
              const isUser = row.teamId === career.userTeamId;
              const diff = row.pointsFor - row.pointsAgainst;
              const zoneBorder =
                rank <= directPlayoffCutoff
                  ? 'border-l-2 border-l-emerald-400'
                  : rank <= playInCutoff
                  ? 'border-l-2 border-l-amber-400'
                  : 'border-l-2 border-l-transparent';

              return (
                <tr
                  key={row.teamId}
                  className={`${zoneBorder} ${
                    isUser ? 'bg-orange-500/12' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <td className="py-2 px-3 text-center font-bold text-slate-400">{rank}</td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-2">
                      {club && (
                        <ClubBadge
                          shortName={club.shortName}
                          primaryColor={club.primaryColor}
                          secondaryColor={club.secondaryColor}
                          size="sm"
                        />
                      )}
                      <CountryFlag nationality={row.country} size="sm" />
                      <span
                        className={`font-bold truncate ${
                          isUser ? 'text-orange-300' : 'text-slate-100'
                        }`}
                      >
                        {row.teamName}
                      </span>
                    </div>
                  </td>
                  <td className="py-2 px-2 text-center text-slate-300">{row.played}</td>
                  <td className="py-2 px-2 text-center font-extrabold text-emerald-400">
                    {row.wins}
                  </td>
                  <td className="py-2 px-2 text-center text-rose-400">{row.losses}</td>
                  <td className="py-2 px-2 text-center text-slate-300">{row.pointsFor}</td>
                  <td className="py-2 px-2 text-center text-slate-400">{row.pointsAgainst}</td>
                  <td
                    className={`py-2 px-3 text-center font-bold ${
                      diff > 0
                        ? 'text-emerald-400'
                        : diff < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {diff > 0 ? `+${diff}` : diff}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderKnockoutBracket = (knockout: EuroKnockoutMatch[]) => {
    if (knockout.length === 0) {
      return (
        <div className="fm-card rounded-2xl p-6 text-center text-xs text-slate-400">
          La fase a eliminazione diretta (
          {isEL
            ? 'Play-In, Quarti Bo5 & Final Four'
            : 'Ottavi, Quarti, Semifinali Bo3 & Finale Bo3'}
          ) inizierà al termine della Regular Season europea.
        </div>
      );
    }

    const stages: EuroKnockoutMatch['stage'][] = [
      'Play-In',
      'Ottavi',
      'Quarti',
      'Semifinali',
      'Finale',
    ];

    return (
      <div className="space-y-4">
        {stages.map((stage) => {
          const items = knockout.filter((k) => k.stage === stage);
          if (items.length === 0) return null;
          return (
            <div key={stage} className="fm-card rounded-2xl p-4 space-y-3">
              <div
                className={`text-xs font-extrabold uppercase tracking-wider ${
                  isEL ? 'text-orange-400' : 'text-emerald-400'
                }`}
              >
                {stage}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {items.map((m) => {
                  const hasBox = Boolean(m.summary);
                  const [hs, as] = (m.lastScore ?? '').split('-').map(Number);
                  return (
                    <div
                      key={m.id}
                      onClick={() =>
                        hasBox &&
                        openBoxScore({
                          id: m.id,
                          round: 40,
                          homeTeamId: m.homeTeamId,
                          awayTeamId: m.awayTeamId,
                          homeScore: Number.isFinite(hs) ? hs : m.homeWins,
                          awayScore: Number.isFinite(as) ? as : m.awayWins,
                          date: m.date,
                          summary: m.summary,
                        })
                      }
                      className={`fm-subcard rounded-xl p-3 space-y-1.5 text-xs ${
                        hasBox
                          ? 'hover:border-orange-500/40 cursor-pointer transition-colors'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold">
                        <span>
                          {m.label}
                          {m.date ? ` • ${formatItalianDate(m.date)}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {m.bestOf === 1 ? 'Gara secca' : `Bo${m.bestOf}`}
                          {hasBox && <BarChart3 className="w-3 h-3 text-sky-400" />}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-bold ${
                            m.winnerId === m.homeTeamId ? 'text-amber-300' : 'text-slate-200'
                          }`}
                        >
                          {m.homeTeamName}
                        </span>
                        <span className="font-mono font-black text-white">
                          {m.bestOf === 1 && m.lastScore
                            ? m.lastScore.split('-')[0]
                            : m.homeWins}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-bold ${
                            m.winnerId === m.awayTeamId ? 'text-amber-300' : 'text-slate-200'
                          }`}
                        >
                          {m.awayTeamName}
                        </span>
                        <span className="font-mono font-black text-white">
                          {m.bestOf === 1 && m.lastScore
                            ? m.lastScore.split('-')[1]
                            : m.awayWins}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Coppe Europee Infrasettimanali (Mar / Mer / Gio)"
        title="EuroLega, BKT EuroCup & Coppa Italia"
        subtitle={`Stagione ${career.seasonYear}/${String(career.seasonYear + 1).slice(-2)} — 52 club europei (EuroLega 20 • EuroCup 32) • Simulazione completa con tabellini`}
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
              Coppa Italia
            </button>
          </div>
        }
      />

      {cupTab !== 'COPPA' && activeComp && (
        <>
          {/* Banner identità distinta EuroLega vs EuroCup */}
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
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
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
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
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

          {/* Classifiche */}
          {isEL ? (
            renderStandingsTable(
              activeComp.standings,
              'Classifica Girone Unico EuroLega (20 Squadre)',
              6,
              10,
              'orange'
            )
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {renderStandingsTable(
                activeComp.standings.filter((r) =>
                  (activeComp.groupAIds ?? []).includes(r.teamId)
                ),
                'EuroCup — Girone A (Mercoledì)',
                4,
                4,
                'emerald'
              )}
              {renderStandingsTable(
                activeComp.standings.filter((r) =>
                  (activeComp.groupBIds ?? []).includes(r.teamId)
                ),
                'EuroCup — Girone B (Mercoledì)',
                4,
                4,
                'emerald'
              )}
              {renderStandingsTable(
                activeComp.standings.filter((r) =>
                  (activeComp.groupCIds ?? []).includes(r.teamId)
                ),
                'EuroCup — Girone C (Giovedì)',
                4,
                4,
                'emerald'
              )}
              {renderStandingsTable(
                activeComp.standings.filter((r) =>
                  (activeComp.groupDIds ?? []).includes(r.teamId)
                ),
                'EuroCup — Girone D (Giovedì)',
                4,
                4,
                'emerald'
              )}
            </div>
          )}

          {/* Fase Finale / Knockout */}
          {renderKnockoutBracket(activeComp.knockout ?? [])}

          {/* Risultati per Giornata con Date Infrasettimanali e Tabellini Cliccabili */}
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
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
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
        <div className="fm-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-black text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-sky-400" />
              Final Eight Coppa Italia {career.seasonYear + 1}
            </div>
            {coppa?.winnerName && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                <Crown className="w-3.5 h-3.5" />
                Vincitrice: {coppa.winnerName}
              </span>
            )}
          </div>

          {!coppa || coppa.matches.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">
              La Final Eight di Coppa Italia si disputa tra le prime 8 di Serie A LBA al termine del girone d&apos;andata (Giornata 16).
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['Quarti', 'Semifinali', 'Finale'] as const).map((stage) => (
                <div key={stage} className="space-y-2.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
                    {stage}
                  </div>
                  {coppa.matches
                    .filter((m) => m.stage === stage)
                    .map((m) => (
                      <div key={m.id} className="fm-subcard rounded-xl p-3 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-bold ${
                              m.winnerId === m.homeTeamId ? 'text-amber-300' : 'text-slate-200'
                            }`}
                          >
                            {m.homeTeamName}
                          </span>
                          <span className="font-mono font-black text-white">
                            {m.homeScore ?? '-'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-bold ${
                              m.winnerId === m.awayTeamId ? 'text-amber-300' : 'text-slate-200'
                            }`}
                          >
                            {m.awayTeamName}
                          </span>
                          <span className="font-mono font-black text-white">
                            {m.awayScore ?? '-'}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              ))}
            </div>
          )}
        </div>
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
