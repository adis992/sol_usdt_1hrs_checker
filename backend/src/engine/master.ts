/**
 * Master multi-timeframe confluence aggregator.
 */
import { CFG, TF_LIST, TF_WEIGHT, type TF } from '../config.js';
import { fetchKlines, fetchFuturesContext } from '../binance/rest.js';
import { analyzeTimeframe } from './signalEngine.js';
import { whale, manipulation, smartMoney } from '../indicators/all.js';
import { clamp } from '../indicators/math.js';
import type { MasterAnalysis, TFAnalysis, Direction } from '../types.js';

export async function buildMasterAnalysis(): Promise<MasterAnalysis> {
  const fut = await fetchFuturesContext();
  const fundingRate = fut?.fundingRate ?? null;

  // Fetch & analyze each TF in parallel
  const tfResults = await Promise.all(
    TF_LIST.map(async (tf: TF) => {
      const candles = await fetchKlines(tf, 500);
      const a = await analyzeTimeframe(tf, candles, fundingRate);
      return { tf, candles, a };
    }),
  );

  const perTF: Record<string, TFAnalysis> = {};
  for (const r of tfResults) perTF[r.tf] = r.a;
  const price = perTF[TF_LIST[0]].price;

  // Weighted master score
  let num = 0, den = 0, bullSum = 0, bearSum = 0, trendSum = 0;
  for (const r of tfResults) {
    const w = TF_WEIGHT[r.tf as TF];
    const signed = (r.a.direction === 'bullish' ? 1 : r.a.direction === 'bearish' ? -1 : 0) * r.a.confidence;
    num += signed * w;
    den += w * 100;
    bullSum += r.a.bullishProb * w;
    bearSum += r.a.bearishProb * w;
    trendSum += r.a.trendStrength * w;
  }
  const masterScore = num / (den || 1); // [-1,1]
  const masterDir: Direction = masterScore > 0.1 ? 'bullish' : masterScore < -0.1 ? 'bearish' : 'neutral';
  const totalW = TF_LIST.reduce((s, t) => s + TF_WEIGHT[t], 0);
  const bullishProb = +(bullSum / totalW).toFixed(1);
  const bearishProb = +(bearSum / totalW).toFixed(1);

  const sentiment =
    masterScore > 0.4 ? 'SNAŽAN RAST' :
    masterScore > 0.15 ? 'RAST' :
    masterScore > -0.15 ? 'NEUTRALNO' :
    masterScore > -0.4 ? 'PAD' : 'SNAŽAN PAD';

  // Use highest-TF candles for whale/liquidity/manipulation overview
  const dailyCandles = tfResults.find((r) => r.tf === '1d')!.candles;
  const w = whale(dailyCandles);
  const sm = smartMoney(dailyCandles);
  const mp = manipulation(dailyCandles);

  const dangerScore = clamp(mp.score + (bullishProb > 80 && bearishProb < 20 ? 0 : 10), 0, 100);
  const dangerLevel = dangerScore > 60 ? 'high' : dangerScore > 30 ? 'medium' : 'low';
  const dangerMessages: string[] = [...mp.flags];
  if (perTF['1h'].exhaustion > 70) dangerMessages.push('1h iscrpljenost vrlo visoka – rizik preokreta');
  if (perTF['4h'].manipulationRisk > 50) dangerMessages.push('4h trag manipulacije povišen');

  const reversalProb = +clamp(
    perTF['1h'].reversalProb * 0.4 + perTF['4h'].reversalProb * 0.6, 0, 95,
  ).toFixed(1);
  const reversalReasons: string[] = [];
  if (perTF['1h'].votes.find((v) => v.name === 'Divergence')!.vote !== 0) reversalReasons.push('Divergencija na 1h');
  if (perTF['4h'].exhaustion > 60) reversalReasons.push('4h iscrpljenost visoka');
  if (sm.liquiditySweep) reversalReasons.push('Čišćenje likvidnosti uočeno na dnevnom');

  // High-probability trade = the TF with greatest confidence aligned with master
  let best: TFAnalysis | null = null;
  for (const r of tfResults) {
    if (r.a.direction === masterDir && (!best || r.a.confidence > best.confidence)) best = r.a;
  }
  if (best && best.confidence < 40) best = null;

  const summary =
    `${CFG.symbol} glavni smjer je ${sentiment} (${(Math.abs(masterScore) * 100).toFixed(1)}% sigurnosti). ` +
    `Vjerovatnoća rasta ${bullishProb}% naspram pada ${bearishProb}%. ` +
    `Prosječna snaga trenda ${(trendSum / totalW).toFixed(0)}/100. ` +
    (best ? `Najbolje usklađen okvir: ${best.tf} (${best.confidence}% sigurnost, R:R ${best.riskReward}).` : 'Trenutno nema trgovine visoke sigurnosti.');

  return {
    symbol: CFG.symbol,
    updatedAt: Date.now(),
    price,
    perTimeframe: perTF,
    master: {
      direction: masterDir,
      confidence: +(Math.abs(masterScore) * 100).toFixed(1),
      bullishProb,
      bearishProb,
      trendStrength: +(trendSum / totalW).toFixed(1),
      sentiment,
      summary,
    },
    whale: w,
    liquidity: {
      sweepDetected: sm.liquiditySweep,
      nearestBuyLiq: +sm.nearestBuyLiq.toFixed(3),
      nearestSellLiq: +sm.nearestSellLiq.toFixed(3),
    },
    manipulation: { score: mp.score, flags: mp.flags },
    danger: { level: dangerLevel, messages: dangerMessages },
    reversal: { probability: reversalProb, reasons: reversalReasons },
    highProbabilityTrade: best,
  };
}
