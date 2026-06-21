'use client';
import type { MasterAnalysis } from '@/lib/types';
import { dirLabel } from '@/lib/labels';

export function TimeframeMatrix({ data, active, onSelect }: {
  data: MasterAnalysis; active: string; onSelect: (tf: string) => void;
}) {
  const tfs = Object.keys(data.perTimeframe);
  return (
    <div className="glass p-4">
      <div className="text-xs uppercase tracking-[0.25em] text-neutral mb-3">
        Matrica vremenskih okvira · {tfs.length} okvira
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 xl:grid-cols-[repeat(15,minmax(0,1fr))] gap-2">
        {tfs.map((tf) => {
          const a = data.perTimeframe[tf];
          const color = a.direction === 'bullish' ? '#00e599' : a.direction === 'bearish' ? '#ff3b6b' : '#8aa0b8';
          const isActive = active === tf;
          return (
            <button
              key={tf}
              onClick={() => onSelect(tf)}
              className={`p-2 rounded-lg border transition relative overflow-hidden ${
                isActive ? 'border-accent glow-accent' : 'border-border hover:border-accent/60'
              }`}
              style={{ background: `linear-gradient(180deg, ${color}10, transparent)` }}
            >
              <div className="text-xs text-neutral uppercase">{tf}</div>
              <div className="text-lg font-bold" style={{ color }}>{a.confidence.toFixed(0)}%</div>
              <div className="text-[10px] uppercase tracking-wider" style={{ color }}>{dirLabel(a.direction)}</div>
              <div className="h-1 bg-white/5 mt-1 rounded overflow-hidden">
                <div className="h-full" style={{ width: `${a.confidence}%`, background: color }} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
