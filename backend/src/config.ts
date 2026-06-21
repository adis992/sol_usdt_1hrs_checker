import 'dotenv/config';

export const CFG = {
  port: Number(process.env.BACKEND_PORT ?? 4000),
  symbol: (process.env.SYMBOL ?? 'SOLUSDT').toUpperCase(),
  binanceRest: process.env.BINANCE_REST ?? 'https://api.binance.com',
  binanceWs: process.env.BINANCE_WS ?? 'wss://stream.binance.com:9443/ws',
  aiUrl: process.env.AI_SERVICE_URL ?? 'http://localhost:8000',
  telegramToken: process.env.TELEGRAM_BOT_TOKEN ?? '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID ?? '',
  discordWebhook: process.env.DISCORD_WEBHOOK ?? '',
};

/**
 * Every Binance kline interval we analyze.
 * (Binance also supports '1s' — skipped because it produces extreme noise on
 *  classical indicators and isn't useful for trade signals.)
 */
export const TIMEFRAMES = {
  '1m': '1m',
  '3m': '3m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1h': '1h',
  '2h': '2h',
  '4h': '4h',
  '6h': '6h',
  '8h': '8h',
  '12h': '12h',
  '1d': '1d',
  '3d': '3d',
  '1w': '1w',
  '1M': '1M',
} as const;
export type TF = keyof typeof TIMEFRAMES;
export const TF_LIST = Object.keys(TIMEFRAMES) as TF[];

/** Higher TF = higher weight in the master multi-timeframe confluence. */
export const TF_WEIGHT: Record<TF, number> = {
  '1m':  0.25,
  '3m':  0.35,
  '5m':  0.45,
  '15m': 0.60,
  '30m': 0.75,
  '1h':  1.00,
  '2h':  1.20,
  '4h':  1.40,
  '6h':  1.60,
  '8h':  1.75,
  '12h': 1.90,
  '1d':  2.30,
  '3d':  2.55,
  '1w':  2.80,
  '1M':  3.20,
};
