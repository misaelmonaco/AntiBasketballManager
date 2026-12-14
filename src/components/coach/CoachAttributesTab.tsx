import React from 'react';
import { Minus, Plus, Shield, Sparkles } from 'lucide-react';
import { MANAGER_PHILOSOPHIES } from '../../engine/managerEngine';
import { ManagerAttributes, ManagerPhilosophy } from '../../types';

const ATTR_META: {
  key: keyof ManagerAttributes;
  label: string;
  desc: string;
}[] = [
  {
    key: 'offenseSpacing',
    label: 'Spaziature & Attacco',
    desc: 'Qualità di tiro e circolazione palla del sistema offensivo',
  },
  {
    key: 'defenseOrg',
    label: 'Organizzazione Difensiva',
    desc: 'Rotazioni difensive, aiuti e tenuta contro i giochi avversari',
  },
  {
    key: 'lockerRoom',
    label: 'Gestione Spogliatoio',
    desc: 'Morale post-partita, chimica di squadra e gestione stelle',
  },
  {
    key: 'youthDev',
    label: 'Sviluppo Giovani',
    desc: 'Velocità di crescita negli allenamenti settimanali e individuali',
  },
  {
    key: 'liveTactics',
    label: 'Tattica Live & Timeout',
    desc: 'Efficacia degli aggiustamenti a partita in corso e schemi ATO',
  },
  {
    key: 'scoutingMarket',
    label: 'Scouting & Mercato',
    desc: 'Precisione report osservatori e attrattiva nelle trattative',
  },
];

interface CoachAttributesTabProps {
  philosophy: ManagerPhilosophy;
  applyPhilTactics: boolean;
  attributes: ManagerAttributes;
  totalPool: number;
  remainingPoints: number;
  earnedBonus: number;
  backgroundTitle: string;
  allowFiring: boolean;
  onPhilosophyChange: (phil: ManagerPhilosophy) => void;
  onApplyPhilTacticsChange: (checked: boolean) => void;
  onAdjustAttr: (key: keyof ManagerAttributes, delta: number) => void;
  onAutoAllocate: () => void;
  onToggleAllowFiring: () => void;
}

export const CoachAttributesTab: React.FC<CoachAttributesTabProps> = ({
  philosophy,
  applyPhilTactics,
  attributes,
  totalPool,
  remainingPoints,
  earnedBonus,
  backgroundTitle,
  allowFiring,
  onPhilosophyChange,
  onApplyPhilTacticsChange,
  onAdjustAttr,
  onAutoAllocate,
  onToggleAllowFiring,
}) => {
  return (
    <div className="space-y-5">
      {/* Filosofia Tattica */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-orange-400">
            Filosofia Tattica dell&apos;Allenatore
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={applyPhilTactics}
              onChange={(e) => onApplyPhilTacticsChange(e.target.checked)}
              className="accent-orange-500 rounded"
            />
            <span>Applica subito impostazioni tattiche base al club</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {MANAGER_PHILOSOPHIES.map((phil) => {
            const active = philosophy === phil.id;
            return (
              <button
                key={phil.id}
                type="button"
                onClick={() => onPhilosophyChange(phil.id)}
                className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-orange-500/15 border-orange-400/60 shadow-md'
                    : 'fm-subcard hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white">
                    {phil.title}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/35 text-orange-300">
                    {phil.tactics.offensiveFocus}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                  {phil.tagline}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Attributi Tecnici & Punti */}
      <div className="fm-card rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-white">
              Attributi Tecnici &amp; Gestionali (Scala 1–20)
            </div>
            <div className="text-[11px] text-slate-400">
              Pool totale: <b className="font-mono text-white">{totalPool} pt</b> (Base{' '}
              {backgroundTitle} + {earnedBonus} pt guadagnati con XP)
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-xl border font-mono text-xs font-extrabold ${
                remainingPoints > 0
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-900 border-white/10 text-slate-400'
              }`}
            >
              Punti Liberi: {remainingPoints}
            </span>
            <button
              type="button"
              onClick={onAutoAllocate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-xs font-bold text-orange-300 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-Distribuisci
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ATTR_META.map((item) => {
            const val = attributes[item.key];
            return (
              <div
                key={item.key}
                className="fm-subcard rounded-xl p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">
                    {item.label}
                  </div>
                  <div className="text-[10.5px] text-slate-400 truncate">
                    {item.desc}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-950 mt-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                      style={{ width: `${(val / 20) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAdjustAttr(item.key, -1)}
                    disabled={val <= 1}
                    className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-black text-orange-400">
                    {val}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdjustAttr(item.key, 1)}
                    disabled={val >= 20 || remainingPoints <= 0}
                    className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Regola Esoneri */}
      <div className="fm-subcard rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <div className="text-xs font-bold text-white">
              Sicurezza Panchina &amp; Regola Esoneri
            </div>
            <div className="text-[11px] text-slate-400">
              Decidi se la dirigenza può esonerarti sotto il 20% di fiducia o se attivare la panchina blindata.
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleAllowFiring}
          className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
            allowFiring
              ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
          }`}
        >
          {allowFiring ? 'Esoneri Attivi (Realistico)' : 'Panchina Blindata'}
        </button>
      </div>
    </div>
  );
};
