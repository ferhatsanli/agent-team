#!/bin/bash
# env-info: macOS and tool versions the team depends on.
. "$(dirname "$0")/lib.sh"
sw_vers 2>/dev/null
for t in git claude node java brew terminal-notifier; do
  printf '%-18s ' "$t"; command -v "$t" >/dev/null 2>&1 && { "$t" --version 2>&1 | head -n 1; } || echo "not found"
done
printf '%-18s ' xcodebuild; xcodebuild -version 2>&1 | tr '\n' ' '; echo
printf '%-18s ' xcode-select; xcode-select -p 2>&1
for t in xcodegen python3 firebase gradle; do
  printf '%-18s ' "$t"; command -v "$t" >/dev/null 2>&1 && { "$t" --version 2>&1 | head -n 1; } || echo "not found"
done
echo "agent-team $(git -C "$repo" --no-pager log -1 --format='%h %s')"
