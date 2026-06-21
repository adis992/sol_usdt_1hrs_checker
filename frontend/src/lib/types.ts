export interface IndicatorVote {
  name: string;
  category: string;
  vote: number;
  value?: number | string;
  reason: string;
  weight: number;
}

export interface TFAnalysis {
  tf: string;
  price: number;
  direction: 'bullish' | 'bearish' | 'neutral';
  confidence: number;
  bullishProb: number;
  bearishProb: number;
  reversalProb: number;
  continuationProb: number;
  trendStrength: number;
  momentumScore: number;
  volatilityScore: number;
  fearGreed: number;
  exhaustion: number;
  manipulationRisk: number;
  marketPressure: { buyers: number; sellers: number };
  entry: { low: number; high: number };
  stopLoss: number;
  takeProfit: [number, number, number];
  riskReward: number;
  breakoutLevel: number;
  expectedRange: { low: number; high: number };
  votes: IndicatorVote[];
  confirming: string[];
  invalidating: string[];
  aiProbabilityUp?: number;
}

export interface MasterAnalysis {
  symbol: string;
  updatedAt: number;
  price: number;
  perTimeframe: Record<string, TFAnalysis>;
  master: {
    direction: 'bullish' | 'bearish' | 'neutral';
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

export interface Candle {
  openTime: number;
  open: number; high: number; low: number; close: number;
  volume: number; closeTime: number;
}

export interface ReversalAlert {
  id: string;
  ts: number;
  symbol: string;
  severity: 1 | 2 | 3 | 4 | 5;
  label: string;
  from: 'bullish' | 'bearish' | 'neutral';
  to: 'bullish' | 'bearish' | 'neutral';
  price: number;
  confidence: number;
  reversalProb: number;
  alignedTFs: string[];
  alignedScore: number;
  reasons: string[];
  summary: string;
  safe: boolean;
}
