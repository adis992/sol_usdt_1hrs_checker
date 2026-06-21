import axios from 'axios';
import { CFG } from '../config.js';
import type { Candle } from '../types.js';

/** Calls Python ML svc. Returns probability of upward move in [0,1]. */
export async function aiProbabilityUp(candles: Candle[]): Promise<number | null> {
  try {
    const payload = {
      closes: candles.slice(-200).map((c) => c.close),
      highs: candles.slice(-200).map((c) => c.high),
      lows: candles.slice(-200).map((c) => c.low),
      volumes: candles.slice(-200).map((c) => c.volume),
    };
    const { data } = await axios.post(`${CFG.aiUrl}/predict`, payload, { timeout: 4_000 });
    return typeof data?.probability_up === 'number' ? data.probability_up : null;
  } catch {
    return null;
  }
}
