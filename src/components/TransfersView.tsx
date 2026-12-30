import React from 'react';
import { useGameStore } from '../store/gameStore';
import { PageHeader } from './PageHeader';
import { TransferLogPanel } from './transfers/TransferLogPanel';

/** Movimenti di mercato in modalità simulazione, dove il Mercato di un club non esiste. */
export const TransfersView: React.FC = () => {
  const career = useGameStore((s) => s.career);
  if (!career) return null;
  return (
    <div className="p-6 space-y-5 overflow-y-auto h-full">
      <PageHeader
        eyebrow="Mercato"
        title="Movimenti di Mercato"
        subtitle="Acquisti, firme, prestiti, scambi e svincoli di tutti i club, dal più recente."
      />
      <TransferLogPanel career={career} />
    </div>
  );
};
