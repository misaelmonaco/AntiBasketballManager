import { Sparkles } from 'lucide-react';
import React from 'react';

/** Titolo del gioco. */
export const MenuMasthead: React.FC = () => {
  return (
    <div className="text-right max-w-full">
      <div className="inline-block max-w-full text-right">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-extrabold uppercase tracking-[0.2em] text-orange-200 mb-1.5">
          <Sparkles className="w-3 h-3 text-orange-400" />
          Edizione Italiana
        </div>
        <h1 className="font-broadcast text-[1.85rem] sm:text-[2.1rem] lg:text-[2.55rem] font-black tracking-tight uppercase leading-[0.88] select-none">
          <span className="block whitespace-nowrap">
            <span className="text-orange-400">ANTI</span>
            <span className="text-white">
              BASKETBALL
            </span>
          </span>
          <span className="inline-flex items-center justify-end gap-2 mt-0.5 whitespace-nowrap">
            <span className="text-white">
              MANAGER
            </span>
            <svg
              viewBox="0 0 32 32"
              className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 text-orange-500 shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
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
          </span>
        </h1>
      </div>
    </div>
  );
};
