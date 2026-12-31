import React from 'react';
import { GAME_NAME, GameLogo } from '../GameLogo';

/** Titolo del gioco. */
export const MenuMasthead: React.FC = () => (
  <h1
    aria-label={GAME_NAME}
    className="font-broadcast text-right text-[2.1rem] lg:text-[2.75rem] font-black tracking-tight uppercase leading-[0.9] select-none whitespace-nowrap text-white"
  >
    <span className="flex items-center justify-end gap-2.5">
      <GameLogo className="w-8 h-8 lg:w-10 lg:h-10" />
      <span className="text-orange-400">Anti</span>
    </span>
    <span className="block">Basketball</span>
    <span className="block">Manager</span>
  </h1>
);
