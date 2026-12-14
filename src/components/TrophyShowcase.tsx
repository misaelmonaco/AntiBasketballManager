import React from 'react';
import { Crown, Trophy } from 'lucide-react';
import { CareerSave, LeagueId } from '../types';

export type TrophyKind = 'scudetto' | 'coppa_italia' | 'promozione' | 'europa';

export const TROPHY_META: Record<
  TrophyKind,
  {
    title: string;
    subtitle: string;
    imgSrc: string;
    accentBorder: string;
    accentText: string;
  }
> = {
  scudetto: {
    title: 'Trofeo Scudetto LBA',
    subtitle: 'Campione d’Italia Serie A',
    imgSrc: '/images/trophies/scudetto-lba.jpg',
    accentBorder: 'border-amber-500/40',
    accentText: 'text-amber-300',
  },
  coppa_italia: {
    title: 'Coppa Italia LBA',
    subtitle: 'Vincitore Final Eight',
    imgSrc: '/images/trophies/coppa-italia.jpg',
    accentBorder: 'border-sky-500/40',
    accentText: 'text-sky-300',
  },
  promozione: {
    title: 'Trofeo Promozione',
    subtitle: 'Serie A2 & Serie B Nazionale',
    imgSrc: '/images/trophies/promozione.jpg',
    accentBorder: 'border-emerald-500/40',
    accentText: 'text-emerald-300',
  },
  europa: {
    title: 'Coppa Europea',
    subtitle: 'EuroCup',
    imgSrc: '/images/trophies/euro-cup.jpg',
    accentBorder: 'border-purple-500/40',
    accentText: 'text-purple-300',
  },
};

export function getTrophyKindForLeague(leagueId?: LeagueId): TrophyKind {
  return (leagueId ?? 'ITA_LBA') === 'ITA_LBA' ? 'scudetto' : 'promozione';
}

export const TrophyShowcaseBanner: React.FC<{
  kind: TrophyKind;
  holderLabel?: string;
  description?: string;
}> = ({ kind, holderLabel, description }) => {
  const meta = TROPHY_META[kind];
  return (
    <div
      className={`fm-card rounded-2xl p-4 sm:p-5 border ${meta.accentBorder} flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#080d1a] via-[#0d1528] to-[#080d1a]`}
    >
      <div className="flex items-center gap-4">
        <img
          src={meta.imgSrc}
          alt={meta.title}
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-white/15 shadow-2xl shrink-0"
        />
        <div>
          <div
            className={`text-[10px] font-extrabold uppercase tracking-[0.16em] ${meta.accentText} flex items-center gap-1.5`}
          >
            <Trophy className="w-3.5 h-3.5" />
            {meta.subtitle}
          </div>
          <h3 className="font-display text-lg sm:text-xl font-black text-white mt-0.5">
            {meta.title}
          </h3>
          {description && (
            <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
              {description}
            </p>
          )}
        </div>
      </div>

      {holderLabel && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 text-xs font-extrabold inline-flex items-center gap-1.5">
          <Crown className="w-4 h-4 text-amber-400" />
          {holderLabel}
        </div>
      )}
    </div>
  );
};

export const ClubTrophyCabinet: React.FC<{ career: CareerSave }> = ({
  career,
}) => {
  const userTeam = career.teams.find((t) => t.id === career.userTeamId);
  const history = career.awardsHistory ?? [];

  const lastLbaChamp =
    history.find((h) => h.leagueName.includes('LBA'))?.championTeamName ??
    (career.championTeamId
      ? career.teams.find((t) => t.id === career.championTeamId)?.name
      : undefined);
  const coppaWinner = career.coppaItalia?.winnerName;
  const lastLowerChamp = history.find(
    (h) => !h.leagueName.includes('LBA')
  )?.championTeamName;

  const userTitlesCount = userTeam
    ? history.filter((h) => h.championTeamName === userTeam.name).length +
      (career.coppaItalia?.winnerId === userTeam.id ? 1 : 0)
    : 0;

  const items: { kind: TrophyKind; status: string }[] = [
    {
      kind: 'scudetto',
      status: lastLbaChamp ? `Detentore: ${lastLbaChamp}` : 'In palio ai Playoff',
    },
    {
      kind: 'coppa_italia',
      status: coppaWinner
        ? `Vincitrice: ${coppaWinner}`
        : 'Final Eight alla 16ª giornata',
    },
    {
      kind: 'promozione',
      status: lastLowerChamp
        ? `Ultima promossa: ${lastLowerChamp}`
        : 'Tabelloni Serie A2 & Serie B',
    },
  ];

  return (
    <div className="fm-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5" />
            Galleria Ufficiale Trofei
          </div>
          <h2 className="text-base font-black text-white mt-0.5">
            Bacheca Trofei Nazionali &amp; Internazionali
          </h2>
        </div>
        <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-extrabold text-amber-300">
          Trofei conquistati dal tuo Club / Carriera:{' '}
          {Math.max(userTitlesCount, career.managerProfile?.trophiesWon ?? 0)}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {items.map(({ kind, status }) => {
          const meta = TROPHY_META[kind];
          return (
            <div
              key={kind}
              className={`rounded-2xl bg-[#070b15] border ${meta.accentBorder} overflow-hidden flex flex-col`}
            >
              <div className="h-36 w-full bg-[#050811] relative overflow-hidden flex items-center justify-center">
                <img
                  src={meta.imgSrc}
                  alt={meta.title}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                <div>
                  <div
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${meta.accentText}`}
                  >
                    {meta.subtitle}
                  </div>
                  <div className="text-sm font-black text-white mt-0.5">
                    {meta.title}
                  </div>
                </div>
                <div className="text-[11px] text-slate-300 font-semibold pt-1.5 border-t border-white/[0.06] truncate">
                  {status}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
