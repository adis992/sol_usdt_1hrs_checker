/**
 * Core numerical primitives used by every indicator.
 * All functions are pure & deterministic.
 */

export const last = <T,>(a: T[]): T => a[a.length - 1];

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;

export function stdev(a: number[]): number {
  const m = mean(a);
  const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length;
  return Math.sqrt(v);
}

/** Simple Moving Average — returns an array aligned with input (leading NaNs as undefined). */
export function sma(values: number[], period: number): number[] {
  const out: number[] = new Array(values.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/** Exponential Moving Average. */
export function ema(values: number[], period: number): number[] {
  const out: number[] = new Array(values.length).fill(NaN);
  const k = 2 / (period + 1);
  let prev = values[0];
  out[0] = prev;
  for (let i = 1; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** Wilder's smoothing (used by RSI, ATR). */
export function rma(values: number[], period: number): number[] {
  const out: number[] = new Array(values.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  out[period - 1] = sum / period;
  for (let i = period; i < values.length; i++) {
    out[i] = (out[i - 1] * (period - 1) + values[i]) / period;
  }
  return out;
}

export function highest(a: number[], period: number, end: number): number {
  let h = -Infinity;
  for (let i = Math.max(0, end - period + 1); i <= end; i++) if (a[i] > h) h = a[i];
  return h;
}
export function lowest(a: number[], period: number, end: number): number {
  let l = Infinity;
  for (let i = Math.max(0, end - period + 1); i <= end; i++) if (a[i] < l) l = a[i];
  return l;
}

/** Linear regression slope of last n samples (used for trend strength). */
export function slope(a: number[], n: number): number {
  const s = a.slice(-n);
  const N = s.length;
  if (N < 2) return 0;
  const xMean = (N - 1) / 2;
  const yMean = mean(s);
  let num = 0,
    den = 0;
  for (let i = 0; i < N; i++) {
    num += (i - xMean) * (s[i] - yMean);
    den += (i - xMean) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

/** Normalize x using tanh into [-1,1]. */
export const norm = (x: number, scale = 1) => Math.tanh(x / scale);
