#!/bin/bash
# git-log <project> [ref] [count<=50]: one line per commit, newest first.
. "$(dirname "$0")/lib.sh"
p="$(project_dir "${1:?usage: git-log <project> [ref] [count]}")" || exit 1
git -C "$p" fetch -q origin 2>&1
git -C "$p" --no-pager log --format='%h %ad %an %s' --date=format:'%Y-%m-%d %H:%M' \
  -n "$(number "${3:-}" 20 50)" "${2:-HEAD}" --
