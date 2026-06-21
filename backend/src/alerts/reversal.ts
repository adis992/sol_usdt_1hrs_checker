/**
 * Reversal / direction-change alert engine.
 *
 * Watches consecutive MasterAnalysis snapshots and emits an alert when the
 * master bias flips (or strengthens enough to be considered a "safe"
 * direction change). Alerts have 5 severity levels (1 = early hint, 5 =
 * institutional-grade confirmation).
 *
 * Alerts are:
 *   - kept in-memory (ring buffer, last 200)
 *   - appended as JSON-lines to <projectRoot>/logs/alerts.log
 *   - broadcast through the WebSocket layer
 *   - optionally fanned-out to Telegram / Discord via sendAlert()
 */
import fs from 'fs';
import path from 'path';
import { CFG, TF_LIST, TF_WEIGHT, type TF } from '../config.js';
import type { Direction, MasterAnalysis } from '../types.js';
import { sendAlert } from './index.js';

export type AlertSeverity = 1 | 2 | 3 | 4 | 5;

export interface ReversalAlert {
  id: string;
  ts: number;
  symbol: string;
  severity: AlertSeverity;
  label: string;          // e.g. "STRONG REVERSAL", "EARLY HINT"
  from: Direction;
  to: Direction;
  price: number;
  confidence: number;     // master.confidence
  reversalProb: number;
  alignedTFs: string[];   // TFs whose direction matches the new bias
  alignedScore: number;   // weighted % of TFs aligned (0-100)
  reasons: string[];
  summary: string;
  safe: boolean;          // true ↔ severity >= 4
}

const RING_MAX = 200;
const ring: ReversalAlert[] = [];
let lastDirection: Direction | null = null;
let lastEmitAt = 0;
let lastEmitDir: Direction | null = null;
const COOLDOWN_MS = 10 * 60 * 1000; // 10 min between alerts of same direction

const LOG_DIR = path.resolve(process.cwd(), '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'alerts.log');

function ensureLogDir() {
  try {
    if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
  } catch { /* ignore */ }
}

function appendToLog(a: ReversalAlert) {
  try {
    ensureLogDir();
    fs.appendFile(LOG_FILE, JSON.stringify(a) + '\n', () => { /* noop */ });
  } catch { /* ignore */ }
}

function computeAlignment(m: MasterAnalysis, dir: Direction): {
  aligned: string[]; weightedPct: number;
} {
  let alignedW = 0;
  let totalW = 0;
  const aligned: string[] = [];
  for (const tf of TF_LIST) {
    const a = m.perTimeframe[tf];
    if (!a) continue;
    const w = TF_WEIGHT[tf as TF];
    totalW += w;
    if (a.direction === dir) {
      alignedW += w;
      aligned.push(tf);
    }
  }
  return { aligned, weightedPct: totalW ? (alignedW / totalW) * 100 : 0 };
}

function severityFrom(conf: number, alignedPct: number, reversalProb: number): AlertSeverity {
  // Combined score 0-100
  const score = conf * 0.45 + alignedPct * 0.4 + reversalProb * 0.15;
  if (score >= 80) return 5;
  if (score >= 65) return 4;
  if (score >= 50) return 3;
  if (score >= 35) return 2;
  return 1;
}

const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  1: 'RANI NAGOVJEŠTAJ',
  2: 'U RAZVOJU',
  3: 'POTVRĐENO',
  4: 'JAK PREOKRET',
  5: 'INSTITUCIONALNI PREOKRET',
};

/**
 * Evaluate a fresh MasterAnalysis and (maybe) emit a reversal alert.
 * Returns the alert if one was emitted, otherwise null.
 */
export function evaluateMaster(m: MasterAnalysis): ReversalAlert | null {
  const newDir = m.master.direction;

  // First snapshot — just record baseline, no alert.
  if (lastDirection === null) {
    lastDirection = newDir;
    return null;
  }

  // Direction must have actually flipped (neutral → bias counts, bias → opposite counts)
  const flipped = newDir !== lastDirection && newDir !== 'neutral';
  if (!flipped) {
    lastDirection = newDir;
    return null;
  }

  // Cooldown: same-direction alert within window → suppress
  const now = Date.now();
  if (lastEmitDir === newDir && now - lastEmitAt < COOLDOWN_MS) {
    lastDirection = newDir;
    return null;
  }

  const { aligned, weightedPct } = computeAlignment(m, newDir);
  const sev = severityFrom(m.master.confidence, weightedPct, m.reversal.probability);

  const reasons: string[] = [];
  if (m.reversal.reasons.length) reasons.push(...m.reversal.reasons);
  reasons.push(`${aligned.length}/${TF_LIST.length} okvira usklađeno (${weightedPct.toFixed(0)}% ponderisano)`);
  if (m.liquidity.sweepDetected) reasons.push('Čišćenje likvidnosti na dnevnom');
  if (m.whale.events.length) reasons.push(...m.whale.events.slice(0, 2));
  if (m.danger.level === 'high') reasons.push(`Opasnost: ${m.danger.messages[0] ?? 'povišeno'}`);

  const label = SEVERITY_LABEL[sev];
  const arrow = newDir === 'bullish' ? '↑' : '↓';
  const summary =
    `${m.symbol} ${arrow} ${newDir.toUpperCase()} ${label} ` +
    `@ $${m.price.toFixed(3)} · conf ${m.master.confidence.toFixed(0)}% · ` +
    `aligned ${aligned.length}/${TF_LIST.length}`;

  const alert: ReversalAlert = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    ts: now,
    symbol: m.symbol,
    severity: sev,
    label,
    from: lastDirection,
    to: newDir,
    price: +m.price.toFixed(4),
    confidence: +m.master.confidence.toFixed(1),
    reversalProb: +m.reversal.probability.toFixed(1),
    alignedTFs: aligned,
    alignedScore: +weightedPct.toFixed(1),
    reasons,
    summary,
    safe: sev >= 4,
  };

  // Persist + buffer
  ring.push(alert);
  if (ring.length > RING_MAX) ring.shift();
  appendToLog(alert);

  // External fan-out only for confirmed (>=3) so we don't spam Telegram
  if (sev >= 3 && (CFG.telegramToken || CFG.discordWebhook)) {
    const safety = alert.safe ? '✅ SAFE' : '⚠️';
    sendAlert(
      `*${alert.symbol}* ${safety} ${alert.label}\n` +
      `${alert.from} → *${alert.to.toUpperCase()}* @ $${alert.price}\n` +
      `Confidence: ${alert.confidence}% · Aligned: ${alert.alignedTFs.length}/${TF_LIST.length}\n` +
      `Reversal prob: ${alert.reversalProb}%`,
    ).catch(() => { /* already logged inside */ });
  }

  console.log(`[alert] L${sev} ${alert.summary}`);

  lastDirection = newDir;
  lastEmitAt = now;
  lastEmitDir = newDir;
  return alert;
}

export function listAlerts(limit = 5): ReversalAlert[] {
  return ring.slice(-limit).reverse();
}

export function allAlerts(): ReversalAlert[] {
  return ring.slice().reverse();
}

export function alertsLogPath(): string {
  return LOG_FILE;
}
