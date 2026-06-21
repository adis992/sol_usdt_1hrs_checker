'use client';
import { useEffect, useRef } from 'react';
import { createChart, ColorType, type IChartApi, type ISeriesApi } from 'lightweight-charts';
import { getCandles } from '@/lib/api';
import type { Candle } from '@/lib/types';

export function PriceChart({ tf }: { tf: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = createChart(ref.current, {
      width: ref.current.clientWidth,
      height: 360,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#9fb1cb',
      },
      grid: {
        vertLines: { color: 'rgba(120,140,180,0.07)' },
        horzLines: { color: 'rgba(120,140,180,0.07)' },
      },
      timeScale: { borderColor: 'rgba(120,140,180,0.18)', timeVisible: true },
      rightPriceScale: { borderColor: 'rgba(120,140,180,0.18)' },
      crosshair: { mode: 1 },
    });
    const series = chart.addCandlestickSeries({
      upColor: '#00e599', downColor: '#ff3b6b',
      borderUpColor: '#00e599', borderDownColor: '#ff3b6b',
      wickUpColor: '#00e599', wickDownColor: '#ff3b6b',
    });
    chartRef.current = chart;
    seriesRef.current = series;

    const onResize = () => chart.applyOptions({ width: ref.current!.clientWidth });
    window.addEventListener('resize', onResize);

    let alive = true;
    (async () => {
      const c: Candle[] = await getCandles(tf, 300);
      if (!alive) return;
      series.setData(c.map((k) => ({
        time: Math.floor(k.openTime / 1000) as any,
        open: k.open, high: k.high, low: k.low, close: k.close,
      })));
      chart.timeScale().fitContent();
    })();

    return () => {
      alive = false;
      window.removeEventListener('resize', onResize);
      chart.remove();
    };
  }, [tf]);

  return <div ref={ref} className="w-full" />;
}
