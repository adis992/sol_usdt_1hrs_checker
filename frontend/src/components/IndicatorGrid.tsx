'use client';
import type { TFAnalysis } from '@/lib/types';

export function IndicatorGrid({ tf }: { tf: TFAnalysis }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {tf.votes.map((v) => {
        const color = v.vote > 0.1 ? 'text-bull' : v.vote < -0.1 ? 'text-bear' : 'text-neutral';
        const bar = Math.abs(v.vote) * 100;
        return (
          <div key={v.name} className="glass p-3">
            <div className="flex justify-between items-center">
              <div className="text-sm font-medium">{v.name}</div>
              <div className={`text-xs font-mono ${color}`}>{v.vote > 0 ? '+' : ''}{(v.vote * 100).toFixed(0)}</div>
            </div>
            <div className="text-[11px] text-neutral mt-1 leading-tight">{v.reason}</div>
            <div className="h-1 mt-2 bg-white/5 rounded overflow-hidden">
              <div
                className={`h-full ${v.vote >= 0 ? 'bg-bull' : 'bg-bear'}`}
                style={{ width: `${bar}%` }}
              />
            </div>
            {v.value !== undefined && (
              <div className="text-[10px] text-neutral mt-1 font-mono">vrij: {v.value} · tež: {v.weight}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
