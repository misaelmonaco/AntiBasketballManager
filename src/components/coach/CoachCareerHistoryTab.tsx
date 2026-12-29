import React from 'react';
import { Award, Calendar, ShieldAlert, TrendingUp, Trophy } from 'lucide-react';
import { CoachCareerStintOutcome, ManagerProfile } from '../../types';
import { useGameStore } from '../../store/gameStore';
import { ClubBadge } from '../ClubBadge';

interface CoachCareerHistoryTabProps {
  profile: ManagerProfile;
}

const OUTCOME_BADGE: Record<
  CoachCareerStintOutcome,
  { label: string; badgeClass: string }
> = {
  in_corso: {
    label: 'In Corso',
    badgeClass: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
  },
  confermato: {
    label: 'Stagione Completata',
    badgeClass: 'bg-slate-800 border-white/15 text-slate-300',
  },
  promosso: {
    label: 'Promozione',
    badgeClass: 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300',
  },
  retrocesso: {
    label: 'Retrocessione',
    badgeClass: 'bg-rose-500/20 border-rose-500/45 text-rose-300',
  },
  esonerato: {
    label: 'Esonero',
    badgeClass: 'bg-red-500/20 border-red-500/45 text-red-300',
  },
  cambio_club: {
    label: 'Cambio Panchina',
    badgeClass: 'bg-amber-500/20 border-amber-500/45 text-amber-300',
  },
  dimissioni: {
    label: 'Dimissioni',
    badgeClass: 'bg-slate-700/60 border-slate-500/40 text-slate-200',
  },
};

export const CoachCareerHistoryTab: React.FC<CoachCareerHistoryTabProps> = ({
  profile,
}) => {
  const teams = useGameStore((s) => s.career?.teams);
  const history = [...(profile.careerHistory ?? [])].reverse();
  const sumWins = history.reduce((s, x) => s + x.wins, 0);
  const sumLosses = history.reduce((s, x) => s + x.losses, 0);
  const totalWins = Math.max(profile.careerWins ?? 0, sumWins);
  const totalLosses = Math.max(profile.careerLosses ?? 0, sumLosses);
  const totalGames = totalWins + totalLosses;
  const winPct = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0';
  const distinctClubs = new Set(history.map((h) => h.teamId)).size;
  const promotions = history.filter((h) => h.outcome === 'promosso').length;
  const totalTrophies =
    profile.trophiesWon ?? history.reduce((s, x) => s + x.trophies.length, 0);

  const compTotals = history.reduce(
    (acc, h) => {
      if (h.regularRecord) {
        acc.regular.wins += h.regularRecord.wins;
        acc.regular.losses += h.regularRecord.losses;
      }
      if (h.playoffRecord) {
        acc.playoff.wins += h.playoffRecord.wins;
        acc.playoff.losses += h.playoffRecord.losses;
      }
      if (h.nationalCupRecord) {
        acc.nationalCup.wins += h.nationalCupRecord.wins;
        acc.nationalCup.losses += h.nationalCupRecord.losses;
      }
      if (h.euroCupRecord) {
        acc.euroCup.wins += h.euroCupRecord.wins;
        acc.euroCup.losses += h.euroCupRecord.losses;
      }
      return acc;
    },
    {
      regular: { wins: 0, losses: 0 },
      playoff: { wins: 0, losses: 0 },
      nationalCup: { wins: 0, losses: 0 },
      euroCup: { wins: 0, losses: 0 },
    }
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="fm-subcard rounded-2xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Bilancio Totale
          </div>
          <div className="text-lg font-black font-mono text-white mt-1">
            {totalWins}V - {totalLosses}P
          </div>
          <div className="text-[11px] text-emerald-400 font-semibold">{winPct}% vittorie</div>
        </div>

        <div className="fm-subcard rounded-2xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Club Allenati
          </div>
          <div className="text-lg font-black font-mono text-sky-300 mt-1">
            {Math.max(1, distinctClubs)}
          </div>
          <div className="text-[11px] text-slate-400">{history.length} stagioni registrate</div>
        </div>

        <div className="fm-subcard rounded-2xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Trofei Vinti
          </div>
          <div className="text-lg font-black font-mono text-amber-300 mt-1 flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-400" />
            {totalTrophies}
          </div>
          <div className="text-[11px] text-slate-400">Campionati &amp; Coppe</div>
        </div>

        <div className="fm-subcard rounded-2xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Promozioni
          </div>
          <div className="text-lg font-black font-mono text-emerald-300 mt-1 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            {promotions}
          </div>
          <div className="text-[11px] text-slate-400">Salti di categoria</div>
        </div>
      </div>

      {/* Riepilogo per Competizione */}
      <div className="fm-subcard rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Bilancio per Competizione:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] text-slate-200">
            Campionato:{' '}
            <b className="text-white">
              {compTotals.regular.wins}V-{compTotals.regular.losses}P
            </b>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-orange-500/10 border border-orange-500/30 font-mono text-[11px] text-orange-200">
            Playoff:{' '}
            <b className="text-orange-300">
              {compTotals.playoff.wins}V-{compTotals.playoff.losses}P
            </b>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 font-mono text-[11px] text-emerald-200">
            Coppa Naz.:{' '}
            <b className="text-emerald-300">
              {compTotals.nationalCup.wins}V-{compTotals.nationalCup.losses}P
            </b>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 font-mono text-[11px] text-sky-200">
            Coppe Europee:{' '}
            <b className="text-sky-300">
              {compTotals.euroCup.wins}V-{compTotals.euroCup.losses}P
            </b>
          </span>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="fm-subcard rounded-2xl p-8 text-center text-xs text-slate-400">
          La cronologia delle panchine si popolerà automaticamente man mano che disputerai partite e completerai le stagioni.
        </div>
      ) : (
        <div className="space-y-2.5">
          {history.map((stint) => {
            const badge = OUTCOME_BADGE[stint.outcome];
            const gp = stint.wins + stint.losses;
            const pct = gp > 0 ? Math.round((stint.wins / gp) * 100) : 0;

            return (
              <div
                key={stint.id}
                className="fm-subcard rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border-l-4"
                style={{ borderLeftColor: stint.primaryColor }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ClubBadge
                    shortName={stint.teamShort}
                    primaryColor={stint.primaryColor}
                    secondaryColor={
                      teams?.find((t) => t.id === stint.teamId)?.secondaryColor ?? '#fbbf24'
                    }
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-white truncate">
                        {stint.teamName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-orange-300 font-bold">
                        <Calendar className="w-3 h-3" />
                        {stint.seasonLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                      <span>{stint.leagueName}</span>
                      {stint.finalRank && (
                        <>
                          <span>•</span>
                          <span className="text-slate-200 font-semibold">
                            {stint.finalRank}° posto finale
                          </span>
                        </>
                      )}
                    </div>
                    {(stint.regularRecord ||
                      stint.playoffRecord ||
                      stint.nationalCupRecord ||
                      stint.euroCupRecord) && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {stint.regularRecord &&
                          stint.regularRecord.wins + stint.regularRecord.losses > 0 && (
                            <span className="px-2 py-0.5 rounded bg-slate-900/90 border border-white/10 font-mono text-[11px] text-slate-300">
                              Lega {stint.regularRecord.wins}V-{stint.regularRecord.losses}P
                            </span>
                          )}
                        {stint.playoffRecord &&
                          stint.playoffRecord.wins + stint.playoffRecord.losses > 0 && (
                            <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 font-mono text-[11px] text-orange-300">
                              Playoff {stint.playoffRecord.wins}V-{stint.playoffRecord.losses}P
                            </span>
                          )}
                        {stint.nationalCupRecord &&
                          stint.nationalCupRecord.wins + stint.nationalCupRecord.losses > 0 && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 font-mono text-[11px] text-emerald-300">
                              Coppa Naz. {stint.nationalCupRecord.wins}V-
                              {stint.nationalCupRecord.losses}P
                            </span>
                          )}
                        {stint.euroCupRecord &&
                          stint.euroCupRecord.wins + stint.euroCupRecord.losses > 0 && (
                            <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 font-mono text-[11px] text-sky-300">
                              {stint.euroCupName ?? 'Europa'} {stint.euroCupRecord.wins}V-
                              {stint.euroCupRecord.losses}P
                            </span>
                          )}
                      </div>
                    )}
                    {stint.trophies.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {stint.trophies.map((t) => (
                          <span
                            key={t}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-[11px] font-extrabold text-amber-300"
                          >
                            <Award className="w-3 h-3" />
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-mono text-sm font-black text-white">
                      {stint.wins}V - {stint.losses}P
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {pct}% Win
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold ${badge.badgeClass}`}
                  >
                    {stint.outcome === 'esonerato' && (
                      <ShieldAlert className="w-3 h-3" />
                    )}
                    {badge.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
