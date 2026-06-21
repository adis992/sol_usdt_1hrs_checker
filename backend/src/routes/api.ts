import { Router } from 'express';
import { TF_LIST, type TF } from '../config.js';
import { fetchKlines } from '../binance/rest.js';
import { analyzeTimeframe } from '../engine/signalEngine.js';
import { buildMasterAnalysis } from '../engine/master.js';
import { snapshotWeights } from '../engine/adaptiveWeights.js';
import { cache } from '../store/cache.js';
import { allAlerts, listAlerts, alertsLogPath, evaluateMaster } from '../alerts/reversal.js';

export const api = Router();

api.get('/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

api.get('/timeframes', (_req, res) => res.json(TF_LIST));

api.get('/candles', async (req, res) => {
  try {
    const tf = (req.query.tf as TF) ?? '1h';
    const limit = Math.min(Number(req.query.limit ?? 500), 1000);
    const data = await fetchKlines(tf, limit);
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

api.get('/analysis', async (_req, res) => {
  try {
    const cached = cache.get<any>('master');
    if (cached) return res.json(cached);
    const m = await buildMasterAnalysis();
    cache.set('master', m, 15_000);
    evaluateMaster(m);
    res.json(m);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

api.get('/analysis/:tf', async (req, res) => {
  try {
    const tf = req.params.tf as TF;
    if (!TF_LIST.includes(tf)) return res.status(400).json({ error: 'invalid tf' });
    const candles = await fetchKlines(tf, 500);
    const a = await analyzeTimeframe(tf, candles, null);
    res.json(a);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

api.get('/weights', (_req, res) => res.json(snapshotWeights()));

api.get('/alerts', (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit ?? 5), 1), 200);
  const all = req.query.all === '1' || req.query.all === 'true';
  res.json({
    logFile: alertsLogPath(),
    count: all ? allAlerts().length : Math.min(limit, allAlerts().length),
    items: all ? allAlerts() : listAlerts(limit),
  });
});
