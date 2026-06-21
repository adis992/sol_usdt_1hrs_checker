import type { Candle, MasterAnalysis, ReversalAlert } from './types';

/**
 * Resolve API base URL at runtime.
 *  - If NEXT_PUBLIC_API_URL is set at build time, use it.
 *  - Otherwise use the host the browser is visiting (LAN/remote friendly),
 *    swapping to port 4000 (the backend port).
 *  - Falls back to localhost for SSR / build time.
 */
function resolveApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== 'undefined') {
    // On a static host (npr. GitHub Pages) there is no backend on the same
    // origin, so localhost:4000 won't exist. We still default to it for local
    // dev; the UI handles the "backend nedostupan" case gracefully.
    return `${window.location.protocol}//${window.location.hostname}:4000`;
  }
  return 'http://localhost:4000';
}

function resolveWsUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.hostname}:4000/ws`;
  }
  return 'ws://localhost:4000/ws';
}

export async function getAnalysis(): Promise<MasterAnalysis> {
  const r = await fetch(`${resolveApiBase()}/api/analysis`, { cache: 'no-store' });
  if (!r.ok) throw new Error('failed analysis');
  return r.json();
}

export async function getCandles(tf: string, limit = 300): Promise<Candle[]> {
  const r = await fetch(`${resolveApiBase()}/api/candles?tf=${tf}&limit=${limit}`, { cache: 'no-store' });
  if (!r.ok) throw new Error('failed candles');
  return r.json();
}

/** Lazy getter for WebSocket URL — call from inside a useEffect (client side). */
export function getWsUrl(): string {
  return resolveWsUrl();
}

/** Back-compat const (evaluated on the client when this module first loads). */
export const WS_URL = resolveWsUrl();

export async function getAlerts(limit = 5): Promise<{ items: ReversalAlert[]; count: number; logFile: string }> {
  const r = await fetch(`${resolveApiBase()}/api/alerts?limit=${limit}`, { cache: 'no-store' });
  if (!r.ok) throw new Error('failed alerts');
  return r.json();
}
