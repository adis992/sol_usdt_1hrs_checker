# SOL/USDT AI Trading Analytics Terminal

Institutional-grade analytics terminal **exclusively for SOL/USDT**. Combines 25+ classical
indicators, market structure, smart-money concepts, multi-timeframe confluence and an ML
microservice into a single **Signal Confidence Engine** (0–100%).

> ⚠️ Educational tool. Not financial advice. No trades are executed automatically.

---

## ✨ What it does

- Pulls **real** OHLCV data from Binance (REST + WebSocket) for SOL/USDT.
- Computes indicators across **1H / 4H / 6H / 12H / 1D / 1W / 1M** timeframes.
- Runs each timeframe through:
  - 25+ technical indicators (RSI, MACD, EMA cross, SMA, VWAP, Bollinger, ATR, StochRSI,
    Ichimoku, OBV, Volume Profile, Fibonacci, S/R, Divergence, Candle patterns…)
  - **Market-structure** & **Smart-Money-Concept** modules (BOS, CHoCH, order blocks,
    liquidity sweeps, FVGs).
  - **Manipulation detector** (pump/dump, fake breakout, wick hunts).
  - **Multi-timeframe confluence** weighted scoring.
  - Optional **Python ML microservice** (gradient-boosted classifier) for directional
    probability.
- Outputs per timeframe:
  - Directional bias (bullish/bearish/neutral) + confidence 0–100%
  - Entry zone, SL, TP1/TP2/TP3, R:R
  - Reasons (which indicators confirm vs. invalidate)
  - Continuation vs. reversal probability
  - Trend exhaustion, volatility & momentum scores
- Streams everything live to the frontend via WebSocket.

---

## 🧱 Stack

| Layer       | Tech                                                                 |
| ----------- | -------------------------------------------------------------------- |
| Frontend    | Next.js 14 (App Router) · TypeScript · Tailwind · Lightweight-Charts |
| Backend     | Node.js · Express · ws · TypeScript                                  |
| AI service  | Python · FastAPI · scikit-learn · pandas · numpy                     |
| Infra       | Redis (cache) · PostgreSQL (history/journal) · Docker Compose        |

---

## 📁 Project structure

```
sol_usdt_1hrs_checker/
├── backend/        # Node + Express + WS + indicator/signal engine
├── ai-service/     # FastAPI ML microservice (probability of up-move)
├── frontend/       # Next.js institutional dashboard
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🚀 Quick start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

Then open:

- Frontend  → http://localhost:3000
- Backend   → http://localhost:4000/api/health
- AI svc    → http://localhost:8000/health

## 🧑‍💻 Local dev (no Docker)

Requires: Node 20+, Python 3.11+, (optional) Redis & Postgres.

```bash
# 1. backend
cd backend && npm install && npm run dev

# 2. AI service
cd ai-service && pip install -r requirements.txt && uvicorn app:app --reload --port 8000

# 3. frontend
cd frontend && npm install && npm run dev
```

---

## 🔧 Configuration

See `.env.example`. Minimum required: nothing — Binance public endpoints are used.
Add `TELEGRAM_BOT_TOKEN` / `DISCORD_WEBHOOK` to enable alerts.

---

## 🧠 How the Signal Confidence Engine works

Each indicator emits a vote in `[-1, +1]` with a *weight* (default + dynamic). The engine
aggregates:

```
score   = Σ (vote_i * weight_i) / Σ weight_i
confidence = |score| * 100
direction  = sign(score)
```

Multi-timeframe confluence multiplies the per-TF score by a TF weight
(higher TF = more weight) before aggregation in the *Master Analysis* panel.

Win-rate tracking adjusts indicator weights over time (`engine/adaptiveWeights.ts`),
so indicators that historically predict correctly on SOL/USDT gain influence.

---

## 📡 API

| Method | Path                              | Description                              |
| ------ | --------------------------------- | ---------------------------------------- |
| GET    | `/api/health`                     | Health probe                             |
| GET    | `/api/candles?tf=1h&limit=500`    | Raw OHLCV                                |
| GET    | `/api/analysis/:tf`               | Full analysis for one timeframe          |
| GET    | `/api/analysis`                   | Full multi-timeframe master analysis     |
| GET    | `/api/indicators/:tf`             | Per-indicator values & votes             |
| WS     | `/ws`                             | Live `tick` + `analysis` push            |

---

## 🛣 Roadmap (scaffolded, ready to extend)

- ✅ Indicator engine, confluence, manipulation detector
- ✅ ML microservice with feature pipeline
- ✅ Live WS updates
- 🔜 Persistent trade journal (Postgres schema included)
- 🔜 Telegram / Discord alerts (hooks included)
- 🔜 Replay mode & PDF export
