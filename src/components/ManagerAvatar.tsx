import React from 'react';
import { ManagerAvatarConfig } from '../types';
import { COACH_FACE_PRESETS } from '../engine/managerEngine';
import { CoachPortraitSvg } from './avatar/CoachPortraitSvg';

interface ManagerAvatarProps {
  avatar: ManagerAvatarConfig;
  clubColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

export const ManagerAvatar: React.FC<ManagerAvatarProps> = ({
  avatar,
  clubColor = '#f97316',
  size = 'md',
  className = '',
}) => {
  const px = size === '2xl' ? 160 : size === 'xl' ? 112 : size === 'lg' ? 84 : size === 'md' ? 56 : 38;

  const presetThumb = avatar.coachPresetId
    ? COACH_FACE_PRESETS.find((p) => p.id === avatar.coachPresetId)?.thumbPath
    : undefined;

  const photoSrc = avatar.customPhotoDataUrl || presetThumb;

  if (photoSrc) {
    return (
      <div
        className={`rounded-2xl overflow-hidden border-2 border-slate-700 bg-slate-800 shrink-0 shadow-lg ${className}`}
        style={{ width: px, height: px }}
      >
        <img
          src={photoSrc}
          alt="Avatar Manager"
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl overflow-hidden border-2 border-slate-700 bg-gradient-to-b from-slate-800 to-slate-900 shrink-0 shadow-lg ${className}`}
      style={{ width: px, height: px }}
    >
      <CoachPortraitSvg avatar={avatar} clubColor={clubColor} size={px} />
    </div>
  );
};
