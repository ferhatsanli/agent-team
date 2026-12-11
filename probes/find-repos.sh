#!/bin/bash
# find-repos [depth<=4]: git checkouts under ~/Projects with branch, ahead/behind and changed files.
. "$(dirname "$0")/lib.sh"
depth="$(number "${1:-}" 3 4)"
find "$HOME/Projects" -maxdepth "$depth" -name .git -prune 2>/dev/null | sort | while IFS= read -r g; do
  d="$(dirname "$g")"
  printf '%s  %s  changed:%s  origin:%s\n' "${d#"$HOME"/}" \
    "$(git -C "$d" status -sb 2>/dev/null | head -n 1 | sed 's/^## //')" \
    "$(git -C "$d" status --porcelain 2>/dev/null | wc -l | tr -d ' ')" \
    "$(git -C "$d" remote get-url origin 2>/dev/null | sed 's|.*github.com[:/]||')"
done
