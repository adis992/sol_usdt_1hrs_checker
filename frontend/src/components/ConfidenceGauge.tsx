'use client';

import { dirLabel } from '@/lib/labels';

interface Props { confidence: number; direction: 'bullish' | 'bearish' | 'neutral'; }

export function ConfidenceGauge({ confidence, direction }: Props) {
  const angle = (confidence / 100) * 180 - 90;
  const color = direction === 'bullish' ? '#00e599' : direction === 'bearish' ? '#ff3b6b' : '#8aa0b8';
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 110" className="w-full max-w-xs">
        <defs>
          <linearGradient id="gauge" x1="0" x2="1">
            <stop offset="0" stopColor="#ff3b6b" />
            <stop offset="0.5" stopColor="#ffd05b" />
            <stop offset="1" stopColor="#00e599" />
          </linearGradient>
        </defs>
        <path d="M10,100 A90,90 0 0,1 190,100" stroke="url(#gauge)" strokeWidth="14" fill="none" strokeLinecap="round" />
        <g transform={`translate(100,100) rotate(${angle})`}>
          <line x1="0" y1="0" x2="0" y2="-78" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <circle r="6" fill={color} />
        </g>
      </svg>
      <div className="text-3xl font-bold mt-1" style={{ color }}>{confidence.toFixed(1)}%</div>
      <div className="uppercase text-xs tracking-[0.25em] text-neutral mt-1">{dirLabel(direction)}</div>
    </div>
  );
}
