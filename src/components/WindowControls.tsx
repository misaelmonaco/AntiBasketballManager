import React from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Minus, Square, X } from 'lucide-react';
import { isTauriRuntime } from '../services/saveService';
import { leaveGame } from '../store/leaveGame';

const BUTTON =
  'w-8 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-white transition-colors';

/** Riduci, ingrandisci e chiudi: solo nell'app desktop, che non ha la barra di Windows. */
export const WindowControls: React.FC = () => {
  if (!isTauriRuntime()) return null;
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        onClick={() => void getCurrentWindow().minimize()}
        title="Riduci a icona"
        className={`${BUTTON} hover:bg-slate-800/80`}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button
        onClick={() => void getCurrentWindow().toggleMaximize()}
        title="Ingrandisci / Ripristina"
        className={`${BUTTON} hover:bg-slate-800/80`}
      >
        <Square className="w-3 h-3" />
      </button>
      <button
        onClick={() => void leaveGame('close')}
        title="Chiudi"
        className={`${BUTTON} hover:bg-red-600`}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
