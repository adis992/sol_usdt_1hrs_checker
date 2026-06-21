'use client';

import { useEffect, useRef, useState } from 'react';
import { getAnalysis, WS_URL } from '@/lib/api';
import type { MasterAnalysis, ReversalAlert } from '@/lib/types';
import { Header } from '@/components/Header';
import { MasterAnalysisPanel } from '@/components/MasterAnalysisPanel';
import { TimeframeMatrix } from '@/components/TimeframeMatrix';
import { PriceChart } from '@/components/PriceChart';
import { SignalPanel } from '@/components/SignalPanel';
import { IndicatorGrid } from '@/components/IndicatorGrid';
import { SidePanels } from '@/components/SidePanels';
import { Heatmap } from '@/components/Heatmap';
import { AlertsPanel } from '@/components/AlertsPanel';

export default function Page() {
  const [data, setData] = useState<MasterAnalysis | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [activeTf, setActiveTf] = useState<string>('1h');
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [alerts, setAlerts] = useState<ReversalAlert[]>([]);
  const seenAlertIds = useRef<Set<string>>(new Set());

  // Initial fetch
  useEffect(() => {
    let alive = true;
    getAnalysis()
      .then((d) => { if (alive) { setData(d); setLoadError(false); } })
      .catch((e) => { console.error(e); if (alive) setLoadError(true); });
    return () => { alive = false; };
  }, []);

  // Ask for browser-notification permission once
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => { /* ignore */ });
    }
  }, []);

  const pushAlert = (a: ReversalAlert) => {
    if (seenAlertIds.current.has(a.id)) return;
    seenAlertIds.current.add(a.id);
    setAlerts((prev) => [a, ...prev].slice(0, 25));

    // Browser notification only for severity >= 3
    if (a.severity >= 3 && typeof window !== 'undefined' && 'Notification' in window
        && Notification.permission === 'granted') {
      try {
        new Notification(`${a.symbol} · L${a.severity} ${a.label}`, {
          body: `${a.from.toUpperCase()} → ${a.to.toUpperCase()} @ $${a.price.toFixed(3)}  ·  conf ${a.confidence}%`,
          tag: a.id,
        });
      } catch { /* ignore */ }
    }

    // Audio beep on safe (>=4) alerts
    if (a.severity >= 4 && typeof window !== 'undefined') {
      try {
        const Ctx = (window.AudioContext || (window as any).webkitAudioContext);
        if (Ctx) {
          const ctx = new Ctx();
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = a.to === 'bullish' ? 880 : 440;
          g.gain.value = 0.15;
          o.connect(g); g.connect(ctx.destination);
          o.start();
          o.stop(ctx.currentTime + 0.25);
          setTimeout(() => ctx.close().catch(() => {}), 500);
        }
      } catch { /* ignore */ }
    }
  };

  // WebSocket live updates
  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'analysis') setData(msg.data);
        else if (msg.type === 'tick') setLivePrice(msg.data.price);
        else if (msg.type === 'alert') pushAlert(msg.data as ReversalAlert);
        else if (msg.type === 'alerts-snapshot') {
          for (const a of (msg.data as ReversalAlert[])) pushAlert(a);
        }
      } catch { /* ignore */ }
    };
    ws.onerror = () => console.warn('WS error');
    return () => ws.close();
  }, []);

  if (!data) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        {loadError ? (
          <div className="glass max-w-lg w-full p-6 text-center space-y-3">
            <div className="text-2xl font-bold text-gold">Backend nije povezan</div>
            <p className="text-sm text-white/80 leading-relaxed">
              Ova stranica prikazuje podatke uživo iz backend servisa, ali on trenutno
              nije dostupan na ovoj adresi. Ako gledaš javnu (GitHub Pages) verziju,
              backend mora biti pokrenut zasebno.
            </p>
            <div className="text-[11px] text-neutral leading-relaxed">
              <p>Za lokalno pokretanje: pokreni backend (port 4000) i AI servis, pa osvježi stranicu.</p>
              <p className="mt-1">
                Za javnu verziju: postavi <span className="font-mono">NEXT_PUBLIC_API_URL</span> i{' '}
                <span className="font-mono">NEXT_PUBLIC_WS_URL</span> na adresu tvog backenda prije builda.
              </p>
            </div>
            <button
              onClick={() => { setLoadError(false); getAnalysis().then((d) => { setData(d); setLoadError(false); }).catch(() => setLoadError(true)); }}
              className="mt-2 px-4 py-2 rounded-lg border border-accent/60 text-accent text-sm hover:bg-accent/10 transition"
            >
              Pokušaj ponovo
            </button>
          </div>
        ) : (
          <div className="text-neutral animate-pulse">Učitavanje SOL/USDT terminala…</div>
        )}
      </main>
    );
  }

  const tfAnalysis = data.perTimeframe[activeTf];
  const price = livePrice ?? data.price;

  return (
    <main className="max-w-[1480px] mx-auto p-4 md:p-6">
      <Header symbol={data.symbol} price={price} />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <MasterAnalysisPanel data={data} />
          <TimeframeMatrix data={data} active={activeTf} onSelect={setActiveTf} />

          <div className="glass p-4">
            <div className="flex justify-between items-center mb-2">
              <div className="text-xs uppercase tracking-[0.25em] text-neutral">
                Grafikon · {activeTf.toUpperCase()}
              </div>
              <div className="text-[11px] text-neutral">SOL/USDT · Binance</div>
            </div>
            <PriceChart tf={activeTf} />
          </div>

          <Heatmap data={data} />
        </div>

        <div className="space-y-4">
          <SignalPanel tf={tfAnalysis} />
          <AlertsPanel liveAlerts={alerts} />
          <SidePanels data={data} />
        </div>
      </div>

      <section className="mt-4">
        <div className="text-xs uppercase tracking-[0.25em] text-neutral mb-2">
          Indikatori uživo · {activeTf.toUpperCase()}
        </div>
        <IndicatorGrid tf={tfAnalysis} />
      </section>

      <footer className="mt-8 text-center text-[10px] text-neutral">
        SOL/USDT AI Terminal · samo u edukativne svrhe · nije finansijski savjet
      </footer>
    </main>
  );
}
