import React, { useMemo, useState } from 'react';
import { CalendarPlus, Home, Plane, X } from 'lucide-react';
import { LEAGUES } from '../../data/teams';
import {
  addDays,
  formatItalianDate,
  getSeasonStartDate,
} from '../../engine/calendarUtils';
import { LeagueId, Team } from '../../types';

interface FriendlySchedulerModalProps {
  teams: Team[];
  userTeam: Team;
  seasonYear: number;
  currentDate: string;
  bookedDates: Set<string>;
  onSchedule: (
    opponentTeamId: string,
    date: string,
    isHome: boolean
  ) => { ok: boolean; message: string };
  onClose: () => void;
}

export const FriendlySchedulerModal: React.FC<FriendlySchedulerModalProps> = ({
  teams,
  userTeam,
  seasonYear,
  currentDate,
  bookedDates,
  onSchedule,
  onClose,
}) => {
  const [leagueFilter, setLeagueFilter] = useState<LeagueId>(
    userTeam.leagueId ?? 'ITA_LBA'
  );
  const [isHome, setIsHome] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const seasonStart = getSeasonStartDate(seasonYear);
  const minDate = addDays(currentDate, 1);
  const maxDate = addDays(seasonStart, -1);

  const defaultDate = useMemo(() => {
    let cursor = minDate;
    for (let i = 0; i < 60 && cursor <= maxDate; i += 1) {
      if (!bookedDates.has(cursor)) return cursor;
      cursor = addDays(cursor, 1);
    }
    return minDate;
  }, [minDate, maxDate, bookedDates]);

  const [date, setDate] = useState<string>(defaultDate);

  const opponents = useMemo(
    () =>
      teams
        .filter(
          (t) => t.id !== userTeam.id && (t.leagueId ?? 'ITA_LBA') === leagueFilter
        )
        .sort((a, b) => b.prestige - a.prestige),
    [teams, userTeam.id, leagueFilter]
  );

  const [opponentId, setOpponentId] = useState<string>(opponents[0]?.id ?? '');

  const effectiveOpponentId = opponents.some((o) => o.id === opponentId)
    ? opponentId
    : opponents[0]?.id ?? '';

  const handleConfirm = () => {
    if (!effectiveOpponentId) {
      setErrorMsg('Seleziona una squadra avversaria.');
      return;
    }
    const res = onSchedule(effectiveOpponentId, date, isHome);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md fm-panel rounded-2xl border border-slate-700/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-extrabold text-white">
              Organizza Amichevole Pre-Stagione
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Le amichevoli non influenzano le statistiche ufficiali di lega, ma aiutano a rodare
          l’intesa di squadra prima del campionato (inizio {formatItalianDate(seasonStart)}).
        </p>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              Campionato Avversario
            </label>
            <select
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value as LeagueId)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-white"
            >
              {LEAGUES.map((lg) => (
                <option key={lg.id} value={lg.id}>
                  {lg.name} ({lg.tier})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">
              Squadra Avversaria
            </label>
            <select
              value={effectiveOpponentId}
              onChange={(e) => setOpponentId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-white"
            >
              {opponents.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (Prestigio {t.prestige})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Data
              </label>
              <input
                type="date"
                min={minDate}
                max={maxDate}
                value={date}
                onChange={(e) => {
                  setErrorMsg(null);
                  setDate(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Sede
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsHome(true)}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    isHome
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  <Home className="w-3.5 h-3.5" />
                  Casa
                </button>
                <button
                  type="button"
                  onClick={() => setIsHome(false)}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    !isHome
                      ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  <Plane className="w-3.5 h-3.5" />
                  Trasf.
                </button>
              </div>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="text-xs text-red-300 bg-red-950/40 border border-red-700/60 rounded-xl px-3 py-2">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={minDate > maxDate}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-xs font-extrabold text-slate-950 cursor-pointer"
          >
            Fissa Amichevole
          </button>
        </div>
      </div>
    </div>
  );
};
