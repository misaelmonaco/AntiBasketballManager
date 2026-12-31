import React from 'react';

/** Nome del gioco: ogni schermata lo prende da qui. */
export const GAME_NAME = 'Anti Basketball Manager';

/** Simbolo del gioco: una palla da basket sbarrata. */
export const GameLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 32 32"
    className={`text-orange-500 shrink-0 ${className}`}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="16" cy="16" r="12" />
    <path d="M7.5 7.5c5 4 5 13 0 17" />
    <path d="M24.5 7.5c-5 4-5 13 0 17" />
    <path d="M4 16h24" />
    <path d="M5 27L27 5" strokeWidth="2.7" />
  </svg>
);
