import { Position } from '../types';

/** Legge un ruolo dei CSV dei roster reali, per esempio "PG/SG". */
export function parseRosterPosition(rawPos: string): {
  primaryPosition: Position;
  secondaryPosition?: Position;
} {
  const parts = rawPos
    .trim()
    .toUpperCase()
    .split('/')
    .map((p) => p.trim() as Position);
  const primaryPosition = parts[0] || 'SF';
  const secondaryPosition = parts[1] && parts[1] !== primaryPosition ? parts[1] : undefined;
  return { primaryPosition, secondaryPosition };
}
