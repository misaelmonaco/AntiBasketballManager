import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  ExternalLink,
  FileUp,
  FolderOpen,
  Info,
  Power,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getSoundSettings,
  playBuzzer,
  subscribeSoundSettings,
  toggleSoundEnabled,
} from '../../services/soundEffectsService';
import {
  McpBridgeSnapshot,
  startMcpBridge,
  stopMcpBridge,
} from '../../services/mcpBridgeClient';
import { isTauriRuntime } from '../../services/saveService';
import { useSaveStatus } from '../../store/saveStatus';

interface MainMenuSettingsModalProps {
  mcpSnap: McpBridgeSnapshot | null;
  saveSlotsCount: number;
  onClose: () => void;
  onOpenLoadArchive: () => void;
  onImportJson: () => void;
  onExitDesktop: () => void;
  onToast: (msg: string) => void;
}

export const MainMenuSettingsModal: React.FC<MainMenuSettingsModalProps> = ({
  mcpSnap,
  saveSlotsCount,
  onClose,
  onOpenLoadArchive,
  onImportJson,
  onExitDesktop,
  onToast,
}) => {
  const { autosave, setAutosave } = useSaveStatus();
  const [copiedMcpCfg, setCopiedMcpCfg] = useState(false);
  const [soundEnabled, setSoundEnabledState] = useState(
    () => getSoundSettings().enabled
  );

  useEffect(
    () => subscribeSoundSettings((snap) => setSoundEnabledState(snap.enabled)),
    []
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="fm-modal rounded-3xl max-w-lg w-full max-h-[88vh] overflow-y-auto p-5 border border-white/15 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sky-400">
                Preferenze &amp; Sistema
              </div>
              <h2 className="font-display text-base font-bold text-white leading-tight">
                Impostazioni &amp; Info Versione
              </h2>
            </div>
          </div>
          <button
            aria-label="Chiudi"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <Cpu className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">
                    MCP Live Bridge (AI)
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        mcpSnap?.status === 'connected'
                          ? 'bg-emerald-400'
                          : mcpSnap?.status === 'waiting'
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-slate-500'
                      }`}
                    />
                    <span>
                      {mcpSnap?.status === 'connected'
                        ? `Live (${mcpSnap.port})`
                        : mcpSnap?.status === 'waiting'
                        ? `In attesa server (${mcpSnap.port})`
                        : 'Spento'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() =>
                  mcpSnap?.enabled ? stopMcpBridge() : startMcpBridge()
                }
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 ${
                  mcpSnap?.enabled
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                    : 'bg-slate-800 text-slate-300 border border-white/10 hover:bg-slate-700'
                }`}
              >
                {mcpSnap?.enabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-[11px] text-slate-400">
              <span>30 tool esposti per Antigravity / Claude</span>
              <button
                onClick={() => {
                  const snippet = JSON.stringify(
                    {
                      mcpServers: {
                        'basket-manager-italia': {
                          command: 'node',
                          args: [
                            'C:\\Users\\PC\\Desktop\\ProveSpring\\AntiNewBasketballManager\\mcp-server\\index.mjs',
                          ],
                        },
                      },
                    },
                    null,
                    2
                  );
                  void navigator.clipboard?.writeText(snippet);
                  setCopiedMcpCfg(true);
                  onToast('Configurazione MCP copiata negli appunti.');
                  setTimeout(() => setCopiedMcpCfg(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] font-bold text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                {copiedMcpCfg ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>Copiata!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-sky-400" />
                    <span>Copia Config</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                  soundEnabled
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    : 'bg-slate-800 border-white/10 text-slate-400'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white">
                  Effetti Audio Partita
                </div>
                <div className="text-[11px] text-slate-400">
                  Sirene fine quarto, fischietto, retina e boato palazzetto
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {soundEnabled && (
                <button
                  type="button"
                  onClick={() => playBuzzer()}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-bold text-amber-300 cursor-pointer"
                >
                  Test Sirena
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleSoundEnabled()}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                    : 'bg-slate-800 text-slate-300 border border-white/10 hover:bg-slate-700'
                }`}
              >
                {soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white">Sistema &amp; Salvataggi</span>
              <span className="text-[11px] font-mono text-slate-400">
                {isTauriRuntime() ? 'App Desktop' : 'Browser Web'} •{' '}
                {saveSlotsCount} slot locali
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white">Salvataggio automatico</div>
                <div className="text-[11px] text-slate-400">
                  Dopo ogni partita, ogni settimana di gioco e quando esci
                </div>
              </div>
              <button
                type="button"
                aria-pressed={autosave}
                aria-label="Salvataggio automatico"
                onClick={() => setAutosave(!autosave)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 ${
                  autosave
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                    : 'bg-slate-800 text-slate-300 border border-white/10 hover:bg-slate-700'
                }`}
              >
                {autosave ? 'ON' : 'OFF'}
              </button>
            </div>

            <div
              className={`grid gap-2 ${
                isTauriRuntime() ? 'grid-cols-3' : 'grid-cols-1'
              }`}
            >
              <button
                onClick={() => {
                  onClose();
                  onOpenLoadArchive();
                }}
                className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white/[0.04] hover:bg-sky-500/15 border border-white/10 hover:border-sky-400/45 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Archivio Salvataggi</span>
              </button>

              {isTauriRuntime() && (
                <>
                  <button
                    onClick={() => {
                      onClose();
                      onImportJson();
                    }}
                    className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/10 hover:border-orange-400/45 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>Importa .json</span>
                  </button>
                  <button
                    onClick={onExitDesktop}
                    className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-white/[0.04] hover:bg-red-500/15 border border-white/10 hover:border-red-400/45 text-xs font-bold text-slate-300 hover:text-red-200 transition-colors cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <span>Chiudi Desktop</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500/10 via-slate-900/70 to-black/60 border border-orange-500/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-orange-400 shrink-0" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Anti Basketball Manager
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-orange-500/20 border border-orange-500/35 text-orange-300 font-mono font-extrabold text-[11px]">
                  v1.0.0
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-[11px]">
                  Release Ufficiale
                </span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400">
              Stagione 2026/27 • Novità della <strong className="text-slate-200">Versione 1.0</strong>:
            </div>

            <ul className="space-y-1.5 text-[11.5px] text-slate-300 leading-snug">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400 mt-1.5 shrink-0" />
                <span>
                  <strong className="text-white">Campionati &amp; Coppe Europee:</strong>{' '}
                  piramide italiana (LBA → Serie B2), leghe europee, EuroLega (20) ed EuroCup (32) con gare live.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                <span>
                  <strong className="text-white">Road to Glory &amp; Club:</strong>{' '}
                  crea la tua società da zero in Serie B2 e personalizza identità, colori e palazzetto.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-1.5 shrink-0" />
                <span>
                  <strong className="text-white">Finanze &amp; Mercato:</strong>{' '}
                  cassa e budget ingaggi separati, Free Agency estiva multi-giorno, sponsor locali e rinnovi di fine stagione.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                <span>
                  <strong className="text-white">MCP Live Bridge (30 tool):</strong>{' '}
                  controllo carriera in tempo reale con assistenti AI (Antigravity / Claude), coaching live e tabellini.
                </span>
              </li>
            </ul>

            <a
              href="https://github.com/misaelmonaco/AntiBasketballManager"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-orange-400/45 text-xs font-bold text-slate-200 hover:text-white transition-colors"
            >
              <span>GitHub • misaelmonaco/AntiBasketballManager</span>
              <ExternalLink className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            </a>
          </div>

          <div className="p-3 rounded-xl bg-black/35 border border-white/10 flex items-center justify-between text-[11px] text-slate-400">
            <span>Quote FIP: 6+6 / 5+5 LBA • 8+2 A2 • 9+1 Serie B</span>
            <span className="font-mono font-bold text-orange-300">v1.0.0</span>
          </div>
        </div>
      </div>
    </div>
  );
};
