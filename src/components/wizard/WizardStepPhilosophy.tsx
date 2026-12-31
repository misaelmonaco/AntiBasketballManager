import React from 'react';
import { Check } from 'lucide-react';
import {
  BASE_ATTRIBUTE_POINTS,
  getTotalAttributePool,
  MANAGER_BACKGROUNDS,
} from '../../engine/managerEngine';
import { ManagerAttributes, ManagerBackground, ManagerPhilosophy } from '../../types';
import { CoachAttributesEditor } from '../coach/CoachAttributesEditor';
import { PhilosophyPicker } from '../coach/PhilosophyPicker';

interface WizardStepPhilosophyProps {
  background: ManagerBackground;
  philosophy: ManagerPhilosophy;
  attributes: ManagerAttributes;
  totalPool: number;
  remainingPoints: number;
  onSelectBackground: (bg: ManagerBackground) => void;
  onSelectPhilosophy: (phil: ManagerPhilosophy) => void;
  onAutoAllocate: () => void;
  onAdjustAttr: (key: keyof ManagerAttributes, delta: number) => void;
}

export const WizardStepPhilosophy: React.FC<WizardStepPhilosophyProps> = ({
  background,
  philosophy,
  attributes,
  totalPool,
  remainingPoints,
  onSelectBackground,
  onSelectPhilosophy,
  onAutoAllocate,
  onAdjustAttr,
}) => (
  <>
    <section className="space-y-2.5">
      <div>
        <h3 className="text-sm font-extrabold text-white">Il tuo passato</h3>
        <p className="text-[11px] text-slate-400">
          Più nome hai, meno punti ricevi per gli attributi.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {MANAGER_BACKGROUNDS.map((bg) => {
          const selected = background === bg.id;
          return (
            <button
              key={bg.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelectBackground(bg.id)}
              className={`relative p-3.5 rounded-xl border text-left flex flex-col transition-colors cursor-pointer ${
                selected
                  ? 'bg-orange-500/15 border-orange-500'
                  : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
              }`}
            >
              {selected && <Check className="absolute top-3 right-3 w-4 h-4 text-orange-400" />}
              <div className="pr-6 text-sm font-bold text-white">{bg.title}</div>
              <p className="text-[11px] text-slate-400 mt-1 mb-3 leading-relaxed">
                {bg.description}
              </p>
              <div className="mt-auto grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                <div>
                  Reputazione
                  <div className="text-base font-black text-white tabular-nums">
                    {bg.reputation}
                  </div>
                </div>
                <div>
                  Punti attributi
                  <div className="text-base font-black text-white tabular-nums">
                    {getTotalAttributePool(bg.id)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>

    <section className="space-y-2.5">
      <div>
        <h3 className="text-sm font-extrabold text-white">Filosofia di gioco</h3>
        <p className="text-[11px] text-slate-400">
          Decide la tattica con cui parte la squadra (potrai cambiarla) e propone gli attributi.
        </p>
      </div>
      <PhilosophyPicker value={philosophy} onChange={onSelectPhilosophy} />
    </section>

    <CoachAttributesEditor
      attributes={attributes}
      totalPool={totalPool}
      remainingPoints={remainingPoints}
      poolNote={
        totalPool > BASE_ATTRIBUTE_POINTS
          ? `${BASE_ATTRIBUTE_POINTS} di base + ${totalPool - BASE_ATTRIBUTE_POINTS} dal tuo passato`
          : `${BASE_ATTRIBUTE_POINTS} di base`
      }
      onAdjustAttr={onAdjustAttr}
      onAutoAllocate={onAutoAllocate}
    />
  </>
);
