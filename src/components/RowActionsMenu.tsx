import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

export interface RowAction {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  /** Spiega perché l'azione non è disponibile */
  hint?: string;
  /** Azione irreversibile: staccata dalle altre e in rosso */
  danger?: boolean;
}

interface RowActionsMenuProps {
  label: string;
  actions: RowAction[];
}

const MENU_WIDTH = 216;
const ROW_HEIGHT = 48;

/** Menu "⋯" per le azioni secondarie di una riga, disegnato in un portal per non essere tagliato dalla tabella. */
export const RowActionsMenu: React.FC<RowActionsMenuProps> = ({ label, actions }) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const open = coords !== null;

  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const height = actions.length * ROW_HEIGHT + 12;
    const fitsBelow = rect.bottom + 6 + height <= window.innerHeight;
    setCoords({
      top: fitsBelow ? rect.bottom + 6 : Math.max(8, rect.top - 6 - height),
      left: Math.max(8, rect.right - MENU_WIDTH),
    });
  };

  useEffect(() => {
    if (!open) return;
    const items = () =>
      Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:enabled') ?? []);
    items()[0]?.focus();

    const close = () => setCoords(null);
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') close();
      if (e.key === 'Escape') {
        close();
        triggerRef.current?.focus();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const list = items();
        const current = list.indexOf(document.activeElement as HTMLButtonElement);
        const step = e.key === 'ArrowDown' ? 1 : -1;
        list[(current + step + list.length) % list.length]?.focus();
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? setCoords(null) : openMenu())}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Altre azioni"
        className={`p-2 rounded-lg border cursor-pointer transition-colors ${
          open
            ? 'bg-slate-700 border-slate-600 text-white'
            : 'bg-slate-800 border-transparent hover:bg-slate-700 text-slate-300'
        }`}
      >
        <MoreHorizontal className="w-3.5 h-3.5" />
      </button>
      {coords &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            style={{ position: 'fixed', ...coords, width: MENU_WIDTH, zIndex: 9999 }}
            className="p-1.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl shadow-black/70"
          >
            {actions.map((action) => (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                disabled={action.disabled}
                onClick={() => {
                  setCoords(null);
                  action.onSelect();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold text-left disabled:text-slate-500 disabled:hover:bg-transparent disabled:cursor-default cursor-pointer ${
                  action.danger
                    ? 'mt-1.5 border-t border-slate-700 rounded-b-lg text-red-300 hover:bg-red-950/60 focus:bg-red-950/60'
                    : 'rounded-lg text-slate-200 hover:bg-slate-800 focus:bg-slate-800'
                }`}
              >
                <span className="shrink-0">{action.icon}</span>
                <span className="min-w-0">
                  <span className="block">{action.label}</span>
                  {action.disabled && action.hint && (
                    <span className="block text-[11px] font-normal text-slate-500">
                      {action.hint}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
};
