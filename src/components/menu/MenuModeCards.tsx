import { Eye, FolderOpen, LucideIcon, PlusCircle, Swords, Trophy } from 'lucide-react';
import React from 'react';
import { SaveSlotMeta } from '../../types';

interface MenuModeCardsProps {
  setMode: React.Dispatch<
    React.SetStateAction<'home' | 'new' | 'rtg' | 'quick_match' | 'load' | 'editor'>
  >;
  startObserverCareer: (slotName?: string) => Promise<void>;
  saveSlots: SaveSlotMeta[];
}

interface ModeCard {
  icon: LucideIcon;
  title: string;
  hint: string;
  onClick: () => void;
  wide?: boolean;
}

/** Modalità di gioco. */
export const MenuModeCards: React.FC<MenuModeCardsProps> = ({
  setMode,
  startObserverCareer,
  saveSlots,
}) => {
  const cards: ModeCard[] = [
    {
      icon: PlusCircle,
      title: 'Nuova Carriera',
      hint: 'Scegli una panchina',
      onClick: () => setMode('new'),
    },
    {
      icon: Trophy,
      title: 'Crea Club',
      hint: 'Parti dalla Serie B2',
      onClick: () => setMode('rtg'),
    },
    {
      icon: Swords,
      title: 'Partita Rapida',
      hint: 'Una gara singola',
      onClick: () => setMode('quick_match'),
    },
    {
      icon: Eye,
      title: 'Simulazione',
      hint: 'Osserva i campionati',
      onClick: () => void startObserverCareer(),
    },
    {
      icon: FolderOpen,
      title: 'Carica Partita',
      hint:
        saveSlots.length === 0
          ? 'Importa un salvataggio'
          : saveSlots.length === 1
          ? '1 salvataggio'
          : `${saveSlots.length} salvataggi`,
      onClick: () => setMode('load'),
      wide: true,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {cards.map(({ icon: Icon, title, hint, onClick, wide }) => (
        <button
          key={title}
          onClick={onClick}
          className={`group text-left p-3.5 rounded-2xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/50 transition-colors cursor-pointer flex items-center gap-3 ${
            wide ? 'col-span-2' : ''
          }`}
        >
          <Icon className="w-5 h-5 text-slate-300 group-hover:text-orange-300 transition-colors shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white leading-tight">
              {title}
            </div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">{hint}</div>
          </div>
        </button>
      ))}
    </div>
  );
};
