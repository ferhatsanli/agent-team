#!/bin/bash
# watcher-log [lines<=200]: the end of the watcher's log, plus paused/running state.
. "$(dirname "$0")/lib.sh"
"$repo/bin/watch.sh" status
echo "---"
tail -n "$(number "${1:-}" 40 200)" "$logs/watcher.log" 2>&1
