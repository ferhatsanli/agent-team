#!/bin/bash
# Makes this agent team available in every project on this Mac:
#   ~/.claude/agent-team        -> this repo
#   ~/.claude/agents/<name>.md  -> agents/<name>.md
# Safe to run again (after a git pull nothing needs re-running; the links follow the repo).
# Never deletes anything: an existing real file is moved aside to <name>.md.bak-<date>.
set -euo pipefail

repo="$(cd "$(dirname "$0")" && pwd)"
agents_dir="$HOME/.claude/agents"
mkdir -p "$agents_dir"

link() { # link <target> <link path>
  if [ -L "$2" ]; then
    rm "$2"  # only an old symlink, never a real file
  elif [ -e "$2" ]; then
    mv "$2" "$2.bak-$(date +%Y%m%d%H%M%S)"
    echo "moved aside: $2"
  fi
  ln -s "$1" "$2"
  echo "linked: $2"
}

link "$repo" "$HOME/.claude/agent-team"
for agent in "$repo"/agents/*.md; do
  link "$agent" "$agents_dir/$(basename "$agent")"
done
chmod +x "$repo/bin/ask.sh"

echo "Done. Test a dialog: ~/.claude/agent-team/bin/ask.sh --info \"Agent team ready\""
