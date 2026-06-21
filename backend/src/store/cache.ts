/**
 * Trivial TTL cache. Replace with Redis client in production.
 */
type Entry = { v: unknown; exp: number };
class TTLCache {
  private m = new Map<string, Entry>();
  get<T>(key: string): T | null {
    const e = this.m.get(key);
    if (!e) return null;
    if (Date.now() > e.exp) { this.m.delete(key); return null; }
    return e.v as T;
  }
  set(key: string, v: unknown, ttlMs: number) {
    this.m.set(key, { v, exp: Date.now() + ttlMs });
  }
}
export const cache = new TTLCache();
