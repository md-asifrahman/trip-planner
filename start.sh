#!/usr/bin/env bash
# Start Wanderly (Spring Boot API + Next.js frontend) with one command.
# Usage:
#   ./start.sh           # foreground — Ctrl+C stops both
#   ./start.sh --detach  # background — use ./stop.sh to stop
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
RUN_DIR="$ROOT/.run"
LOG_DIR="$RUN_DIR/logs"
BACKEND_PID_FILE="$RUN_DIR/backend.pid"
FRONTEND_PID_FILE="$RUN_DIR/frontend.pid"
BACKEND_LOG="$LOG_DIR/backend.log"
FRONTEND_LOG="$LOG_DIR/frontend.log"
API_URL="${API_URL:-http://localhost:8080}"
APP_URL="${APP_URL:-http://localhost:3000}"
DETACH=0

for arg in "$@"; do
  case "$arg" in
    --detach|-d) DETACH=1 ;;
    --help|-h)
      cat <<EOF
Usage: ./start.sh [--detach]

  (default)  Start API + app and keep this terminal attached.
             Press Ctrl+C to stop both.

  --detach   Start in the background. Stop later with ./stop.sh
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (try --help)" >&2
      exit 1
      ;;
  esac
done

mkdir -p "$LOG_DIR"

need() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    exit 1
  fi
}

need java
need mvn
need npm
need curl

port_in_use() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
  else
    return 1
  fi
}

wait_for() {
  local name="$1" url="$2" attempts="${3:-60}"
  local i code
  for ((i = 1; i <= attempts; i++)); do
    code="$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 1 "$url" 2>/dev/null || true)"
    if [[ "$code" == "200" ]]; then
      echo "✓ $name is ready"
      return 0
    fi
    sleep 1
  done
  echo "✗ Timed out waiting for $name ($url)" >&2
  echo "  Last log lines:" >&2
  if [[ "$name" == "API" ]]; then
    tail -n 30 "$BACKEND_LOG" >&2 || true
  else
    tail -n 30 "$FRONTEND_LOG" >&2 || true
  fi
  return 1
}

cleanup() {
  local code=$?
  trap - EXIT INT TERM
  echo
  echo "Stopping Wanderly…"
  "$ROOT/stop.sh" --quiet || true
  exit "$code"
}

if [[ -f "$BACKEND_PID_FILE" ]] || [[ -f "$FRONTEND_PID_FILE" ]]; then
  if port_in_use 8080 || port_in_use 3000; then
    echo "Wanderly looks like it is already running."
    echo "  App: $APP_URL"
    echo "  API: $API_URL"
    echo "Stop it first with: ./stop.sh"
    exit 0
  fi
  rm -f "$BACKEND_PID_FILE" "$FRONTEND_PID_FILE"
fi

if port_in_use 8080; then
  echo "Port 8080 is already in use. Free it or run ./stop.sh" >&2
  exit 1
fi
if port_in_use 3000; then
  echo "Port 3000 is already in use. Free it or run ./stop.sh" >&2
  exit 1
fi

echo "Starting Wanderly…"
echo "  logs → $LOG_DIR"

(
  cd "$ROOT/backend"
  exec mvn -q -DskipTests spring-boot:run
) >>"$BACKEND_LOG" 2>&1 &
echo $! >"$BACKEND_PID_FILE"
echo "  backend pid $(cat "$BACKEND_PID_FILE")"

(
  cd "$ROOT/frontend"
  exec npm run dev
) >>"$FRONTEND_LOG" 2>&1 &
echo $! >"$FRONTEND_PID_FILE"
echo "  frontend pid $(cat "$FRONTEND_PID_FILE")"

wait_for "API" "$API_URL/api/health" 90
wait_for "App" "$APP_URL" 60

echo
echo "Wanderly is running"
echo "  App: $APP_URL"
echo "  API: $API_URL"
echo "  Logs: $LOG_DIR"
echo

if [[ "$DETACH" -eq 1 ]]; then
  echo "Detached. Stop with: ./stop.sh"
  exit 0
fi

echo "Press Ctrl+C to stop."
trap cleanup EXIT INT TERM
# Keep attached while either child is alive.
while kill -0 "$(cat "$BACKEND_PID_FILE" 2>/dev/null)" 2>/dev/null \
  || kill -0 "$(cat "$FRONTEND_PID_FILE" 2>/dev/null)" 2>/dev/null; do
  sleep 2
done
echo "A process exited unexpectedly. Check logs in $LOG_DIR"
exit 1
