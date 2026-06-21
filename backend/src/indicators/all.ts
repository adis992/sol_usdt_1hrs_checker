/**
 * Classical technical indicators producing both raw values and a normalized
 * directional vote in [-1, +1] used by the Signal Confidence Engine.
 */
import type { Candle, IndicatorVote } from '../types.js';
import {
  ema, sma, rma, last, mean, stdev, highest, lowest, slope, clamp, norm,
} from './math.js';

const closes = (c: Candle[]) => c.map((x) => x.close);
const highs = (c: Candle[]) => c.map((x) => x.high);
const lows = (c: Candle[]) => c.map((x) => x.low);
const vols = (c: Candle[]) => c.map((x) => x.volume);

/* ---------------- RSI ---------------- */
export function rsi(c: Candle[], period = 14): { value: number; vote: IndicatorVote } {
  const cl = closes(c);
  const gains: number[] = [0], losses: number[] = [0];
  for (let i = 1; i < cl.length; i++) {
    const d = cl[i] - cl[i - 1];
    gains.push(Math.max(d, 0));
    losses.push(Math.max(-d, 0));
  }
  const ag = rma(gains, period);
  const al = rma(losses, period);
  const rs = (last(ag) || 0) / ((last(al) || 1e-9));
  const value = 100 - 100 / (1 + rs);
  // vote: <30 bullish, >70 bearish, gradient between
  const v = clamp((50 - value) / 30, -1, 1);
  return {
    value,
    vote: {
      name: 'RSI(14)',
      category: 'momentum',
      vote: v,
      value: +value.toFixed(2),
      reason:
        value < 30
          ? 'RSI u preprodanoj zoni → pritisak za rast'
          : value > 70
          ? 'RSI u prekupljenoj zoni → pritisak za pad'
          : `RSI ${value.toFixed(1)} – neutralan momentum`,
      weight: 1.0,
    },
  };
}

/* ---------------- MACD ---------------- */
export function macd(c: Candle[]): IndicatorVote {
  const cl = closes(c);
  const e12 = ema(cl, 12);
  const e26 = ema(cl, 26);
  const macdLine = e12.map((v, i) => v - e26[i]);
  const signal = ema(macdLine.slice(25), 9);
  const m = last(macdLine);
  const s = last(signal);
  const hist = m - s;
  const v = clamp(hist / (Math.abs(s) || 1), -1, 1);
  return {
    name: 'MACD(12,26,9)',
    category: 'momentum',
    vote: v,
    value: +hist.toFixed(4),
    reason:
      hist > 0
        ? 'MACD histogram pozitivan – gradi se momentum za rast'
        : 'MACD histogram negativan – gradi se momentum za pad',
    weight: 1.1,
  };
}

/* ---------------- EMA CROSS ---------------- */
export function emaCross(c: Candle[]): IndicatorVote {
  const cl = closes(c);
  const e50 = last(ema(cl, 50));
  const e200 = last(ema(cl, 200));
  const diff = (e50 - e200) / e200;
  return {
    name: 'EMA 50/200',
    category: 'trend',
    vote: clamp(diff * 50, -1, 1),
    value: +diff.toFixed(4),
    reason:
      e50 > e200
        ? 'EMA50 iznad EMA200 – makro trend rastući (golden cross)'
        : 'EMA50 ispod EMA200 – makro trend padajući (death cross)',
    weight: 1.4,
  };
}

/* ---------------- SMA stack ---------------- */
export function smaStack(c: Candle[]): IndicatorVote {
  const cl = closes(c);
  const s20 = last(sma(cl, 20));
  const s50 = last(sma(cl, 50));
  const s200 = last(sma(cl, 200));
  const price = last(cl);
  const bull = price > s20 && s20 > s50 && s50 > s200;
  const bear = price < s20 && s20 < s50 && s50 < s200;
  return {
    name: 'SMA stack',
    category: 'trend',
    vote: bull ? 0.9 : bear ? -0.9 : 0,
    reason: bull ? 'Cijena > SMA20 > SMA50 > SMA200 (savršen rastući poredak)' :
            bear ? 'Cijena < SMA20 < SMA50 < SMA200 (savršen padajući poredak)' :
                   'SMA poredak miješan – nema jasnog poretka',
    weight: 1.2,
  };
}

/* ---------------- VWAP (session approx using rolling 96 = ~24h on 15m, here last N candles) ---------------- */
export function vwap(c: Candle[], n = 50): IndicatorVote {
  const slice = c.slice(-n);
  let pv = 0, vv = 0;
  for (const k of slice) {
    const tp = (k.high + k.low + k.close) / 3;
    pv += tp * k.volume;
    vv += k.volume;
  }
  const v = vv ? pv / vv : last(closes(c));
  const price = last(closes(c));
  const diff = (price - v) / v;
  return {
    name: 'VWAP',
    category: 'volume',
    vote: clamp(diff * 60, -1, 1),
    value: +v.toFixed(3),
    reason: price > v ? 'Cijena iznad VWAP-a – kupci u kontroli' : 'Cijena ispod VWAP-a – prodavači u kontroli',
    weight: 1.0,
  };
}

/* ---------------- Bollinger Bands ---------------- */
export function bollinger(c: Candle[], period = 20, k = 2): IndicatorVote {
  const cl = closes(c).slice(-period);
  const m = mean(cl);
  const sd = stdev(cl);
  const upper = m + k * sd;
  const lower = m - k * sd;
  const price = last(closes(c));
  const pos = (price - lower) / (upper - lower); // 0..1
  const vote = clamp((0.5 - pos) * 2, -1, 1);
  return {
    name: 'Bollinger(20,2)',
    category: 'volatility',
    vote,
    value: +pos.toFixed(2),
    reason:
      pos > 0.95
        ? 'Cijena uz gornju traku – prerastegnuta, rizik povratka na sredinu'
        : pos < 0.05
        ? 'Cijena dodiruje donju traku – moguć odskok (preprodano)'
        : 'Cijena unutar Bollinger raspona',
    weight: 0.8,
  };
}

/* ---------------- ATR ---------------- */
export function atr(c: Candle[], period = 14): number {
  const tr: number[] = [];
  for (let i = 1; i < c.length; i++) {
    const h = c[i].high, l = c[i].low, pc = c[i - 1].close;
    tr.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  return last(rma(tr, period));
}
export function atrVote(c: Candle[]): IndicatorVote {
  const a = atr(c);
  const price = last(closes(c));
  const pct = (a / price) * 100;
  return {
    name: 'ATR(14)',
    category: 'volatility',
    vote: 0,
    value: +pct.toFixed(2),
    reason: `Volatilnost ${pct.toFixed(2)}% cijene`,
    weight: 0.4,
  };
}

/* ---------------- Stochastic RSI ---------------- */
export function stochRsi(c: Candle[], period = 14): IndicatorVote {
  const cl = closes(c);
  const r: number[] = [];
  for (let i = period; i < cl.length; i++) {
    const slice = cl.slice(i - period, i + 1);
    // shortcut RSI per window
    let g = 0, l = 0;
    for (let j = 1; j < slice.length; j++) {
      const d = slice[j] - slice[j - 1];
      if (d > 0) g += d; else l -= d;
    }
    const rs = g / (l || 1e-9);
    r.push(100 - 100 / (1 + rs));
  }
  const recent = r.slice(-period);
  const hi = Math.max(...recent), lo = Math.min(...recent);
  const stoch = ((last(recent) - lo) / ((hi - lo) || 1)) * 100;
  const v = clamp((50 - stoch) / 40, -1, 1);
  return {
    name: 'StochRSI',
    category: 'momentum',
    vote: v,
    value: +stoch.toFixed(1),
    reason: stoch < 20 ? 'StochRSI preprodan' : stoch > 80 ? 'StochRSI prekupljen' : 'StochRSI u sredini raspona',
    weight: 0.7,
  };
}

/* ---------------- Ichimoku ---------------- */
export function ichimoku(c: Candle[]): IndicatorVote {
  const hi = highs(c), lo = lows(c);
  const i = c.length - 1;
  const tenkan = (highest(hi, 9, i) + lowest(lo, 9, i)) / 2;
  const kijun = (highest(hi, 26, i) + lowest(lo, 26, i)) / 2;
  const spanA = (tenkan + kijun) / 2;
  const spanB = (highest(hi, 52, i) + lowest(lo, 52, i)) / 2;
  const price = last(closes(c));
  const cloudTop = Math.max(spanA, spanB);
  const cloudBot = Math.min(spanA, spanB);
  let vote = 0, reason = 'Cijena unutar Kumo oblaka – konsolidacija';
  if (price > cloudTop && tenkan > kijun) { vote = 0.9; reason = 'Cijena iznad rastućeg Kumo oblaka, Tenkan>Kijun'; }
  else if (price < cloudBot && tenkan < kijun) { vote = -0.9; reason = 'Cijena ispod padajućeg Kumo oblaka, Tenkan<Kijun'; }
  return { name: 'Ichimoku', category: 'trend', vote, reason, weight: 1.2 };
}

/* ---------------- OBV ---------------- */
export function obv(c: Candle[]): IndicatorVote {
  let v = 0;
  const series: number[] = [0];
  for (let i = 1; i < c.length; i++) {
    if (c[i].close > c[i - 1].close) v += c[i].volume;
    else if (c[i].close < c[i - 1].close) v -= c[i].volume;
    series.push(v);
  }
  const sl = slope(series, 30);
  return {
    name: 'OBV',
    category: 'volume',
    vote: clamp(norm(sl, Math.max(1, Math.abs(mean(series)) / 50)), -1, 1),
    reason: sl > 0 ? 'OBV raste – akumulacija (kupovina)' : sl < 0 ? 'OBV pada – distribucija (prodaja)' : 'OBV ravan',
    weight: 0.9,
  };
}

/* ---------------- Volume Profile (POC) ---------------- */
export function volumeProfile(c: Candle[], bins = 24): { poc: number; vah: number; val: number; vote: IndicatorVote } {
  const hi = Math.max(...highs(c)), lo = Math.min(...lows(c));
  const step = (hi - lo) / bins;
  const buckets = new Array(bins).fill(0);
  for (const k of c) {
    const idx = clamp(Math.floor(((k.high + k.low + k.close) / 3 - lo) / step), 0, bins - 1);
    buckets[idx] += k.volume;
  }
  let pocIdx = 0;
  for (let i = 1; i < bins; i++) if (buckets[i] > buckets[pocIdx]) pocIdx = i;
  const poc = lo + (pocIdx + 0.5) * step;
  // value area = 70% volume
  const total = buckets.reduce((s, x) => s + x, 0) * 0.7;
  let acc = buckets[pocIdx], up = pocIdx, dn = pocIdx;
  while (acc < total && (up < bins - 1 || dn > 0)) {
    const u = up < bins - 1 ? buckets[up + 1] : -1;
    const d = dn > 0 ? buckets[dn - 1] : -1;
    if (u >= d) { up++; acc += u; } else { dn--; acc += d; }
  }
  const vah = lo + (up + 1) * step;
  const val = lo + dn * step;
  const price = last(closes(c));
  const vote = clamp((price - poc) / poc * 30, -1, 1);
  return {
    poc, vah, val,
    vote: {
      name: 'Volume Profile',
      category: 'volume',
      vote,
      value: +poc.toFixed(3),
      reason: price > vah ? 'Cijena iznad zone vrijednosti – proboj naviše' :
              price < val ? 'Cijena ispod zone vrijednosti – proboj naniže' :
              `Cijena unutar zone vrijednosti oko POC ${poc.toFixed(2)}`,
      weight: 1.0,
    },
  };
}

/* ---------------- Support/Resistance (pivot-based) ---------------- */
export function supportResistance(c: Candle[]): { support: number; resistance: number; vote: IndicatorVote } {
  const lookback = Math.min(120, c.length);
  const slice = c.slice(-lookback);
  const pivots = { sup: [] as number[], res: [] as number[] };
  for (let i = 2; i < slice.length - 2; i++) {
    if (slice[i].low < slice[i - 1].low && slice[i].low < slice[i - 2].low &&
        slice[i].low < slice[i + 1].low && slice[i].low < slice[i + 2].low) pivots.sup.push(slice[i].low);
    if (slice[i].high > slice[i - 1].high && slice[i].high > slice[i - 2].high &&
        slice[i].high > slice[i + 1].high && slice[i].high > slice[i + 2].high) pivots.res.push(slice[i].high);
  }
  const price = last(closes(c));
  const support = pivots.sup.length ? Math.max(...pivots.sup.filter((x) => x < price), Math.min(...pivots.sup)) : price * 0.97;
  const resistance = pivots.res.length ? Math.min(...pivots.res.filter((x) => x > price), Math.max(...pivots.res)) : price * 1.03;
  const mid = (support + resistance) / 2;
  const vote = clamp((price - mid) / (resistance - support || 1) * -2, -1, 1);
  return {
    support, resistance,
    vote: {
      name: 'Support/Resistance',
      category: 'structure',
      vote,
      reason: `Raspon ${support.toFixed(2)} ↔ ${resistance.toFixed(2)}`,
      weight: 0.9,
    },
  };
}

/* ---------------- Fibonacci retracement (over recent swing) ---------------- */
export function fibonacci(c: Candle[]): { levels: Record<string, number>; vote: IndicatorVote } {
  const slice = c.slice(-100);
  const hi = Math.max(...highs(slice)), lo = Math.min(...lows(slice));
  const diff = hi - lo;
  const levels = {
    '0': hi,
    '0.236': hi - diff * 0.236,
    '0.382': hi - diff * 0.382,
    '0.5': hi - diff * 0.5,
    '0.618': hi - diff * 0.618,
    '0.786': hi - diff * 0.786,
    '1': lo,
  };
  const price = last(closes(c));
  // Bullish if bouncing from 0.5/0.618 going up
  const near = (lvl: number) => Math.abs(price - lvl) / price < 0.01;
  let vote = 0, reason = 'Cijena nije na ključnom Fibonacci nivou';
  if (near(levels['0.618'])) { vote = 0.6; reason = 'Cijena testira 0.618 fib (zlatni džep) – zona odskoka'; }
  else if (near(levels['0.5'])) { vote = 0.4; reason = 'Cijena testira 0.5 fib – ravnoteža'; }
  else if (near(levels['0.382'])) { vote = 0.3; reason = 'Cijena testira 0.382 fib – plitka korekcija'; }
  return { levels, vote: { name: 'Fibonacci', category: 'structure', vote, reason, weight: 0.7 } };
}

/* ---------------- Candle pattern recognition ---------------- */
export function candlePatterns(c: Candle[]): IndicatorVote {
  const k = c[c.length - 1], p = c[c.length - 2];
  const body = Math.abs(k.close - k.open);
  const range = k.high - k.low || 1e-9;
  const upper = k.high - Math.max(k.close, k.open);
  const lower = Math.min(k.close, k.open) - k.low;
  let vote = 0;
  let name = 'nema';
  let found = false;
  // hammer
  if (lower > body * 2 && upper < body) { vote = 0.7; name = 'Čekić'; found = true; }
  // shooting star
  else if (upper > body * 2 && lower < body) { vote = -0.7; name = 'Padajuća zvijezda'; found = true; }
  // bullish engulfing
  else if (p && p.close < p.open && k.close > k.open && k.close > p.open && k.open < p.close) {
    vote = 0.8; name = 'Rastuće gutanje'; found = true;
  }
  // bearish engulfing
  else if (p && p.close > p.open && k.close < k.open && k.close < p.open && k.open > p.close) {
    vote = -0.8; name = 'Padajuće gutanje'; found = true;
  }
  // doji
  else if (body / range < 0.1) { vote = 0; name = 'Doji (neodlučnost)'; found = true; }
  return {
    name: `Svijeća: ${name}`,
    category: 'pattern',
    vote,
    reason: !found ? 'Nema značajne formacije svijeća' : `${name} na zadnjoj svijeći`,
    weight: 0.6,
  };
}

/* ---------------- Divergence (price vs RSI) ---------------- */
export function divergence(c: Candle[]): IndicatorVote {
  const cl = closes(c).slice(-30);
  // Compute simple RSI(14) on last 30
  let g = 0, l = 0;
  const r: number[] = [];
  for (let i = 1; i < cl.length; i++) {
    const d = cl[i] - cl[i - 1];
    g = (g * 13 + Math.max(d, 0)) / 14;
    l = (l * 13 + Math.max(-d, 0)) / 14;
    r.push(100 - 100 / (1 + g / (l || 1e-9)));
  }
  const ps = slope(cl, 15);
  const rs = slope(r, 15);
  let vote = 0, reason = 'Nema divergencije';
  if (ps < 0 && rs > 0) { vote = 0.7; reason = 'Rastuća divergencija: cijena niža, RSI viši'; }
  else if (ps > 0 && rs < 0) { vote = -0.7; reason = 'Padajuća divergencija: cijena viša, RSI niži'; }
  return { name: 'Divergence', category: 'momentum', vote, reason, weight: 1.0 };
}

/* ---------------- Market structure (BOS / CHoCH) ---------------- */
export function marketStructure(c: Candle[]): IndicatorVote {
  const slice = c.slice(-60);
  const hi: number[] = [], lo: number[] = [];
  for (let i = 2; i < slice.length - 2; i++) {
    if (slice[i].high > slice[i - 1].high && slice[i].high > slice[i + 1].high) hi.push(slice[i].high);
    if (slice[i].low < slice[i - 1].low && slice[i].low < slice[i + 1].low) lo.push(slice[i].low);
  }
  const hh = hi.length >= 2 && hi[hi.length - 1] > hi[hi.length - 2];
  const hl = lo.length >= 2 && lo[lo.length - 1] > lo[lo.length - 2];
  const lh = hi.length >= 2 && hi[hi.length - 1] < hi[hi.length - 2];
  const ll = lo.length >= 2 && lo[lo.length - 1] < lo[lo.length - 2];
  let vote = 0, reason = 'Struktura nejasna';
  if (hh && hl) { vote = 0.8; reason = 'HH+HL – rastuća struktura tržišta (proboj naviše)'; }
  else if (lh && ll) { vote = -0.8; reason = 'LH+LL – padajuća struktura tržišta (proboj naniže)'; }
  else if (hh && ll) { vote = 0; reason = 'Raspon se širi / volatilnost'; }
  return { name: 'Market structure', category: 'structure', vote, reason, weight: 1.3 };
}

/* ---------------- Smart Money: order blocks + liquidity sweeps + FVG ---------------- */
export function smartMoney(c: Candle[]): { liquiditySweep: boolean; vote: IndicatorVote; nearestBuyLiq: number; nearestSellLiq: number } {
  const slice = c.slice(-50);
  const price = last(closes(c));
  // equal-highs / equal-lows = liquidity pools
  const tol = price * 0.0015;
  const eqHi: number[] = [], eqLo: number[] = [];
  for (let i = 0; i < slice.length - 1; i++) {
    if (Math.abs(slice[i].high - slice[i + 1].high) < tol) eqHi.push(slice[i].high);
    if (Math.abs(slice[i].low - slice[i + 1].low) < tol) eqLo.push(slice[i].low);
  }
  // sweep: wick beyond eq level then close back inside in last 3 candles
  let swept = false, dir = 0;
  for (let i = slice.length - 3; i < slice.length; i++) {
    const k = slice[i];
    for (const h of eqHi) if (k.high > h && k.close < h) { swept = true; dir = -1; }
    for (const l of eqLo) if (k.low < l && k.close > l) { swept = true; dir = 1; }
  }
  const nearestBuyLiq = eqLo.length ? Math.max(...eqLo.filter((x) => x < price), Math.min(...eqLo)) : price * 0.985;
  const nearestSellLiq = eqHi.length ? Math.min(...eqHi.filter((x) => x > price), Math.max(...eqHi)) : price * 1.015;
  return {
    liquiditySweep: swept,
    nearestBuyLiq, nearestSellLiq,
    vote: {
      name: 'Smart-money (sweep/OB)',
      category: 'smart-money',
      vote: swept ? dir * 0.85 : 0,
      reason: swept
        ? dir > 0 ? 'Pometena likvidnost na prodajnoj strani – pametni novac vjerovatno akumulira' : 'Pometena likvidnost na kupovnoj strani – pametni novac vjerovatno distribuira'
        : 'Nema nedavnog čišćenja likvidnosti',
      weight: 1.3,
    },
  };
}

/* ---------------- Whale movement (large candles + volume spikes) ---------------- */
export function whale(c: Candle[]): { score: number; events: string[] } {
  const vs = vols(c);
  const v20 = mean(vs.slice(-20));
  const events: string[] = [];
  let score = 0;
  const slice = c.slice(-10);
  for (const k of slice) {
    if (k.volume > v20 * 3) {
      const buy = k.close > k.open;
      const dir = buy ? 'KUPOVINA' : 'PRODAJA';
      events.push(`${dir} – kit svijeća vol=${k.volume.toFixed(0)} (${(k.volume / v20).toFixed(1)}× prosjek)`);
      score += buy ? 20 : -20;
    }
  }
  return { score: clamp(50 + score, 0, 100), events };
}

/* ---------------- Pump/Dump & manipulation ---------------- */
export function manipulation(c: Candle[]): { score: number; flags: string[] } {
  const flags: string[] = [];
  let score = 0;
  const last5 = c.slice(-5);
  for (const k of last5) {
    const body = Math.abs(k.close - k.open);
    const range = k.high - k.low || 1e-9;
    const wick = range - body;
    if (wick / range > 0.75 && range / k.close > 0.01) {
      flags.push(`Svijeća s dugim fitiljem (${((wick / range) * 100).toFixed(0)}% fitilj) – mogući lov na stopove`);
      score += 15;
    }
  }
  const ret = (last(closes(c)) - c[c.length - 6].close) / c[c.length - 6].close;
  if (Math.abs(ret) > 0.05) { flags.push(`${(ret * 100).toFixed(1)}% pomak u 5 svijeća – upozorenje na pump/dump`); score += 25; }
  return { score: clamp(score, 0, 100), flags };
}

/* ---------------- Fake-breakout ---------------- */
export function fakeBreakout(c: Candle[], resistance: number, support: number): IndicatorVote {
  const k = last(c);
  if (k.high > resistance && k.close < resistance) {
    return { name: 'Fake breakout', category: 'pattern', vote: -0.7, reason: 'Fitilj iznad otpora pa zatvaranje nazad unutra – zamka za kupce', weight: 1.1 };
  }
  if (k.low < support && k.close > support) {
    return { name: 'Fake breakout', category: 'pattern', vote: 0.7, reason: 'Fitilj ispod podrške pa zatvaranje nazad unutra – zamka za prodavače', weight: 1.1 };
  }
  return { name: 'Fake breakout', category: 'pattern', vote: 0, reason: 'Nema lažnog proboja', weight: 1.1 };
}

/* ---------------- Breakout detection ---------------- */
export function breakout(c: Candle[], resistance: number, support: number): IndicatorVote {
  const k = last(c);
  if (k.close > resistance) return { name: 'Breakout', category: 'structure', vote: 0.8, reason: 'Zatvaranje iznad otpora', weight: 1.1 };
  if (k.close < support) return { name: 'Breakdown', category: 'structure', vote: -0.8, reason: 'Zatvaranje ispod podrške', weight: 1.1 };
  return { name: 'Breakout', category: 'structure', vote: 0, reason: 'Nema proboja', weight: 1.1 };
}

/* ---------------- Trend strength (ADX-like simplified) ---------------- */
export function trendStrength(c: Candle[]): number {
  const sl = slope(closes(c), 30);
  const a = atr(c);
  const intensity = Math.abs(sl) / (a || 1e-9);
  return clamp(intensity * 25, 0, 100);
}

/* ---------------- Momentum score ---------------- */
export function momentumScore(c: Candle[]): number {
  const cl = closes(c);
  const r3 = (cl[cl.length - 1] - cl[cl.length - 4]) / cl[cl.length - 4];
  const r10 = (cl[cl.length - 1] - cl[cl.length - 11]) / cl[cl.length - 11];
  return clamp(50 + (r3 * 400 + r10 * 200), 0, 100);
}

/* ---------------- Volatility score ---------------- */
export function volatilityScore(c: Candle[]): number {
  const a = atr(c);
  const price = last(closes(c));
  return clamp((a / price) * 100 * 25, 0, 100);
}

/* ---------------- Fear/Greed internal ---------------- */
export function fearGreed(rsiVal: number, momentum: number, trend: number): number {
  return clamp(0.4 * rsiVal + 0.3 * momentum + 0.3 * trend, 0, 100);
}

/* ---------------- Market pressure from taker buy volume ---------------- */
export function marketPressure(c: Candle[]): { buyers: number; sellers: number } {
  const slice = c.slice(-20);
  let buy = 0, total = 0;
  for (const k of slice) { buy += k.takerBuyVolume; total += k.volume; }
  const ratio = total ? buy / total : 0.5;
  return { buyers: +(ratio * 100).toFixed(1), sellers: +((1 - ratio) * 100).toFixed(1) };
}

/* ---------------- Funding rate vote ---------------- */
export function fundingVote(fr: number | null): IndicatorVote {
  if (fr == null) return { name: 'Funding', category: 'sentiment', vote: 0, reason: 'Funding nedostupan', weight: 0.5 };
  // Extremely positive funding = over-leveraged longs = contrarian bearish
  const v = clamp(-fr * 5000, -1, 1);
  return {
    name: 'Funding rate',
    category: 'sentiment',
    vote: v,
    value: +(fr * 100).toFixed(4),
    reason: fr > 0.0005 ? 'Funding vrlo visok – longovi prezaduženi (kontra-signal: pad)' :
            fr < -0.0005 ? 'Funding vrlo negativan – shortovi prezaduženi (kontra-signal: rast)' :
            'Funding neutralan',
    weight: 0.8,
  };
}
