#!/bin/bash
# git-ls <project> <ref> [path]: names in a folder of a branch (e.g. is wear/ on origin/main?).
. "$(dirname "$0")/lib.sh"
p="$(project_dir "${1:?usage: git-ls <project> <ref> [path]}")" || exit 1
git -C "$p" fetch -q origin 2>&1
if [ -n "${3:-}" ]; then set -- "$1" "$2" "${3%/}/"; fi
git -C "$p" ls-tree --name-only "${2:?ref needed}" ${3:+"$3"} | head -n 200
