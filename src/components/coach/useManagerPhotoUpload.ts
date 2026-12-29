import React, { useRef } from 'react';
import { isTauriRuntime, pickManagerPhotoDialog } from '../../services/saveService';
import { ManagerAvatarConfig } from '../../types';

/** Caricamento della foto allenatore: finestra di sistema su desktop, selettore file nel browser. */
export function useManagerPhotoUpload(
  setAvatar: React.Dispatch<React.SetStateAction<ManagerAvatarConfig>>
) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const applyPhoto = (dataUrl: string) =>
    setAvatar((prev) => ({ ...prev, customPhotoDataUrl: dataUrl }));

  const handleUploadPhoto = async () => {
    if (!isTauriRuntime()) {
      fileInputRef.current?.click();
      return;
    }
    const dataUrl = await pickManagerPhotoDialog();
    if (dataUrl) applyPhoto(dataUrl);
  };

  const handleBrowserFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') applyPhoto(reader.result);
    };
    reader.readAsDataURL(file);
    // Permette di riscegliere subito lo stesso file
    e.target.value = '';
  };

  return { fileInputRef, handleUploadPhoto, handleBrowserFileChange };
}
