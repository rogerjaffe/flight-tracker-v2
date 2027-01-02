#!/usr/bin/env bash
set -euo pipefail

# Ensure Node and npm/npx are available in non-interactive boot environments
export PATH="/home/pi/.nvm/versions/node/v26.15.1/bin/node:$PATH"

# Switch between dev (tsx) and prod (compiled dist/*.js)
MODE="${1:-prod}"

PIDS=()

echo $MODE mode

# Automatically export all variables defined in the .env file
set -a
source .env
set +a

cleanup() {
  echo ""
  echo "Stopping all workers..."
  for pid in "${PIDS[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid" 2>/dev/null || true
    fi
  done
  # Wait for all workers to finish closing SQLite cleanly
  wait
  echo "All workers stopped."
}

# Trap Ctrl+C (SIGINT) and system stop signals (SIGTERM)
trap cleanup SIGINT SIGTERM

start_worker() {
  local name="$1"
  local ts_file="$2"
  local js_file="$3"

  mkdir -p logs
  if [[ "$MODE" == "dev" ]]; then
    npx tsx watch "$ts_file" > "logs/$name.log" 2>&1 &
  else
    node "$js_file" > "logs/$name.log" 2>&1 &
  fi

  local pid=$!
  PIDS+=("$pid")
  echo "[boot pid=$pid] Started $name"
}

echo "[create-tables] Started"
node dist/backend/src/db/createAllTables.js > "logs/create-tables.log"
echo "[create-tables] Complete"

# Start each independent program
start_worker "swim-worker" "src/swim/index.ts" "dist/backend/src/swim/index.js"
start_worker "adsb-worker" "src/adsb/index.ts" "dist/backend/src/adsb/index.js"
start_worker "clean-worker" "src/clean/index.ts" "dist/backend/src/clean/index.js"
start_worker "queue-worker" "src/queue/index.ts" "dist/backend/src/queue/index.js"
start_worker "fr24-worker" "src/fr24/index.ts" "dist/backend/src/fr24/index.js"
start_worker "has-swim" "src/has-swim/index.ts" "dist/backend/src/has-swim/index.js"
#start_worker "web-server"  "src/web-server.ts"  "dist/web-server.js"

echo "[server] Server start"
node dist/backend/src/server/index.js > logs/server.log &
