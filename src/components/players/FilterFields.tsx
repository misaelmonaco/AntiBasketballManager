import React from 'react';
import { MARKET_FIELD } from '../market/MarketTableCells';

/** Campi di base dei filtri giocatore: numero, intervallo, scelta e interruttore. */

export const FilterNumber: React.FC<{
  value: number | null;
  onChange: (value: number | null) => void;
  label: string;
  placeholder?: string;
  /** Moltiplicatore tra cifra scritta e valore salvato (1000 per gli importi in migliaia) */
  scale?: number;
  step?: number;
  max?: number;
  className?: string;
}> = ({ value, onChange, label, placeholder, scale = 1, step = 1, max, className = 'w-14' }) => (
  <input
    type="number"
    inputMode="decimal"
    min={0}
    max={max}
    step={step}
    value={value === null ? '' : value / scale}
    onChange={(e) => {
      const next = e.target.valueAsNumber;
      onChange(Number.isFinite(next) && next >= 0 ? next * scale : null);
    }}
    aria-label={label}
    placeholder={placeholder}
    className={`${MARKET_FIELD} ${className} px-2 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
  />
);

export const FilterRange: React.FC<{
  label: string;
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
  unit?: string;
  scale?: number;
  step?: number;
}> = ({ label, min, max, onChange, unit, scale, step }) => (
  <div className="flex items-center gap-1.5 text-xs text-slate-400">
    <span className="font-semibold whitespace-nowrap">{label}</span>
    <FilterNumber
      label={`${label} minimo`}
      placeholder="da"
      value={min}
      scale={scale}
      step={step}
      onChange={(value) => onChange(value, max)}
    />
    <span aria-hidden="true">–</span>
    <FilterNumber
      label={`${label} massimo`}
      placeholder="a"
      value={max}
      scale={scale}
      step={step}
      onChange={(value) => onChange(min, value)}
    />
    {unit && <span>{unit}</span>}
  </div>
);

export function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  className = '',
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={`${MARKET_FIELD} cursor-pointer ${className}`}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export const FilterToggle: React.FC<{
  active: boolean;
  onClick: () => void;
  title?: string;
  children: React.ReactNode;
}> = ({ active, onClick, title, children }) => (
  <button
    type="button"
    aria-pressed={active}
    title={title}
    onClick={onClick}
    className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${
      active
        ? 'bg-orange-500/20 border-orange-500/60 text-orange-300'
        : 'bg-slate-950/60 border-slate-700 text-slate-300 hover:text-white'
    }`}
  >
    {children}
  </button>
);
