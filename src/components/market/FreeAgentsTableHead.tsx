import React from 'react';
import { SortableTh, SortDir } from '../SortableHeader';

export type FASortKey =
  | 'name'
  | 'nationality'
  | 'position'
  | 'age'
  | 'overall'
  | 'threePoint'
  | 'defense'
  | 'salary';

interface FreeAgentsTableHeadProps {
  sortKey: FASortKey;
  sortDir: SortDir;
  handleSort: (clicked: FASortKey) => void;
}

/** Intestazioni ordinabili degli svincolati. */
export const FreeAgentsTableHead: React.FC<FreeAgentsTableHeadProps> = ({ sortKey, sortDir, handleSort }) => {
  return (
    <thead className="fm-table-head">
      <tr>
        <SortableTh
          label="Giocatore"
          sortKey="name"
          activeKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          className="py-3 px-4"
        />
        <SortableTh
          label="Naz"
          sortKey="nationality"
          activeKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          className="py-3 px-2"
        />
        <SortableTh
          label="Ruolo"
          sortKey="position"
          activeKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          className="py-3 px-2"
        />
        <SortableTh
          label="Età"
          sortKey="age"
          activeKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          align="center"
          className="py-3 px-2"
        />
        <SortableTh
          label="OVR"
          sortKey="overall"
          activeKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          align="center"
          className="py-3 px-2"
        />
        <th className="py-3 px-2 text-center">Val. Scout</th>
        <SortableTh
          label="3PT"
          sortKey="threePoint"
          activeKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          align="center"
          className="py-3 px-2"
        />
        <SortableTh
          label="DIF"
          sortKey="defense"
          activeKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          align="center"
          className="py-3 px-2"
        />
        <SortableTh
          label="Richiesta (Stima)"
          sortKey="salary"
          activeKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          className="py-3 px-3"
        />
        <th className="py-3 px-4 text-right">Azioni</th>
      </tr>
    </thead>
  );
};
