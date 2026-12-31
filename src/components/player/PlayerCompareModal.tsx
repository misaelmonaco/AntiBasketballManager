import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Binoculars, X } from 'lucide-react';
import { computePlayerPerGameStats } from '../../engine/leagueStats';
import { formatEuro } from '../../engine/ratings';
import { getAttributeEstimate } from '../../engine/scoutingEngine';
import { Player, PlayerAttributes, Team } from '../../types';
import { ClubBadge } from '../ClubBadge';
import { CountryFlag } from '../CountryFlag';

interface PlayerCompareModalProps {
  targetPlayer: Player;
  targetTeam: Team | null;
  targetIsScouted: boolean;
  scoutRating: number;
  userTeam: Team;
  onClose: () => void;
}

const ATTR_GROUPS: {
  title: string;
  items: { key: keyof PlayerAttributes; label: string }[];
}[] = [
  {
    title: 'Attacco & Tiro',
    items: [
      { key: 'threePoint', label: 'Tiro da 3' },
      { key: 'twoPoint', label: 'Tiro da 2' },
      { key: 'finishing', label: 'Finalizzazione' },
      { key: 'freeThrow', label: 'Tiri Liberi' },
      { key: 'passing', label: 'Passaggio' },
      { key: 'ballHandling', label: 'Ball Handling' },
    ],
  },
  {
    title: 'Difesa & Rimbalzi',
    items: [
      { key: 'perimeterDef', label: 'Difesa Perimetrale' },
      { key: 'postDef', label: 'Difesa Post' },
      { key: 'steals', label: 'Palle Rubate' },
      { key: 'blocks', label: 'Stoppate' },
      { key: 'rebounding', label: 'Rimbalzi' },
    ],
  },
  {
    title: 'Fisico & Mentale',
    items: [
      { key: 'athleticism', label: 'Atletismo' },
      { key: 'stamina', label: 'Resistenza' },
      { key: 'basketballIQ', label: 'Basketball IQ' },
    ],
  },
];

export const PlayerCompareModal: React.FC<PlayerCompareModalProps> = ({
  targetPlayer,
  targetTeam,
  targetIsScouted,
  scoutRating,
  userTeam,
  onClose,
}) => {
  const candidates = useMemo(() => {
    const list = userTeam.roster.filter((p) => p.id !== targetPlayer.id);
    return [...list].sort((a, b) => {
      const aMatch =
        a.primaryPosition === targetPlayer.primaryPosition
          ? 2
          : a.secondaryPosition === targetPlayer.primaryPosition ||
            a.primaryPosition === targetPlayer.secondaryPosition
          ? 1
          : 0;
      const bMatch =
        b.primaryPosition === targetPlayer.primaryPosition
          ? 2
          : b.secondaryPosition === targetPlayer.primaryPosition ||
            b.primaryPosition === targetPlayer.secondaryPosition
          ? 1
          : 0;
      if (bMatch !== aMatch) return bMatch - aMatch;
      return b.overall - a.overall;
    });
  }, [userTeam.roster, targetPlayer.id, targetPlayer.primaryPosition, targetPlayer.secondaryPosition]);

  const [selectedId, setSelectedId] = useState<string>(candidates[0]?.id ?? '');
  const comparePlayer = candidates.find((p) => p.id === selectedId) ?? candidates[0];

  if (!comparePlayer) return null;

  const targetStats = computePlayerPerGameStats(targetPlayer);
  const compStats = computePlayerPerGameStats(comparePlayer);
  const targetOvrEst = getAttributeEstimate(
    targetPlayer.overall,
    targetPlayer.id,
    'ovr',
    scoutRating
  );
  const targetOvrLabel = targetIsScouted
    ? String(targetPlayer.overall)
    : `${targetOvrEst.min}-${targetOvrEst.max}`;

  const statRows: {
    label: string;
    a: number;
    b: number;
    fmt: (v: number) => string;
  }[] = [
    { label: 'Punti (PPG)', a: targetStats.ppg, b: compStats.ppg, fmt: (v) => v.toFixed(1) },
    { label: 'Rimbalzi (RPG)', a: targetStats.rpg, b: compStats.rpg, fmt: (v) => v.toFixed(1) },
    { label: 'Assist (APG)', a: targetStats.apg, b: compStats.apg, fmt: (v) => v.toFixed(1) },
    { label: 'Rubate (SPG)', a: targetStats.spg, b: compStats.spg, fmt: (v) => v.toFixed(1) },
    { label: 'Stoppate (BPG)', a: targetStats.bpg, b: compStats.bpg, fmt: (v) => v.toFixed(1) },
    { label: 'Tiro dal Campo', a: targetStats.fgPct, b: compStats.fgPct, fmt: (v) => `${v.toFixed(0)}%` },
    { label: 'Tiro da 3', a: targetStats.tpPct, b: compStats.tpPct, fmt: (v) => `${v.toFixed(0)}%` },
    { label: 'Valutazione (PIR)', a: targetStats.pirAvg, b: compStats.pirAvg, fmt: (v) => v.toFixed(1) },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-5xl fm-modal rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 bg-[#080d1a] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/35 flex items-center justify-center text-sky-400">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-sky-400">
                Analisi Comparativa Scouting
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                Confronto Giocatori
              </h2>
            </div>
          </div>

          <button
            aria-label="Chiudi"
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Player Identity Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Target Player */}
            <div className="fm-card rounded-2xl p-4 border-orange-500/30 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CountryFlag nationality={targetPlayer.nationality} size="md" />
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-white truncate">
                      {targetPlayer.firstName} {targetPlayer.lastName}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      {targetTeam && (
                        <ClubBadge
                          shortName={targetTeam.shortName}
                          primaryColor={targetTeam.primaryColor}
                          secondaryColor={targetTeam.secondaryColor}
                          size="sm"
                        />
                      )}
                      <span>{targetTeam ? targetTeam.name : 'Free Agent'}</span>
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-orange-500/20 border border-orange-500/40 text-center shrink-0">
                  <div className="text-[11px] font-extrabold uppercase text-orange-300">OVR</div>
                  <div className="font-mono text-base font-black text-white">
                    {targetOvrLabel}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-[11px] text-center">
                <div>
                  <div className="text-slate-500 text-[11px]">Ruolo</div>
                  <div className="font-bold text-orange-300">
                    {targetPlayer.primaryPosition}
                    {targetPlayer.secondaryPosition ? `/${targetPlayer.secondaryPosition}` : ''}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 text-[11px]">Età / Taglia</div>
                  <div className="font-mono font-bold text-white">
                    {targetPlayer.age}a • {targetPlayer.heightCm}cm
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 text-[11px]">Ingaggio</div>
                  <div className="font-mono font-bold text-emerald-300">
                    {formatEuro(targetPlayer.salary)}
                  </div>
                </div>
              </div>
            </div>

            {/* User Roster Player Picker */}
            <div className="fm-card rounded-2xl p-4 border-sky-500/30 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0 space-y-1">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400 block">
                    Giocatore della tua rosa ({userTeam.shortName})
                  </label>
                  <select
                    value={comparePlayer.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-sky-500/40 text-xs font-bold text-white focus:outline-none focus:border-sky-400"
                  >
                    {candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        [{c.primaryPosition}
                        {c.secondaryPosition ? `/${c.secondaryPosition}` : ''}] {c.firstName}{' '}
                        {c.lastName} — OVR {c.overall} ({c.age}a)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-500/40 text-center shrink-0">
                  <div className="text-[11px] font-extrabold uppercase text-sky-300">OVR</div>
                  <div className="font-mono text-base font-black text-white">
                    {comparePlayer.overall}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-[11px] text-center">
                <div>
                  <div className="text-slate-500 text-[11px]">Ruolo</div>
                  <div className="font-bold text-sky-300">
                    {comparePlayer.primaryPosition}
                    {comparePlayer.secondaryPosition ? `/${comparePlayer.secondaryPosition}` : ''}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 text-[11px]">Età / Taglia</div>
                  <div className="font-mono font-bold text-white">
                    {comparePlayer.age}a • {comparePlayer.heightCm}cm
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 text-[11px]">Ingaggio</div>
                  <div className="font-mono font-bold text-emerald-300">
                    {formatEuro(comparePlayer.salary)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {!targetIsScouted && (
            <div className="px-4 py-2.5 rounded-xl bg-sky-950/40 border border-sky-500/30 text-xs text-sky-200 flex items-center gap-2">
              <Binoculars className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                Giocatore non ancora osservato: gli attributi di{' '}
                <strong>{targetPlayer.lastName}</strong> mostrano una stima approssimativa. Invia un
                osservatore per i valori esatti.
              </span>
            </div>
          )}

          {/* Medie Stagionali */}
          <div className="fm-card rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              Medie Stagionali ({targetStats.gp} PG vs {compStats.gp} PG)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {statRows.map((row) => {
                const diff = row.a - row.b;
                return (
                  <div key={row.label} className="fm-subcard rounded-xl p-2.5 space-y-1">
                    <div className="text-[11px] font-bold text-slate-400 text-center">
                      {row.label}
                    </div>
                    <div className="flex items-center justify-between font-mono font-black tabular-nums">
                      <span
                        className={
                          diff > 0.1
                            ? 'text-emerald-400'
                            : diff < -0.1
                            ? 'text-rose-400'
                            : 'text-white'
                        }
                      >
                        {row.fmt(row.a)}
                      </span>
                      <span className="text-[11px] text-slate-500">vs</span>
                      <span
                        className={
                          diff < -0.1
                            ? 'text-emerald-400'
                            : diff > 0.1
                            ? 'text-rose-400'
                            : 'text-white'
                        }
                      >
                        {row.fmt(row.b)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Attributi Tecnici & Fisici */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {ATTR_GROUPS.map((group) => (
              <div key={group.title} className="fm-card rounded-2xl p-4 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-orange-400">
                  {group.title}
                </div>
                <div className="space-y-2.5">
                  {group.items.map(({ key, label }) => {
                    const rawA = targetPlayer.attributes[key];
                    const rawB = comparePlayer.attributes[key];
                    const estA = getAttributeEstimate(
                      rawA,
                      targetPlayer.id,
                      key,
                      scoutRating
                    );
                    const displayA = targetIsScouted
                      ? String(rawA)
                      : `${estA.min}-${estA.max}`;
                    const diff = rawA - rawB;

                    return (
                      <div key={key} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-black text-orange-300 w-12">
                            {displayA}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-300 text-center flex-1 truncate">
                            {label}
                            {targetIsScouted && diff !== 0 && (
                              <span
                                className={`ml-1.5 font-mono text-[11px] font-extrabold ${
                                  diff > 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                ({diff > 0 ? `+${diff}` : diff})
                              </span>
                            )}
                          </span>
                          <span className="font-mono font-black text-sky-300 w-12 text-right">
                            {rawB}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 h-1.5">
                          <div className="bg-slate-900 rounded-full overflow-hidden flex justify-end">
                            <div
                              className="h-full rounded-full bg-orange-500"
                              style={{
                                width: `${Math.min(100, targetIsScouted ? rawA : (estA.min + estA.max) / 2)}%`,
                              }}
                            />
                          </div>
                          <div className="bg-slate-900 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-sky-500"
                              style={{ width: `${Math.min(100, rawB)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
