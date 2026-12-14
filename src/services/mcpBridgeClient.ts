import { executeMcpCommand } from './mcpCommandDispatcher';

export type McpBridgeStatus = 'off' | 'waiting' | 'connected';

export interface McpBridgeSnapshot {
  enabled: boolean;
  status: McpBridgeStatus;
  port: number;
  lastCommandLabel: string | null;
  lastCommandAt: string | null;
}

const STORAGE_KEY = 'bmi_mcp_live_enabled';
const DEFAULT_PORT = 47821;

let enabled = (() => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
})();

let status: McpBridgeStatus = enabled ? 'waiting' : 'off';
let lastCommandLabel: string | null = null;
let lastCommandAt: string | null = null;
let loopRunning = false;
let abortCtrl: AbortController | null = null;

const listeners = new Set<(snap: McpBridgeSnapshot) => void>();

export function getMcpBridgeSnapshot(): McpBridgeSnapshot {
  return {
    enabled,
    status,
    port: DEFAULT_PORT,
    lastCommandLabel,
    lastCommandAt,
  };
}

function notify() {
  const snap = getMcpBridgeSnapshot();
  for (const cb of listeners) {
    cb(snap);
  }
}

export function subscribeMcpBridgeStatus(
  cb: (snap: McpBridgeSnapshot) => void
): () => void {
  listeners.add(cb);
  cb(getMcpBridgeSnapshot());
  return () => {
    listeners.delete(cb);
  };
}

async function runBridgeLoop() {
  if (loopRunning) return;
  loopRunning = true;

  while (enabled) {
    abortCtrl = new AbortController();
    try {
      const resp = await fetch(`http://127.0.0.1:${DEFAULT_PORT}/bridge/poll`, {
        method: 'GET',
        signal: abortCtrl.signal,
        cache: 'no-store',
      });
      if (!enabled) break;
      if (!resp.ok) {
        status = 'waiting';
        notify();
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }

      if (status !== 'connected') {
        status = 'connected';
        notify();
      }

      const payload = (await resp.json()) as {
        idle?: boolean;
        commandId?: string;
        tool?: string;
        args?: Record<string, unknown>;
      };

      if (payload.commandId && payload.tool) {
        let res: { ok: boolean; data?: unknown; error?: string };
        try {
          res = await executeMcpCommand(payload.tool, payload.args ?? {});
        } catch (err) {
          res = {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          };
        }
        lastCommandLabel = payload.tool;
        lastCommandAt = new Date().toLocaleTimeString('it-IT', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        notify();

        await fetch(`http://127.0.0.1:${DEFAULT_PORT}/bridge/result`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            commandId: payload.commandId,
            ok: res.ok,
            data: res.data,
            error: res.error,
          }),
        });
      }
    } catch {
      if (!enabled) break;
      if (status !== 'waiting') {
        status = 'waiting';
        notify();
      }
      await new Promise((r) => setTimeout(r, 2500));
    }
  }

  loopRunning = false;
  if (!enabled) {
    status = 'off';
    notify();
  }
}

export function startMcpBridge(): void {
  enabled = true;
  try {
    localStorage.setItem(STORAGE_KEY, 'true');
  } catch {
    // ignore storage errors
  }
  if (status === 'off') {
    status = 'waiting';
    notify();
  }
  void runBridgeLoop();
}

export function stopMcpBridge(): void {
  enabled = false;
  status = 'off';
  try {
    localStorage.setItem(STORAGE_KEY, 'false');
  } catch {
    // ignore storage errors
  }
  if (abortCtrl) {
    abortCtrl.abort();
    abortCtrl = null;
  }
  notify();
}

export function initMcpBridgeIfEnabled(): void {
  if (enabled && !loopRunning) {
    void runBridgeLoop();
  }
}
