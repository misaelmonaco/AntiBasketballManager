import React from 'react';
import { Check } from 'lucide-react';
import { COACH_ATTRIBUTES } from '../../engine/coachSkills';
import { MANAGER_PHILOSOPHIES, PhilosophyDef } from '../../engine/managerEngine';
import { ManagerPhilosophy } from '../../types';

/** I due attributi su cui la filosofia punta di più. */
const strengths = ({ weights }: PhilosophyDef) =>
  [...COACH_ATTRIBUTES]
    .sort((a, b) => weights[b.key] - weights[a.key])
    .slice(0, 2)
    .map((a) => a.label)
    .join(', ');

export const PhilosophyPicker: React.FC<{
  value: ManagerPhilosophy;
  onChange: (philosophy: ManagerPhilosophy) => void;
}> = ({ value, onChange }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    {MANAGER_PHILOSOPHIES.map((phil) => {
      const selected = value === phil.id;
      const { pace, offensiveFocus, defense } = phil.tactics;
      return (
        <button
          key={phil.id}
          type="button"
          aria-pressed={selected}
          onClick={() => onChange(phil.id)}
          className={`relative p-3.5 rounded-xl border text-left flex flex-col transition-colors cursor-pointer ${
            selected
              ? 'bg-orange-500/15 border-orange-500'
              : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
          }`}
        >
          {selected && <Check className="absolute top-3 right-3 w-4 h-4 text-orange-400" />}
          <div className="pr-6 text-sm font-bold text-white">{phil.title}</div>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{phil.tagline}</p>
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {[`Ritmo: ${pace}`, `Attacco: ${offensiveFocus}`, `Difesa: ${defense}`].map((t) => (
              <span
                key={t}
                className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] text-slate-300"
              >
                {t}
              </span>
            ))}
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Punti forti: <span className="text-slate-200">{strengths(phil)}</span>
          </div>
        </button>
      );
    })}
  </div>
);
