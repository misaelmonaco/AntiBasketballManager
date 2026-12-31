import React from 'react';
import { Plus, X } from 'lucide-react';
import { FILTER_ATTRIBUTE_LABELS, PERSONALITIES, TRAIT_LABELS } from '../../engine/playerFilterLabels';
import { FilterAttribute, MAX_ATTRIBUTE_CONDITIONS, PlayerFilters } from '../../engine/playerFilters';
import { PlayerTraitId } from '../../engine/scoutingEngine';
import { Nationality } from '../../types';
import { FilterNumber, FilterRange, FilterSelect } from './FilterFields';

interface AdvancedPlayerFiltersProps {
  filters: PlayerFilters;
  onChange: (patch: Partial<PlayerFilters>) => void;
  countries: { code: Nationality; label: string; count: number }[];
  /** Falso dove si cercano solo svincolati */
  showContract: boolean;
}

const ATTRIBUTES = Object.keys(FILTER_ATTRIBUTE_LABELS) as FilterAttribute[];
const DEFAULT_ATTRIBUTE_MIN = 65;

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-2.5 min-w-0">
    <h3 className="text-xs font-bold text-white">{title}</h3>
    {children}
  </section>
);

const Minimum: React.FC<{
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  step?: number;
}> = ({ label, value, onChange, step }) => (
  <label className="flex items-center justify-between gap-2 text-xs text-slate-400">
    <span className="font-semibold">{label}</span>
    <FilterNumber label={`${label}, minimo`} placeholder="min" value={value} step={step} onChange={onChange} />
  </label>
);

/** Filtri meno usati, aperti a richiesta sotto quelli principali. */
export const AdvancedPlayerFilters: React.FC<AdvancedPlayerFiltersProps> = ({
  filters: f,
  onChange,
  countries,
  showContract,
}) => {
  const setCondition = (index: number, patch: Partial<PlayerFilters['attributes'][number]>) =>
    onChange({ attributes: f.attributes.map((c, i) => (i === index ? { ...c, ...patch } : c)) });
  const unusedAttribute = ATTRIBUTES.find((key) => !f.attributes.some((c) => c.attribute === key));

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4 border-t border-slate-800 pt-4">
      <Section title="Profilo">
        <FilterSelect
          label="Nazionalità"
          className="w-full"
          value={f.nationality}
          onChange={(nationality) => onChange({ nationality })}
          options={[
            { value: 'ALL', label: 'Ogni nazionalità' },
            ...countries.map((c) => ({ value: c.code, label: `${c.label} (${c.count})` })),
          ]}
        />
        <FilterSelect
          label="Specialità"
          className="w-full"
          value={f.trait}
          onChange={(trait) => onChange({ trait })}
          options={[
            { value: 'ALL', label: 'Ogni specialità' },
            ...(Object.keys(TRAIT_LABELS) as PlayerTraitId[]).map((id) => ({
              value: id,
              label: TRAIT_LABELS[id],
            })),
          ]}
        />
        <FilterSelect
          label="Carattere"
          className="w-full"
          value={f.personality}
          onChange={(personality) => onChange({ personality })}
          options={[
            { value: 'ALL', label: 'Ogni carattere' },
            ...PERSONALITIES.map((p) => ({ value: p, label: p })),
          ]}
        />
        <FilterRange
          label="Altezza"
          unit="cm"
          min={f.minHeight}
          max={f.maxHeight}
          onChange={(minHeight, maxHeight) => onChange({ minHeight, maxHeight })}
        />
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={f.includeSecondary}
            onChange={(e) => onChange({ includeSecondary: e.target.checked })}
            className="w-4 h-4 accent-orange-500 cursor-pointer"
          />
          Conta anche il secondo ruolo
        </label>
      </Section>

      <Section title="Abilità">
        {f.attributes.map((condition, index) => (
          <div key={condition.attribute} className="flex items-center gap-1.5">
            <FilterSelect
              label={`Abilità ${index + 1}`}
              className="flex-1 min-w-0"
              value={condition.attribute}
              onChange={(attribute) => setCondition(index, { attribute })}
              options={ATTRIBUTES.filter(
                (key) =>
                  key === condition.attribute || !f.attributes.some((c) => c.attribute === key)
              ).map((key) => ({ value: key, label: FILTER_ATTRIBUTE_LABELS[key] }))}
            />
            <FilterNumber
              label={`${FILTER_ATTRIBUTE_LABELS[condition.attribute]}, minimo`}
              placeholder="min"
              max={99}
              value={condition.min || null}
              onChange={(min) => setCondition(index, { min: min ?? 0 })}
            />
            <button
              type="button"
              aria-label={`Togli ${FILTER_ATTRIBUTE_LABELS[condition.attribute]}`}
              onClick={() => onChange({ attributes: f.attributes.filter((_, i) => i !== index) })}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {f.attributes.length < MAX_ATTRIBUTE_CONDITIONS && unusedAttribute && (
          <button
            type="button"
            onClick={() =>
              onChange({
                attributes: [
                  ...f.attributes,
                  { attribute: unusedAttribute, min: DEFAULT_ATTRIBUTE_MIN },
                ],
              })
            }
            className="h-9 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-600 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-400 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Aggiungi un'abilità
          </button>
        )}
        <Minimum
          label="Potenziale"
          value={f.minPotential}
          onChange={(minPotential) => onChange({ minPotential })}
        />
        <Minimum
          label="Punti di crescita"
          value={f.minGrowth}
          onChange={(minGrowth) => onChange({ minGrowth })}
        />
      </Section>

      <Section title={showContract ? 'Stagione e contratto' : 'Stagione'}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          <Minimum label="Partite" value={f.minGames} onChange={(minGames) => onChange({ minGames })} />
          <Minimum label="Punti" step={0.5} value={f.minPoints} onChange={(minPoints) => onChange({ minPoints })} />
          <Minimum label="Rimbalzi" step={0.5} value={f.minRebounds} onChange={(minRebounds) => onChange({ minRebounds })} />
          <Minimum label="Assist" step={0.5} value={f.minAssists} onChange={(minAssists) => onChange({ minAssists })} />
          <Minimum label="Valutaz." step={0.5} value={f.minPir} onChange={(minPir) => onChange({ minPir })} />
        </div>
        {showContract && (
          <>
            <FilterSelect
              label="Contratto"
              className="w-full"
              value={f.contract}
              onChange={(contract) => onChange({ contract })}
              options={[
                { value: 'ALL', label: 'Ogni contratto' },
                { value: 'EXPIRING', label: 'In scadenza o svincolato' },
                { value: 'MULTI', label: 'Pluriennale' },
                { value: 'LOAN', label: 'In prestito' },
              ]}
            />
            <label className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span className="font-semibold">Clausola massima</span>
              <span className="flex items-center gap-1.5">
                <FilterNumber
                  label="Clausola massima in migliaia di euro"
                  placeholder="max"
                  scale={1000}
                  step={5}
                  className="w-20"
                  value={f.maxBuyout}
                  onChange={(maxBuyout) => onChange({ maxBuyout })}
                />
                k €
              </span>
            </label>
          </>
        )}
        <FilterSelect
          label="Osservazione"
          className="w-full"
          value={f.scouting}
          onChange={(scouting) => onChange({ scouting })}
          options={[
            { value: 'ALL', label: 'Osservati e non' },
            { value: 'KNOWN', label: 'Solo già osservati' },
            { value: 'UNKNOWN', label: 'Solo da osservare' },
          ]}
        />
      </Section>
    </div>
  );
};
