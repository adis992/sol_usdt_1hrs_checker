'use client';
import type { MasterAnalysis } from '@/lib/types';
import { ConfidenceGauge } from './ConfidenceGauge';
import { Info } from './Info';

export function MasterAnalysisPanel({ data }: { data: MasterAnalysis }) {
  const m = data.master;
  const sentColor = m.direction === 'bullish' ? 'text-bull' : m.direction === 'bearish' ? 'text-bear' : 'text-neutral';
  return (
    <div className="glass p-5">
      <div className="flex justify-between items-center">
        <div className="text-xs uppercase tracking-[0.25em] text-neutral">AI Glavna analiza</div>
        <div className="flex items-center gap-2 text-[10px] text-neutral">
          <span className="pulse-dot" /> uživo · {new Date(data.updatedAt).toLocaleTimeString()}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 items-center">
        <ConfidenceGauge confidence={m.confidence} direction={m.direction} />
        <div className="md:col-span-2 space-y-3">
          <div className={`text-2xl font-bold ${sentColor}`}>{m.sentiment}</div>
          <p className="text-sm leading-relaxed text-white/80">{m.summary}</p>
          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-border">
            <div>
              <div className="text-[10px] uppercase text-neutral flex items-center">Vjer. rasta<Info text="Vjerovatnoća da cijena raste, ponderisana kroz sve vremenske okvire." /></div>
              <div className="text-lg font-mono text-bull">{m.bullishProb}%</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral flex items-center">Vjer. pada<Info text="Vjerovatnoća da cijena pada, ponderisana kroz sve vremenske okvire." /></div>
              <div className="text-lg font-mono text-bear">{m.bearishProb}%</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-neutral flex items-center">Snaga trenda<Info text="Prosječna snaga trenda (0–100). Veće = jasniji trend." /></div>
              <div className="text-lg font-mono">{m.trendStrength}/100</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
