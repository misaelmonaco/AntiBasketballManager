import React from 'react';
import { ArrowLeftRight, Binoculars, Eye, Handshake, Star } from 'lucide-react';
import { BuyoutAffordability, BuyoutTarget } from '../../engine/buyoutMarketEngine';
import {
  getEffectivePotential,
  getPotentialEstimate,
} from '../../engine/playerProgressionEngine';
import { formatEuro } from '../../engine/ratings';
import { Player, Team } from '../../types';
import { CountryFlag, FormationBadge } from '../CountryFlag';
import { RowAction, RowActionsMenu } from '../RowActionsMenu';

/** Celle e azioni condivise dalle tabelle del Mercato, così ogni scheda mostra gli stessi dati. */

export const MARKET_FIELD =
  'h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:border-orange-500';

export const MARKET_SECONDARY_BUTTON =
  'px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-40 disabled:cursor-default';

export type MarketPlayerAction = (
  player: Player,
  fromTeamId: string,
  fromTeamName: string
) => void;

const compactEuro = (value: number) =>
  value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2).replace('.', ',')} mln €`
    : `${Math.max(1, Math.round(value / 1000))}k €`;

export function describeAffordability(
  affordability: BuyoutAffordability,
  isScouted: boolean
): { label: string; detail: string; className: string } {
  const basis = isScouted ? 'lo stipendio attuale' : 'lo stipendio stimato';
  switch (affordability.status) {
    case 'ok':
      return {
        label: 'Alla tua portata',
        detail: `Coperto considerando ${basis}. Il giocatore può chiedere di più in trattativa.`,
        className: 'text-emerald-400',
      };
    case 'wage':
      return {
        label: `Ingaggio: −${compactEuro(affordability.missing)}`,
        detail: `Con ${basis} superi lo spazio salariale di ${formatEuro(affordability.missing)}.`,
        className: 'text-rose-300',
      };
    case 'funds':
      return {
        label: `Mancano ${compactEuro(affordability.missing)}`,
        detail: `Cassa e margine ingaggi non coprono la clausola: mancano ${formatEuro(
          affordability.missing
        )} (con ${basis}).`,
        className: 'text-rose-300',
      };
    case 'locked':
      return {
        label: 'Non cedibile',
        detail: 'Il club ha il roster al minimo e non può liberare altri giocatori.',
        className: 'text-slate-400',
      };
  }
}

export const MarketPlayerName: React.FC<{
  player: Player;
  onOpenProfile: (playerId: string) => void;
}> = ({ player, onOpenProfile }) => (
  <div className="flex items-center gap-2 whitespace-nowrap">
    <CountryFlag nationality={player.nationality} size="sm" />
    <button
      type="button"
      onClick={() => onOpenProfile(player.id)}
      className="font-bold text-slate-100 hover:text-orange-400 hover:underline text-left cursor-pointer"
    >
      {player.firstName} {player.lastName}
    </button>
    <FormationBadge
      isItalianFormation={player.isItalianFormation}
      formationCountry={player.formationCountry}
      nationality={player.nationality}
      naturalizedNationality={player.naturalizedNationality}
    />
  </div>
);

export const MarketOverall: React.FC<{
  target: Pick<BuyoutTarget, 'player' | 'isScouted' | 'overall'>;
  scoutRating: number;
}> = ({ target: { player, isScouted, overall }, scoutRating }) => {
  const truePotential = getEffectivePotential(player);
  const potential = isScouted
    ? { min: truePotential, max: truePotential }
    : getPotentialEstimate(player, scoutRating);
  return (
    <>
      <div className="font-extrabold tabular-nums text-orange-400">
        {isScouted ? overall.min : `${overall.min}-${overall.max}`}
      </div>
      {potential.max > player.overall && (
        <div className="text-[11px] tabular-nums text-sky-300/90">
          POT{' '}
          {potential.min === potential.max
            ? potential.max
            : `${potential.min}-${potential.max}`}
        </div>
      )}
    </>
  );
};

export const MarketClause: React.FC<{
  target: Pick<BuyoutTarget, 'price' | 'isScouted' | 'affordability'>;
}> = ({ target: { price, isScouted, affordability } }) => {
  const verdict = describeAffordability(affordability, isScouted);
  return (
    <>
      <div
        className={`font-bold tabular-nums ${
          affordability.status === 'ok' ? 'text-white' : 'text-slate-400'
        }`}
      >
        {formatEuro(price)}
      </div>
      <div className={`text-[11px] ${verdict.className}`} title={verdict.detail}>
        {verdict.label}
      </div>
    </>
  );
};

export const ShortlistButton: React.FC<{
  playerName: string;
  isShortlisted: boolean;
  onToggle: () => void;
}> = ({ playerName, isShortlisted, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={isShortlisted}
    aria-label={`Segui ${playerName}`}
    title={
      isShortlisted
        ? 'Rimuovi dalla lista di monitoraggio'
        : 'Aggiungi alla lista di monitoraggio'
    }
    className={`p-2 rounded-lg border cursor-pointer ${
      isShortlisted
        ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
        : 'bg-slate-800 border-transparent hover:bg-slate-700 text-slate-400'
    }`}
  >
    <Star className="w-3.5 h-3.5" />
  </button>
);

interface MarketRowActionsProps {
  target: Pick<BuyoutTarget, 'player' | 'team' | 'isScouted' | 'affordability'>;
  isScouting: boolean;
  isShortlisted: boolean;
  onToggleShortlist: (playerId: string) => void;
  onInspectPlayer: (player: Player, originLabel: string) => void;
  onStartScouting: (playerId: string, playerName: string, originLabel: string) => void;
  onOpenBuyout: MarketPlayerAction;
  onOpenTrade: MarketPlayerAction;
  onOpenLoan: MarketPlayerAction;
}

/** Stella, Buyout e menu "⋯" per un giocatore di un altro club. */
export const MarketRowActions: React.FC<MarketRowActionsProps> = ({
  target: { player, team, isScouted, affordability },
  isScouting,
  isShortlisted,
  onToggleShortlist,
  onInspectPlayer,
  onStartScouting,
  onOpenBuyout,
  onOpenTrade,
  onOpenLoan,
}) => {
  const fullName = `${player.firstName} ${player.lastName}`;
  const isOnLoan = Boolean(player.loanedFromTeamId);
  const dealAction = (label: string, icon: React.ReactNode, run: MarketPlayerAction) => ({
    label,
    icon,
    disabled: isOnLoan,
    hint: 'È in prestito da un altro club',
    onSelect: () => run(player, team.id, team.name),
  });
  const actions: RowAction[] = [
    {
      label: 'Valutazione rapida',
      icon: <Eye className="w-3.5 h-3.5 text-slate-400" />,
      onSelect: () => onInspectPlayer(player, team.name),
    },
    {
      label: isScouted ? 'Già osservato' : isScouting ? 'Osservazione in corso' : 'Osserva',
      icon: <Binoculars className="w-3.5 h-3.5 text-sky-300" />,
      disabled: isScouted || isScouting,
      onSelect: () => onStartScouting(player.id, fullName, team.shortName),
    },
    dealAction(
      'Proponi scambio',
      <ArrowLeftRight className="w-3.5 h-3.5 text-orange-300" />,
      onOpenTrade
    ),
    dealAction(
      'Chiedi in prestito',
      <Handshake className="w-3.5 h-3.5 text-emerald-300" />,
      onOpenLoan
    ),
  ];

  return (
    <div className="flex items-center justify-end gap-1.5">
      <ShortlistButton
        playerName={fullName}
        isShortlisted={isShortlisted}
        onToggle={() => onToggleShortlist(player.id)}
      />
      <button
        type="button"
        onClick={() => onOpenBuyout(player, team.id, team.name)}
        disabled={affordability.status === 'locked'}
        title={describeAffordability(affordability, isScouted).detail}
        className={`px-3 py-1.5 rounded-lg border font-bold cursor-pointer disabled:opacity-40 disabled:cursor-default ${
          affordability.status === 'ok'
            ? 'bg-orange-500/15 border-orange-500/50 text-orange-300 hover:bg-orange-500 hover:text-slate-950'
            : 'bg-slate-800 border-slate-700 text-slate-400 enabled:hover:text-white'
        }`}
      >
        Buyout
      </button>
      <RowActionsMenu label={`Altre azioni per ${fullName}`} actions={actions} />
    </div>
  );
};

/** Dati che servono a valutare i prezzi allo stesso modo in tutte le schede. */
export interface MarketPricingContext {
  teams: Team[];
  userTeamId: string;
  scoutedIds: string[];
  scoutRating: number;
  discountPct: number;
  freeCap: number;
  cash: number;
}
