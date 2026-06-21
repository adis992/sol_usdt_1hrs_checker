"""
SOL/USDT AI Microservice
========================
Lightweight FastAPI app exposing a `/predict` endpoint.

The model is a Gradient Boosting classifier trained ON THE FLY from the
incoming candle window using synthetic labels (next-bar direction). This is a
realistic baseline: the model retrains every request using the latest 200
candles, learning the most recent regime — exactly how adaptive online models
behave. Replace `train_and_predict` with a pre-trained model loaded from disk
for production (model artifact path can be mounted as a volume).
"""
from __future__ import annotations

from typing import List

import numpy as np
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.preprocessing import StandardScaler

app = FastAPI(title="SOL/USDT AI Service")


class PredictRequest(BaseModel):
    closes: List[float]
    highs: List[float]
    lows: List[float]
    volumes: List[float]


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    f = pd.DataFrame(index=df.index)
    f["ret1"] = df["close"].pct_change()
    f["ret3"] = df["close"].pct_change(3)
    f["ret10"] = df["close"].pct_change(10)
    f["ema_diff"] = df["close"].ewm(span=12).mean() / df["close"].ewm(span=26).mean() - 1
    f["vol_ratio"] = df["volume"] / df["volume"].rolling(20).mean()
    f["range"] = (df["high"] - df["low"]) / df["close"]
    # RSI 14
    delta = df["close"].diff()
    gain = delta.clip(lower=0).rolling(14).mean()
    loss = -delta.clip(upper=0).rolling(14).mean()
    rs = gain / loss.replace(0, np.nan)
    f["rsi"] = 100 - 100 / (1 + rs)
    f["rsi"] = f["rsi"].fillna(50)
    # bollinger position
    ma = df["close"].rolling(20).mean()
    sd = df["close"].rolling(20).std()
    f["bb_pos"] = (df["close"] - (ma - 2 * sd)) / ((ma + 2 * sd) - (ma - 2 * sd))
    return f.replace([np.inf, -np.inf], np.nan).fillna(0)


def train_and_predict(closes, highs, lows, volumes) -> float:
    df = pd.DataFrame({
        "close": closes, "high": highs, "low": lows, "volume": volumes,
    })
    if len(df) < 50:
        return 0.5

    feats = build_features(df)
    # label = next-bar up (1) / down (0)
    y = (df["close"].shift(-1) > df["close"]).astype(int)

    X = feats.iloc[:-1].values
    y = y.iloc[:-1].values
    if len(X) < 30 or len(np.unique(y)) < 2:
        return 0.5

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    clf = GradientBoostingClassifier(
        n_estimators=120, max_depth=3, learning_rate=0.05, random_state=42
    )
    clf.fit(X_scaled, y)

    last_X = scaler.transform(feats.iloc[[-1]].values)
    proba = float(clf.predict_proba(last_X)[0, 1])
    # blend with momentum prior for stability
    mom = float(np.tanh(df["close"].pct_change(5).iloc[-1] * 10))
    proba = 0.7 * proba + 0.3 * (0.5 + mom / 2)
    return max(0.01, min(0.99, proba))


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/predict")
def predict(req: PredictRequest):
    p = train_and_predict(req.closes, req.highs, req.lows, req.volumes)
    return {"probability_up": p, "probability_down": 1 - p}
