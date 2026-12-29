import { RefreshCw, Sparkles } from 'lucide-react';
import React from 'react';
import { CustomPlayerTemplate } from '../../services/editorDbService';
import { PlayerAttributes } from '../../types';

export const SKILL_GROUPS: {
  title: string;
  accent: string;
  fields: { key: keyof PlayerAttributes; label: string }[];
}[] = [
  {
    title: 'Attacco',
    accent: 'text-orange-400',
    fields: [
      { key: 'threePoint', label: 'Tiro da 3' },
      { key: 'twoPoint', label: 'Tiro da 2' },
      { key: 'freeThrow', label: 'Tiri Liberi' },
      { key: 'passing', label: 'Passaggio' },
      { key: 'ballHandling', label: 'Palleggio' },
      { key: 'finishing', label: 'Finalizzazione' },
    ],
  },
  {
    title: 'Difesa',
    accent: 'text-sky-400',
    fields: [
      { key: 'perimeterDef', label: 'Dif. Perimetrale' },
      { key: 'postDef', label: 'Dif. in Post' },
      { key: 'blocks', label: 'Stoppate' },
      { key: 'steals', label: 'Palle Rubate' },
    ],
  },
  {
    title: 'Fisico & Mentale',
    accent: 'text-emerald-400',
    fields: [
      { key: 'athleticism', label: 'Atletismo' },
      { key: 'rebounding', label: 'Rimbalzi' },
      { key: 'stamina', label: 'Resistenza' },
      { key: 'basketballIQ', label: 'QI Cestistico' },
    ],
  },
];

interface PlayerSkillsFieldsProps {
  draft: CustomPlayerTemplate;
  calculatedOvr: number;
  targetOvrInput: string;
  setTargetOvrInput: React.Dispatch<React.SetStateAction<string>>;
  handleAdaptToTargetOvr: (rawInput?: string) => void;
  handleRegenerateFromOvr: () => void;
  handleSyncOvrFromSkills: () => void;
  attrs: PlayerAttributes;
  setAttr: (key: keyof PlayerAttributes, rawVal: number) => void;
}

/** Attributi tecnici e potenziale. */
export const PlayerSkillsFields: React.FC<PlayerSkillsFieldsProps> = ({
  draft,
  calculatedOvr,
  targetOvrInput,
  setTargetOvrInput,
  handleAdaptToTargetOvr,
  handleRegenerateFromOvr,
  handleSyncOvrFromSkills,
  attrs,
  setAttr,
}) => {
  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400">
            Skills & Attributi (30–99)
          </div>
          <div className="text-[11px] text-slate-400">
            OVR calcolato dalle skill per ruolo {draft.primaryPosition}:{' '}
            <span className="font-extrabold text-white">{calculatedOvr}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1">
            <span className="text-[11px] font-bold text-slate-400">OVR:</span>
            <input
              type="number"
              min={30}
              max={99}
              value={targetOvrInput}
              onChange={(e) => setTargetOvrInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdaptToTargetOvr(targetOvrInput);
                }
              }}
              className="w-12 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-center font-mono font-extrabold text-orange-400"
            />
            <button
              type="button"
              onClick={() => handleAdaptToTargetOvr(targetOvrInput)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold cursor-pointer"
              title="Adatta proporzionalmente tutte le 14 skills all'overall inserito"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Adatta Attributi
            </button>
          </div>

          <button
            type="button"
            onClick={handleRegenerateFromOvr}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold cursor-pointer"
            title="Rigenera il profilo base delle skills per il ruolo selezionato"
          >
            <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
            Profilo Base
          </button>
          <button
            type="button"
            onClick={handleSyncOvrFromSkills}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-300 font-semibold cursor-pointer"
          >
            Allinea OVR a {calculatedOvr}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {SKILL_GROUPS.map((group) => (
          <div
            key={group.title}
            className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2.5"
          >
            <div className={`text-[11px] font-extrabold uppercase tracking-wider ${group.accent}`}>
              {group.title}
            </div>
            {group.fields.map(({ key, label }) => {
              const val = attrs[key];
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-300 font-medium">{label}</span>
                    <input
                      type="number"
                      min={30}
                      max={99}
                      value={val}
                      onChange={(e) => setAttr(key, Number(e.target.value))}
                      className="w-12 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-center font-mono font-bold text-white"
                    />
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={99}
                    value={val}
                    onChange={(e) => setAttr(key, Number(e.target.value))}
                    className="w-full accent-orange-500 cursor-pointer h-1.5"
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
