#!/bin/bash
# tasks: every task of every watched project as the watcher sees it (task, branch, status).
. "$(dirname "$0")/lib.sh"
"$repo/bin/watch.sh" tasks
