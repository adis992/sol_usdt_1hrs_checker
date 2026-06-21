'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ReversalAlert } from '@/lib/types';
import { getAlerts } from '@/lib/api';
import { dirLabel } from '@/lib/labels';

interface Props {
  /** Live alerts pushed from WS (most recent first). */
  liveAlerts: ReversalAlert[];
}

const SEV_STYLE: Record<number, { dot: string; ring: string; text: string; bg: string }> = {
  1: { dot: 'bg-zinc-500',  ring: 'ring-zinc-500/40',  text: 'text-zinc-300',  bg: 'bg-zinc-500/10'  },
  2: { dot: 'bg-amber-400', ring: 'ring-amber-400/40', text: 'text-amber-300', bg: 'bg-amber-400/10' },
  3: { dot: 'bg-orange-500',ring: 'ring-orange-500/40',text: 'text-orange-300',bg: 'bg-orange-500/10'},
  4: { dot: 'bg-rose-500',  ring: 'ring-rose-500/50',  text: 'text-rose-300',  bg: 'bg-rose-500/10'  },
  5: { dot: 'bg-fuchsia-500',ring:'ring-fuchsia-500/60',text:'text-fuchsia-300',bg:'bg-fuchsia-500/15'},
};

function timeAgo(ts: number): string {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `prije ${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `prije ${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `prije ${h}h`;
  return new Date(ts).toLocaleString();
}

export function AlertsPanel({ liveAlerts }: Props) {
  const [history, setHistory] = useState<ReversalAlert[]>([]);
  const [_, force] = useState(0);

  // initial fetch of last 5 from REST so the panel isn't empty on first load
  useEffect(() => {
    getAlerts(5).then((r) => setHistory(r.items)).catch(() => { /* ignore */ });
  }, []);

  // tick every 15 s to refresh "time ago"
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 15_000);
    return () => clearInterval(id);
  }, []);

  // merge live alerts + history, dedup by id, keep last 5
  const merged = useMemo(() => {
    const seen = new Set<string>();
    const all = [...liveAlerts, ...history];
    const out: ReversalAlert[] = [];
    for (const a of all) {
      if (seen.has(a.id)) continue;
      seen.add(a.id);
      out.push(a);
      if (out.length >= 5) break;
    }
    return out;
  }, [liveAlerts, history]);

  return (
    <div className="glass p-4">
      <div className="flex justify-between items-center mb-3">
        <div className="text-xs uppercase tracking-[0.25em] text-neutral">
          Upozorenja o preokretu · zadnjih 5
        </div>
        <div className="text-[10px] text-neutral">logs/alerts.log</div>
      </div>

      {merged.length === 0 ? (
        <div className="text-xs text-neutral py-6 text-center">
          Još nema upozorenja o promjeni smjera. Čeka se potvrđen preokret…
        </div>
      ) : (
        <ul className="space-y-2">
          {merged.map((a) => {
            const s = SEV_STYLE[a.severity];
            const arrow = a.to === 'bullish' ? '↑' : a.to === 'bearish' ? '↓' : '→';
            return (
              <li
                key={a.id}
                className={`rounded-lg px-3 py-2 ring-1 ${s.ring} ${s.bg} transition`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full ${s.dot} shrink-0`} />
                    <span className={`text-[10px] font-semibold tracking-wider ${s.text}`}>
                      L{a.severity} · {a.label}
                    </span>
                    {a.safe && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 uppercase tracking-wider">
                        sigurno
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-neutral shrink-0">{timeAgo(a.ts)}</span>
                </div>
                <div className="mt-1 text-sm text-white/90">
                  {dirLabel(a.from)} {arrow} <span className="font-semibold">{dirLabel(a.to)}</span>
                  <span className="text-neutral"> @ </span>
                  <span className="font-mono">${a.price.toFixed(3)}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-neutral">
                  sigurnost {a.confidence}% · usklađeno {a.alignedTFs.length} okvira ({a.alignedScore.toFixed(0)}%) · preokret {a.reversalProb}%
                </div>
                {a.reasons.length > 0 && (
                  <div className="mt-1 text-[10px] text-neutral line-clamp-2">
                    {a.reasons.slice(0, 3).join(' · ')}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
