#!/bin/bash
# Shared by the probes. A probe only reads: it never changes a working tree, a branch or a file.
set -uo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
projects_file="${AGENT_TEAM_PROJECTS:-$HOME/.claude/agent-team.projects}"
logs="${AGENT_TEAM_LOGS:-$HOME/Library/Logs/agent-team}"

# project_dir <name>: the folder of a watched project by folder name; "agent-team" is this repo.
project_dir() {
  if [ "$1" = "agent-team" ]; then echo "$repo"; return 0; fi
  local p
  while IFS= read -r p; do
    [ "$(basename "$p")" = "$1" ] && { echo "$p"; return 0; }
  done < <("$repo/bin/watch.sh" projects)
  echo "unknown project: $1 (known: agent-team $("$repo/bin/watch.sh" projects | xargs -n1 basename | tr '\n' ' '))" >&2
  return 1
}

number() { # number <value> <default> <max>
  local n="${1:-$2}"
  case "$n" in ''|*[!0-9]*) n="$2" ;; esac
  [ "$n" -gt "$3" ] && n="$3"
  echo "$n"
}
