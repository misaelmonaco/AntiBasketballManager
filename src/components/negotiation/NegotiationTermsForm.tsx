import React from 'react';
import { Coins } from 'lucide-react';
import { formatEuro } from '../../engine/ratings';
import { ContractOptionType, ContractRole, Player } from '../../types';

const CONTRACT_ROLES: { value: ContractRole; desc: string }[] = [
  { value: 'Stella della squadra', desc: 'Minuti garantiti 26+, leader offensivo.' },
  { value: 'Titolare fisso', desc: 'Quintetto base, minuti 20+.' },
  { value: 'Sesto uomo', desc: 'Primo cambio dalla panchina (14+ min).' },
  { value: 'Giocatore di rotazione', desc: 'Minutaggio flessibile dalla panchina.' },
];

interface NegotiationTermsFormProps {
  player: Player;
  freeCap: number;
  isAffordable: boolean;
  walkedAway: boolean;
  offerSalary: number;
  onChangeSalary: (salary: number) => void;
  signingBonus: number;
  bonusPresets: number[];
  onChangeSigningBonus: (bonus: number) => void;
  offerYears: 1 | 2 | 3;
  preferredYears?: 1 | 2 | 3;
  onChangeYears: (years: 1 | 2 | 3) => void;
  effectiveOption: ContractOptionType;
  onChangeContractOption: (opt: ContractOptionType) => void;
  promotionBonus: number;
  onChangePromotionBonus: (val: number) => void;
  titleBonus: number;
  onChangeTitleBonus: (val: number) => void;
  sixMonthExitClause: boolean;
  onChangeSixMonthExitClause: (val: boolean) => void;
  promisedRole: ContractRole;
  onChangePromisedRole: (role: ContractRole) => void;
}

export const NegotiationTermsForm: React.FC<NegotiationTermsFormProps> = ({
  player,
  freeCap,
  isAffordable,
  walkedAway,
  offerSalary,
  onChangeSalary,
  signingBonus,
  bonusPresets,
  onChangeSigningBonus,
  offerYears,
  preferredYears,
  onChangeYears,
  effectiveOption,
  onChangeContractOption,
  promotionBonus,
  onChangePromotionBonus,
  titleBonus,
  onChangeTitleBonus,
  sixMonthExitClause,
  onChangeSixMonthExitClause,
  promisedRole,
  onChangePromisedRole,
}) => {
  return (
    <div className="lg:col-span-7 space-y-2.5">
      {/* Row 1: Salary + Signing Bonus */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            Stipendio Annuo (€) — Cap:{' '}
            <b
              className={
                isAffordable
                  ? 'text-emerald-400'
                  : 'text-red-400'
              }
            >
              {formatEuro(freeCap)}
            </b>
          </label>
          <input
            type="number"
            step={player.salary < 25_000 ? 1_000 : 5_000}
            min={player.salary < 25_000 ? 2_000 : 40_000}
            value={offerSalary}
            disabled={walkedAway}
            onChange={(e) => onChangeSalary(Number(e.target.value))}
            className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white font-bold font-mono focus:outline-none focus:border-orange-500 disabled:opacity-50"
          />
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
            <Coins className="w-3 h-3 text-amber-400" />
            Bonus alla Firma una tantum
          </label>
          <div className="grid grid-cols-4 gap-1">
            {bonusPresets.map((b) => (
              <button
                key={b}
                type="button"
                disabled={walkedAway}
                onClick={() => onChangeSigningBonus(b)}
                className={`py-1.5 rounded-xl border text-[11px] font-bold font-mono cursor-pointer transition-colors ${
                  signingBonus === b
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                {b === 0 ? '€0' : `+${Math.round(b / 1000)}k`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Contract Years + Last Year Option (PO / TO) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="p-2 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-300">Durata Contratto</span>
            {preferredYears && (
              <span className="text-[11px] text-sky-400 font-semibold">
                Pref: {preferredYears}a
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {([1, 2, 3] as const).map((yr) => (
              <button
                key={yr}
                type="button"
                disabled={walkedAway}
                onClick={() => onChangeYears(yr)}
                className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  offerYears === yr
                    ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                {yr === 1 ? '1 Anno' : `${yr} Anni`}
              </button>
            ))}
          </div>
        </div>

        <div className="p-2 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-300">Opzione Ultimo Anno</span>
            {offerYears < 2 && (
              <span className="text-[11px] text-slate-500">Solo 2+ anni</span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { value: 'none', label: 'Nessuna' },
                { value: 'player_option', label: 'PO' },
                { value: 'team_option', label: 'TO' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={walkedAway || offerYears < 2}
                onClick={() => onChangeContractOption(opt.value)}
                title={
                  opt.value === 'player_option'
                    ? 'Opzione Giocatore (PO)'
                    : opt.value === 'team_option'
                    ? 'Opzione Squadra (TO)'
                    : 'Nessuna opzione'
                }
                className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  effectiveOption === opt.value
                    ? 'bg-sky-500/20 border-sky-500 text-sky-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Promotion Bonus + Title Bonus */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="p-2 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-emerald-300">Bonus Promozione</span>
            <span className="font-mono text-slate-300">
              {formatEuro(promotionBonus)}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {[0, 10_000, 25_000, 50_000].map((val) => (
              <button
                key={val}
                type="button"
                disabled={walkedAway}
                onClick={() => onChangePromotionBonus(val)}
                className={`py-1 rounded border text-[11px] font-bold cursor-pointer ${
                  promotionBonus === val
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {val === 0 ? '€0' : `+${val / 1000}k`}
              </button>
            ))}
          </div>
        </div>

        <div className="p-2 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-purple-300">Bonus Titolo / Lega</span>
            <span className="font-mono text-slate-300">
              {formatEuro(titleBonus)}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {[0, 15_000, 35_000, 75_000].map((val) => (
              <button
                key={val}
                type="button"
                disabled={walkedAway}
                onClick={() => onChangeTitleBonus(val)}
                className={`py-1 rounded border text-[11px] font-bold cursor-pointer ${
                  titleBonus === val
                    ? 'bg-purple-500/20 border-purple-500 text-purple-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {val === 0 ? '€0' : `+${val / 1000}k`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Row 4: Six Month Exit Clause */}
      <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/75 border border-slate-800 cursor-pointer">
        <input
          type="checkbox"
          disabled={walkedAway}
          checked={sixMonthExitClause}
          onChange={(e) => onChangeSixMonthExitClause(e.target.checked)}
          className="accent-emerald-400 cursor-pointer shrink-0"
        />
        <span className="text-[11px] text-slate-300 truncate">
          <strong className="text-emerald-300">Clausola uscita 6 mesi</strong> —
          Libera il giocatore a €0 da metà stagione (riduce la pretesa)
        </span>
      </label>

      {/* Row 5: Promised Role */}
      <div>
        <label className="block text-[11px] text-slate-400 mb-1">
          Ruolo Garantito nel Progetto Tecnico
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {CONTRACT_ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              disabled={walkedAway}
              onClick={() => onChangePromisedRole(r.value)}
              className={`px-2.5 py-1.5 rounded-xl border text-left cursor-pointer ${
                promisedRole === r.value
                  ? 'bg-amber-500/15 border-amber-500 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="text-[11.5px] font-bold leading-tight">{r.value}</div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">{r.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
