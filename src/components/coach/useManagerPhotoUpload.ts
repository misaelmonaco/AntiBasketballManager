import React, { useRef } from 'react';
import { isTauriRuntime, pickManagerPhotoDialog } from '../../services/saveService';
import { ManagerAvatarConfig } from '../../types';

const PHOTO_SIZE = 384;

/** Ritaglio quadrato (dall'alto) e ridotto, per non appesantire i salvataggi. */
async function shrinkPhoto(dataUrl: string): Promise<string | null> {
  const img = new Image();
  img.src = dataUrl;
  try {
    await img.decode();
  } catch {
    return null;
  }
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx || side === 0) return null;
  ctx.drawImage(img, (img.naturalWidth - side) / 2, 0, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  return canvas.toDataURL('image/webp', 0.88);
}

/** Caricamento della foto allenatore: finestra di sistema su desktop, selettore file nel browser. */
export function useManagerPhotoUpload(
  setAvatar: React.Dispatch<React.SetStateAction<ManagerAvatarConfig>>
) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const applyPhoto = async (dataUrl: string) => {
    const photo = await shrinkPhoto(dataUrl);
    // Un file illeggibile lascia il ritratto com'era
    if (photo) setAvatar((prev) => ({ ...prev, customPhotoDataUrl: photo }));
  };

  const handleUploadPhoto = async () => {
    if (!isTauriRuntime()) {
      fileInputRef.current?.click();
      return;
    }
    const dataUrl = await pickManagerPhotoDialog();
    if (dataUrl) await applyPhoto(dataUrl);
  };

  const handleBrowserFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') void applyPhoto(reader.result);
    };
    reader.readAsDataURL(file);
    // Permette di riscegliere subito lo stesso file
    e.target.value = '';
  };

  return { fileInputRef, handleUploadPhoto, handleBrowserFileChange };
}
