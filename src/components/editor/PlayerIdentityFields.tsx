import React from 'react';
import { ALL_NATIONALITIES, Nationality, PlayerPersonality, Position } from '../../types';
import { COUNTRY_NAMES } from '../CountryFlag';
import { CustomPlayerTemplate } from '../../services/editorDbService';

export const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export const NATIONALITIES: readonly Nationality[] = ALL_NATIONALITIES;

export const PERSONALITIES: PlayerPersonality[] = [
  'Leader',
  'Professionista',
  'Egocentrico',
  'Giovane ambizioso',
  'Mercenario',
  'Fedele alla maglia',
  'Uomo spogliatoio',
];

interface PlayerIdentityFieldsProps {
  draft: CustomPlayerTemplate;
  setDraft: React.Dispatch<React.SetStateAction<CustomPlayerTemplate>>;
  setTargetOvrInput: React.Dispatch<React.SetStateAction<string>>;
}

/** Anagrafica, ruolo e contratto. */
export const PlayerIdentityFields: React.FC<PlayerIdentityFieldsProps> = ({ draft, setDraft, setTargetOvrInput }) => {
  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
      <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400">
        Anagrafica, Fisico & Contratto
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Nome
          </label>
          <input
            type="text"
            value={draft.firstName}
            onChange={(e) => setDraft({ ...draft, firstName: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Cognome
          </label>
          <input
            type="text"
            value={draft.lastName}
            onChange={(e) => setDraft({ ...draft, lastName: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Numero Maglia
          </label>
          <input
            type="number"
            min={0}
            max={99}
            value={draft.jerseyNumber}
            onChange={(e) =>
              setDraft({
                ...draft,
                jerseyNumber: Math.max(0, Math.min(99, Number(e.target.value) || 0)),
              })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Età (anni)
          </label>
          <input
            type="number"
            min={16}
            max={45}
            value={draft.age ?? ''}
            placeholder="Auto (20-34)"
            onChange={(e) =>
              setDraft({
                ...draft,
                age: e.target.value
                  ? Math.max(16, Math.min(45, Number(e.target.value)))
                  : undefined,
              })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Ruolo Primario
          </label>
          <select
            value={draft.primaryPosition}
            onChange={(e) =>
              setDraft({ ...draft, primaryPosition: e.target.value as Position })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold"
          >
            {POSITIONS.map((pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Ruolo Secondario
          </label>
          <select
            value={draft.secondaryPosition ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                secondaryPosition: e.target.value
                  ? (e.target.value as Position)
                  : undefined,
              })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          >
            <option value="">Nessuno (Auto)</option>
            {POSITIONS.map((pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Nazionalità
          </label>
          <select
            value={draft.nationality}
            onChange={(e) => {
              const nat = e.target.value as Nationality;
              setDraft({
                ...draft,
                nationality: nat,
                isItalianFormation: nat === 'ITA' ? true : draft.isItalianFormation,
              });
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          >
            {NATIONALITIES.map((nat) => (
              <option key={nat} value={nat}>
                {COUNTRY_NAMES[nat]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Formazione
          </label>
          <button
            type="button"
            onClick={() =>
              setDraft({ ...draft, isItalianFormation: !draft.isItalianFormation })
            }
            className={`w-full px-2.5 py-1.5 rounded-lg font-extrabold border cursor-pointer ${
              draft.isItalianFormation
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
            }`}
          >
            {draft.isItalianFormation ? 'Formazione ITA' : 'Straniero (STR)'}
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Altezza (cm)
          </label>
          <input
            type="number"
            min={160}
            max={235}
            value={draft.heightCm ?? ''}
            placeholder="Auto"
            onChange={(e) =>
              setDraft({
                ...draft,
                heightCm: e.target.value
                  ? Math.max(160, Math.min(235, Number(e.target.value)))
                  : undefined,
              })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Peso (kg)
          </label>
          <input
            type="number"
            min={60}
            max={160}
            value={draft.weightKg ?? ''}
            placeholder="Auto"
            onChange={(e) =>
              setDraft({
                ...draft,
                weightKg: e.target.value
                  ? Math.max(60, Math.min(160, Number(e.target.value)))
                  : undefined,
              })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Personalità
          </label>
          <select
            value={draft.personality ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                personality: e.target.value
                  ? (e.target.value as PlayerPersonality)
                  : undefined,
              })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          >
            <option value="">Casuale (Auto)</option>
            {PERSONALITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Overall Target
          </label>
          <input
            type="number"
            min={35}
            max={99}
            value={draft.overall}
            onChange={(e) => {
              const nextOvr = Math.max(30, Math.min(99, Number(e.target.value) || 60));
              setTargetOvrInput(String(nextOvr));
              setDraft({
                ...draft,
                overall: nextOvr,
              });
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-orange-400 font-extrabold"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Stipendio (€/anno)
          </label>
          <input
            type="number"
            min={0}
            step={5000}
            value={draft.salary ?? ''}
            placeholder="Auto da OVR"
            onChange={(e) =>
              setDraft({
                ...draft,
                salary: e.target.value ? Math.max(0, Number(e.target.value)) : undefined,
              })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
            Durata Contratto
          </label>
          <select
            value={draft.contractYears ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                contractYears: e.target.value
                  ? (Number(e.target.value) as 1 | 2)
                  : undefined,
              })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
          >
            <option value="">Casuale (1-2 anni)</option>
            <option value="1">1 anno</option>
            <option value="2">2 anni</option>
          </select>
        </div>
      </div>
    </div>
  );
};
