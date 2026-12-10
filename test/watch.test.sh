#!/bin/bash
# Tests for bin/watch.sh with a throwaway origin, project clone and fake claude.
# Run: test/watch.test.sh   (needs only bash and git; no network, no real claude)
set -uo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
watch="$repo/bin/watch.sh"
fails=0

setup() {
  tmp="$(mktemp -d)"
  export HOME="$tmp/home" AGENT_TEAM_STATE="$tmp/state" AGENT_TEAM_LOGS="$tmp/logs"
  export AGENT_TEAM_PROJECTS="$tmp/projects" CLAUDE_BIN="$tmp/fake-claude" AGENT_TEAM_STUCK_MINUTES=90
  export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
  mkdir -p "$HOME"
  git init -q --bare -b main "$tmp/origin.git"
  git clone -q "$tmp/origin.git" "$tmp/proj" 2>/dev/null
  git -C "$tmp/proj" commit -q --allow-empty -m init
  git -C "$tmp/proj" push -q origin main
  echo "$tmp/proj   # comment" > "$AGENT_TEAM_PROJECTS"
  # Fake PM: records the call, sets the task DONE on its branch and pushes.
  cat > "$CLAUDE_BIN" <<'FAKE'
#!/bin/bash
echo "$PWD $* watcher=$AGENT_TEAM_WATCHER" >> "$AGENT_TEAM_STATE/../claude-calls"
f="$(git ls-tree --name-only -r origin/feat/x .ai/tasks | head -n 1)"
git checkout -q feat/x 2>/dev/null || git checkout -q -b feat/x origin/feat/x
sed -i.bak 's/^Status: .*/Status: DONE/' "$f" && rm -f "$f.bak"
git commit -qam done && git push -q origin feat/x
git checkout -q main
FAKE
  chmod +x "$CLAUDE_BIN"
}

add_task() { # add_task <branch> <status> [task branch field]
  local b="$1" s="$2" tb="${3:-$1}"
  git -C "$tmp/proj" checkout -q -B "$b" origin/main 2>/dev/null || git -C "$tmp/proj" checkout -q -B "$b"
  mkdir -p "$tmp/proj/.ai/tasks"
  printf '# 0001: test\nStatus: %s\nBranch: %s\nGoal: g\n' "$s" "$tb" > "$tmp/proj/.ai/tasks/0001-test.md"
  git -C "$tmp/proj" add -A && git -C "$tmp/proj" commit -qm "task $s"
  git -C "$tmp/proj" push -q -f origin "$b"
  git -C "$tmp/proj" checkout -q main 2>/dev/null
  git -C "$tmp/proj" reset -q --hard origin/main 2>/dev/null
  rm -rf "$tmp/proj/.ai"
}

calls() { [ -f "$tmp/claude-calls" ] && wc -l < "$tmp/claude-calls" | tr -d ' ' || echo 0; }
notes() { cat "$AGENT_TEAM_LOGS/watcher.log" 2>/dev/null; }
check() { # check <name> <condition...>
  local name="$1"; shift
  if "$@"; then echo "ok   $name"; else echo "FAIL $name"; fails=$((fails + 1)); fi
}

# 1. A NEW task on its own branch starts claude once and reports DONE.
setup; add_task feat/x NEW
"$watch"
check "new task starts claude" [ "$(calls)" = 1 ]
check "claude gets the PM prompt and watcher flag" grep -q "yeni görev var watcher=1" "$tmp/claude-calls"
check "done is reported" grep -q "0001-test bitti" "$AGENT_TEAM_LOGS/watcher.log"
check "lock released" [ ! -d "$AGENT_TEAM_STATE/lock" ]
"$watch"
check "a DONE task is not started again" [ "$(calls)" = 1 ]

# 2. A NEW copy on another branch does not count; only the task's own Branch does.
setup; add_task feat/x DONE; add_task main NEW feat/x
"$watch"
check "copy on a foreign branch ignored" [ "$(calls)" = 0 ]

# 3. Paused: nothing starts; resume starts it.
setup; add_task feat/x NEW
"$watch" pause >/dev/null; "$watch"
check "paused starts nothing" [ "$(calls)" = 0 ]
check "status says paused" bash -c "'$watch' status | grep -q '^paused'"
"$watch" resume >/dev/null; "$watch"
check "resume starts the task" [ "$(calls)" = 1 ]

# 4. Uncommitted changes in the project: wait and tell once.
setup; add_task feat/x NEW
echo x > "$tmp/proj/scratch.txt"
"$watch"; "$watch"
check "dirty project not started" [ "$(calls)" = 0 ]
check "dirty told once" [ "$(notes | grep -c "commit'lenmemiş")" = 1 ]
rm "$tmp/proj/scratch.txt"; "$watch"
check "clean again starts it" [ "$(calls)" = 1 ]

# 5. A live lock blocks; a dead one is removed.
setup; add_task feat/x NEW
mkdir -p "$AGENT_TEAM_STATE/lock"; sleep 300 & live=$!; echo "$live" > "$AGENT_TEAM_STATE/lock/pid"
"$watch"
check "live lock blocks" [ "$(calls)" = 0 ]
kill "$live"; wait "$live" 2>/dev/null
"$watch"
check "dead lock removed and task started" [ "$(calls)" = 1 ]

# 6. IN_PROGRESS with no running task for a long time: tell once, do not start.
setup; add_task feat/x IN_PROGRESS
export AGENT_TEAM_STUCK_MINUTES=0
"$watch"; "$watch"
check "stuck task not started" [ "$(calls)" = 0 ]
check "stuck told once" [ "$(notes | grep -c 'yarıda kalmış')" = 1 ]

# 7. A project folder that does not exist is reported, others still work.
setup; add_task feat/x NEW
printf '%s\n%s\n' "$tmp/missing" "$tmp/proj" > "$AGENT_TEAM_PROJECTS"
"$watch"
check "missing folder reported" grep -q "bulunamadı" "$AGENT_TEAM_LOGS/watcher.log"
check "next project still runs" [ "$(calls)" = 1 ]

echo
if [ "$fails" -eq 0 ]; then echo "all passed"; else echo "$fails failed"; exit 1; fi
