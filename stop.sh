#!/usr/bin/env bash
# Stop Wanderly processes started by ./start.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
RUN_DIR="$ROOT/.run"
BACKEND_PID_FILE="$RUN_DIR/backend.pid"
FRONTEND_PID_FILE="$RUN_DIR/frontend.pid"
QUIET=0

for arg in "$@"; do
  case "$arg" in
    --quiet|-q) QUIET=1 ;;
    --help|-h)
      echo "Usage: ./stop.sh [--quiet]"
      exit 0
      ;;
  esac
done

log() {
  if [[ "$QUIET" -eq 0 ]]; then
    echo "$*"
  fi
}

kill_tree() {
  local pid="$1"
  if [[ -z "$pid" ]] || ! kill -0 "$pid" 2>/dev/null; then
    return 0
  fi
  # Kill children first (mvn/npm wrappers spawn java/node).
  if command -v pgrep >/dev/null 2>&1; then
    local child
    for child in $(pgrep -P "$pid" 2>/dev/null || true); do
      kill_tree "$child"
    done
  fi
  kill "$pid" 2>/dev/null || true
  sleep 0.4
  if kill -0 "$pid" 2>/dev/null; then
    kill -9 "$pid" 2>/dev/null || true
  fi
}

stop_pidfile() {
  local label="$1" file="$2"
  if [[ ! -f "$file" ]]; then
    return 0
  fi
  local pid
  pid="$(cat "$file" 2>/dev/null || true)"
  if [[ -n "$pid" ]]; then
    log "Stopping $label (pid $pid)…"
    kill_tree "$pid"
  fi
  rm -f "$file"
}

stop_pidfile "backend" "$BACKEND_PID_FILE"
stop_pidfile "frontend" "$FRONTEND_PID_FILE"

# Fallback: free the ports if something is still listening.
if command -v lsof >/dev/null 2>&1; then
  for port in 8080 3000; do
    pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
    if [[ -n "$pids" ]]; then
      log "Freeing port $port…"
      # shellcheck disable=SC2086
      kill $pids 2>/dev/null || true
      sleep 0.3
      pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
      if [[ -n "$pids" ]]; then
        # shellcheck disable=SC2086
        kill -9 $pids 2>/dev/null || true
      fi
    fi
  done
fi

log "Wanderly stopped."
