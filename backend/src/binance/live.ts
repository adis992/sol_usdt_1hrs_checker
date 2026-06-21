import WebSocket from 'ws';
import { CFG } from '../config.js';

export interface LiveTick {
  price: number;
  qty: number;
  ts: number;
  isBuyerMaker: boolean;
}

type Listener = (t: LiveTick) => void;

class BinanceLiveFeed {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private reconnectMs = 2_000;

  connect() {
    const stream = `${CFG.symbol.toLowerCase()}@aggTrade`;
    const url = `${CFG.binanceWs}/${stream}`;
    this.ws = new WebSocket(url);

    this.ws.on('open', () => console.log('[binance] live feed open'));
    this.ws.on('message', (raw) => {
      try {
        const d = JSON.parse(raw.toString());
        const tick: LiveTick = {
          price: +d.p,
          qty: +d.q,
          ts: d.T,
          isBuyerMaker: !!d.m,
        };
        this.listeners.forEach((l) => l(tick));
      } catch {
        /* ignore */
      }
    });
    this.ws.on('close', () => {
      console.warn('[binance] feed closed, reconnecting…');
      setTimeout(() => this.connect(), this.reconnectMs);
    });
    this.ws.on('error', (e) => console.error('[binance] feed error', (e as Error).message));
  }

  onTick(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

export const liveFeed = new BinanceLiveFeed();
