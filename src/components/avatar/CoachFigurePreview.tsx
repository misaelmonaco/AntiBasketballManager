import React from 'react';
import { getCoachFigure } from '../../engine/coachAppearance';
import { ManagerAvatarConfig } from '../../types';

/** L'allenatore a figura intera nello spogliatoio, come nella schermata iniziale. */
export const CoachFigurePreview: React.FC<{ avatar: ManagerAvatarConfig }> = ({ avatar }) => (
  <div>
    <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-white/15 shadow-xl bg-slate-900">
      <img
        src="/images/main-menu-bg.jpg"
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-left"
      />
      <img
        src={getCoachFigure(avatar).imagePath}
        alt="Allenatore nello spogliatoio"
        className="absolute inset-0 w-full h-full object-cover object-left drop-shadow-[0_12px_18px_rgba(0,0,0,0.7)]"
      />
    </div>
    {(!avatar.coachPresetId || avatar.customPhotoDataUrl) && (
      <p className="mt-1.5 text-[11px] text-slate-400">
        Nello spogliatoio compare il modello più simile.
      </p>
    )}
  </div>
);
