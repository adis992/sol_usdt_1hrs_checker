/**
 * Per-timeframe Signal Confidence Engine.
 * Runs every indicator on a Candle[] and produces a fully scored TFAnalysis.
 */
import type { Candle, IndicatorVote, TFAnalysis, Direction } from '../types.js';
import {
  rsi, macd, emaCross, smaStack, vwap, bollinger, atr, atrVote, stochRsi, ichimoku,
  obv, volumeProfile, supportResistance, fibonacci, candlePatterns, divergence,
  marketStructure, smartMoney, manipulation, fakeBreakout, breakout,
  trendStrength, momentumScore, volatilityScore, fearGreed, marketPressure, fundingVote,
} from '../indicators/all.js';
import { getWeight } from './adaptiveWeights.js';
import { clamp, last } from '../indicators/math.js';
import { aiProbabilityUp } from '../ai/aiClient.js';

export async function analyzeTimeframe(
  tf: string,
  candles: Candle[],
  fundingRate: number | null,
): Promise<TFAnalysis> {
  const price = last(candles).close;

  // Indicators
  const rsiR = rsi(candles);
  const macdV = macd(candles);
  const emaV = emaCross(candles);
  const smaV = smaStack(candles);
  const vwapV = vwap(candles);
  const bollV = bollinger(candles);
  const atrV = atrVote(candles);
  const stochV = stochRsi(candles);
  const ichiV = ichimoku(candles);
  const obvV = obv(candles);
  const vpR = volumeProfile(candles);
  const srR = supportResistance(candles);
  const fibR = fibonacci(candles);
  const patV = candlePatterns(candles);
  const divV = divergence(candles);
  const msV = marketStructure(candles);
  const smR = smartMoney(candles);
  const fbV = fakeBreakout(candles, srR.resistance, srR.support);
  const brV = breakout(candles, srR.resistance, srR.support);
  const fundV = fundingVote(fundingRate);

  // AI probability (optional)
  const ai = await aiProbabilityUp(candles);
  const aiVote: IndicatorVote = {
    name: 'AI ML model',
    category: 'sentiment',
    vote: ai == null ? 0 : clamp((ai - 0.5) * 2, -1, 1),
    value: ai == null ? 'n/a' : +(ai * 100).toFixed(1),
    reason:
      ai == null
        ? 'AI servis nedostupan – koriste se samo tehnički indikatori'
        : ai > 0.6
        ? `AI model: ${(ai * 100).toFixed(1)}% vjerovatnoća rasta`
        : ai < 0.4
        ? `AI model: ${((1 - ai) * 100).toFixed(1)}% vjerovatnoća pada`
        : `AI model neutralan (${(ai * 100).toFixed(1)}% za rast)`,
    weight: 1.5,
  };

  const votes: IndicatorVote[] = [
    rsiR.vote, macdV, emaV, smaV, vwapV, bollV, atrV, stochV, ichiV, obvV,
    vpR.vote, srR.vote, fibR.vote, patV, divV, msV, smR.vote, fbV, brV, fundV, aiVote,
  ];

  // Apply adaptive weights
  let scoreNum = 0, scoreDen = 0;
  for (const v of votes) {
    const w = v.weight * getWeight(v.name, 1);
    scoreNum += v.vote * w;
    scoreDen += w;
  }
  const score = scoreDen ? scoreNum / scoreDen : 0; // [-1,1]
  const confidence = +(Math.abs(score) * 100).toFixed(1);
  const direction: Direction = score > 0.1 ? 'bullish' : score < -0.1 ? 'bearish' : 'neutral';

  // Derived scores
  const trendS = trendStrength(candles);
  const mom = momentumScore(candles);
  const vol = volatilityScore(candles);
  const fg = fearGreed(rsiR.value, mom, trendS);
  const pressure = marketPressure(candles);
  const manip = manipulation(candles);

  // Probabilities (logistic-style mapping)
  const bullishProb = +clamp(50 + score * 50, 0, 100).toFixed(1);
  const bearishProb = +(100 - bullishProb).toFixed(1);
  const reversalProb = +clamp((rsiR.value > 75 ? 60 : rsiR.value < 25 ? 60 : 25) +
    (divV.vote !== 0 ? 20 : 0) + manip.score * 0.2, 0, 95).toFixed(1);
  // Continuation is the logical complement of reversal (they describe the same
  // future move, so they should add up to ~100% instead of being independent).
  const continuationProb = +clamp(100 - reversalProb, 5, 95).toFixed(1);
  const exhaustion = +clamp(
    (rsiR.value > 80 || rsiR.value < 20 ? 60 : 30) + (divV.vote !== 0 ? 25 : 0), 0, 100,
  ).toFixed(1);

  // Trade plan.
  // For a neutral signal there is no confirmed direction, so we lean the plan on
  // the (small) sign of the score. This keeps entry/stop/targets internally
  // consistent instead of always drawing a long setup under a NEUTRAL label.
  const planDir: Direction = direction !== 'neutral' ? direction : (score >= 0 ? 'bullish' : 'bearish');
  const a = atr(candles);
  const entry = { low: +(price - a * 0.3).toFixed(3), high: +(price + a * 0.3).toFixed(3) };
  const stopLoss = planDir === 'bullish' ? +(price - a * 1.5).toFixed(3) :
                                           +(price + a * 1.5).toFixed(3);
  const tpMul = planDir === 'bearish' ? -1 : 1;
  const takeProfit: [number, number, number] = [
    +(price + tpMul * a * 1.5).toFixed(3),
    +(price + tpMul * a * 3).toFixed(3),
    +(price + tpMul * a * 5).toFixed(3),
  ];
  const riskReward = +(Math.abs(takeProfit[1] - price) / (Math.abs(price - stopLoss) || 1)).toFixed(2);

  const expectedRange = {
    low: +(price - a * 2).toFixed(3),
    high: +(price + a * 2).toFixed(3),
  };
  const breakoutLevel = planDir === 'bullish' ? srR.resistance : srR.support;

  // Confirming / invalidating
  const dirSign = direction === 'bullish' ? 1 : direction === 'bearish' ? -1 : 0;
  const confirming = votes.filter((v) => dirSign !== 0 && Math.sign(v.vote) === dirSign && Math.abs(v.vote) > 0.15).map((v) => v.name);
  const invalidating = votes.filter((v) => dirSign !== 0 && Math.sign(v.vote) === -dirSign && Math.abs(v.vote) > 0.15).map((v) => v.name);

  return {
    tf,
    price,
    direction,
    confidence,
    bullishProb,
    bearishProb,
    reversalProb,
    continuationProb,
    trendStrength: +trendS.toFixed(1),
    momentumScore: +mom.toFixed(1),
    volatilityScore: +vol.toFixed(1),
    fearGreed: +fg.toFixed(1),
    exhaustion,
    manipulationRisk: manip.score,
    marketPressure: pressure,
    entry, stopLoss, takeProfit, riskReward,
    breakoutLevel,
    expectedRange,
    votes,
    confirming,
    invalidating,
    aiProbabilityUp: ai == null ? undefined : +(ai * 100).toFixed(1),
  };
}
