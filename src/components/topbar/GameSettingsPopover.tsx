import { Settings } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  getMcpBridgeSnapshot,
  startMcpBridge,
  stopMcpBridge,
  subscribeMcpBridgeStatus,
} from '../../services/mcpBridgeClient';
import {
  getSoundSettings,
  subscribeSoundSettings,
  toggleSoundEnabled,
} from '../../services/soundEffectsService';

const MCP_STATUS_LABELS = {
  connected: 'Collegato',
  waiting: 'In attesa del server',
} as Record<string, string>;

const SettingRow: React.FC<{
  title: string;
  hint: string;
  enabled: boolean;
  onToggle: () => void;
}> = ({ title, hint, enabled, onToggle }) => (
  <div className="flex items-center justify-between gap-3">
    <div className="min-w-0">
      <div className="text-xs font-semibold text-[#eef0f5]">{title}</div>
      <div className="text-[11px] text-[#7a8296]">{hint}</div>
    </div>
    <button
      type="button"
      aria-pressed={enabled}
      aria-label={title}
      onClick={onToggle}
      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer shrink-0 ${
        enabled
          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
          : 'bg-slate-800 border-white/10 text-slate-400'
      }`}
    >
      {enabled ? 'ON' : 'OFF'}
    </button>
  </div>
);

/** Impostazioni raggiungibili durante la carriera; le altre sono nella schermata iniziale. */
export const GameSettingsPopover: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => getSoundSettings().enabled);
  const [mcp, setMcp] = useState(getMcpBridgeSnapshot);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => subscribeSoundSettings((snap) => setSoundOn(snap.enabled)), []);
  useEffect(() => subscribeMcpBridgeStatus(setMcp), []);
  useEffect(() => {
    const closeOutside = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Impostazioni"
        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/[0.06] text-[#a3a9b8] hover:text-[#eef0f5] transition-colors cursor-pointer"
      >
        <Settings strokeWidth={1.5} className="w-4 h-4" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-72 fm-modal rounded-2xl shadow-2xl z-40 p-4 space-y-3.5">
          <SettingRow
            title="Audio della partita"
            hint="Sirene e pubblico in diretta"
            enabled={soundOn}
            onToggle={() => toggleSoundEnabled()}
          />
          <SettingRow
            title="Collegamento AI (MCP)"
            hint={MCP_STATUS_LABELS[mcp.status] ?? 'Spento'}
            enabled={mcp.enabled}
            onToggle={() => (mcp.enabled ? stopMcpBridge() : startMcpBridge())}
          />
        </div>
      )}
    </div>
  );
};
