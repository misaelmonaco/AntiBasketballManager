import React, { useState } from 'react';
import { Building2, Check, Sparkles, X } from 'lucide-react';
import { getLeagueConfig, LEAGUES, TeamTemplate } from '../../data/teams';
import { createDefaultCustomTeamTemplate } from '../../services/editorDbService';
import { EuropeanCupId, LeagueId } from '../../types';
import { ClubBadge } from '../ClubBadge';

interface CreateTeamModalProps {
  initialLeagueId: LeagueId;
  onSave: (team: TeamTemplate, autoGenerateRoster: boolean) => void;
  onClose: () => void;
}

export const CreateTeamModal: React.FC<CreateTeamModalProps> = ({
  initialLeagueId,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<TeamTemplate>(() =>
    createDefaultCustomTeamTemplate(initialLeagueId)
  );
  const [autoGenerateRoster, setAutoGenerateRoster] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleLeagueChange = (nextLeague: LeagueId) => {
    const cfg = getLeagueConfig(nextLeague);
    const defaults = createDefaultCustomTeamTemplate(nextLeague);
    setDraft((prev) => ({
      ...prev,
      leagueId: nextLeague,
      avgOverall: cfg.avgOverall,
      budget: defaults.budget,
      prestige: defaults.prestige,
      arenaCapacity: defaults.arenaCapacity,
      euroCup: nextLeague === 'ITA_LBA' ? prev.euroCup : undefined,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draft.name.trim();
    const cleanShort = draft.shortName.trim().toUpperCase().slice(0, 4);
    const cleanCity = draft.city.trim();
    const cleanArena = draft.arena.trim();

    if (cleanName.length < 3) {
      setError('Inserisci un nome squadra di almeno 3 caratteri.');
      return;
    }
    if (cleanShort.length < 2) {
      setError('Inserisci una sigla di 2–4 lettere (es. ROM, MIL).');
      return;
    }
    if (cleanCity.length < 2) {
      setError('Inserisci la città del club.');
      return;
    }

    onSave(
      {
        ...draft,
        name: cleanName,
        shortName: cleanShort,
        city: cleanCity,
        arena: cleanArena || `Pala${cleanCity}`,
        arenaCapacity: Math.max(800, Math.min(25000, Math.round(draft.arenaCapacity))),
        budget: Math.max(150000, Math.round(draft.budget)),
        prestige: Math.max(35, Math.min(98, Math.round(draft.prestige))),
      },
      autoGenerateRoster
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="fm-modal rounded-2xl max-w-2xl w-full border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div
          className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3"
          style={{
            background: `linear-gradient(135deg, ${draft.primaryColor}88 0%, #090d16f5 60%)`,
          }}
        >
          <div className="flex items-center gap-3">
            <ClubBadge
              shortName={draft.shortName.trim().toUpperCase() || 'NEW'}
              primaryColor={draft.primaryColor}
              secondaryColor={draft.secondaryColor}
              size="md"
            />
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-orange-300 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                Nuova Squadra nel Database
              </div>
              <h3 className="text-base font-black text-white">
                {draft.name.trim() || 'Crea Nuova Squadra'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs font-bold text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Nome Squadra *
              </label>
              <input
                value={draft.name}
                onChange={(e) => {
                  setError(null);
                  setDraft({ ...draft, name: e.target.value });
                }}
                placeholder="es. Virtus Roma 1960"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Sigla (2–4 lett.) *
              </label>
              <input
                value={draft.shortName}
                maxLength={4}
                onChange={(e) => {
                  setError(null);
                  setDraft({ ...draft, shortName: e.target.value.toUpperCase() });
                }}
                placeholder="ROM"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono font-bold uppercase text-white focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Campionato
              </label>
              <select
                value={draft.leagueId}
                onChange={(e) => handleLeagueChange(e.target.value as LeagueId)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-orange-500"
              >
                {LEAGUES.map((lg) => (
                  <option key={lg.id} value={lg.id}>
                    {lg.name} ({lg.tier})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Città *
              </label>
              <input
                value={draft.city}
                onChange={(e) => {
                  setError(null);
                  setDraft({ ...draft, city: e.target.value });
                }}
                placeholder="es. Roma"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Nome Palazzetto
              </label>
              <input
                value={draft.arena}
                onChange={(e) => setDraft({ ...draft, arena: e.target.value })}
                placeholder="es. PalaTiziano"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Capienza Posti
              </label>
              <input
                type="number"
                min={800}
                max={25000}
                step={100}
                value={draft.arenaCapacity}
                onChange={(e) =>
                  setDraft({ ...draft, arenaCapacity: Number(e.target.value) || 2000 })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Budget Stagionale (€)
              </label>
              <input
                type="number"
                min={150000}
                max={30000000}
                step={50000}
                value={draft.budget}
                onChange={(e) =>
                  setDraft({ ...draft, budget: Number(e.target.value) || 500000 })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Prestigio (35–98)
              </label>
              <input
                type="number"
                min={35}
                max={98}
                value={draft.prestige}
                onChange={(e) =>
                  setDraft({ ...draft, prestige: Number(e.target.value) || 65 })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Coppa Europea
              </label>
              <select
                value={draft.euroCup ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    euroCup: (e.target.value || undefined) as EuropeanCupId | undefined,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-orange-500"
              >
                <option value="">Nessuna</option>
                <option value="EL">EuroLeague (EL)</option>
                <option value="EC">EuroCup (EC)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-300">Colore Primario</span>
              <input
                type="color"
                value={draft.primaryColor}
                onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                className="w-10 h-8 rounded cursor-pointer bg-transparent border-0"
              />
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-300">Colore Secondario</span>
              <input
                type="color"
                value={draft.secondaryColor}
                onChange={(e) => setDraft({ ...draft, secondaryColor: e.target.value })}
                className="w-10 h-8 rounded cursor-pointer bg-transparent border-0"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 cursor-pointer">
            <input
              type="checkbox"
              checked={autoGenerateRoster}
              onChange={(e) => setAutoGenerateRoster(e.target.checked)}
              className="mt-0.5 accent-orange-500"
            />
            <div className="text-xs">
              <div className="font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                Genera automaticamente 12 giocatori base per la categoria
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Consigliato: potrai comunque modificarli o aggiungerne altri con &quot;Crea Giocatore&quot;. Se deselezionato, il club parte con roster vuoto.
              </p>
            </div>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-black cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Crea Squadra
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
