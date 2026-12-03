#!/bin/bash
# Agent office dashboard: a read-only pixel-art view of the agent team.
#
#   dashboard/run.sh            start, and open a small window
#   dashboard/run.sh --no-open  start without opening a window
#   Ctrl+C                      stop (the agents are not affected)
#
# Reads Claude Code transcripts in ~/.claude/projects only; listens on
# 127.0.0.1 only; the OpenTelemetry receivers are off. PORT=<n> to change
# the port (default 4580).
set -euo pipefail
cd "$(dirname "$0")"
port="${PORT:-4580}"
url="http://127.0.0.1:$port/"

if [ ! -d node_modules ]; then
  echo "First run: installing build tools into dashboard/node_modules..."
  npm ci --ignore-scripts --no-audit --no-fund
fi
# Rebuild when any source is newer than the build.
if [ ! -f dist/daemon/cli.js ] || [ -n "$(find src web package.json -newer dist/daemon/cli.js -type f -print -quit)" ]; then
  npm run build --silent >/dev/null
fi

open_window=1
for arg in "$@"; do [ "$arg" = "--no-open" ] && open_window=0; done

node dist/daemon/cli.js --port "$port" --source transcripts --otlp-grpc 0 --otlp-http 0 --no-open &
daemon=$!
trap 'kill "$daemon" 2>/dev/null; wait "$daemon" 2>/dev/null' INT TERM EXIT

if [ "$open_window" = 1 ]; then
  for _ in $(seq 50); do curl -fs -o /dev/null "$url" && break; sleep 0.1; done
  if [ "$(uname)" = Darwin ] && [ -d "/Applications/Google Chrome.app" ]; then
    # A plain resizable app window (no tabs or address bar), not always on top.
    open -na "Google Chrome" --args --app="$url" --window-size=520,460
  elif [ "$(uname)" = Darwin ]; then
    open "$url"
  else
    xdg-open "$url" >/dev/null 2>&1 || echo "Open $url"
  fi
fi
wait "$daemon"
