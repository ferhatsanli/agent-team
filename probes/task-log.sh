#!/bin/bash
# task-log <project> [task-prefix] [lines<=200]: the end of the newest claude run log of a task.
. "$(dirname "$0")/lib.sh"
name="${1:?usage: task-log <project> [task-prefix] [lines]}"
f="$(ls -t "$logs/$name-${2:-}"*.log 2>/dev/null | head -n 1)"
[ -n "$f" ] || { echo "no run log for $name ${2:-}"; exit 1; }
echo "$(basename "$f")"
tail -n "$(number "${3:-}" 80 200)" "$f"
