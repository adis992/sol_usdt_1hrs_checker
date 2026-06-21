#!/usr/bin/env bash
# ============================================================
# SOL/USDT AI Terminal — universal start script
# Works on Linux / macOS / WSL. Requires: node>=20, npm, python3>=3.10
# ------------------------------------------------------------
#  - Kills anything occupying ports 3000 / 4000 / 8000
#  - Installs deps on first run
#  - Starts: ai-service (8000), backend (4000), frontend (3000)
#  - Logs to ./logs/*.log, PIDs to ./logs/*.pid
#  - Ctrl+C cleanly stops everything
# ============================================================
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

LOG_DIR="$ROOT/logs"
mkdir -p "$LOG_DIR"

# Colors
G="\033[1;32m"; Y="\033[1;33m"; R="\033[1;31m"; B="\033[1;34m"; N="\033[0m"
say()  { printf "${B}[start]${N} %s\n" "$*"; }
ok()   { printf "${G}[ ok ]${N} %s\n" "$*"; }
warn() { printf "${Y}[warn]${N} %s\n" "$*"; }
err()  { printf "${R}[err ]${N} %s\n" "$*"; }

need() {
  command -v "$1" >/dev/null 2>&1 || { err "missing dependency: $1"; exit 1; }
}

# ---- pre-flight ----
need node
need npm
need python3

# ---- .env bootstrap ----
if [ ! -f "$ROOT/.env" ]; then
  cp "$ROOT/.env.example" "$ROOT/.env"
  ok "created .env from .env.example"
fi

# ---- kill anything on our ports ----
kill_port() {
  local port="$1"
  local pids=""
  if command -v lsof >/dev/null 2>&1; then
    pids="$(lsof -ti tcp:"$port" 2>/dev/null || true)"
  elif command -v fuser >/dev/null 2>&1; then
    pids="$(fuser -n tcp "$port" 2>/dev/null | awk '{print $1}' || true)"
  elif command -v ss >/dev/null 2>&1; then
    pids="$(ss -lptn "sport = :$port" 2>/dev/null | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u || true)"
  fi
  if [ -n "${pids// /}" ]; then
    warn "port $port is busy → killing PID(s): $pids"
    # shellcheck disable=SC2086
    kill -9 $pids 2>/dev/null || true
    sleep 0.3
  fi
}

say "freeing ports 3000 / 4000 / 8000…"
kill_port 3000
kill_port 4000
kill_port 8000

# ---- AI service (python) ----
setup_ai() {
  cd "$ROOT/ai-service"
  if [ ! -d ".venv" ]; then
    say "creating Python venv for ai-service…"
    python3 -m venv .venv
  fi
  # shellcheck disable=SC1091
  source .venv/bin/activate
  if [ ! -f ".venv/.installed" ] || [ requirements.txt -nt .venv/.installed ]; then
    say "installing Python deps…"
    pip install --quiet --upgrade pip
    pip install --quiet -r requirements.txt
    touch .venv/.installed
  fi
  ok "ai-service ready"
  cd "$ROOT"
}

# ---- Node helpers ----
setup_node() {
  local dir="$1"
  cd "$ROOT/$dir"
  if [ ! -d "node_modules" ] || [ package.json -nt node_modules ]; then
    say "installing npm deps in $dir…"
    npm install --no-audit --no-fund --loglevel=error
  fi
  ok "$dir ready"
  cd "$ROOT"
}

setup_ai
setup_node backend
setup_node frontend

# ---- start services ----
PIDS=()
start_bg() {
  local name="$1" cmd="$2" cwd="$3" log="$LOG_DIR/$1.log" pidfile="$LOG_DIR/$1.pid"
  say "starting $name…  (log: $log)"
  ( cd "$cwd" && eval "$cmd" >>"$log" 2>&1 ) &
  local pid=$!
  echo "$pid" > "$pidfile"
  PIDS+=("$pid")
  ok "$name pid=$pid"
}

start_bg ai-service \
  "source .venv/bin/activate && exec uvicorn app:app --host 0.0.0.0 --port 8000" \
  "$ROOT/ai-service"

start_bg backend \
  "exec npm run dev" \
  "$ROOT/backend"

start_bg frontend \
  "exec npm run dev" \
  "$ROOT/frontend"

# ---- cleanup on exit ----
cleanup() {
  echo ""
  say "shutting down…"
  for pid in "${PIDS[@]}"; do
    kill -TERM "$pid" 2>/dev/null || true
  done
  sleep 0.5
  for pid in "${PIDS[@]}"; do
    kill -KILL "$pid" 2>/dev/null || true
  done
  # also free ports in case children spawned more processes
  kill_port 3000; kill_port 4000; kill_port 8000
  ok "all services stopped"
  exit 0
}
trap cleanup INT TERM

# ---- wait for readiness ----
wait_http() {
  local url="$1" name="$2" tries=60
  while [ $tries -gt 0 ]; do
    if curl -fs "$url" >/dev/null 2>&1; then ok "$name is up → $url"; return 0; fi
    sleep 1; tries=$((tries-1))
  done
  warn "$name did not respond at $url (check logs/$name.log)"
}

say "waiting for services to boot…"
wait_http "http://localhost:8000/health"    ai-service
wait_http "http://localhost:4000/api/health" backend
wait_http "http://localhost:3000"            frontend

printf "\n${G}=========================================================${N}\n"
printf "${G}  SOL/USDT AI Terminal je spreman!${N}\n"
printf "  Frontend : ${B}http://localhost:3000${N}\n"
printf "  Backend  : ${B}http://localhost:4000/api/analysis${N}\n"
printf "  AI svc   : ${B}http://localhost:8000/health${N}\n"
printf "  Logs     : ${B}$LOG_DIR/${N}\n"
printf "${G}=========================================================${N}\n"
printf "${Y}Pritisni Ctrl+C za zaustavljanje svih servisa.${N}\n\n"

# Keep the script alive while children run
wait
