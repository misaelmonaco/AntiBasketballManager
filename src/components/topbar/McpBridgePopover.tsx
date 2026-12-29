import { Check, Copy, Cpu } from 'lucide-react';
import React from 'react';
import { McpBridgeSnapshot, startMcpBridge, stopMcpBridge } from '../../services/mcpBridgeClient';

interface McpBridgePopoverProps {
  mcpRef: React.RefObject<HTMLDivElement>;
  setMcpOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mcpSnap: McpBridgeSnapshot;
  mcpOpen: boolean;
  setMcpCopied: React.Dispatch<React.SetStateAction<boolean>>;
  setToast: (msg: string) => void;
  mcpCopied: boolean;
}

/** Stato del ponte MCP e istruzioni di collegamento. */
export const McpBridgePopover: React.FC<McpBridgePopoverProps> = ({
  mcpRef,
  setMcpOpen,
  mcpSnap,
  mcpOpen,
  setMcpCopied,
  setToast,
  mcpCopied,
}) => {
  return (
    <div className="relative" ref={mcpRef}>
      <button
        type="button"
        onClick={() => setMcpOpen((v) => !v)}
        title="Controllo Live via MCP Server (Antigravity / Claude)"
        className={`flex items-center gap-1.5 px-2.5 h-8 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
          mcpSnap.status === 'connected'
            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
            : mcpSnap.status === 'waiting'
            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            : 'bg-[#151922] hover:bg-[#1d222e] border-[rgba(238,240,245,0.08)] text-[#a3a9b8] hover:text-[#eef0f5]'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${
            mcpSnap.status === 'connected'
              ? 'bg-emerald-400'
              : mcpSnap.status === 'waiting'
              ? 'bg-amber-400'
              : 'bg-slate-500'
          }`}
        />
        <Cpu strokeWidth={1.5} className="w-3.5 h-3.5" />
        <span className="hidden md:inline font-mono text-[11px] font-bold">MCP</span>
      </button>

      {mcpOpen && (
        <div className="absolute right-0 mt-2 w-80 fm-modal rounded-2xl shadow-2xl z-40 p-4 space-y-3 border border-white/15">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-orange-400" />
              MCP Live Bridge
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                mcpSnap.status === 'connected'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : mcpSnap.status === 'waiting'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {mcpSnap.status === 'connected'
                ? 'Connesso Live'
                : mcpSnap.status === 'waiting'
                ? 'In attesa server'
                : 'Disattivato'}
            </span>
          </div>

          <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 cursor-pointer">
            <span className="text-xs text-slate-200 font-semibold">
              Abilita Live Bridge (<code className="text-orange-300">127.0.0.1:{mcpSnap.port}</code>)
            </span>
            <input
              type="checkbox"
              checked={mcpSnap.enabled}
              onChange={(e) => {
                if (e.target.checked) startMcpBridge();
                else stopMcpBridge();
              }}
              className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
            />
          </label>

          {mcpSnap.lastCommandLabel && (
            <div className="text-[11px] text-slate-400 bg-slate-950/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
              <span>Ultimo comando:</span>
              <span className="font-mono text-emerald-300 font-bold">
                {mcpSnap.lastCommandLabel} ({mcpSnap.lastCommandAt})
              </span>
            </div>
          )}

          <div className="space-y-1.5 pt-1 border-t border-white/10">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-400">
              <span>Config Antigravity / Claude Desktop</span>
              <button
                type="button"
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
                  setMcpCopied(true);
                  setToast('Configurazione MCP copiata negli appunti!');
                  setTimeout(() => setMcpCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-orange-300 text-[10px] font-bold cursor-pointer"
              >
                {mcpCopied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    Copiato
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copia Config MCP
                  </>
                )}
              </button>
            </div>
            <pre className="text-[10px] leading-snug font-mono text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-2 overflow-x-auto">
    {`{
    "mcpServers": {
    "basket-manager-italia": {
    "command": "node",
    "args": ["...\\\\mcp-server\\\\index.mjs"]
    }
    }
    }`}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
