import { useCallback, useEffect, useRef, useState } from 'react';
import { CustomPlay } from '../../types';

const MAX_HISTORY = 50;
const MERGE_WINDOW_MS = 900;

/**
 * Cronologia annulla/ripeti per l'editor schemi. Le modifiche consecutive con la stessa
 * `mergeKey` (es. digitazione del nome) diventano un solo passo.
 */
export function usePlayHistory(
  plays: CustomPlay[],
  onChange: (plays: CustomPlay[]) => void
): {
  commit: (next: CustomPlay[], mergeKey?: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
} {
  const past = useRef<CustomPlay[][]>([]);
  const future = useRef<CustomPlay[][]>([]);
  const lastEdit = useRef<{ key?: string; at: number }>({ at: 0 });
  const [, refresh] = useState(0);

  const commit = useCallback(
    (next: CustomPlay[], mergeKey?: string) => {
      const now = Date.now();
      const { key, at } = lastEdit.current;
      const merges = mergeKey !== undefined && mergeKey === key && now - at < MERGE_WINDOW_MS;
      if (!merges) past.current = [...past.current, plays].slice(-MAX_HISTORY);
      future.current = [];
      lastEdit.current = { key: mergeKey, at: now };
      onChange(next);
    },
    [plays, onChange]
  );

  const travel = useCallback(
    (from: typeof past, to: typeof past) => {
      const target = from.current[from.current.length - 1];
      if (!target) return;
      from.current = from.current.slice(0, -1);
      to.current = [...to.current, plays];
      lastEdit.current = { at: 0 };
      onChange(target);
      refresh((n) => n + 1);
    },
    [plays, onChange]
  );
  const undo = useCallback(() => travel(past, future), [travel]);
  const redo = useCallback(() => travel(future, past), [travel]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return {
    commit,
    undo,
    redo,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}
