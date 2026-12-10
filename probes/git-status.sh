#!/bin/bash
# git-status <project>: branch, ahead/behind origin, changed and untracked files, last commits.
. "$(dirname "$0")/lib.sh"
p="$(project_dir "${1:?usage: git-status <project>}")" || exit 1
git -C "$p" fetch -q origin 2>&1
git -C "$p" status -sb --untracked-files=all | head -n 150
echo "--- last commits"
git -C "$p" --no-pager log --oneline -5
