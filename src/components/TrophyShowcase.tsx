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
            className={`text-[11px] font-extrabold uppercase tracking-[0.16em] ${meta.accentText} flex items-center gap-1.5`}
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

  const wonCount = Math.max(userTitlesCount, career.managerProfile?.trophiesWon ?? 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
      <div className="fm-card rounded-2xl p-3.5 flex items-center gap-3.5 border border-amber-500/35">
        <div className="w-16 h-16 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0 text-2xl font-black text-amber-300 tabular-nums">
          {wonCount}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-white">I tuoi trofei</div>
          <div className="text-[11px] text-slate-400">
            {wonCount === 0 ? 'Il primo è ancora da vincere' : 'Vinti in carriera'}
          </div>
        </div>
      </div>
      {items.map(({ kind, status }) => {
        const meta = TROPHY_META[kind];
        return (
          <div
            key={kind}
            className={`fm-card rounded-2xl p-3.5 flex items-center gap-3.5 border ${meta.accentBorder}`}
          >
            <img
              src={meta.imgSrc}
              alt=""
              className="w-16 h-16 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">{meta.title}</div>
              <div className="text-[11px] text-slate-400 line-clamp-2">{status}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
