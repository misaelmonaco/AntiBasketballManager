import React from 'react';
import { DESC_SORT_KEYS, PlayerSortKey } from '../../engine/playerFilters';
import { SortDir } from '../SortableHeader';
import { FilterSelect } from './FilterFields';

const LABELS: Record<PlayerSortKey, string> = {
  overall: 'OVR',
  potential: 'Potenziale',
  points: 'Punti a partita',
  reboundsPerGame: 'Rimbalzi a partita',
  assists: 'Assist a partita',
  pir: 'Valutazione media',
  height: 'Altezza',
  age: 'Età',
  salary: 'Ingaggio',
  contract: 'Durata del contratto',
  threePoint: 'Tiro da 3',
  defense: 'Difesa',
  rebounding: 'Rimbalzi (abilità)',
  position: 'Ruolo',
  nationality: 'Nazionalità',
  name: 'Cognome',
  team: 'Club',
};

/** Ordinamento, anche per valori che non hanno una colonna in tabella. */
export const PlayerSortSelect: React.FC<{
  sortKey: PlayerSortKey;
  exclude?: readonly PlayerSortKey[];
  onChange: (key: PlayerSortKey, dir: SortDir) => void;
}> = ({ sortKey, exclude = [], onChange }) => (
  <FilterSelect
    label="Ordina per"
    value={sortKey}
    onChange={(key) => onChange(key, DESC_SORT_KEYS.includes(key) ? 'desc' : 'asc')}
    options={(Object.keys(LABELS) as PlayerSortKey[])
      .filter((key) => !exclude.includes(key))
      .map((key) => ({ value: key, label: `Ordina: ${LABELS[key]}` }))}
  />
);
