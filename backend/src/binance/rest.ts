import axios from 'axios';
import { CFG } from '../config.js';
import type { Candle } from '../types.js';

const http = axios.create({ baseURL: CFG.binanceRest, timeout: 10_000 });

export async function fetchKlines(interval: string, limit = 500): Promise<Candle[]> {
  const { data } = await http.get('/api/v3/klines', {
    params: { symbol: CFG.symbol, interval, limit },
  });
  return (data as any[]).map(
    (k): Candle => ({
      openTime: k[0],
      open: +k[1],
      high: +k[2],
      low: +k[3],
      close: +k[4],
      volume: +k[5],
      closeTime: k[6],
      trades: k[8],
      takerBuyVolume: +k[9],
    })
  );
}

export async function fetchTicker(): Promise<{ price: number; change24h: number; volume24h: number }> {
  const { data } = await http.get('/api/v3/ticker/24hr', { params: { symbol: CFG.symbol } });
  return {
    price: +data.lastPrice,
    change24h: +data.priceChangePercent,
    volume24h: +data.volume,
  };
}

/** Funding rate & open interest (futures endpoint, public). */
export async function fetchFuturesContext(): Promise<{ fundingRate: number; openInterest: number } | null> {
  try {
    const [fr, oi] = await Promise.all([
      axios.get('https://fapi.binance.com/fapi/v1/premiumIndex', {
        params: { symbol: CFG.symbol },
        timeout: 5_000,
      }),
      axios.get('https://fapi.binance.com/fapi/v1/openInterest', {
        params: { symbol: CFG.symbol },
        timeout: 5_000,
      }),
    ]);
    return { fundingRate: +fr.data.lastFundingRate, openInterest: +oi.data.openInterest };
  } catch {
    return null;
  }
}
