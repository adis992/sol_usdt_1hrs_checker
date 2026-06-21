import express from 'express';
import cors from 'cors';
import http from 'http';
import { CFG } from './config.js';
import { api } from './routes/api.js';
import { attachWs } from './ws/server.js';
import { liveFeed } from './binance/live.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api', api);

app.get('/', (_req, res) => res.json({ name: 'SOL/USDT AI analytics backend', symbol: CFG.symbol }));

const server = http.createServer(app);
attachWs(server);
liveFeed.connect();

server.listen(CFG.port, () => {
  console.log(`[backend] listening on :${CFG.port} (symbol=${CFG.symbol})`);
});
