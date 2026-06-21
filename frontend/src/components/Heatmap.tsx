'use client';
import type { MasterAnalysis } from '@/lib/types';

/** Heatmap of metric × timeframe. */
export function Heatmap({ data }: { data: MasterAnalysis }) {
  const tfs = Object.keys(data.perTimeframe);
  const rows: { label: string; key: keyof typeof data.perTimeframe[string] }[] = [
    { label: 'Sigurnost',      key: 'confidence' },
    { label: 'Momentum',       key: 'momentumScore' },
    { label: 'Trend',          key: 'trendStrength' },
    { label: 'Volatilnost',    key: 'volatilityScore' },
    { label: 'Iscrpljenost',   key: 'exhaustion' },
    { label: 'Vjer. preokreta',key: 'reversalProb' },
    { label: 'Rizik manip.',   key: 'manipulationRisk' },
    { label: 'Strah/Pohlepa',  key: 'fearGreed' },
  ];
  const color = (v: number, invert = false) => {
    const x = invert ? 100 - v : v;
    if (x > 75) return '#00e599';
    if (x > 50) return '#7ad07a';
    if (x > 25) return '#ffd05b';
    return '#ff3b6b';
  };
  return (
    <div className="glass p-4 overflow-x-auto">
      <div className="text-xs uppercase tracking-[0.25em] text-neutral mb-3">Toplotna mapa: volatilnost / momentum / rizik</div>
      <table className="w-full text-[11px]">
        <thead>
          <tr className="text-neutral">
            <th className="text-left font-normal py-1">Metrika</th>
            {tfs.map((t) => <th key={t} className="px-2 text-center font-normal">{t.toUpperCase()}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="py-1 text-neutral">{r.label}</td>
              {tfs.map((t) => {
                const v = data.perTimeframe[t][r.key] as number;
                const invert = ['exhaustion', 'manipulationRisk', 'reversalProb', 'volatilityScore'].includes(r.key as string);
                return (
                  <td key={t} className="px-1 py-1">
                    <div
                      className="text-center rounded font-mono text-black/80 py-1"
                      style={{ background: color(v, invert), opacity: 0.85 }}
                    >
                      {v.toFixed(0)}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
