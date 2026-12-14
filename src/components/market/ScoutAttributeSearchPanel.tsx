import React, { useState } from 'react';
import {
  Binoculars,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { formatEuro, getLocalNationalityCodeForLeague } from '../../engine/ratings';
import { SCOUT_ATTR_LABELS } from '../../engine/scoutingEngine';
import { useGameStore } from '../../store/gameStore';
import { Position, ScoutAttributeCriterion, ScoutAttrKey } from '../../types';
import { CountryFlag, FormationBadge } from '../CountryFlag';

const ATTR_KEYS = Object.keys(SCOUT_ATTR_LABELS) as ScoutAttrKey[];

export const ScoutAttributeSearchPanel: React.FC = () => {
  const {
    career,
    startAttributeScoutSearch,
    removeAttributeScoutSearch,
    advanceScoutingDays,
    openPlayerProfile,
    toggleShortlistPlayer,
    setActiveTab,
    setToast,
  } = useGameStore();

  const [position, setPosition] = useState<Position | 'ALL'>('ALL');
  const [pool, setPool] = useState<'ALL' | 'FREE_AGENTS' | 'LOCAL_ONLY'>('ALL');
  const [maxAge, setMaxAge] = useState<number | null>(null);
  const [maxSalary, setMaxSalary] = useState<number | null>(null);
  const [criteria, setCriteria] = useState<ScoutAttributeCriterion[]>([
    { attribute: 'threePoint', minValue: 75 },
  ]);

  if (!career) return null;
  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const scoutMember = userTeam?.staff?.scout ?? null;
  const localNat = getLocalNationalityCodeForLeague(userTeam?.leagueId);
  const searches = career.scoutAttributeSearches ?? [];
  const shortlistIds = career.shortlistPlayerIds ?? [];

  const handleAddCriterion = () => {
    if (criteria.length >= 3) return;
    const used = new Set(criteria.map((c) => c.attribute));
    const nextAttr = ATTR_KEYS.find((k) => !used.has(k)) ?? 'perimeterDef';
    setCriteria([...criteria, { attribute: nextAttr, minValue: 72 }]);
  };

  const handleStart = () => {
    const res = startAttributeScoutSearch({
      position,
      pool,
      maxAge,
      maxSalary,
      criteria,
    });
    if (!res.ok) setToast(res.message);
  };

  return (
    <div className="fm-card rounded-2xl p-5 space-y-4 border border-emerald-500/25">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" />
            Incarico Osservatore per Attributi
          </div>
          <h2 className="text-base font-bold text-white mt-0.5">
            Ricerca Mirata Giocatori
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Imposta i parametri tecnici da seguire: l’Osservatore cercherà in Europa e tra gli
            svincolati i profili più affini.
          </p>
        </div>

        {scoutMember ? (
          <div className="px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-slate-300">
              Osservatore:{' '}
              <strong className="text-white">
                {scoutMember.firstName} {scoutMember.lastName}
              </strong>{' '}
              <span className="text-amber-300 font-bold">(VAL {scoutMember.rating})</span>
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setActiveTab('staff')}
            className="px-3 py-1.5 rounded-xl bg-red-950/50 hover:bg-red-900/50 border border-red-700/60 text-xs font-bold text-red-200 cursor-pointer"
          >
            Nessun Osservatore — Assumilo in Staff
          </button>
        )}
      </div>

      {/* Configurazione Ricerca */}
      <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Ruolo
            </label>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as Position | 'ALL')}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white"
            >
              <option value="ALL">Tutti i Ruoli</option>
              <option value="PG">Playmaker (PG)</option>
              <option value="SG">Guardia (SG)</option>
              <option value="SF">Ala Piccola (SF)</option>
              <option value="PF">Ala Grande (PF)</option>
              <option value="C">Centro (C)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Bacino
            </label>
            <select
              value={pool}
              onChange={(e) =>
                setPool(e.target.value as 'ALL' | 'FREE_AGENTS' | 'LOCAL_ONLY')
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white"
            >
              <option value="ALL">Tutte le Leghe &amp; Free Agent</option>
              <option value="FREE_AGENTS">Solo Free Agent</option>
              <option value="LOCAL_ONLY">
                {localNat === 'ITA'
                  ? 'Solo Formazione ITA'
                  : `Solo Formazione Locale (${localNat})`}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Età Massima
            </label>
            <select
              value={maxAge ?? ''}
              onChange={(e) =>
                setMaxAge(e.target.value ? Number(e.target.value) : null)
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white"
            >
              <option value="">Qualsiasi Età</option>
              <option value="22">Under 22 (≤22)</option>
              <option value="26">Massimo 26 anni</option>
              <option value="30">Massimo 30 anni</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Ingaggio Massimo
            </label>
            <select
              value={maxSalary ?? ''}
              onChange={(e) =>
                setMaxSalary(e.target.value ? Number(e.target.value) : null)
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white"
            >
              <option value="">Qualsiasi Ingaggio</option>
              <option value="150000">≤ €150.000</option>
              <option value="350000">≤ €350.000</option>
              <option value="750000">≤ €750.000</option>
              <option value="1500000">≤ €1.500.000</option>
            </select>
          </div>
        </div>

        {/* Attributi da seguire (max 3) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-400">
              Attributi Prioritari da Cercare ({criteria.length}/3)
            </span>
            {criteria.length < 3 && (
              <button
                type="button"
                onClick={handleAddCriterion}
                className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Aggiungi Attributo
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {criteria.map((c, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-700/80"
              >
                <select
                  value={c.attribute}
                  onChange={(e) => {
                    const next = [...criteria];
                    next[idx] = { ...c, attribute: e.target.value as ScoutAttrKey };
                    setCriteria(next);
                  }}
                  className="flex-1 bg-transparent text-xs font-bold text-white focus:outline-none"
                >
                  {ATTR_KEYS.map((k) => (
                    <option key={k} value={k} className="bg-slate-900">
                      {SCOUT_ATTR_LABELS[k]}
                    </option>
                  ))}
                </select>
                <select
                  value={c.minValue}
                  onChange={(e) => {
                    const next = [...criteria];
                    next[idx] = { ...c, minValue: Number(e.target.value) };
                    setCriteria(next);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-amber-300"
                >
                  {[65, 70, 75, 80, 85].map((v) => (
                    <option key={v} value={v}>
                      ≥ {v}
                    </option>
                  ))}
                </select>
                {criteria.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setCriteria(criteria.filter((_, i) => i !== idx))}
                    className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={!scoutMember}
            onClick={handleStart}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs cursor-pointer"
          >
            <Binoculars className="w-4 h-4" />
            Avvia Ricerca Osservatore
          </button>
        </div>
      </div>

      {/* Ricerche Attive e Report Completati */}
      {searches.length > 0 && (
        <div className="space-y-3">
          {searches.map((s) => (
            <div
              key={s.id}
              className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  {s.status === 'active' ? (
                    <Clock className="w-4 h-4 text-sky-400" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  )}
                  <span className="font-bold text-white">
                    {s.position === 'ALL' ? 'Tutti i ruoli' : s.position} •{' '}
                    {s.criteria
                      .map((c) => `${SCOUT_ATTR_LABELS[c.attribute]} ≥${c.minValue}`)
                      .join(', ')}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {s.status === 'active' ? (
                    <>
                      <span className="text-[11px] font-bold text-sky-300">
                        {s.daysRemaining} gg rimanenti
                      </span>
                      <button
                        type="button"
                        onClick={() => advanceScoutingDays(s.daysRemaining)}
                        className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-[11px] font-bold text-sky-200 cursor-pointer"
                      >
                        Completa Ora
                      </button>
                    </>
                  ) : (
                    <span className="text-[11px] font-bold text-emerald-300">
                      {s.results.length} profili trovati
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAttributeScoutSearch(s.id)}
                    className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                    title="Rimuovi report"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {s.status === 'completed' && s.results.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {s.results.map((r) => {
                    const inShortlist = shortlistIds.includes(r.playerId);
                    return (
                      <div
                        key={r.playerId}
                        className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <CountryFlag nationality={r.nationality} size="sm" />
                            <button
                              type="button"
                              onClick={() => openPlayerProfile(r.playerId)}
                              className="text-xs font-bold text-white hover:text-orange-400 truncate cursor-pointer text-left"
                            >
                              {r.playerName}
                            </button>
                            <FormationBadge
                              isItalianFormation={r.isItalianFormation}
                              nationality={r.nationality}
                            />
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-extrabold">
                              {r.matchScore}%
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {r.position} • {r.age}a • {r.teamName} • OVR {r.estimatedOvr} •{' '}
                            {formatEuro(r.salary)}
                          </div>
                          <div className="text-[10px] text-amber-300/90 truncate mt-0.5">
                            {r.matchedSummary}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleShortlistPlayer(r.playerId)}
                          title="Shortlist"
                          className={`p-1.5 rounded-lg border shrink-0 cursor-pointer ${
                            inShortlist
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-amber-300'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {s.status === 'completed' && s.results.length === 0 && (
                <div className="text-xs text-slate-500">
                  Nessun giocatore compatibile trovato con questi filtri.
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
