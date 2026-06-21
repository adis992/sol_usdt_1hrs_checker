/**
 * Adaptive indicator weights — persisted in-memory; would be persisted in Postgres
 * in production. Each completed signal that turns out to win increases the weight
 * of confirming indicators; losing signals reduce it.
 */
const weights: Map<string, number> = new Map();

export function getWeight(name: string, defaultW = 1): number {
  return weights.get(name) ?? defaultW;
}

export function rewardIndicator(name: string, correct: boolean): void {
  const cur = weights.get(name) ?? 1;
  const next = correct ? Math.min(cur * 1.05, 3) : Math.max(cur * 0.95, 0.2);
  weights.set(name, next);
}

export function snapshotWeights(): Record<string, number> {
  return Object.fromEntries(weights.entries());
}
