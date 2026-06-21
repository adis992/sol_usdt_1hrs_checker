export interface Candle {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: number;
  trades: number;
  takerBuyVolume: number;
}

export type Direction = 'bullish' | 'bearish' | 'neutral';

export interface IndicatorVote {
  name: string;
  category:
    | 'momentum'
    | 'trend'
    | 'volatility'
    | 'volume'
    | 'structure'
    | 'pattern'
    | 'smart-money'
    | 'sentiment';
  /** value in [-1,+1] (sign = direction, magnitude = strength) */
  vote: number;
  /** Raw numeric value the indicator produced (display only). */
  value?: number | string;
  /** Human-readable explanation. */
  reason: string;
  /** Dynamic weight (engine may adjust). */
  weight: number;
}

export interface TFAnalysis {
  tf: string;
  price: number;
  direction: Direction;
  confidence: number; // 0..100
  bullishProb: number; // 0..100
  bearishProb: number; // 0..100
  reversalProb: number;
  continuationProb: number;
  trendStrength: number; // 0..100
  momentumScore: number; // 0..100
  volatilityScore: number; // 0..100
  fearGreed: number; // 0..100 (100 = greed)
  exhaustion: number; // 0..100
  manipulationRisk: number; // 0..100
  marketPressure: { buyers: number; sellers: number }; // 0..100 each
  entry: { low: number; high: number };
  stopLoss: number;
  takeProfit: [number, number, number];
  riskReward: number;
  breakoutLevel: number;
  expectedRange: { low: number; high: number };
  votes: IndicatorVote[];
  confirming: string[];
  invalidating: string[];
  aiProbabilityUp?: number; // 0..100, from ML svc
}

export interface MasterAnalysis {
  symbol: string;
  updatedAt: number;
  price: number;
  perTimeframe: Record<string, TFAnalysis>;
  master: {
    direction: Direction;
    confidence: number;
    bullishProb: number;
    bearishProb: number;
    trendStrength: number;
    sentiment: string;
    summary: string;
  };
  whale: { score: number; events: string[] };
  liquidity: { sweepDetected: boolean; nearestBuyLiq: number; nearestSellLiq: number };
  manipulation: { score: number; flags: string[] };
  danger: { level: 'low' | 'medium' | 'high'; messages: string[] };
  reversal: { probability: number; reasons: string[] };
  highProbabilityTrade: TFAnalysis | null;
}
