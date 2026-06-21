import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import { liveFeed } from '../binance/live.js';
import { buildMasterAnalysis } from '../engine/master.js';
import { cache } from '../store/cache.js';
import { evaluateMaster, listAlerts } from '../alerts/reversal.js';

export function attachWs(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  const broadcast = (msg: unknown) => {
    const data = JSON.stringify(msg);
    wss.clients.forEach((c) => c.readyState === WebSocket.OPEN && c.send(data));
  };

  // forward live ticks
  liveFeed.onTick((t) => broadcast({ type: 'tick', data: t }));

  // re-run master analysis every 30 s and push
  const tick = async () => {
    try {
      const m = await buildMasterAnalysis();
      cache.set('master', m, 15_000);
      broadcast({ type: 'analysis', data: m });
      const alert = evaluateMaster(m);
      if (alert) broadcast({ type: 'alert', data: alert });
    } catch (e) {
      console.error('[ws] analysis loop error', (e as Error).message);
    }
  };
  tick();
  setInterval(tick, 30_000);

  wss.on('connection', async (sock) => {
    const m = cache.get('master');
    if (m) sock.send(JSON.stringify({ type: 'analysis', data: m }));
    // Push the 5 most recent alerts so the panel is populated on connect
    const recent = listAlerts(5);
    if (recent.length) sock.send(JSON.stringify({ type: 'alerts-snapshot', data: recent }));
  });

  return wss;
}
