import { Database, Settings, UserCog } from 'lucide-react';
import React from 'react';
import { CareerSave } from '../../types';

interface MenuToolsProps {
  setMode: React.Dispatch<React.SetStateAction<"home" | "new" | "rtg" | "quick_match" | "load" | "editor">>;
  latestCareer: CareerSave | null;
  setAppearanceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSettingsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

/** Strumenti: editor, tesserino e impostazioni. */
export const MenuTools: React.FC<MenuToolsProps> = ({
  setMode,
  latestCareer,
  setAppearanceModalOpen,
  setSettingsModalOpen,
}) => {
  const tools = [
    { icon: Database, label: 'Editor Database', onClick: () => setMode('editor') },
    {
      icon: UserCog,
      label: 'Tesserino Coach',
      onClick: () => (latestCareer ? setAppearanceModalOpen(true) : setMode('new')),
    },
    { icon: Settings, label: 'Impostazioni', onClick: () => setSettingsModalOpen(true) },
  ];

  return (
    <div className="flex items-center justify-between gap-1 border-t border-white/10 pt-3">
      {tools.map(({ icon: Icon, label, onClick }) => (
        <button
          key={label}
          onClick={onClick}
          className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Icon className="w-3.5 h-3.5 text-slate-400" />
          {label}
        </button>
      ))}
    </div>
  );
};
