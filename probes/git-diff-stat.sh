#!/bin/bash
# git-diff-stat <project> [ref]: what differs from ref (default HEAD), plus untracked files.
. "$(dirname "$0")/lib.sh"
p="$(project_dir "${1:?usage: git-diff-stat <project> [ref]}")" || exit 1
git -C "$p" --no-pager diff --stat "${2:-HEAD}" -- | tail -n 60
echo "--- untracked"
git -C "$p" ls-files --others --exclude-standard | head -n 100
